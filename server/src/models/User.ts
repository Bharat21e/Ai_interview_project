import { Schema, model } from 'mongoose';

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false }, // never returned by default
    role: { type: String, enum: ['user', 'admin'], default: 'user' },
    isActive: { type: Boolean, default: true }, // admins can disable accounts
    profile: {
      targetRole: { type: String, default: '', maxlength: 80 },
      experienceLevel: { type: String, enum: ['fresher', 'junior', 'mid', 'senior'], default: 'fresher' },
      skills: { type: [String], default: [] },
    },
  },
  { timestamps: true },
);

export const User = model('User', userSchema);
