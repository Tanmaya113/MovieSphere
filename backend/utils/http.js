/** Error with an HTTP status whose message is safe to show to the user. */
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
    this.expose = true;
  }
}

/** Lets async route handlers throw; errors go to the global error handler. */
const wrap = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next);

const MEDIA_TYPES = ['movie', 'tv'];

function mediaType(value) {
  if (!MEDIA_TYPES.includes(value)) throw new HttpError(400, 'Content type must be "movie" or "tv"');
  return value;
}

function contentId(value) {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id <= 0) throw new HttpError(400, 'Invalid content id');
  return id;
}

/**
 * Requires a real string. Rejecting objects here is what stops NoSQL operator
 * injection such as { "email": { "$ne": null } }.
 */
function text(value, label, { min = 1, max = 500, trim = true } = {}) {
  if (typeof value !== 'string') throw new HttpError(400, `${label} is required`);
  const result = trim ? value.trim() : value;
  if (result.length < min) {
    throw new HttpError(400, min === 1 ? `${label} is required` : `${label} must be at least ${min} characters`);
  }
  if (result.length > max) throw new HttpError(400, `${label} must be at most ${max} characters`);
  return result;
}

function objectId(value, label = 'id') {
  if (typeof value !== 'string' || !/^[0-9a-f]{24}$/i.test(value)) {
    throw new HttpError(400, `Invalid ${label}`);
  }
  return value;
}

function pageNumber(value, max = 500) {
  const page = parseInt(value, 10);
  return Number.isFinite(page) ? Math.min(Math.max(page, 1), max) : 1;
}

/** Builds a case-insensitive "contains" regex that treats input literally. */
const containsRegex = (value) =>
  new RegExp(String(value).slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

/** Looks up a user-supplied key, ignoring inherited ones like "constructor". */
const choose = (options, key) => (Object.hasOwn(options, String(key)) ? options[key] : undefined);

module.exports = { choose, HttpError, wrap, mediaType, contentId, text, objectId, pageNumber, containsRegex };
