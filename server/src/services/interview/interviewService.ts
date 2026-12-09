import { Answer, Evaluation, Interview, Question } from '../../models';
import type { InterviewDoc } from '../../models/Interview';
import { AppError } from '../../utils/AppError';
import { computeOverall, evaluateAnswer } from '../ai/answerEvaluator';
import { evaluateBatch } from '../ai/batchEvaluator';
import { generateFollowUp } from '../ai/followUpGenerator';
import { getQuestionsForInterview } from './questionCacheService';
import { createReport } from '../report/reportService';


/** Ownership check: a user can only touch their own interviews. 404 (not 403) avoids leaking existence. */
export async function getOwned(id: string, userId: string): Promise<InterviewDoc> {
  const interview = await Interview.findOne({ _id: id, userId });
  if (!interview) throw new AppError(404, 'Interview not found');
  return interview;
}

export async function createInterview(userId: string, input: any) {
  return Interview.create({ ...input, userId, status: 'draft' });
}

/** Full state used by the interview room and report page. Hides expectedConcepts until a question is answered. */
export async function getDetail(interview: InterviewDoc) {
  const [questions, answers] = await Promise.all([
    Question.find({ interviewId: interview._id }).sort({ order: 1 }).lean(),
    Answer.find({ interviewId: interview._id }).lean(),
  ]);
  const evals = await Evaluation.find({ answerId: { $in: answers.map((a) => a._id) } }).lean();
  const evalByAnswer = new Map(evals.map((e) => [String(e.answerId), e]));
  const answered = new Set(answers.map((a) => String(a.questionId)));
  const done = interview.status === 'completed';

  return {
    interview: interview.toJSON(),
    questions: questions.map((q) => {
      const { expectedConcepts, ...rest } = q;
      return done || answered.has(String(q._id)) ? q : rest;
    }),
    answers: answers.map((a) => ({ ...a, evaluation: evalByAnswer.get(String(a._id)) ?? null })),
  };
}

// Interviews that are being started right now. A second start request (double click, page refresh, React dev mode)
// waits for the first one instead of failing with "already started" or asking the AI again.
const starting = new Map<string, Promise<Awaited<ReturnType<typeof getDetail>>>>();

export function startInterview(interview: InterviewDoc) {
  const key = String(interview._id);
  const running = starting.get(key);
  if (running) return running;
  const job = doStart(interview).finally(() => starting.delete(key));
  starting.set(key, job);
  return job;
}

async function doStart(interview: InterviewDoc) {
  // Already started (or finished): not an error. Just return where the interview is now.
  if (interview.status !== 'draft') return getDetail(interview);

  // Generate first (can fail) -> only then change state.
  const generated = await getQuestionsForInterview(interview); // saved set from the database, or ONE AI request

  // Atomic draft -> in_progress switch prevents double-start races.
  const started = await Interview.findOneAndUpdate(
    { _id: interview._id, status: 'draft' },
    { status: 'in_progress', startedAt: new Date(), currentOrder: 0, totalQuestions: generated.length },
    { new: true },
  );
  if (!started) { // someone else started it a moment ago: return the current state
    const fresh = await Interview.findById(interview._id);
    return getDetail(fresh ?? interview);
  }

  await Question.insertMany(
    generated.map((q, i) => ({ ...q, interviewId: interview._id, order: i })),
  );
  return getDetail(started);
}

