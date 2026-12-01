import bcrypt from 'bcryptjs';
import { env } from '../config/env';
import { User } from '../models';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { clearAuthCookie, setAuthCookie } from '../utils/jwt';

// Compared against when the email is unknown, so response time doesn't reveal valid emails.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 12);

const publicUser = (u: any) => ({ id: u.id, name: u.name, email: u.email, role: u.role ?? 'user', profile: u.profile, createdAt: u.createdAt });

export const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;
  if (await User.exists({ email })) throw new AppError(409, 'An account with this email already exists');
  const passwordHash = await bcrypt.hash(password, 12);
  const role = env.ADMIN_EMAIL && env.ADMIN_EMAIL === email ? 'admin' : 'user';
  const user = await User.create({ name, email, passwordHash, role });
  setAuthCookie(res, user.id);
  res.status(201).json({ user: publicUser(user) });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+passwordHash');
  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) throw new AppError(401, 'Invalid email or password');
  if (user.isActive === false) throw new AppError(403, 'This account has been disabled. Contact an administrator.');
  setAuthCookie(res, user.id);
  res.json({ user: publicUser(user) });
});

export const logout = asyncHandler(async (_req, res) => {
  clearAuthCookie(res);
  res.json({ message: 'Logged out' });
});

export const me = asyncHandler(async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) throw new AppError(401, 'Account no longer exists');
  res.json({ user: publicUser(user) });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const { name, targetRole, experienceLevel, skills } = req.body;
  const user = await User.findByIdAndUpdate(
    req.userId,
    { $set: { name, 'profile.targetRole': targetRole, 'profile.experienceLevel': experienceLevel, 'profile.skills': skills } },
    { new: true, runValidators: true },
  );
  if (!user) throw new AppError(401, 'Account no longer exists');
  res.json({ user: publicUser(user) });
});
