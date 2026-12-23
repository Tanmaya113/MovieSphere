"""
Build the item-to-item model that the MovieSphere backend serves.

Why not serve NeuMF directly?
    NeuMF learns one embedding per MovieLens user, so it has nothing to say
    about a person who signed up on MovieSphere five minutes ago. An
    item-to-item model only needs the titles that person liked, which makes it
    usable from the very first rating - and it is a static JSON file, so the
    Node server needs no Python at runtime.

What this script does
    1. Uses the same temporal 80/10/10 split as model_v2.ipynb.
    2. Compares three models on ranking quality:
         popularity  - "recommend what everyone watched" (the honest baseline)
         cosine kNN  - shrunk cosine similarity between co-liked movies
         EASE        - closed-form linear autoencoder (Steck, WWW 2019)
    3. Re-fits the best personalised model on all ratings and exports the top
       neighbours of each movie, keyed by TMDb id.

Usage
    python ML/build_recommender.py
"""

import json
import math
import os
from pathlib import Path

# Some BLAS builds (seen with Anaconda's MKL on Windows) stall when they grab
# every core for matrices this size. Two threads finish in about six seconds.
for _var in ("MKL_NUM_THREADS", "OPENBLAS_NUM_THREADS", "OMP_NUM_THREADS"):
    os.environ.setdefault(_var, "2")

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "ml-latest-small"
OUT_MODEL = ROOT.parent / "backend" / "data" / "similar-movies.json"
OUT_METRICS = ROOT / "artifacts" / "item_model_metrics.json"

LIKE_THRESHOLD = 3.5
MIN_RATINGS = 4  # movies with fewer likes have no reliable neighbours
K = 10
SEED = 42


def like_matrix(frame, n_users, n_items):
    """Binary user x item matrix of 'liked it' signals."""
    x = np.zeros((n_users, n_items), dtype=np.float32)
    liked = frame[frame.rating >= LIKE_THRESHOLD]
    x[liked.u.to_numpy(), liked.i.to_numpy()] = 1.0
    return x


def cosine_model(x, shrink=10.0):
    gram = x.T @ x
    count = np.diag(gram).copy()
    norm = np.sqrt(np.outer(count, count)) + shrink
    weights = gram / norm
    np.fill_diagonal(weights, 0.0)
    return weights


def ease_model(x, lam=250.0):
    """
    EASE needs (X'X + lam*I)^-1, an items x items inverse. There are far fewer
    users than items here, so the Woodbury identity gives the exact same matrix
    from a users x users inverse instead - under a second rather than minutes.
    """
    x = x.astype(np.float64)
    small = np.linalg.inv(x @ x.T + lam * np.eye(len(x)))
    inverse = (np.eye(x.shape[1]) - x.T @ small @ x) / lam
    weights = inverse / (-np.diag(inverse))
    np.fill_diagonal(weights, 0.0)
    return weights.astype(np.float32)


def served_table(weights, neighbours, scaled):
    """
    What the website really uses: only the closest neighbours of each film,
    positive weights only, optionally rescaled so each film's best is 1.
    """
    kept = np.zeros_like(weights)
    for i, row in enumerate(weights):
        order = np.argsort(-row)[:neighbours]
        order = order[row[order] > 0]
        if len(order):
            kept[i, order] = row[order] / (row[order[0]] if scaled else 1.0)
    return kept


def evaluate(score_fn, history, targets, seen, n_items):
    """
    sampled: one held-out favourite ranked against 99 unseen titles
             (same idea as the notebook's Hit Rate@10 / NDCG@10)
    full:    recall@10 of held-out likes against the whole catalogue - harder,
             and much closer to what the website actually has to do
    """
    rng = np.random.default_rng(SEED)
    hits, ndcgs, recalls = [], [], []
    for user, liked_items in targets.items():
        scores = score_fn(history[user])
        unseen = np.setdiff1d(np.arange(n_items), seen[user], assume_unique=False)
        positive = liked_items[0]
        negatives = rng.choice(unseen, size=99, replace=False)
        rank = int((scores[negatives] >= scores[positive]).sum()) + 1
        hits.append(rank <= K)
        ndcgs.append(1 / math.log2(rank + 1) if rank <= K else 0.0)

        masked = scores.copy()
        masked[history[user] > 0] = -np.inf
        top = np.argpartition(-masked, K)[:K]
        recalls.append(len(set(top) & set(liked_items)) / min(K, len(liked_items)))
    return {
        "hit_rate_10": round(float(np.mean(hits)), 4),
        "ndcg_10": round(float(np.mean(ndcgs)), 4),
        "catalogue_recall_10": round(float(np.mean(recalls)), 4),
    }


