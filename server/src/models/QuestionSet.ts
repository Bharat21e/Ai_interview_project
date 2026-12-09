import { Schema, model } from 'mongoose';
import { env } from '../config/env';

// Reusable AI-generated question sets. MongoDB deletes each set automatically after QUESTION_CACHE_HOURS (TTL index).
const questionSub = new Schema(
  {
    questionText: String,
    topic: String,
    difficulty: String,
    questionType: String,
    expectedConcepts: [String],
  },
  { _id: false },
);

const questionSetSchema = new Schema({
  key: { type: String, required: true, index: true }, // role + difficulty + type + count + skills
  questions: { type: [questionSub], required: true },
  hits: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now, expires: env.QUESTION_CACHE_HOURS * 3600 },
});

export const QuestionSet = model('QuestionSet', questionSetSchema);