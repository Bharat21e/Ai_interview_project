import { Schema, model } from 'mongoose';

// One row per AI request (question generation, evaluation, follow-up, summary). Used by the admin usage page.
const usageSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
  task: { type: String, enum: ['questions', 'evaluation', 'batchEvaluation', 'followUp', 'summary'], required: true },
  provider: { type: String, required: true },
  success: { type: Boolean, required: true },
  durationMs: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now, index: true },
});

export const UsageLog = model('UsageLog', usageSchema);