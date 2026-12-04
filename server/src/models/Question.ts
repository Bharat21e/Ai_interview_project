import { Schema, model } from 'mongoose';

const questionSchema = new Schema(
  {
    interviewId: { type: Schema.Types.ObjectId, ref: 'Interview', required: true },
    questionText: { type: String, required: true, maxlength: 800 },
    topic: { type: String, required: true, maxlength: 80 },
    difficulty: { type: String, enum: ['beginner', 'intermediate', 'advanced'], required: true },
    questionType: { type: String, enum: ['technical', 'hr', 'behavioural', 'coding'], required: true },
    expectedConcepts: { type: [String], default: [] },
    order: { type: Number, required: true },
    isFollowUp: { type: Boolean, default: false },
    parentQuestionId: { type: Schema.Types.ObjectId, ref: 'Question' },
  },
  { timestamps: true },
);
questionSchema.index({ interviewId: 1, order: 1 });

export const Question = model('Question', questionSchema);