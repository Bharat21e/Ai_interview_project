import { NextFunction, Request, Response } from 'express';
import { User } from '../models';
import { AppError } from '../utils/AppError';
import { COOKIE_NAME, verifyToken } from '../utils/jwt';
import { requestContext } from '../utils/requestContext';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      userId?: string;
      userRole?: 'user' | 'admin';
    }
  }
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) return next(new AppError(401, 'Not authenticated'));

  let sub: string;
  try {
    sub = verifyToken(token).sub;
  } catch {
    return next(new AppError(401, 'Session expired. Please log in again.'));
  }

  try {
    // Re-check the database each time so disabled accounts and role changes take effect immediately.
    const user = await User.findById(sub).select('role isActive').lean();
    if (!user || user.isActive === false) return next(new AppError(401, 'Account is disabled or no longer exists'));
    req.userId = sub;
    req.userRole = (user.role as 'user' | 'admin') ?? 'user';
    requestContext.enterWith({ userId: sub });
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction) {
  if (req.userRole !== 'admin') return next(new AppError(403, 'Admin access required'));
  next();
}
