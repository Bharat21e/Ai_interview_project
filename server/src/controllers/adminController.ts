import { Interview, Report, UsageLog, User } from '../models';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const DAY = 24 * 60 * 60 * 1000;

export const stats = asyncHandler(async (_req, res) => {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const [users, admins, newToday, newThisWeek, interviews, completed, avg, aiCalls, aiFailures, aiLast24h, popularRoles] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ role: 'admin' }),
    User.countDocuments({ createdAt: { $gte: startOfToday } }),
    User.countDocuments({ createdAt: { $gte: new Date(Date.now() - 7 * DAY) } }),
    Interview.countDocuments(),
    Interview.countDocuments({ status: 'completed' }),
    Report.aggregate([{ $group: { _id: null, avg: { $avg: '$overallScore' } } }]),
    UsageLog.countDocuments({ provider: { $ne: 'cache' } }),
    UsageLog.countDocuments({ success: false }),
    UsageLog.countDocuments({ createdAt: { $gte: new Date(Date.now() - DAY) }, provider: { $ne: 'cache' } }),
    // Which course/role do people practise most? (case-insensitive grouping)
    Interview.aggregate([
      { $group: { _id: { $toLower: '$role' }, role: { $first: '$role' }, interviews: { $sum: 1 }, users: { $addToSet: '$userId' } } },
      { $project: { _id: 0, role: 1, interviews: 1, users: { $size: '$users' } } },
      { $sort: { interviews: -1 } },
      { $limit: 8 },
    ]),
  ]);
  const cacheHits = await UsageLog.countDocuments({ provider: 'cache' });
  res.json({
    cacheHits, users, admins, newToday, newThisWeek, interviews, completed,
    averageScore: Math.round(avg[0]?.avg ?? 0), aiCalls, aiFailures, aiLast24h, popularRoles,
  });
});

export const listUsers = asyncHandler(async (req, res) => {
  const search = (req.query.search as string | undefined)?.trim();
  const filter = search ? { $or: [{ name: new RegExp(escapeRegex(search), 'i') }, { email: new RegExp(escapeRegex(search), 'i') }] } : {};
  const users = await User.find(filter).sort({ createdAt: -1 }).limit(200).lean();

  // For each user: which roles/courses did they select, how many times, and when last.
  const groups = await Interview.aggregate([
    { $match: { userId: { $in: users.map((u) => u._id) } } },
    { $group: { _id: { u: '$userId', r: { $toLower: '$role' } }, role: { $first: '$role' }, count: { $sum: 1 }, last: { $max: '$createdAt' } } },
  ]);
  const byUser = new Map<string, { role: string; count: number; last: Date }[]>();
  groups.forEach((g) => {
    const key = String(g._id.u);
    byUser.set(key, [...(byUser.get(key) ?? []), { role: g.role, count: g.count, last: g.last }]);
  });

  res.json({
    users: users.map((u) => {
      const practised = (byUser.get(String(u._id)) ?? []).sort((a, b) => +b.last - +a.last);
      return {
        id: String(u._id), name: u.name, email: u.email, role: u.role ?? 'user', isActive: u.isActive !== false,
        createdAt: u.createdAt, // full timestamp: the client shows date AND time
        interviews: practised.reduce((n, p) => n + p.count, 0),
        practised: practised.map((p) => ({ role: p.role, count: p.count })),
        lastPractice: practised[0]?.last ?? null,
      };
    }),
  });
});

export const updateUser = asyncHandler(async (req, res) => {
  if (req.params.id === req.userId) throw new AppError(400, 'You cannot change your own role or status');
  const user = await User.findByIdAndUpdate(req.params.id, { $set: req.body }, { new: true });
  if (!user) throw new AppError(404, 'User not found');
  res.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role, isActive: user.isActive } });
});

export const listInterviews = asyncHandler(async (_req, res) => {
  const rows = await Interview.find().sort({ createdAt: -1 }).limit(50).populate('userId', 'name email').lean();
  const reports = await Report.find({ interviewId: { $in: rows.map((r) => r._id) } }).select('interviewId overallScore').lean();
  const score = new Map(reports.map((r) => [String(r.interviewId), r.overallScore]));
  res.json({
    interviews: rows.map((i: any) => ({
      _id: i._id, role: i.role, interviewType: i.interviewType, difficulty: i.difficulty, status: i.status, createdAt: i.createdAt,
      user: i.userId ? { name: i.userId.name, email: i.userId.email } : null,
      overallScore: score.get(String(i._id)) ?? null,
    })),
  });
});

export const usage = asyncHandler(async (_req, res) => {
  const since = new Date(Date.now() - 14 * DAY);
  const [daily, byTask] = await Promise.all([
    UsageLog.aggregate([
      { $match: { createdAt: { $gte: since }, provider: { $ne: 'cache' } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, calls: { $sum: 1 }, failures: { $sum: { $cond: ['$success', 0, 1] } }, avgMs: { $avg: '$durationMs' } } },
      { $sort: { _id: 1 } },
    ]),
    UsageLog.aggregate([
      { $match: { createdAt: { $gte: since }, provider: { $ne: 'cache' } } },
      { $group: { _id: '$task', calls: { $sum: 1 }, failures: { $sum: { $cond: ['$success', 0, 1] } } } },
    ]),
  ]);
  res.json({
    daily: daily.map((d) => ({ day: d._id, calls: d.calls, failures: d.failures, avgMs: Math.round(d.avgMs ?? 0) })),
    byTask: byTask.map((t) => ({ task: t._id, calls: t.calls, failures: t.failures })),
  });
});

