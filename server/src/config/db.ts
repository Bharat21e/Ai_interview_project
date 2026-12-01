import mongoose from 'mongoose';
import { env } from './env';
import { log } from '../utils/logger';

export async function connectDB(): Promise<void> {
  mongoose.set('strictQuery', true);
  mongoose.connection.on('disconnected', () => log('warn', 'MongoDB disconnected'));
  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  // Log host + db name only. Never log the full URI (it contains the password).
  log('info', 'MongoDB connected', { host: mongoose.connection.host, db: mongoose.connection.name });
}

export async function disconnectDB(): Promise<void> {
  await mongoose.disconnect();
}
