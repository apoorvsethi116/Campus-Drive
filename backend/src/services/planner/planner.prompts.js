import { PLAN_CATEGORIES } from "../../models/PreparationPlan.model.js";

export const PLANNER_SYSTEM = `You are an expert campus-placement coach for Indian engineering students.
Create a realistic, personalised preparation plan for ONE student for ONE specific company drive.
Rules:
- Base everything on the student data and job description provided. Do not invent skills or projects the student does not have.
- Fit the plan into the number of days available. Daily load must be realistic (1-3 tasks/day, 30-120 minutes each).
- Spend more time on gaps between required skills and the student's skills; reinforce strengths briefly.
- Include DSA, core CS (DBMS, OS, CN, OOP as relevant to the role), technical interview prep, HR prep, and revision days.
- Cover every day from 1 to the last day with at least one task; the final 1-2 days should be revision/mock-interview focused.
- "interviewWeaknesses" (if present) are topics the student scored poorly on in mock interviews; give them extra time, list them in skillGaps, and prefer HIGH priority for ones marked repeated.
- If "completedTasks" are listed, do NOT repeat them; build on them.
- Do not use gender, religion, caste, or other personal characteristics.
Return JSON with keys:
summary (string), strengths (string[]), skillGaps ([{topic, priority: HIGH|MEDIUM|LOW, reason}]),
recommendedTopics ([{topic, category, priority, estimatedHours}]), dsaRecommendations (string[]), coreCSPlan (string[]),
technicalPrep (string[]), hrPrep (string[]), revisionSchedule ([{day, focus}]),
tasks ([{day, title, description, category, topic, priority, estimatedMinutes}]).
category must be one of: ${PLAN_CATEGORIES.join(", ")}.`;

export function buildPlannerInput({ profile, drive, daysAvailable, completedTasks = [], interviewWeaknesses = [] }) {
  return JSON.stringify(
    {
      daysAvailable,
      drive: {
        company: drive.companyName,
        role: drive.jobRole,
        employmentType: drive.employmentType,
        description: drive.description,
        requiredSkills: drive.requiredSkills,
        driveDate: drive.driveDate,
      },
      student: {
        branch: profile.branch,
        cgpa: profile.currentCGPA,
        activeBacklogs: profile.activeBacklogs,
        graduationYear: profile.graduationYear,
        skills: profile.skills,
        projects: (profile.projects || []).map((p) => ({ title: p.title, description: p.description, techStack: p.techStack })),
        experience: (profile.experience || []).map((e) => ({ role: e.role, organization: e.organization, description: e.description })),
        resumeSummary: profile.resumeSummary || undefined,
      },
      completedTasks,
      interviewWeaknesses,
    },
    null,
    1
  );
}
