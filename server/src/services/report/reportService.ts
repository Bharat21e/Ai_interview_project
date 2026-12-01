import { Answer, Evaluation, Question, Report } from '../../models';
import { generateValidated } from '../ai/aiProvider';
import { summarySchema } from '../ai/aiSchemas';
import { summaryPrompt } from '../ai/promptBuilder';

const uniq = (list: string[]) => [...new Set(list.map((s) => s.trim()).filter(Boolean))];

export async function createReport(interview: { _id: any; userId: any; role: string }) {
  const [answers, questions] = await Promise.all([
    Answer.find({ interviewId: interview._id }).lean(),
    Question.find({ interviewId: interview._id }).lean(),
  ]);
  const evals = await Evaluation.find({ answerId: { $in: answers.map((a) => a._id) } }).lean();

  const qById = new Map(questions.map((q) => [String(q._id), q]));
  const evalByAnswer = new Map(evals.map((e) => [String(e.answerId), e]));

  // Skipped questions count as 0, so skipping lowers the score.
  const rows = answers.map((a) => ({ q: qById.get(String(a.questionId)), e: evalByAnswer.get(String(a._id)) }));
  const scores = rows.map((r) => r.e?.overallScore ?? 0);
  const overallScore = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;

  const byTopic = new Map<string, number[]>();
  rows.forEach((r) => {
    if (!r.q) return;
    byTopic.set(r.q.topic, [...(byTopic.get(r.q.topic) ?? []), r.e?.overallScore ?? 0]);
  });
  const topicScores = [...byTopic].map(([topic, s]) => ({
    topic,
    score: Math.round(s.reduce((a, b) => a + b, 0) / s.length),
  }));

  const strengths = uniq(evals.flatMap((e) => e.strengths)).slice(0, 6);
  const weaknesses = uniq([...evals.flatMap((e) => e.improvements), ...evals.flatMap((e) => e.missingConcepts)]).slice(0, 8);
  const recommendedTopics = uniq([
    ...topicScores.filter((t) => t.score < 70).sort((a, b) => a.score - b.score).map((t) => t.topic),
    ...evals.flatMap((e) => e.missingConcepts),
  ]).slice(0, 8);

  let summary = `You scored ${overallScore}/100 in this ${interview.role} interview. Review the recommended topics and try again to track progress.`;
  try {
    const { system, prompt } = summaryPrompt({ role: interview.role, overallScore, topicScores });
    summary = (await generateValidated({ task: 'summary', system, prompt, context: { role: interview.role, overallScore } }, summarySchema, 2)).summary;
  } catch {
    /* fallback summary above is fine; report must never fail because of the AI */
  }

  return Report.findOneAndUpdate(
    { interviewId: interview._id },
    { userId: interview.userId, overallScore, strengths, weaknesses, recommendedTopics, topicScores, summary, generatedAt: new Date() },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
}
