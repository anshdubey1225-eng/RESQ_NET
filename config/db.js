const mongoose = require('mongoose');

/**
 * Connects to MongoDB Atlas using Mongoose and the MONGODB_URI environment variable.
 */
async function connectDB() {
  const uri = process.env.MONGODB_URI;
  if (!uri || uri.indexOf('<username>') !== -1) {
    throw new Error(
      'MONGODB_URI is not configured in .env. Please paste your MongoDB Atlas connection string.'
    );
  }

  mongoose.set('strictQuery', true);
  await mongoose.connect(uri);
  console.log('Connected to MongoDB Atlas successfully.');
}

module.exports = connectDB;
