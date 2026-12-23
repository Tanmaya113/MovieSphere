const mongoose = require('mongoose');

// Fail queries immediately while disconnected; without this every request
// hangs for ten seconds before reporting that the database is down.
mongoose.set('bufferCommands', false);

/**
 * Connect to MongoDB. Resolves to false instead of throwing, because browsing
 * and search work without a database.
 */
async function connectDatabase(uri) {
  mongoose.connection.on('error', (err) => console.error('MongoDB error:', err.message));
  mongoose.connection.on('disconnected', () => console.warn('MongoDB disconnected'));

  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
    console.log(`MongoDB connected (${mongoose.connection.name})`);
    return true;
  } catch (error) {
    console.error('Could not connect to MongoDB:', error.message);
    console.error('Browsing still works. Accounts, watchlists and reviews are unavailable.');
    return false;
  }
}

const isDatabaseReady = () => mongoose.connection.readyState === 1;

module.exports = { connectDatabase, isDatabaseReady };
