import { Schema, model } from 'mongoose';

const answerSchema = new Schema({
  interviewId: { type: Schema.Types.ObjectId, ref: 'Interview', required: true },
  questionId: { type: Schema.Types.ObjectId, ref: 'Question', required: true },
  answerText: { type: String, default: '', maxlength: 5000 }, // transcript only, never raw audio
  answerMode: { type: String, enum: ['text', 'voice'], default: 'text' },
  duration: { type: Number, default: 0 }, // seconds spent on the answer
  skipped: { type: Boolean, default: false },
  submittedAt: { type: Date, default: Date.now },
});
// One answer per question per interview.
answerSchema.index({ interviewId: 1, questionId: 1 }, { unique: true });

export const Answer = model('Answer', answerSchema);
