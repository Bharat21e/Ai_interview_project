import mongoose from 'mongoose';
import { UsageLog } from '../models';
import { requestContext } from '../utils/requestContext';

/** Fire-and-forget: usage tracking must never break or slow a real request. */
export function recordUsage(entry: { task: string; provider: string; success: boolean; durationMs: number }): void {
  if (mongoose.connection.readyState !== 1) return; // no DB connection (e.g. unit tests)
  const userId = requestContext.getStore()?.userId;
  UsageLog.create({ ...entry, userId }).catch(() => undefined);
}