export async function submitAnswer(
  interview: InterviewDoc,
  input: { questionId: string; answerText: string; answerMode: 'text' | 'voice'; duration: number; skipped: boolean },
) {
  if (interview.status !== 'in_progress') throw new AppError(409, 'Interview is not in progress');

  const question = await Question.findOne({ _id: input.questionId, interviewId: interview._id });
  if (!question) throw new AppError(404, 'Question not found in this interview');
  if (question.order !== interview.currentOrder) throw new AppError(409, 'This is not the current question');
  if (await Answer.exists({ interviewId: interview._id, questionId: question._id })) {
    throw new AppError(409, 'Question already answered');
  }

  const empty = { technicalAccuracy: 0, conceptUnderstanding: 0, problemSolving: 0, communication: 0, relevance: 0 };
  // live mode: evaluate now. end mode: just save the answer; everything is evaluated together when the interview finishes.
  const live = interview.evaluationMode !== 'end';
  const result = input.skipped
    ? { scores: empty, strengths: [], improvements: ['Question skipped.'], missingConcepts: question.expectedConcepts, improvedAnswer: '', overallScore: 0 }
    : live
      ? await evaluateAnswer({
          role: interview.role,
          difficulty: interview.difficulty,
          questionText: question.questionText,
          questionType: question.questionType,
          expectedConcepts: question.expectedConcepts,
          answerText: input.answerText,
        })
      : null;

  const answer = await Answer.create({
    interviewId: interview._id,
    questionId: question._id,
    answerText: input.skipped ? '' : input.answerText,
    answerMode: input.answerMode,
    duration: input.duration,
    skipped: input.skipped,
  });
  const evaluation = result
    ? await Evaluation.create({
        answerId: answer._id,
        scores: result.scores,
        strengths: result.strengths,
        improvements: result.improvements,
        missingConcepts: result.missingConcepts,
        improvedAnswer: result.improvedAnswer,
        overallScore: input.skipped ? 0 : computeOverall(result.scores),
      })
    : null;

  return { answer: answer.toJSON(), evaluation: evaluation ? evaluation.toJSON() : null, expectedConcepts: question.expectedConcepts };
}

/** Move to the next question, or insert an AI follow-up right after the current one. */
export async function nextQuestion(interview: InterviewDoc, followUp: boolean) {
  if (interview.status !== 'in_progress') throw new AppError(409, 'Interview is not in progress');

  const current = await Question.findOne({ interviewId: interview._id, order: interview.currentOrder });
  if (!current) throw new AppError(409, 'No active question');
  const answer = await Answer.findOne({ interviewId: interview._id, questionId: current._id });
  if (!answer) throw new AppError(409, 'Answer the current question first');

  if (followUp) {
    if (current.isFollowUp) throw new AppError(400, 'Cannot follow up on a follow-up question');
    if (answer.skipped) throw new AppError(400, 'Cannot follow up on a skipped question');
    const fu = await generateFollowUp({
      role: interview.role,
      topic: current.topic,
      questionText: current.questionText,
      answerText: answer.answerText,
    });
    await Question.updateMany({ interviewId: interview._id, order: { $gt: current.order } }, { $inc: { order: 1 } });
    await Question.create({
      interviewId: interview._id,
      questionText: fu.questionText,
      topic: current.topic,
      difficulty: current.difficulty,
      questionType: current.questionType,
      expectedConcepts: fu.expectedConcepts,
      order: current.order + 1,
      isFollowUp: true,
      parentQuestionId: current._id,
    });
    interview.totalQuestions += 1;
    interview.currentOrder += 1;
    await interview.save();
    return { done: false, ...(await getDetail(interview)) };
  }

  if (interview.currentOrder + 1 >= interview.totalQuestions) {
    return { done: true, ...(await getDetail(interview)) };
  }
  interview.currentOrder += 1;
  await interview.save();
  return { done: false, ...(await getDetail(interview)) };
}

/** End mode: evaluate every answer that has no evaluation yet, in ONE AI call (plus a retry for any the AI skipped). */
async function evaluatePending(interview: InterviewDoc) {
  const answers = await Answer.find({ interviewId: interview._id, skipped: false }).lean();
  const have = new Set((await Evaluation.find({ answerId: { $in: answers.map((a) => a._id) } }).select('answerId').lean()).map((e) => String(e.answerId)));
  const todo = answers.filter((a) => !have.has(String(a._id)));
  if (!todo.length) return;

  const questions = await Question.find({ _id: { $in: todo.map((a) => a.questionId) } }).lean();
  const qById = new Map(questions.map((q) => [String(q._id), q]));
  const rows = todo.flatMap((a) => { const q = qById.get(String(a.questionId)); return q ? [{ a, q }] : []; });

  const items = rows.map(({ a, q }, i) => ({ id: String(i + 1), questionText: q.questionText, questionType: q.questionType, expectedConcepts: q.expectedConcepts, answerText: a.answerText }));
  const results = await evaluateBatch({ role: interview.role, difficulty: interview.difficulty }, items);

  await Evaluation.insertMany(
    rows.map(({ a }, i) => {
      const r = results.get(String(i + 1))!;
      return { answerId: a._id, scores: r.scores, strengths: r.strengths, improvements: r.improvements, missingConcepts: r.missingConcepts, improvedAnswer: r.improvedAnswer, overallScore: r.overallScore };
    }),
    { ordered: false },
  ).catch((e: any) => { if (e?.code !== 11000 && !e?.writeErrors) throw e; }); // ignore "already saved"
}

