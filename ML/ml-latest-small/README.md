# 🎬 MovieSphere — Neural Collaborative Filtering (NCF) Recommender

> A deep learning–based movie recommendation model built with PyTorch, trained on the MovieLens ml-latest-small dataset.

🌐 **Live Site:** [moviesphere-5o8k.onrender.com](https://moviesphere-5o8k.onrender.com)

---

## 📖 Overview

This module implements a **Neural Collaborative Filtering (NCF)** model to predict user–movie ratings and generate personalized movie recommendations. NCF goes beyond traditional matrix factorization by learning non-linear user–item interactions through a Multi-Layer Perceptron (MLP).

The model is part of the larger [MovieSphere](../../README.md) project — a full-stack movie discovery and recommendation web application.

---

## 📂 Dataset

**Source:** [MovieLens ml-latest-small](https://grouplens.org/datasets/movielens/) by GroupLens Research

| File | Description |
|---|---|
| `ratings.csv` | 100,836 ratings from 610 users across 9,724 movies |
| `movies.csv` | Movie titles and genres |
| `links.csv` | Mapping between MovieLens IDs ↔ IMDb / TMDB IDs |
| `tags.csv` | User-generated tags for movies |

**Dataset Statistics:**

| Metric | Value |
|---|---|
| Total Ratings | 100,836 |
| Unique Users | 610 |
| Unique Movies | 9,724 |
| Rating Scale | 0.5 – 5.0 (half-star increments) |
| Train / Test Split | 80% / 20% |

---

## 🧠 Model Architecture

The NCF model uses separate **embedding layers** for users and movies, then concatenates them and passes them through an **MLP** to predict a rating.

```
User ID  ──► User Embedding (32-dim)  ─┐
                                        ├──► [Concat 64-dim] ──► MLP ──► Rating
Movie ID ──► Movie Embedding (32-dim) ─┘
```

**MLP Layers:**

```
Linear(64 → 64) → ReLU
Linear(64 → 32) → ReLU
Linear(32 →  1) → Predicted Rating
```

| Hyperparameter | Value |
|---|---|
| Embedding Dimension | 32 |
| Batch Size | 256 |
| Optimizer | Adam (lr = 0.001) |
| Loss Function | MSE Loss |
| Epochs | 5 |

---

## 📊 Results

| Metric | Value |
|---|---|
| **RMSE** | 0.9233 |
| **MAE** | 0.7138 |

> An RMSE of ~0.92 on a 0.5–5.0 star scale means predictions are typically within ~1 star of the true rating — solid performance for a lightweight model trained in just 5 epochs.

---

## 🛠️ Setup & Usage

### Prerequisites

```bash
pip install torch pandas scikit-learn numpy
```

### Run the Notebook

1. Clone the repository and navigate to the ML directory:
   ```bash
   git clone https://github.com/Tanmaya113/MovieSphere.git
   cd MovieSphere/ML/ml-latest-small
   ```

2. Open the notebook:
   ```bash
   jupyter notebook model.ipynb
   ```

3. Run all cells in order — the notebook will:
   - Load and preprocess the dataset
   - Encode user and movie IDs
   - Split into train/test sets
   - Build and train the NCF model
   - Evaluate on RMSE and MAE

---

## 🔗 Integration with MovieSphere

The model is designed to complement the existing TMDB-based recommendation engine in `backend/utils/recommendations.js`.

The **`links.csv`** file provides the bridge between MovieLens movie IDs and TMDB movie IDs, enabling integration with the live website.

**Planned integration path:**

```
NCF Model (Python) → Flask/FastAPI microservice → Node.js backend → MovieSphere frontend
```

See [Compatibility Notes](#-compatibility-notes) below for full details.

---

## ⚠️ Compatibility Notes

| Concern | Detail |
|---|---|
| **ID Space** | MovieLens IDs ≠ TMDB IDs. Use `links.csv` (`tmdbId` column) to map predictions back to TMDB. |
| **Cold Start** | New users with no rating history cannot be served by this model. Use TMDB-based fallback. |
| **Language Bridge** | Backend is Node.js; model is PyTorch. Deploy as a Python microservice (Flask/FastAPI) and call via HTTP. |
| **Model Persistence** | Add `torch.save(model.state_dict(), 'ncf_model.pt')` after training to persist the model. |

---

## 🚀 Future Improvements

- [ ] Save trained model weights with `torch.save()`
- [ ] Add more training epochs and learning rate scheduling
- [ ] Implement implicit feedback (watch history, not just ratings)
- [ ] Build a Flask/FastAPI serving layer
- [ ] Handle cold-start users with content-based fallback
- [ ] Map MovieLens predictions to TMDB IDs via `links.csv`

---

## 📄 License

The MovieLens dataset is provided by [GroupLens Research](https://grouplens.org/) for non-commercial use. See the `README.txt` in this directory for full dataset license terms.

---

## 🙏 Credits

- **Dataset:** F. Maxwell Harper and Joseph A. Konstan. 2015. *The MovieLens Datasets: History and Context.*
- **NCF Paper:** He et al., 2017. *Neural Collaborative Filtering.* WWW '17.
