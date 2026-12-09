import { Interview, Report } from '../models';
import * as svc from '../services/interview/interviewService';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';

const uid = (req: any): string => req.userId as string;

export const list = asyncHandler(async (req, res) => {
  const [interviews, reports] = await Promise.all([
    Interview.find({ userId: uid(req) }).sort({ createdAt: -1 }).limit(100).lean(),
    Report.find({ userId: uid(req) }).select('interviewId overallScore').lean(),
  ]);
  const scoreById = new Map(reports.map((r) => [String(r.interviewId), r.overallScore]));
  res.json({ interviews: interviews.map((i) => ({ ...i, overallScore: scoreById.get(String(i._id)) ?? null })) });
});

export const create = asyncHandler(async (req, res) => {
  const interview = await svc.createInterview(uid(req), req.body);
  res.status(201).json({ interview });
});

export const getOne = asyncHandler(async (req, res) => {
  res.json(await svc.getDetail(await svc.getOwned(req.params.id, uid(req))));
});

export const start = asyncHandler(async (req, res) => {
  res.json(await svc.startInterview(await svc.getOwned(req.params.id, uid(req))));
});

export const answer = asyncHandler(async (req, res) => {
  res.status(201).json(await svc.submitAnswer(await svc.getOwned(req.params.id, uid(req)), req.body));
});

export const next = asyncHandler(async (req, res) => {
  res.json(await svc.nextQuestion(await svc.getOwned(req.params.id, uid(req)), req.body.followUp));
});

export const complete = asyncHandler(async (req, res) => {
  const report = await svc.completeInterview(await svc.getOwned(req.params.id, uid(req)));
  res.json({ report });
});

export const submitAll = asyncHandler(async (req, res) => {
  const report = await svc.submitAllAnswers(await svc.getOwned(req.params.id, uid(req)), req.body);
  res.json({ report });
});

export const report = asyncHandler(async (req, res) => {
  const interview = await svc.getOwned(req.params.id, uid(req));
  const doc = await Report.findOne({ interviewId: interview._id }).lean();
  if (!doc) throw new AppError(404, 'Report not available yet. Complete the interview first.');
  res.json({ report: doc });
});