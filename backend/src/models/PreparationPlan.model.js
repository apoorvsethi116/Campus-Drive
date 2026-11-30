import mongoose from "mongoose";

const PRIORITIES = ["HIGH", "MEDIUM", "LOW"];
const CATEGORIES = ["DSA", "CORE_CS", "TECHNICAL", "HR", "REVISION", "PROJECT", "OTHER"];

const taskSchema = new mongoose.Schema(
  {
    day: { type: Number, required: true, min: 1 },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
    category: { type: String, enum: CATEGORIES, default: "OTHER" },
    topic: { type: String, default: "", trim: true },
    priority: { type: String, enum: PRIORITIES, default: "MEDIUM" },
    estimatedMinutes: { type: Number, default: 45, min: 5, max: 480 },
    completed: { type: Boolean, default: false },
    completedAt: { type: Date, default: null },
    // INITIAL = from first generation, INTERVIEW = added after a mock interview exposed a weakness.
    source: { type: String, enum: ["INITIAL", "INTERVIEW"], default: "INITIAL" },
  },
  { timestamps: false }
);

const preparationPlanSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: "StudentProfile", required: true },
    drive: { type: mongoose.Schema.Types.ObjectId, ref: "PlacementDrive", required: true },
    status: { type: String, enum: ["ACTIVE", "ARCHIVED"], default: "ACTIVE" },
    version: { type: Number, default: 1 },
    daysAvailable: { type: Number, required: true },
    targetDate: { type: Date, required: true },
    summary: { type: String, default: "" },
    strengths: { type: [String], default: [] },
    skillGaps: {
      type: [
        new mongoose.Schema(
          { topic: String, priority: { type: String, enum: PRIORITIES, default: "MEDIUM" }, reason: String },
          { _id: false }
        ),
      ],
      default: [],
    },
    recommendedTopics: {
      type: [
        new mongoose.Schema(
          {
            topic: String,
            category: { type: String, enum: CATEGORIES, default: "OTHER" },
            priority: { type: String, enum: PRIORITIES, default: "MEDIUM" },
            estimatedHours: { type: Number, default: 2 },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
    dsaRecommendations: { type: [String], default: [] },
    coreCSPlan: { type: [String], default: [] },
    technicalPrep: { type: [String], default: [] },
    hrPrep: { type: [String], default: [] },
    revisionSchedule: {
      type: [new mongoose.Schema({ day: Number, focus: String }, { _id: false })],
      default: [],
    },
    totalEstimatedHours: { type: Number, default: 0 },
    tasks: { type: [taskSchema], default: [] },
    // Audit trail of interview-driven changes: what changed and why. Never silently overwritten.
    adaptations: {
      type: [
        new mongoose.Schema(
          {
            at: { type: Date, default: Date.now },
            interviewSession: { type: mongoose.Schema.Types.ObjectId, ref: "InterviewSession" },
            explanation: String,
            addedTaskCount: Number,
          },
          { _id: false }
        ),
      ],
      default: [],
    },
  },
  { timestamps: true }
);

// Only one ACTIVE plan per (student, drive); enforced by the database.
preparationPlanSchema.index(
  { student: 1, drive: 1 },
  { unique: true, partialFilterExpression: { status: "ACTIVE" } }
);
preparationPlanSchema.index({ student: 1, updatedAt: -1 });

export const PLAN_PRIORITIES = PRIORITIES;
export const PLAN_CATEGORIES = CATEGORIES;
export const PreparationPlan = mongoose.model("PreparationPlan", preparationPlanSchema);
