import { CookieOptions, Response } from 'express';
import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';

export const COOKIE_NAME = 'token';

export function signToken(userId: string): string {
  return jwt.sign({}, env.JWT_SECRET, { subject: userId, expiresIn: env.JWT_EXPIRES_IN } as SignOptions);
}

export function verifyToken(token: string): { sub: string } {
  const payload = jwt.verify(token, env.JWT_SECRET);
  if (typeof payload === 'string' || !payload.sub) throw new Error('Bad token');
  return { sub: payload.sub };
}

// httpOnly: JS in the browser cannot read it (protects against XSS token theft)
// secure: HTTPS only in production. sameSite=lax: blocks most CSRF.
export const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/',
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

export const setAuthCookie = (res: Response, userId: string) =>
  res.cookie(COOKIE_NAME, signToken(userId), cookieOptions);

export const clearAuthCookie = (res: Response) =>
  res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: undefined });
