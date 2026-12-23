/**
 * All environment access lives here, so a missing or unsafe setting is caught
 * at startup instead of surfacing as a confusing error mid-request.
 */
const path = require('path');

require('dotenv').config({ path: path.join(__dirname, '../.env'), quiet: true });

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  // Render provides RENDER_EXTERNAL_URL, the site's public address
  frontendUrl: process.env.FRONTEND_URL || process.env.RENDER_EXTERNAL_URL || `http://localhost:${Number(process.env.PORT) || 5000}`,
  mongoUri: process.env.MONGODB_URI,
  // Shown on the policy pages for privacy questions and grievances
  contactEmail: process.env.CONTACT_EMAIL || null,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpire: process.env.JWT_EXPIRE || '7d',
  tmdb: {
    apiKey: process.env.TMDB_API_KEY,
    accessToken: process.env.TMDB_ACCESS_TOKEN,
    baseUrl: process.env.TMDB_BASE_URL
  },
  email: {
    // Brevo sends over HTTPS; free hosts such as Render block normal mail ports
    brevoKey: process.env.BREVO_API_KEY,
    from: process.env.EMAIL_FROM || process.env.CONTACT_EMAIL,
    service: process.env.EMAIL_SERVICE,
    user: process.env.EMAIL_USER,
    password: process.env.EMAIL_PASSWORD
  }
};

env.isProduction = env.nodeEnv === 'production';
env.isTest = env.nodeEnv === 'test';

function checkEnv() {
  const problems = [];
  if (!env.jwtSecret) problems.push('JWT_SECRET is not set');
  else if (env.isProduction && env.jwtSecret.length < 32) {
    problems.push('JWT_SECRET must be at least 32 characters in production');
  }
  if (!env.mongoUri) problems.push('MONGODB_URI is not set');
  if (!env.tmdb.apiKey && !env.tmdb.accessToken) {
    problems.push('Set TMDB_API_KEY or TMDB_ACCESS_TOKEN');
  }
  return problems;
}

module.exports = { env, checkEnv };