const inFlight = new Map<string, Promise<unknown>>();

/** Finish the interview. Double-clicks share one run, so the AI is only asked once. */
export function completeInterview(interview: InterviewDoc) {
  const key = String(interview._id);
  const running = inFlight.get(key);
  if (running) return running as ReturnType<typeof runComplete>;
  const p = runComplete(interview).finally(() => inFlight.delete(key));
  inFlight.set(key, p);
  return p;
}

async function runComplete(interview: InterviewDoc) {
  if (interview.status === 'draft') throw new AppError(409, 'Start the interview first');
  if (interview.status === 'in_progress') {
    // Evaluate BEFORE marking completed: if the AI fails, the interview stays open and "Finish" can simply be pressed again.
    if (interview.evaluationMode === 'end') await evaluatePending(interview);
    interview.status = 'completed';
    interview.completedAt = new Date();
    await interview.save();
  }
  return createReport(interview); // idempotent (upsert)
}

/**
 * End mode, one request: the browser kept every answer in one JSON object and sends it all now.
 * We validate, save all answers in one database write, evaluate everything in ONE AI request, and build the report.
 * Safe to call again after a failure: answers that were already saved are skipped.
 */
export async function submitAllAnswers(
  interview: InterviewDoc,
  input: { answers: { questionId: string; answerText: string; answerMode: 'text' | 'voice'; duration: number; skipped: boolean }[] },
) {
  if (interview.status === 'completed') return completeInterview(interview); // already finished: return the same report
  if (interview.status !== 'in_progress') throw new AppError(409, 'Start the interview first');
  if (interview.evaluationMode !== 'end') throw new AppError(400, 'Sending all answers at once is only for "feedback at the end" interviews');

  const questions = await Question.find({ interviewId: interview._id }).lean();
  const qById = new Map(questions.map((q) => [String(q._id), q]));
  const saved = new Set((await Answer.find({ interviewId: interview._id }).select('questionId').lean()).map((a) => String(a.questionId)));

  // Only questions of THIS interview count. If a question appears twice the last answer wins; already-saved ones are kept.
  const byQuestion = new Map<string, (typeof input.answers)[number]>();
  for (const a of input.answers) if (qById.has(a.questionId)) byQuestion.set(a.questionId, a);
  const fresh = [...byQuestion.values()].filter((a) => !saved.has(a.questionId));

  if (fresh.length) {
    await Answer.insertMany(
      fresh.map((a) => {
        const skipped = a.skipped || !a.answerText.trim(); // an empty answer counts as skipped
        return { interviewId: interview._id, questionId: a.questionId, answerText: skipped ? '' : a.answerText, answerMode: a.answerMode, duration: a.duration, skipped };
      }),
      { ordered: false },
    ).catch((e: any) => { if (e?.code !== 11000 && !e?.writeErrors) throw e; });
  }

  // Skipped questions score 0 without asking the AI.
  const skippedAnswers = await Answer.find({ interviewId: interview._id, skipped: true }).lean();
  const haveEval = new Set((await Evaluation.find({ answerId: { $in: skippedAnswers.map((a) => a._id) } }).select('answerId').lean()).map((e) => String(e.answerId)));
  const zero = { technicalAccuracy: 0, conceptUnderstanding: 0, problemSolving: 0, communication: 0, relevance: 0 };
  const zeroDocs = skippedAnswers.filter((a) => !haveEval.has(String(a._id))).map((a) => ({
    answerId: a._id, scores: zero, strengths: [], improvements: ['Question skipped.'],
    missingConcepts: qById.get(String(a.questionId))?.expectedConcepts ?? [], improvedAnswer: '', overallScore: 0,
  }));
  if (zeroDocs.length) await Evaluation.insertMany(zeroDocs, { ordered: false }).catch((e: any) => { if (e?.code !== 11000 && !e?.writeErrors) throw e; });

  return completeInterview(interview); // ONE AI request for all answers, then the report
}