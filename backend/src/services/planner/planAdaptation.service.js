import { InterviewSession } from "../../models/InterviewSession.model.js";
import { PreparationPlan } from "../../models/PreparationPlan.model.js";
import { PlacementDrive } from "../../models/PlacementDrive.model.js";
import { applicationService } from "../application/application.service.js";
import { generateJSON } from "../../ai/llm.service.js";
import { getWeaknessAnalytics } from "../analytics/weakness.service.js";
import { toPlannerWeaknesses } from "../analytics/weakness.logic.js";
import { toClientPlan } from "./planner.service.js";
import { ADAPT_SYSTEM, makeAdaptationValidator } from "./adaptation.js";
import { AppError } from "../../utils/AppError.js";

const DAY_MS = 24 * 60 * 60 * 1000;

async function hasActivePlan(userId, driveId) {
  const profile = await applicationService.getProfileOrThrow(userId);
  return Boolean(await PreparationPlan.exists({ student: profile._id, drive: driveId, status: "ACTIVE" }));
}

/**
 * Interview -> plan improvement loop. Appends tasks to the ACTIVE plan; nothing existing is
 * edited or removed, so completed tasks and progress are preserved. One application per session.
 */
async function applyInterviewToPlan(userId, sessionId) {
  const profile = await applicationService.getProfileOrThrow(userId);
  const session = await InterviewSession.findOne({ _id: sessionId, student: profile._id });
  if (!session) throw new AppError("Interview not found", 404);
  if (session.status !== "COMPLETED") throw new AppError("Finish the interview before updating your plan.", 400);
  if (session.appliedToPlan) throw new AppError("This interview has already been applied to your plan.", 409);

  const plan = await PreparationPlan.findOne({ student: profile._id, drive: session.drive, status: "ACTIVE" });
  if (!plan) throw new AppError("You don't have an active preparation plan for this drive yet. Generate one first.", 404);
  const drive = await PlacementDrive.findById(session.drive);
  if (!drive || new Date(drive.driveDate).getTime() <= Date.now()) throw new AppError("This drive's date has passed, so the plan can no longer be updated.", 400);

  // Atomic claim: protects against double-clicks and parallel requests (also across server instances).
  const claimed = await InterviewSession.findOneAndUpdate({ _id: session._id, appliedToPlan: false }, { appliedToPlan: true });
  if (!claimed) throw new AppError("This interview has already been applied to your plan.", 409);

  try {
    const analytics = await getWeaknessAnalytics(profile._id);
    const weaknesses = toPlannerWeaknesses(analytics);
    const sessionWeak = new Set((session.report?.weakAreas || []).map((w) => w.category));
    // Prioritise what this interview exposed, then repeated history.
    const relevant = weaknesses.filter((w) => sessionWeak.has(w.category) || w.repeated);

    const adaptation = { at: new Date(), interviewSession: session._id };
    if (!relevant.length) {
      const updated = await PreparationPlan.findOneAndUpdate(
        { _id: plan._id, status: "ACTIVE" },
        { $push: { adaptations: { ...adaptation, addedTaskCount: 0, explanation: "Your mock interview showed no weak areas, so your plan is unchanged. Keep going." } } },
        { new: true }
      );
      return { plan: toClientPlan(updated), addedTaskCount: 0 };
    }

    const base = toClientPlan(plan);
    const firstDay = base.progress.currentDay;
    const evidence = (category) =>
      session.turns
        .filter((t) => t.category === category && t.evaluation && t.evaluation.score < 6)
        .flatMap((t) => t.evaluation.missingPoints)
        .slice(0, 5);

    const result = await generateJSON({
      system: ADAPT_SYSTEM,
      user: JSON.stringify({
        driveRole: `${drive.jobRole} at ${drive.companyName}`,
        firstDay,
        lastDay: plan.daysAvailable,
        weaknesses: relevant.map((w) => ({ ...w, evidence: evidence(w.category) })),
        existingTaskTitles: plan.tasks.filter((t) => !t.completed).map((t) => t.title),
        completedTaskTitles: plan.tasks.filter((t) => t.completed).map((t) => t.title),
      }, null, 1),
      validate: makeAdaptationValidator({ firstDay, lastDay: plan.daysAvailable, existingTitles: plan.tasks.map((t) => t.title) }),
      temperature: 0.4,
      maxTokens: 1800,
    });

    const knownGaps = new Set(plan.skillGaps.map((g) => g.topic.toLowerCase()));
    const newGaps = relevant
      .map((w) => ({
        topic: w.weakTopics[0] || w.category,
        priority: w.repeated ? "HIGH" : "MEDIUM",
        reason: `Scored ${w.latestScore}/10 in mock interviews${w.repeated ? ` (weak in ${w.interviewsWeak} of ${w.interviewsSeen})` : ""}`,
      }))
      .filter((g) => !knownGaps.has(g.topic.toLowerCase()));

    const addedHours = Math.round((result.tasks.reduce((s, t) => s + t.estimatedMinutes, 0) / 60) * 10) / 10;
    const updated = await PreparationPlan.findOneAndUpdate(
      { _id: plan._id, status: "ACTIVE" },
      {
        $push: {
          tasks: { $each: result.tasks },
          skillGaps: { $each: newGaps },
          adaptations: { ...adaptation, explanation: result.explanation, addedTaskCount: result.tasks.length },
        },
        $inc: { totalEstimatedHours: addedHours },
      },
      { new: true }
    );
    if (!updated) throw new AppError("Your plan changed while updating (it may have been regenerated). Please try again.", 409);
    return { plan: toClientPlan(updated), addedTaskCount: result.tasks.length, explanation: result.explanation };
  } catch (error) {
    await InterviewSession.updateOne({ _id: session._id }, { appliedToPlan: false }); // let the student retry
    throw error;
  }
}

export const planAdaptationService = { applyInterviewToPlan, hasActivePlan };
