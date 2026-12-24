/**
 * TMDb client: the only place that talks to The Movie Database.
 *
 * - The API key stays on the server.
 * - Some ISPs block api.themoviedb.org. TMDb also answers on api.tmdb.org, so
 *   the client switches host when one is unreachable and remembers what worked.
 * - Responses are cached, identical in-flight requests are shared, and an
 *   expired copy is served if TMDb is down.
 */
const zlib = require('zlib');
const Cache = require('./cache');
const { env } = require('../config/env');
const { HttpError, choose } = require('./http');

const HOSTS = env.tmdb.baseUrl
  ? [env.tmdb.baseUrl]
  : ['https://api.themoviedb.org/3', 'https://api.tmdb.org/3'];

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const TIMEOUT_MS = 6000;
const REFUSED_RETRY_MS = 400;

// Compressed, because a single title or person can take 250 KB as objects.
const cache = new Cache({ max: 3000 });
const pack = (value) => zlib.deflateSync(JSON.stringify(value), { level: 3 });
const unpack = (bytes) => JSON.parse(zlib.inflateSync(bytes));
const inFlight = new Map();
let preferredHost = 0;
let hostCheck = null;

/**
 * Asks every host at once and keeps the first to answer (any HTTP status means
 * it is reachable), so a blocked host never costs a visitor a full timeout.
 */
function chooseHost() {
  hostCheck = hostCheck || Promise.any(
    HOSTS.map((host, i) =>
      fetch(`${host}/configuration`, { signal: AbortSignal.timeout(TIMEOUT_MS) }).then(() => i)
    )
  ).then((i) => { preferredHost = i; }, () => { hostCheck = null; });
  return hostCheck;
}

function buildCredentials() {
  const list = [];
  if (env.tmdb.accessToken) list.push({ headers: { Authorization: `Bearer ${env.tmdb.accessToken}` } });
  if (env.tmdb.apiKey) list.push({ query: { api_key: env.tmdb.apiKey } });
  return list;
}
const credentials = buildCredentials();
let preferredCredential = 0;

async function request(host, path, params, credential) {
  const query = new URLSearchParams({ ...params, ...credential.query });
  const response = await fetch(`${host}${path}?${query}`, {
    headers: { Accept: 'application/json', ...credential.headers },
    signal: AbortSignal.timeout(TIMEOUT_MS)
  });
  const body = await response.json().catch(() => null);
  return { status: response.status, body };
}

/** Tries each credential in turn: a stale token should not hide a valid key. */
async function requestWithCredentials(host, path, params) {
  let result;
  for (let i = 0; i < credentials.length; i++) {
    const index = (preferredCredential + i) % credentials.length;
    result = await request(host, path, params, credentials[index]);
    if (result.status !== 401) {
      preferredCredential = index;
      return result;
    }
  }
  return result;
}

async function fetchFromTmdb(path, params) {
  if (credentials.length === 0) throw new HttpError(503, 'TMDb is not configured on the server');

  await chooseHost();
  let lastError;
  const start = preferredHost;
  let order = HOSTS.map((_, i) => (start + i) % HOSTS.length);

  // TMDb now and then refuses a valid key for a moment, so a refusal moves on to
  // the next host, and the hosts that refused are asked once more before giving up.
  for (let attempt = 0; attempt < 2 && order.length; attempt++) {
    if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, REFUSED_RETRY_MS));
    const refused = [];
    for (const index of order) {
      try {
        const { status, body } = await requestWithCredentials(HOSTS[index], path, params);
        if (status === 404) throw new HttpError(404, 'Title not found');
        if (status === 401) {
          refused.push(index);
          continue;
        }
        if (status < 200 || status >= 300 || !body) throw new Error(`TMDb responded with ${status}`);
        preferredHost = index;
        return body;
      } catch (error) {
        if (error instanceof HttpError) throw error;
        lastError = error;
      }
    }
    order = refused;
  }

  if (order.length) {
    console.error(`TMDb rejected the configured credentials for ${path}. If this keeps happening, check TMDB_API_KEY.`);
  } else {
    console.error(`TMDb unreachable for ${path}:`, lastError?.cause?.code || lastError?.message);
  }
  throw new HttpError(502, 'The movie database is not responding. Try again in a moment.');
}

