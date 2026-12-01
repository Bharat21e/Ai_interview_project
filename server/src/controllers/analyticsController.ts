import { Interview, Report } from '../models';
import { asyncHandler } from '../utils/asyncHandler';

export const dashboard = asyncHandler(async (req, res) => {
  const userId = req.userId;
  const [reports, interviews] = await Promise.all([
    Report.find({ userId }).sort({ generatedAt: 1 }).lean(),
    Interview.find({ userId }).sort({ createdAt: -1 }).select('role status interviewType difficulty createdAt').lean(),
  ]);
  const roleById = new Map(interviews.map((i) => [String(i._id), i.role]));

  const scores = reports.map((r) => r.overallScore);
  const topics = new Map<string, number[]>();
  reports.forEach((r) => r.topicScores.forEach((t) => topics.set(t.topic!, [...(topics.get(t.topic!) ?? []), t.score!])));

  res.json({
    totalInterviews: interviews.length,
    completedInterviews: interviews.filter((i) => i.status === 'completed').length,
    averageScore: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0,
    bestScore: scores.length ? Math.max(...scores) : 0,
    progress: reports.map((r, idx) => ({
      attempt: idx + 1,
      date: r.generatedAt,
      score: r.overallScore,
      interviewId: r.interviewId,
      role: roleById.get(String(r.interviewId)) ?? '',
    })),
    topicPerformance: [...topics].map(([topic, s]) => ({ topic, score: Math.round(s.reduce((a, b) => a + b, 0) / s.length) })),
    recent: interviews.slice(0, 5),
  });
});
