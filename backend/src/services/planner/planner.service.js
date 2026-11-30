import { PreparationPlan } from "../../models/PreparationPlan.model.js";
import { PlacementDrive } from "../../models/PlacementDrive.model.js";
import { applicationService } from "../application/application.service.js";
import { generateJSON } from "../../ai/llm.service.js";
import { PLANNER_SYSTEM, buildPlannerInput } from "./planner.prompts.js";
import { makePlanValidator } from "./planner.validator.js";
import { getPlannerWeaknesses } from "../analytics/weakness.service.js";
import { AppError } from "../../utils/AppError.js";

const MAX_PLAN_DAYS = 21;
const DAY_MS = 24 * 60 * 60 * 1000;
const inFlight = new Set(); // blocks double-click / duplicate concurrent generations

export function computeDaysAvailable(targetDate, now = Date.now()) {
  const days = Math.ceil((new Date(targetDate).getTime() - now) / DAY_MS);
  return Math.min(MAX_PLAN_DAYS, Math.max(1, days));
}

/** Adds derived progress info; the stored plan stays the source of truth. */
export function toClientPlan(plan, now = Date.now()) {
  const obj = typeof plan.toObject === "function" ? plan.toObject() : plan;
  const total = obj.tasks.length;
  const completed = obj.tasks.filter((t) => t.completed).length;
  const byDay = {};
  for (const t of obj.tasks) {
    byDay[t.day] ||= { day: t.day, total: 0, completed: 0 };
    byDay[t.day].total += 1;
    if (t.completed) byDay[t.day].completed += 1;
  }
  const startDay = new Date(obj.createdAt).getTime();
  const currentDay = Math.min(obj.daysAvailable, Math.max(1, Math.floor((now - startDay) / DAY_MS) + 1));
  return {
    ...obj,
    progress: {
      total,
      completed,
      pending: total - completed,
      percent: total ? Math.round((completed / total) * 100) : 0,
      currentDay,
      byDay: Object.values(byDay).sort((a, b) => a.day - b.day),
    },
  };
}

async function getPlannableDrive(driveId) {
  const drive = await PlacementDrive.findById(driveId);
  if (!drive || drive.status === "DRAFT") throw new AppError("Placement drive not found", 404);
  if (drive.status !== "OPEN") throw new AppError("Preparation plans are only available for active (open) drives", 400);
  if (new Date(drive.driveDate).getTime() <= Date.now()) throw new AppError("This drive's date has already passed", 400);
  return drive;
}

async function generatePlan(userId, driveId, { regenerate = false, interviewWeaknesses = [] } = {}) {
  const profile = await applicationService.getProfileOrThrow(userId);
  const drive = await getPlannableDrive(driveId);

  const existing = await PreparationPlan.findOne({ student: profile._id, drive: drive._id, status: "ACTIVE" });
  if (existing && !regenerate) {
    throw new AppError("You already have a plan for this drive. Use regenerate to create a new version.", 409);
  }

  const lockKey = `${profile._id}:${drive._id}`;
  if (inFlight.has(lockKey)) throw new AppError("A plan is already being generated for this drive.", 409);
  inFlight.add(lockKey);

  try {
    const daysAvailable = computeDaysAvailable(drive.driveDate);
    const weaknessesFromInterviews = interviewWeaknesses.length ? interviewWeaknesses : await getPlannerWeaknesses(profile._id);
    const completedTasks = existing ? existing.tasks.filter((t) => t.completed).map((t) => t.title) : [];

    const generated = await generateJSON({
      system: PLANNER_SYSTEM,
      user: buildPlannerInput({ profile, drive, daysAvailable, completedTasks, interviewWeaknesses: weaknessesFromInterviews }),
      validate: makePlanValidator(daysAvailable),
      temperature: 0.5,
      maxTokens: 4000,
    });

    if (existing) {
      existing.status = "ARCHIVED"; // previous version (with its progress) stays in history
      await existing.save();
    }
    try {
      const plan = await PreparationPlan.create({
        student: profile._id,
        drive: drive._id,
        version: existing ? existing.version + 1 : 1,
        daysAvailable,
        targetDate: drive.driveDate,
        ...generated,
      });
      return toClientPlan(plan);
    } catch (error) {
      if (existing) await PreparationPlan.updateOne({ _id: existing._id }, { status: "ACTIVE" }); // roll back
      throw error;
    }
  } finally {
    inFlight.delete(lockKey);
  }
}

async function getActivePlanForDrive(userId, driveId) {
  const profile = await applicationService.getProfileOrThrow(userId);
  const plan = await PreparationPlan.findOne({ student: profile._id, drive: driveId, status: "ACTIVE" });
  return plan ? toClientPlan(plan) : null;
}

async function listPlans(userId, { includeArchived = false } = {}) {
  const profile = await applicationService.getProfileOrThrow(userId);
  const query = { student: profile._id, ...(includeArchived ? {} : { status: "ACTIVE" }) };
  const plans = await PreparationPlan.find(query)
    .populate("drive", "companyName jobRole driveDate status")
    .sort({ updatedAt: -1 });
  return plans.map((p) => toClientPlan(p));
}

async function getPlan(userId, planId) {
  const profile = await applicationService.getProfileOrThrow(userId);
  const plan = await PreparationPlan.findOne({ _id: planId, student: profile._id }).populate(
    "drive",
    "companyName jobRole driveDate status"
  );
  if (!plan) throw new AppError("Preparation plan not found", 404);
  return toClientPlan(plan);
}

async function setTaskCompletion(userId, planId, taskId, completed) {
  const profile = await applicationService.getProfileOrThrow(userId);
  const plan = await PreparationPlan.findOneAndUpdate(
    { _id: planId, student: profile._id, status: "ACTIVE", "tasks._id": taskId },
    { $set: { "tasks.$.completed": completed, "tasks.$.completedAt": completed ? new Date() : null } },
    { new: true }
  );
  if (!plan) throw new AppError("Task not found, or its plan is no longer active", 404);
  return toClientPlan(plan);
}

export const plannerService = { generatePlan, getActivePlanForDrive, listPlans, getPlan, setTaskCompletion };