async function get(path, params = {}, ttl = 30 * MINUTE, trim = (body) => body) {
  const clean = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
  );
  const key = `${path}?${new URLSearchParams(clean)}`;

  const hit = cache.get(key);
  if (hit?.fresh) return unpack(hit.value);
  if (inFlight.has(key)) return inFlight.get(key);

  const promise = module.exports
    .fetchFromTmdb(path, clean)
    .then((body) => {
      const kept = trim(body);
      cache.set(key, pack(kept), ttl);
      return kept;
    })
    .catch((error) => {
      if (hit && error.status !== 404) return unpack(hit.value);
      throw error;
    })
    .finally(() => inFlight.delete(key));

  inFlight.set(key, promise);
  return promise;
}

/* ---------------------------------------------------------------- shapes -- */

const yearOf = (date) => (date ? Number(date.slice(0, 4)) || null : null);

/** Card-sized shape shared by every list in the app. */
function toCard(item, fallbackType) {
  const type = item.media_type || fallbackType;
  const date = item.release_date || item.first_air_date || null;
  return {
    id: item.id,
    contentType: type,
    title: item.title || item.name || 'Untitled',
    releaseDate: date,
    year: yearOf(date),
    posterPath: item.poster_path || null,
    backdropPath: item.backdrop_path || null,
    overview: item.overview || '',
    voteAverage: item.vote_average || 0,
    voteCount: item.vote_count || 0,
    language: item.original_language || null,
    genreIds: item.genre_ids || (item.genres || []).map((g) => g.id)
  };
}

const toCards = (items, type) =>
  (items || [])
    .filter((i) => ['movie', 'tv'].includes(i.media_type || type))
    .map((i) => toCard(i, type));

const toPage = (data, type) => ({
  results: toCards(data.results, type),
  page: data.page,
  totalPages: Math.min(data.total_pages || 1, 500),
  totalResults: data.total_results || 0
});

function pickTrailer(videos) {
  const score = (v) => (v.type === 'Trailer' ? 4 : 0) + (v.official ? 2 : 0) + (v.iso_639_1 === 'en' ? 1 : 0);
  const best = (videos?.results || [])
    .filter((v) => v.site === 'YouTube' && ['Trailer', 'Teaser'].includes(v.type))
    .sort((a, b) => score(b) - score(a) || new Date(b.published_at) - new Date(a.published_at))[0];
  return best ? { key: best.key, name: best.name } : null;
}

function certification(data, type, region) {
  if (type === 'movie') {
    const find = (code) =>
      data.release_dates?.results
        ?.find((r) => r.iso_3166_1 === code)
        ?.release_dates.find((d) => d.certification)?.certification;
    return find(region) || find('US') || null;
  }
  const find = (code) => data.content_ratings?.results?.find((r) => r.iso_3166_1 === code)?.rating;
  return find(region) || find('US') || null;
}

function toProviders(data, region) {
  const entry = data['watch/providers']?.results?.[region];
  if (!entry) return null;
  const list = (items) =>
    (items || [])
      .sort((a, b) => a.display_priority - b.display_priority)
      .map((p) => ({ id: p.provider_id, name: p.provider_name, logoPath: p.logo_path }));
  return {
    region,
    link: entry.link,
    stream: list([...(entry.flatrate || []), ...(entry.free || []), ...(entry.ads || [])]).filter(
      (p, i, all) => all.findIndex((q) => q.id === p.id) === i
    ),
    rent: list(entry.rent),
    buy: list(entry.buy)
  };
}

