const mongoose = require('mongoose');
const { env, checkEnv } = require('./config/env');
const { connectDatabase } = require('./config/database');

const problems = checkEnv();
if (problems.length) {
  console.error('Fix backend/.env before starting:\n' + problems.map((p) => `  - ${p}`).join('\n'));
  process.exit(1);
}

if (!env.contactEmail) {
  console.warn('CONTACT_EMAIL is not set: the privacy pages have no address for questions and grievances, which the DPDP Act requires.');
}

connectDatabase(env.mongoUri);

const server = require('./app')().listen(env.port, () => {
  console.log(`MovieSphere is running at http://localhost:${env.port} (${env.nodeEnv})`);
});

function shutdown() {
  server.close(async () => {
    await mongoose.connection.close();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 5000).unref();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
