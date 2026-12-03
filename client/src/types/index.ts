export type Difficulty = 'beginner' | 'intermediate' | 'advanced';
export type InterviewType = 'technical' | 'hr' | 'behavioural' | 'mixed' | 'full';
export type Status = 'draft' | 'in_progress' | 'completed';

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'user' | 'admin';
  profile: { targetRole: string; experienceLevel: 'fresher' | 'junior' | 'mid' | 'senior'; skills: string[] };
}

export interface Interview {
  _id: string;
  role: string;
  difficulty: Difficulty;
  interviewType: InterviewType;
  duration: number;
  skills: string[];
  status: Status;
  totalQuestions: number;
  evaluationMode?: 'live' | 'end';
  currentOrder: number;
  startedAt?: string;
  completedAt?: string;
  createdAt: string;
  overallScore?: number | null;
}

export interface Question {
  _id: string;
  questionText: string;
  topic: string;
  difficulty: Difficulty;
  questionType: 'technical' | 'hr' | 'behavioural' | 'coding';
  order: number;
  isFollowUp: boolean;
  expectedConcepts?: string[];
}

export interface Evaluation {
  scores: Record<'technicalAccuracy' | 'conceptUnderstanding' | 'problemSolving' | 'communication' | 'relevance', number>;
  strengths: string[];
  improvements: string[];
  missingConcepts: string[];
  improvedAnswer: string;
  overallScore: number;
}

export interface Answer {
  _id: string;
  questionId: string;
  answerText: string;
  answerMode: 'text' | 'voice';
  skipped: boolean;
  evaluation: Evaluation | null;
}

export interface InterviewDetail {
  interview: Interview;
  questions: Question[];
  answers: Answer[];
}

export interface Report {
  _id: string;
  interviewId: string;
  overallScore: number;
  strengths: string[];
  weaknesses: string[];
  recommendedTopics: string[];
  topicScores: { topic: string; score: number }[];
  summary: string;
  generatedAt: string;
}

export interface Dashboard {
  totalInterviews: number;
  completedInterviews: number;
  averageScore: number;
  bestScore: number;
  progress: { attempt: number; date: string; score: number; interviewId: string; role: string }[];
  topicPerformance: { topic: string; score: number }[];
  recent: Pick<Interview, '_id' | 'role' | 'status' | 'interviewType' | 'difficulty' | 'createdAt'>[];
}

export interface AdminStats { cacheHits: number; users: number; admins: number; newToday: number; newThisWeek: number; popularRoles: { role: string; interviews: number; users: number }[]; interviews: number; completed: number; averageScore: number; aiCalls: number; aiFailures: number; aiLast24h: number }
export interface AdminUser { id: string; name: string; email: string; role: 'user' | 'admin'; isActive: boolean; createdAt: string; interviews: number; practised: { role: string; count: number }[]; lastPractice: string | null }
export interface AdminInterview { _id: string; role: string; interviewType: string; difficulty: string; status: string; createdAt: string; overallScore: number | null; user: { name: string; email: string } | null }
export interface AdminUsage { daily: { day: string; calls: number; failures: number; avgMs: number }[]; byTask: { task: string; calls: number; failures: number }[] }