def main():
    ratings = pd.read_csv(DATA / "ratings.csv").sort_values("timestamp", kind="stable")
    links = pd.read_csv(DATA / "links.csv").dropna(subset=["tmdbId"])
    to_tmdb = dict(zip(links.movieId, links.tmdbId.astype(int)))

    likes = ratings[ratings.rating >= LIKE_THRESHOLD].groupby("movieId").size()
    keep = [m for m in likes[likes >= MIN_RATINGS].index if m in to_tmdb]
    item_index = {m: i for i, m in enumerate(keep)}
    user_index = {u: i for i, u in enumerate(ratings.userId.unique())}

    data = ratings[ratings.movieId.isin(item_index)].copy()
    data["i"] = data.movieId.map(item_index)
    data["u"] = data.userId.map(user_index)
    n_users, n_items = len(user_index), len(keep)

    # Same boundaries as the notebook, computed over all ratings by time.
    train_cut = ratings.timestamp.iloc[int(len(ratings) * 0.8)]
    val_cut = ratings.timestamp.iloc[int(len(ratings) * 0.9)]
    windows = {
        "val": (
            data[data.timestamp < train_cut],
            data[(data.timestamp >= train_cut) & (data.timestamp < val_cut)],
        ),
        "test": (data[data.timestamp < val_cut], data[data.timestamp >= val_cut]),
    }
    seen = data.groupby("u").i.apply(np.array).to_dict()

    def run(window, builders):
        train, held = windows[window]
        x = like_matrix(train, n_users, n_items)
        # Everyone's likes are visible for scoring *before* the cut only.
        has_history = np.flatnonzero(x.sum(axis=1) > 0)
        liked = held[held.rating >= LIKE_THRESHOLD].sort_values("rating", ascending=False, kind="stable")
        targets = liked[liked.u.isin(has_history)].groupby("u").i.apply(list).to_dict()

        # Brand-new people: no history before the cut, so reveal their first
        # five likes and predict the rest. This is the MovieSphere sign-up case.
        cold_history, cold_targets = {}, {}
        for user, group in held[held.rating >= LIKE_THRESHOLD].groupby("u"):
            if user in has_history or len(group) < 10:
                continue
            ordered = group.sort_values("timestamp", kind="stable").i.tolist()
            row = np.zeros(n_items, dtype=np.float32)
            row[ordered[:5]] = 1.0
            cold_history[user], cold_targets[user] = row, ordered[5:]

        report = {}
        for name, build in builders.items():
            score = build(x)
            report[name] = {
                "returning_users": evaluate(score, x, targets, seen, n_items),
                "new_users_after_5_likes": evaluate(score, cold_history, cold_targets, seen, n_items),
            }
        report["_n"] = {"returning_users": len(targets), "new_users_after_5_likes": len(cold_targets)}
        return report

    def popularity(x):
        counts = x.sum(axis=0)
        return lambda row: counts.astype(np.float32)

    def cosine(shrink):
        def build(x):
            w = cosine_model(x, shrink)
            return lambda row: row @ w

        return build

    def ease(lam):
        def build(x):
            w = ease_model(x, lam)
            return lambda row: row @ w

        return build

    # Tune on validation only; the test window is looked at once.
    candidates = {f"cosine_{s}": cosine(s) for s in (5, 20, 50)}
    candidates |= {f"ease_{lam}": ease(lam) for lam in (100, 300, 800)}
    val = run("val", candidates)

    def quality(name):
        r = val[name]
        return np.mean([r[g]["ndcg_10"] + r[g]["catalogue_recall_10"] for g in r])

    for name in candidates:
        print(f"val  {name:<12} {val[name]}")
    best_cos = max((n for n in candidates if n.startswith("cosine")), key=quality)
    best_ease = max((n for n in candidates if n.startswith("ease")), key=quality)
    winner = max((best_cos, best_ease), key=quality)

    # The full matrix is far too big to ship, so choose the shipped shape on
    # validation too, and report THAT on the test window.
    def fit(x):
        parameter = int(winner.split("_")[1])
        return cosine_model(x, parameter) if winner.startswith("cosine") else ease_model(x, parameter)

    def served(neighbours, scaled):
        def build(x):
            w = served_table(fit(x), neighbours, scaled)
            return lambda row: row @ w

        return build

    shapes = {(n, scaled): served(n, scaled) for n in (40, 80) for scaled in (True, False)}
    shape_val = run("val", {f"{n}_{'scaled' if z else 'raw'}": b for (n, z), b in shapes.items()})
    for name, result in shape_val.items():
        print(f"val  served {name:<10} {result}")

    def recall(shape):
        r = shape_val[f"{shape[0]}_{'scaled' if shape[1] else 'raw'}"]
        return np.mean([r[g]["catalogue_recall_10"] for g in ("returning_users", "new_users_after_5_likes")])

    top_neighbours, scaled = max(shapes, key=recall)

    test = run(
        "test",
        {
            "popularity": popularity,
            best_cos: candidates[best_cos],
            best_ease: candidates[best_ease],
            "served": shapes[(top_neighbours, scaled)],
        },
    )
    for name, result in test.items():
        print(f"test {name:<12} {result}")
    print(f"selected on validation: {winner}")

    # Re-fit on everything for serving.
    x = like_matrix(data, n_users, n_items)
    weights = served_table(fit(x), top_neighbours, scaled)
    largest = float(weights.max())

    neighbours = {}
    for i, movie in enumerate(keep):
        order = np.argsort(-weights[i])[:top_neighbours]
        row = [(to_tmdb[keep[j]], float(weights[i, j])) for j in order if weights[i, j] > 0]
        if not row:
            continue
        # Stored as integers from 1 to 1000 to keep the file small.
        flat = []
        for tmdb_id, w in row:
            flat += [tmdb_id, max(1, round(1000 * w / largest))]
        neighbours[str(to_tmdb[movie])] = flat

    OUT_MODEL.parent.mkdir(parents=True, exist_ok=True)
    OUT_MODEL.write_text(
        json.dumps(
            {"model": winner, "source": "MovieLens ml-latest-small", "scale": 1000, "movies": neighbours},
            separators=(",", ":"),
        )
    )
    OUT_METRICS.write_text(
        json.dumps(
            {
                "selected": winner,
                "served_shape": {"neighbours": top_neighbours, "scaled_per_film": scaled},
                "movies_covered": len(neighbours),
                "test": test,
                "protocol": "temporal 80/10/10 split; models and served shape tuned on validation, reported on test. 'served' is the table the website loads; the website also blends TMDb suggestions, which are not measured here.",
            },
            indent=2,
        )
        + "\n"
    )
    print(f"{len(neighbours)} movies -> {OUT_MODEL} ({OUT_MODEL.stat().st_size / 1024:.0f} KB)")


if __name__ == "__main__":
    main()
