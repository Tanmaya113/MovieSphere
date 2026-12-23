const express = require('express');
const tmdb = require('../utils/tmdb');
const { HttpError, wrap, mediaType, contentId, text, pageNumber } = require('../utils/http');

const router = express.Router();

const LISTS = {
  movie: ['popular', 'top_rated', 'now_playing', 'upcoming'],
  tv: ['popular', 'top_rated', 'on_the_air', 'airing_today']
};

const region = (value) => (/^[A-Z]{2}$/.test(value || '') ? value : 'US');
const number = (value, min, max) => {
  const n = Number(value);
  return value !== undefined && value !== '' && Number.isFinite(n) && n >= min && n <= max ? n : undefined;
};

// Browser caching for public catalogue data
router.use((req, res, next) => {
  res.set('Cache-Control', 'public, max-age=300');
  next();
});

router.get('/trending/:type/:window', wrap(async (req, res) => {
  const { type, window } = req.params;
  if (!['all', 'movie', 'tv'].includes(type) || !['day', 'week'].includes(window)) {
    throw new HttpError(400, 'Unknown trending list');
  }
  res.json({ success: true, ...(await tmdb.trending(type, window)) });
}));

router.get('/list/:type/:name', wrap(async (req, res) => {
  const type = mediaType(req.params.type);
  if (!LISTS[type].includes(req.params.name)) throw new HttpError(400, 'Unknown list');
  res.json({ success: true, ...(await tmdb.list(type, req.params.name, pageNumber(req.query.page))) });
}));

router.get('/genres/:type', wrap(async (req, res) => {
  res.json({ success: true, genres: await tmdb.genres(mediaType(req.params.type)) });
}));

router.get('/discover/:type', wrap(async (req, res) => {
  const q = req.query;
  const filters = {
    page: pageNumber(q.page),
    sort: q.sort,
    genres: /^\d+([,|]\d+)*$/.test(q.genres || '') ? q.genres : undefined,
    language: /^[a-z]{2}$/.test(q.language || '') ? q.language : undefined,
    country: /^[A-Z]{2}$/.test(q.country || '') ? q.country : undefined,
    minRating: number(q.minRating, 0, 10),
    maxRuntime: number(q.maxRuntime, 1, 600),
    yearFrom: number(q.yearFrom, 1870, 2100),
    yearTo: number(q.yearTo, 1870, 2100)
  };
  res.json({ success: true, ...(await tmdb.discover(mediaType(req.params.type), filters)) });
}));

router.get('/search', wrap(async (req, res) => {
  const query = text(req.query.query, 'Search text', { max: 200 });
  const type = ['multi', 'movie', 'tv', 'person'].includes(req.query.type) ? req.query.type : 'multi';
  res.json({ success: true, ...(await tmdb.search(query, type, pageNumber(req.query.page))) });
}));

router.get('/person/:id', wrap(async (req, res) => {
  res.json({ success: true, person: await tmdb.person(contentId(req.params.id)) });
}));

router.get('/title/:type/:id', wrap(async (req, res) => {
  const title = await tmdb.details(mediaType(req.params.type), contentId(req.params.id), region(req.query.region));
  res.json({ success: true, title });
}));

module.exports = router;
