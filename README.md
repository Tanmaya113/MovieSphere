# MovieSphere

Find what to watch next. Browse films and shows, keep a watchlist, give one of four plain verdicts, and get picks that tell you why they were chosen.

**Live site:** https://moviesphere-5o8k.onrender.com (free hosting, so the first load can take up to a minute)

![Home page with a trending film](docs/home.jpg)

| Picks with reasons | Title page |
|---|---|
| ![Picks that say why they were chosen](docs/picks.jpg) | ![Verdicts and where to watch](docs/title.jpg) |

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

Without email settings, password reset links are printed in the server console during development. To send them for real, create a free [Brevo](https://www.brevo.com) account, verify a sender, and set `BREVO_API_KEY` and `EMAIL_FROM`.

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

Picks combine three sources:

1. **A model of shared taste.** `ML/build_recommender.py` learns which films are liked by the same people from the MovieLens small dataset (an EASE model) and writes the 80 closest matches for each of 2,803 films to `backend/data/similar-movies.json`. MovieLens stops at 2018 and is mostly English-language.
2. **TMDb's own suggestions** for the same titles, which add shows and newer films.
3. **TMDb searches in the languages and genres you like.** These cover Hindi, Telugu, Korean and other films the model has never seen.

`backend/utils/recommendations.js` then ranks everything by how alike the titles are, your languages and genres, your dislikes and the film's score. If you only like family films, it keeps other films away. "Not interested" removes a pick for good.

The model on its own, on held-out ratings, compared with recommending the most popular films:

| | Popular films | MovieSphere model |
|---|---|---|
| Existing users, catalogue recall at 10 | 0.09 | 0.15 |
| Existing users, NDCG at 10 | 0.23 | 0.30 |
| Existing users, hit rate at 10 | 0.40 | 0.52 |
| New users after 5 likes, catalogue recall at 10 | 0.25 | 0.32 |
| New users after 5 likes, NDCG at 10 | 0.56 | 0.61 |
| New users after 5 likes, hit rate at 10 | 0.80 | 0.74 |

Catalogue recall is the closest to real use: how many of a person's later favourites appear in a top 10 chosen from the whole catalogue. Hit rate and NDCG are easier tests that rank one later favourite against 99 random films. For new users the model beats popularity on recall and NDCG but not on hit rate.

The test groups are small (25 existing and 46 new users), so treat these as a direction, not a precise score. They measure the exact table the site loads, but not the TMDb sources or the final ranking, because MovieLens has no data for those. `npm run check:picks --prefix backend` prints live picks for nine different tastes so the final ranking can be judged by eye. Full numbers are in `ML/artifacts/item_model_metrics.json`.

To rebuild:

```bash
pip install -r ML/requirements.txt
python ML/build_recommender.py
```

### Security

Passwords are hashed with bcrypt and sessions use HTTP-only cookies that stop working on logout or a password change. Changing the email needs the password. All user text is escaped, a strict content security policy blocks inline scripts, input is validated on the server, and login routes are rate limited.

### Privacy

The site has a privacy notice in English and Hindi, a page on data rights and terms of use, written for India’s Digital Personal Data Protection Act, 2023. Sign-up records consent and an 18+ confirmation, existing members are asked to agree, and anyone can download or delete their data from their profile.

Set `CONTACT_EMAIL` in `backend/.env` before going live; the policy pages show it for data requests and grievances. When the notice changes, update its date and `backend/config/policy.js` together.

## Tests

```bash
npm test
```

## Credits

Film data and images from [TMDb](https://www.themoviedb.org). Streaming availability from JustWatch. This product uses the TMDb API but is not endorsed or certified by TMDb. Ratings for the recommender come from [MovieLens](https://grouplens.org/datasets/movielens/).
