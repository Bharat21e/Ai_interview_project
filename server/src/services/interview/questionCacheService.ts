import { QuestionSet } from '../../models';
import type { InterviewDoc } from '../../models/Interview';
import { generateQuestionsWithSource } from '../ai/questionGenerator';
import type { GeneratedQuestion } from '../ai/aiSchemas';
import { recordUsage } from '../usageService';

const SETS_PER_KEY = 3; // keep a few different sets per setup so users don't all get identical questions

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

/** Same role + level + type + size + skills = same key. */
export function cacheKey(i: { role: string; difficulty: string; interviewType: string; totalQuestions: number; skills: string[] }): string {
  return [norm(i.role), i.difficulty, i.interviewType, i.totalQuestions, [...i.skills].map(norm).sort().join(',')].join('|');
}

/**
 * 1) look in the database for a saved question set for this setup, 2) if none, ask the AI (ONE request for all questions)
 * and save it for QUESTION_CACHE_HOURS. Interviews with personal resume notes are never cached or shared.
 */
export async function getQuestionsForInterview(interview: InterviewDoc): Promise<GeneratedQuestion[]> {
  const cacheable = !interview.resumeContext?.trim();
  const key = cacheKey({ role: interview.role, difficulty: interview.difficulty, interviewType: interview.interviewType, totalQuestions: interview.totalQuestions, skills: interview.skills });

  if (cacheable) {
    const sets = await QuestionSet.find({ key }).lean();
    if (sets.length >= SETS_PER_KEY) {
      const pick = sets[Math.floor(Math.random() * sets.length)];
      QuestionSet.updateOne({ _id: pick._id }, { $inc: { hits: 1 } }).catch(() => undefined);
      recordUsage({ task: 'questions', provider: 'cache', success: true, durationMs: 0 }); // shows in the admin page
      return pick.questions as unknown as GeneratedQuestion[];
    }
  }

  const { questions, source } = await generateQuestionsWithSource({
    role: interview.role,
    difficulty: interview.difficulty,
    interviewType: interview.interviewType,
    skills: interview.skills,
    count: interview.totalQuestions,
    resumeContext: interview.resumeContext,
  });
  // Never cache offline/fallback questions, or they would be reused as if they came from the real AI.
  if (cacheable && source !== 'fallback' && source !== 'mock') {
    await QuestionSet.create({ key, questions }).catch(() => undefined);
  }
  return questions;
}