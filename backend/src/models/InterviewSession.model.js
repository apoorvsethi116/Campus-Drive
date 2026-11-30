import mongoose from "mongoose";

const TYPES = ["TECHNICAL", "HR", "MIXED"];
const DIFFICULTIES = ["EASY", "MEDIUM", "HARD"];
const CATEGORIES = ["DSA", "DBMS", "OS", "CN", "OOP", "SYSTEM_DESIGN", "WEB", "PROJECT", "BEHAVIORAL", "OTHER"];

const evaluationSchema = new mongoose.Schema(
  {
    score: { type: Number, min: 0, max: 10, required: true }, // mean of the dimensions below, computed server-side
    technicalCorrectness: { type: Number, min: 0, max: 10 },
    completeness: { type: Number, min: 0, max: 10 },
    relevance: { type: Number, min: 0, max: 10 },
    clarity: { type: Number, min: 0, max: 10 },
    problemSolving: { type: Number, min: 0, max: 10, default: null }, // null when not applicable
    correctPoints: { type: [String], default: [] },
    missingPoints: { type: [String], default: [] },
    improvement: { type: String, default: "" },
    strongerAnswer: { type: String, default: "" },
  },
  { _id: false }
);

// One turn = one question asked, plus the student's answer and its evaluation once given.
const turnSchema = new mongoose.Schema({
  index: { type: Number, required: true },
  kind: { type: String, enum: ["MAIN", "FOLLOW_UP"], default: "MAIN" },
  category: { type: String, enum: CATEGORIES, default: "OTHER" },
  topic: { type: String, default: "" },
  question: { type: String, required: true },
  difficulty: { type: String, enum: DIFFICULTIES },
  askedAt: { type: Date, default: Date.now },
  answer: { type: String, default: null },
  inputMode: { type: String, enum: ["TEXT"], default: "TEXT" }, // room for VOICE later
  answeredAt: { type: Date, default: null },
  evaluation: { type: evaluationSchema, default: null },
});

const reportSchema = new mongoose.Schema(
  {
    overallScore: Number, // 0-100
    categoryScores: [{ _id: false, category: String, average: Number, count: Number }],
    correctQuestions: [{ _id: false, index: Number, question: String, score: Number }],
    improvementQuestions: [{ _id: false, index: Number, question: String, score: Number }],
    weakAreas: [{ _id: false, category: String, topic: String, average: Number }],
    technicalStrengths: { type: [String], default: [] },
    weakAreaSummary: { type: [String], default: [] },
    recommendations: { type: [String], default: [] },
    nextSteps: { type: [String], default: [] },
    narrativeSource: { type: String, enum: ["AI", "FALLBACK"], default: "AI" },
  },
  { _id: false }
);

const interviewSessionSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: "StudentProfile", required: true },
    drive: { type: mongoose.Schema.Types.ObjectId, ref: "PlacementDrive", required: true },
    companyName: String,
    jobRole: String,
    interviewType: { type: String, enum: TYPES, required: true },
    difficulty: { type: String, enum: DIFFICULTIES, required: true },
    totalQuestions: { type: Number, min: 3, max: 10, required: true },
    status: { type: String, enum: ["IN_PROGRESS", "COMPLETED", "ABANDONED"], default: "IN_PROGRESS" },
    turns: { type: [turnSchema], default: [] },
    report: { type: reportSchema, default: null },
    completedAt: Date,
    // Set once weaknesses from this session were applied to a preparation plan (Phase 4).
    appliedToPlan: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// A student can have only one interview running at a time (DB-enforced, prevents duplicate sessions).
interviewSessionSchema.index({ student: 1 }, { unique: true, partialFilterExpression: { status: "IN_PROGRESS" } });
interviewSessionSchema.index({ student: 1, createdAt: -1 });

export const INTERVIEW_TYPES = TYPES;
export const INTERVIEW_DIFFICULTIES = DIFFICULTIES;
export const INTERVIEW_CATEGORIES = CATEGORIES;
export const InterviewSession = mongoose.model("InterviewSession", interviewSessionSchema);
