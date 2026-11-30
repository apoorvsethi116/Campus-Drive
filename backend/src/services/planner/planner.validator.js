import { str, num, arr, strList, oneOf } from "../../ai/validate.js";
import { PLAN_CATEGORIES, PLAN_PRIORITIES } from "../../models/PreparationPlan.model.js";

export function validateTask(t, daysAvailable, source = "INITIAL") {
  return {
    day: Math.round(num(t.day, { min: 1, max: daysAvailable, name: "task.day" })),
    title: str(t.title, { max: 160, required: true, name: "task.title" }),
    description: str(t.description, { max: 500 }),
    category: oneOf(t.category, PLAN_CATEGORIES, "OTHER"),
    topic: str(t.topic, { max: 100 }),
    priority: oneOf(t.priority, PLAN_PRIORITIES, "MEDIUM"),
    estimatedMinutes: Math.round(num(t.estimatedMinutes ?? 45, { min: 10, max: 240, name: "estimatedMinutes" })),
    source,
  };
}

/** Validates + normalises the model's plan. Throws (-> retry) if structurally unusable. */
export function makePlanValidator(daysAvailable) {
  return (raw) => {
    const tasks = arr(raw.tasks, { max: 120, name: "tasks" }).map((t) => validateTask(t, daysAvailable));
    if (tasks.length < Math.min(daysAvailable, 3)) throw new Error("plan has too few tasks");
    tasks.sort((a, b) => a.day - b.day);

    const recommendedTopics = arr(raw.recommendedTopics, { max: 25 }).map((t) => ({
      topic: str(t.topic, { max: 100, required: true, name: "topic" }),
      category: oneOf(t.category, PLAN_CATEGORIES, "OTHER"),
      priority: oneOf(t.priority, PLAN_PRIORITIES, "MEDIUM"),
      estimatedHours: num(t.estimatedHours ?? 2, { min: 0.5, max: 40 }),
    }));

    return {
      summary: str(raw.summary, { max: 1000, required: true, name: "summary" }),
      strengths: strList(raw.strengths, { max: 10 }),
      skillGaps: arr(raw.skillGaps, { max: 15 }).map((g) => ({
        topic: str(g.topic, { max: 100, required: true, name: "gap.topic" }),
        priority: oneOf(g.priority, PLAN_PRIORITIES, "MEDIUM"),
        reason: str(g.reason, { max: 300 }),
      })),
      recommendedTopics,
      dsaRecommendations: strList(raw.dsaRecommendations, { max: 15 }),
      coreCSPlan: strList(raw.coreCSPlan, { max: 15 }),
      technicalPrep: strList(raw.technicalPrep, { max: 15 }),
      hrPrep: strList(raw.hrPrep, { max: 15 }),
      revisionSchedule: arr(raw.revisionSchedule, { max: 30 }).map((r) => ({
        day: Math.round(num(r.day, { min: 1, max: daysAvailable })),
        focus: str(r.focus, { max: 200 }),
      })),
      tasks,
      // Computed from tasks, not trusted from the model.
      totalEstimatedHours: Math.round((tasks.reduce((s, t) => s + t.estimatedMinutes, 0) / 60) * 10) / 10,
    };
  };
}
