import { Schema, model } from 'mongoose';

const reportSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  interviewId: { type: Schema.Types.ObjectId, ref: 'Interview', required: true, unique: true },
  overallScore: { type: Number, min: 0, max: 100, required: true },
  strengths: { type: [String], default: [] },
  weaknesses: { type: [String], default: [] },
  recommendedTopics: { type: [String], default: [] },
  topicScores: { type: [{ _id: false, topic: String, score: Number }], default: [] },
  summary: { type: String, default: '' },
  generatedAt: { type: Date, default: Date.now },
});

export const Report = model('Report', reportSchema);
