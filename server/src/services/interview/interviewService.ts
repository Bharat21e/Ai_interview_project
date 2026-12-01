import { Answer, Evaluation, Interview, Question } from '../../models';
import type { InterviewDoc } from '../../models/Interview';
import { AppError } from '../../utils/AppError';
import { computeOverall, evaluateAnswer } from '../ai/answerEvaluator';
import { generateFollowUp } from '../ai/followUpGenerator';
import { generateQuestions } from '../ai/questionGenerator';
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

export async function startInterview(interview: InterviewDoc) {
  if (interview.status !== 'draft') throw new AppError(409, 'Interview already started');

  // Generate first (can fail) -> only then change state.
  const generated = await generateQuestions({
    role: interview.role,
    difficulty: interview.difficulty,
    interviewType: interview.interviewType,
    skills: interview.skills,
    count: interview.totalQuestions,
    resumeContext: interview.resumeContext,
  });

  // Atomic draft -> in_progress switch prevents double-start races.
  const started = await Interview.findOneAndUpdate(
    { _id: interview._id, status: 'draft' },
    { status: 'in_progress', startedAt: new Date(), currentOrder: 0, totalQuestions: generated.length },
    { new: true },
  );
  if (!started) throw new AppError(409, 'Interview already started');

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
  const result = input.skipped
    ? { scores: empty, strengths: [], improvements: ['Question skipped.'], missingConcepts: question.expectedConcepts, improvedAnswer: '', overallScore: 0 }
    : await evaluateAnswer({
        role: interview.role,
        difficulty: interview.difficulty,
        questionText: question.questionText,
        expectedConcepts: question.expectedConcepts,
        answerText: input.answerText,
      });

  const answer = await Answer.create({
    interviewId: interview._id,
    questionId: question._id,
    answerText: input.skipped ? '' : input.answerText,
    answerMode: input.answerMode,
    duration: input.duration,
    skipped: input.skipped,
  });
  const evaluation = await Evaluation.create({
    answerId: answer._id,
    scores: result.scores,
    strengths: result.strengths,
    improvements: result.improvements,
    missingConcepts: result.missingConcepts,
    improvedAnswer: result.improvedAnswer,
    overallScore: input.skipped ? 0 : computeOverall(result.scores),
  });

  return { answer: answer.toJSON(), evaluation: evaluation.toJSON(), expectedConcepts: question.expectedConcepts };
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

export async function completeInterview(interview: InterviewDoc) {
  if (interview.status === 'draft') throw new AppError(409, 'Start the interview first');
  if (interview.status === 'in_progress') {
    interview.status = 'completed';
    interview.completedAt = new Date();
    await interview.save();
  }
  return createReport(interview); // idempotent (upsert)
}
