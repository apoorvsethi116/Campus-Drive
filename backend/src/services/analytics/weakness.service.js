import { InterviewSession } from "../../models/InterviewSession.model.js";
import { buildWeaknessAnalytics, toPlannerWeaknesses } from "./weakness.logic.js";

const HISTORY_LIMIT = 15;

export async function getWeaknessAnalytics(studentId) {
  const sessions = await InterviewSession.find({ student: studentId, status: "COMPLETED" })
    .select("completedAt turns.category turns.topic turns.evaluation.score")
    .sort({ completedAt: -1 })
    .limit(HISTORY_LIMIT)
    .lean();
  return buildWeaknessAnalytics(sessions);
}

/** Fail-soft: planning must keep working even if analytics cannot be computed. */
export async function getPlannerWeaknesses(studentId) {
  try {
    return toPlannerWeaknesses(await getWeaknessAnalytics(studentId));
  } catch (error) {
    console.error("[analytics] weakness lookup failed:", error.message);
    return [];
  }
}
