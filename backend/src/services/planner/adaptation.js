import { str, arr } from "../../ai/validate.js";
import { validateTask } from "./planner.validator.js";

export const ADAPT_SYSTEM = `You are a campus-placement coach updating an EXISTING preparation plan after a mock interview.
Add a small number of NEW tasks (3-8) that target the weaknesses provided. Do not rewrite or repeat existing tasks.
Rules:
- Only schedule on days from "firstDay" to "lastDay" (inclusive); spread them out, 1-2 added per day at most, 20-90 minutes each.
- Weaknesses with repeated=true (weak in several interviews) deserve more tasks and priority HIGH.
- Use "evidence" (points the student missed) to make tasks concrete (what to revise, which problems to practise).
- Do not duplicate anything in "existingTaskTitles" or "completedTaskTitles".
- Write "explanation": 2-3 sentences, addressed to the student, saying what the interviews showed and what you added and why.
- Do not use gender, religion, caste or other personal characteristics.
Return JSON: {"explanation": string, "tasks": [{"day", "title", "description", "category", "topic", "priority", "estimatedMinutes"}]}
category must be one of: DSA, CORE_CS, TECHNICAL, HR, REVISION, PROJECT, OTHER.`;

const normTitle = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Clamp to the remaining window, drop duplicates of existing tasks, cap the count. */
export function makeAdaptationValidator({ firstDay, lastDay, existingTitles }) {
  const seen = new Set(existingTitles.map(normTitle));
  return (raw) => {
    const explanation = str(raw.explanation, { max: 800, required: true, name: "explanation" });
    const tasks = [];
    for (const t of arr(raw.tasks, { max: 12, name: "tasks" })) {
      const task = validateTask(t, lastDay, "INTERVIEW");
      task.day = Math.max(task.day, firstDay);
      const key = normTitle(task.title);
      if (seen.has(key)) continue;
      seen.add(key);
      tasks.push(task);
    }
    if (!tasks.length) throw new Error("no new tasks");
    return { explanation, tasks: tasks.slice(0, 8) };
  };
}