function toDetails(data, type, region) {
  const crew = data.credits?.crew || [];
  const people = (jobs) =>
    crew
      .filter((c) => jobs.includes(c.job))
      .filter((c, i, all) => all.findIndex((d) => d.id === c.id) === i)
      .slice(0, 3)
      .map((c) => ({ id: c.id, name: c.name }));

  return {
    ...toCard(data, type),
    tagline: data.tagline || '',
    genres: data.genres || [],
    runtime: type === 'movie' ? data.runtime || null : data.episode_run_time?.[0] || null,
    status: data.status || null,
    certification: certification(data, type, region),
    originalLanguage: data.original_language,
    imdbId: data.external_ids?.imdb_id || data.imdb_id || null,
    homepage: /^https?:\/\//.test(data.homepage || '') ? data.homepage : null,
    budget: data.budget || null,
    revenue: data.revenue || null,
    studios: (data.production_companies || []).slice(0, 2).map((c) => c.name),
    directors: people(['Director']),
    writers: people(['Screenplay', 'Writer', 'Story']),
    creators: (data.created_by || []).map((c) => ({ id: c.id, name: c.name })),
    networks: (data.networks || []).slice(0, 2).map((n) => n.name),
    numberOfSeasons: data.number_of_seasons || null,
    numberOfEpisodes: data.number_of_episodes || null,
    seasons: (data.seasons || [])
      .filter((s) => s.season_number > 0)
      .map((s) => ({
        number: s.season_number,
        name: s.name,
        episodes: s.episode_count,
        year: yearOf(s.air_date),
        posterPath: s.poster_path
      })),
    trailer: pickTrailer(data.videos),
    providers: toProviders(data, region),
    cast: (data.credits?.cast || []).slice(0, 18).map((c) => ({
      id: c.id,
      name: c.name,
      character: c.character,
      profilePath: c.profile_path
    })),
    recommendations: toCards(data.recommendations?.results, type),
    similar: toCards(data.similar?.results, type)
  };
}

/* --------------------------------------------------------------- queries -- */

const APPEND = 'credits,videos,recommendations,similar,watch/providers,external_ids';

const CREW = ['Director', 'Screenplay', 'Writer', 'Story'];
const UNUSED = ['images', 'production_countries', 'spoken_languages', 'last_episode_to_air', 'next_episode_to_air', 'belongs_to_collection'];

/** Keeps only the parts of a title response that the site reads. */
function trimTitle(data) {
  const slim = { ...data };
  for (const field of UNUSED) delete slim[field];
  const best = pickTrailer(data.videos);
  slim.videos = { results: (data.videos?.results || []).filter((v) => v.key === best?.key).slice(0, 1) };
  slim.credits = {
    cast: (data.credits?.cast || []).slice(0, 18).map(({ id, name, character, profile_path }) => ({ id, name, character, profile_path })),
    crew: (data.credits?.crew || []).filter((c) => CREW.includes(c.job)).map(({ id, name, job }) => ({ id, name, job }))
  };
  if (data.release_dates) {
    slim.release_dates = {
      results: (data.release_dates.results || []).map((r) => ({
        iso_3166_1: r.iso_3166_1,
        release_dates: r.release_dates.filter((d) => d.certification).slice(0, 1).map((d) => ({ certification: d.certification }))
      })).filter((r) => r.release_dates.length)
    };
  }
  return slim;
}

const rawDetails = (type, id) =>
  get(
    `/${type}/${id}`,
    { append_to_response: `${APPEND},${type === 'movie' ? 'release_dates' : 'content_ratings'}` },
    12 * HOUR,
    trimTitle
  );

async function details(type, id, region = 'US') {
  return toDetails(await rawDetails(type, id), type, region);
}

/** Card data for one title, reusing the cached details response. */
async function card(type, id) {
  return toCard(await rawDetails(type, id), type);
}

/** A title's card together with TMDb's suggestions for it. */
async function related(type, id) {
  const raw = await rawDetails(type, id);
  return { card: toCard(raw, type), recommendations: toCards(raw.recommendations?.results, type) };
}

/** Loads many cards with limited concurrency; titles that fail are dropped. */
async function cards(items, concurrency = 8) {
  const out = new Array(items.length).fill(null);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await card(items[i].contentType, items[i].contentId).catch(() => null);
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
  return out;
}

