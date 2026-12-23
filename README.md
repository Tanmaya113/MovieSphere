# MovieSphere

Find what to watch next. Browse films and shows, keep a watchlist, give one of four plain verdicts, and get picks that tell you why they were chosen.

| Verdict | Meaning |
|---|---|
| Trash | Waste of time |
| Mehhh | Could be better |
| Viewable | Worth watching |
| Masterpiece | Absolutely brilliant |

## Try it in one minute

You need Node.js 20.19 or newer and a free [TMDb API key](https://www.themoviedb.org/settings/api).

```bash
npm run setup
cp backend/.env.example backend/.env   # then add your TMDB_API_KEY
npm run demo
```

Open http://localhost:5055. The demo fills a throwaway in-memory database with sample members, verdicts and reviews. The console prints a member login and an admin login. The first run downloads MongoDB, which takes a while.

## Run it with your own database

1. In `backend/.env`, set `MONGODB_URI` (local MongoDB or Atlas) and a random `JWT_SECRET`.
2. Run `npm run dev` and open http://localhost:5000.
3. To make yourself an admin, set `role` to `"admin"` on your user in the `users` collection.

Without email settings, password reset links are printed in the server console during development.

## What it does

- **Discover:** trending, in cinemas, top rated and upcoming, plus browsing by genre, score, decade, language and length. Filters live in the URL, so any view can be shared.
- **Search:** suggestions as you type for titles and people. Press `/` to jump to the search box.
- **Title pages:** trailer, cast, seasons, where to watch in your country, member verdicts and reviews.
- **Watchlist:** want to watch, watching and watched, with "Pick for me" when you can't decide.
- **Picks:** recommendations based on your verdicts, each with the title that led to it.
- **Profile:** your verdicts, favourite genres and decades.
- **Admin:** activity, top titles, and tools to manage members, reviews and verdicts.

Dark and light themes, keyboard navigation and phone layouts are built in.

## How it is built

| Part | Technology |
|---|---|
| Server | Node.js, Express 4 |
| Database | MongoDB with Mongoose |
| Frontend | HTML, CSS and JavaScript modules, no build step |
| Recommender | Python offline, served as JSON |
| Tests | node:test, Supertest, in-memory MongoDB |

```
backend/
  app.js            Express app: security headers, rate limits, routes
  server.js         Starts the app and connects to MongoDB
  routes/           One file per part of the API
  utils/tmdb.js     TMDb client with caching; the key never reaches the browser
  utils/recommendations.js
  data/             Similar-film table made by the recommender
  scripts/demo.js
  test/
public/
  js/lib/           Shared: API client, escaping templates, session, header, cards
  js/pages/         One module per page
  css/styles.css
ML/
  build_recommender.py
```

### Recommendations

`ML/build_recommender.py` learns which films are liked by the same people from the MovieLens small dataset (an EASE model) and writes the closest matches for 2,803 films to `backend/data/similar-movies.json`. The server blends those with TMDb's own suggestions, which also cover shows and newer films.

Results on held-out ratings, compared with recommending the most popular films:

| | Popular films | MovieSphere model |
|---|---|---|
| Existing users, hit rate at 10 | 0.40 | 0.56 |
| New users after 5 likes, NDCG at 10 | 0.56 | 0.69 |

The test groups are small (25 existing and 46 new users), so treat these as a direction, not a precise score. Full numbers are in `ML/artifacts/item_model_metrics.json`.

To rebuild:

```bash
pip install -r ML/requirements.txt
python ML/build_recommender.py
```

### Security

Passwords are hashed with bcrypt and sessions use HTTP-only cookies that are cancelled when a password changes. All user text is escaped, a strict content security policy blocks inline scripts, input is validated on the server, and login routes are rate limited.

## Tests

```bash
npm test
```

## Credits

Film data and images from [TMDb](https://www.themoviedb.org). Streaming availability from JustWatch. This product uses the TMDb API but is not endorsed or certified by TMDb. Ratings for the recommender come from [MovieLens](https://grouplens.org/datasets/movielens/).
