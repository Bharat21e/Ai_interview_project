import { HydratedDocument, InferSchemaType, Schema, model } from 'mongoose';

export const DIFFICULTIES = ['beginner', 'intermediate', 'advanced'] as const;
export const INTERVIEW_TYPES = ['technical', 'hr', 'behavioural', 'mixed', 'full'] as const;

const interviewSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    role: { type: String, required: true, trim: true, maxlength: 80 },
    difficulty: { type: String, enum: DIFFICULTIES, required: true },
    interviewType: { type: String, enum: INTERVIEW_TYPES, required: true },
    duration: { type: Number, required: true, min: 5, max: 120 }, // minutes
    skills: { type: [String], default: [] },
    resumeContext: { type: String, default: '', maxlength: 5000 },
    // live = AI feedback after every answer; end = answers are saved and ALL are evaluated in one AI call at the end
    evaluationMode: { type: String, enum: ['live', 'end'], default: 'live' },
    status: { type: String, enum: ['draft', 'in_progress', 'completed'], default: 'draft' },
    totalQuestions: { type: Number, required: true, min: 1, max: 40 },
    currentOrder: { type: Number, default: 0 }, // 0-based index of the active question
    startedAt: Date,
    completedAt: Date,
  },
  { timestamps: true },
);
interviewSchema.index({ userId: 1, createdAt: -1 });

export type InterviewDoc = HydratedDocument<InferSchemaType<typeof interviewSchema>>;
export const Interview = model('Interview', interviewSchema);