const trending = async (type, window) => toPage(await get(`/trending/${type}/${window}`), type);
const list = async (type, name, page) => toPage(await get(`/${type}/${name}`, { page }), type);
const genres = async (type) => (await get(`/genre/${type}/list`, {}, 7 * 24 * HOUR)).genres;

const SORTS = {
  popular: () => 'popularity.desc',
  rating: () => 'vote_average.desc',
  newest: (type) => (type === 'movie' ? 'primary_release_date.desc' : 'first_air_date.desc'),
  oldest: (type) => (type === 'movie' ? 'primary_release_date.asc' : 'first_air_date.asc')
};

async function discover(type, f = {}) {
  const date = type === 'movie' ? 'primary_release_date' : 'first_air_date';
  const today = new Date().toISOString().slice(0, 10);
  const sort = choose(SORTS, f.sort) ? f.sort : 'popular';
  // Averages and date sorts are dominated by titles nobody voted on unless a
  // minimum number of votes is required.
  const minVotes = f.minVotes ? f.minVotes : sort === 'rating' ? 300 : sort === 'popular' ? (f.minRating ? 50 : undefined) : 20;
  const params = {
    page: f.page,
    sort_by: SORTS[sort](type),
    include_adult: 'false',
    with_genres: f.genres,
    with_original_language: f.language,
    with_origin_country: f.country,
    'vote_average.gte': f.minRating,
    'vote_count.gte': minVotes,
    'with_runtime.lte': f.maxRuntime,
    'with_runtime.gte': f.maxRuntime ? 1 : undefined,
    [`${date}.gte`]: f.yearFrom ? `${f.yearFrom}-01-01` : undefined,
    [`${date}.lte`]: f.yearTo ? `${f.yearTo}-12-31` : sort === 'newest' ? today : undefined
  };
  return toPage(await get(`/discover/${type}`, params), type);
}

async function search(query, type = 'multi', page = 1) {
  const data = await get(`/search/${type}`, { query, page, include_adult: 'false' }, 10 * MINUTE);
  const result = type === 'person' ? { ...toPage({ ...data, results: [] }) } : toPage(data, type === 'multi' ? undefined : type);
  result.people = (data.results || [])
    .filter((r) => type === 'person' || r.media_type === 'person')
    .map((p) => ({
      id: p.id,
      name: p.name,
      profilePath: p.profile_path,
      department: p.known_for_department,
      knownFor: (p.known_for || []).map((k) => k.title || k.name).filter(Boolean).slice(0, 3)
    }));
  return result;
}

async function person(id) {
  const data = await get(`/person/${id}`, { append_to_response: 'combined_credits,external_ids' }, 24 * HOUR);
  const acting = data.known_for_department === 'Acting';
  const credits = acting ? data.combined_credits?.cast : data.combined_credits?.crew;
  const unique = new Map();
  for (const credit of credits || []) {
    // Talk shows and award ceremonies would otherwise crowd out real roles.
    if (credit.genre_ids?.some((g) => [10767, 10763].includes(g))) continue;
    const key = `${credit.media_type}_${credit.id}`;
    const role = acting ? credit.character : credit.job;
    if (!unique.has(key)) unique.set(key, { ...toCard(credit), role });
  }
  const all = [...unique.values()];
  return {
    id: data.id,
    name: data.name,
    biography: data.biography,
    birthday: data.birthday,
    deathday: data.deathday,
    birthplace: data.place_of_birth,
    department: data.known_for_department,
    profilePath: data.profile_path,
    imdbId: data.external_ids?.imdb_id || null,
    knownFor: [...all].sort((a, b) => b.voteCount - a.voteCount).slice(0, 12),
    credits: all
      .filter((c) => c.year)
      .sort((a, b) => b.releaseDate.localeCompare(a.releaseDate))
      .map(({ id: cid, contentType, title, year, role, voteAverage, voteCount }) => ({
        id: cid, contentType, title, year, role, voteAverage, voteCount
      }))
  };
}

module.exports = {
  fetchFromTmdb, // replaced by tests, so nothing there needs the network
  details,
  related,
  card,
  cards,
  trending,
  list,
  genres,
  discover,
  search,
  person,
  clearCache: () => cache.clear()
};
