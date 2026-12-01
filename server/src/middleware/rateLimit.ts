import rateLimit from 'express-rate-limit';

const make = (windowMs: number, limit: number, message: string) =>
  rateLimit({ windowMs, limit, standardHeaders: true, legacyHeaders: false, message: { error: message } });

export const globalLimiter = make(15 * 60 * 1000, 600, 'Too many requests, please slow down.');
export const authLimiter = make(15 * 60 * 1000, 30, 'Too many login attempts, try again later.');
export const aiLimiter = make(60 * 1000, 30, 'Too many AI requests, wait a minute.');
