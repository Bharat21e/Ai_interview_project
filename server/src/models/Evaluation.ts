import { Schema, model } from 'mongoose';

const score = { type: Number, min: 0, max: 10, required: true };

const evaluationSchema = new Schema({
  answerId: { type: Schema.Types.ObjectId, ref: 'Answer', required: true, unique: true },
  scores: {
    technicalAccuracy: score,
    conceptUnderstanding: score,
    problemSolving: score,
    communication: score,
    relevance: score,
  },
  strengths: { type: [String], default: [] },
  improvements: { type: [String], default: [] },
  missingConcepts: { type: [String], default: [] },
  improvedAnswer: { type: String, default: '' },
  overallScore: { type: Number, min: 0, max: 100, required: true },
  createdAt: { type: Date, default: Date.now },
});

export const Evaluation = model('Evaluation', evaluationSchema);
