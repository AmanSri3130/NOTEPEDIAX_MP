import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';

const backendEnvPath = fileURLToPath(new URL('../.env', import.meta.url));
let connectionPromise = null;

export const loadBackendEnv = () => {
  if (existsSync(backendEnvPath)) {
    dotenv.config({ path: backendEnvPath });
  }
  dotenv.config();
};

export const getMongoUri = () =>
  process.env.MONGO_URI?.trim() ||
  process.env.MONGODB_URI?.trim() ||
  process.env.MONGO_URL?.trim() ||
  '';

export const connectDB = async () => {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (connectionPromise) {
    return connectionPromise;
  }

  loadBackendEnv();
  const mongoUri = getMongoUri();

  if (!mongoUri) {
    const error = new Error(
      'MongoDB URL is not configured or connected. Set MONGO_URI (or MONGODB_URI) in backend environment variables.'
    );
    error.statusCode = 503;
    console.error(`❌ MongoDB Connection Error: ${error.message}`);
    throw error;
  }

  try {
    connectionPromise = mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 10000,
    });
    const conn = await connectionPromise;
    console.log(`⚡ MongoDB Connected: ${conn.connection.host}`);
    return conn.connection;
  } catch (error) {
    connectionPromise = null;
    if (!error.statusCode) {
      error.statusCode = 503;
    }
    console.error(`❌ MongoDB Connection Error: ${error.message}`);
    throw error;
  }
};

export default connectDB;
