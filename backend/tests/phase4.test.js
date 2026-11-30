import "./setup.js";
import test from "node:test";
import assert from "node:assert/strict";
import { setProviderForTests } from "../src/ai/llm.service.js";
import { buildWeaknessAnalytics, toPlannerWeaknesses, trendOf } from "../src/services/analytics/weakness.logic.js";
import { makeAdaptationValidator } from "../src/services/planner/adaptation.js";
import { InterviewSession } from "../src/models/InterviewSession.model.js";
import { PreparationPlan } from "../src/models/PreparationPlan.model.js";
import { PlacementDrive } from "../src/models/PlacementDrive.model.js";
import { StudentProfile } from "../src/models/StudentProfile.model.js";
import { planAdaptationService } from "../src/services/planner/planAdaptation.service.js";

const T = (category, topic, score) => ({ category, topic, evaluation: { score } });
const S = (id, day, turns) => ({ _id: id, completedAt: new Date(2026, 10, day), turns });

test("repeated weakness is detected across sessions and sorted weakest first", () => {
  const a = buildWeaknessAnalytics([
    S("a", 1, [T("DBMS", "Joins", 3), T("DSA", "Arrays", 8)]),
    S("b", 5, [T("DBMS", "Joins", 4), T("DBMS", "Indexes", 5), T("DSA", "Trees", 4)]),
    S("c", 9, [T("DBMS", "Normalization", 5)]),
  ]);
  assert.deepEqual(a.repeatedWeakCategories, ["DBMS"]); // weak in 3 sessions; DSA weak in only 1
  assert.equal(a.categories[0].category, "DBMS");
  assert.equal(a.categories[0].sessionsWeak, 3);
  assert.equal(a.categories[0].weakTopics[0].topic, "Joins"); // most frequent weak topic
  const dsa = a.categories.find((c) => c.category === "DSA");
  assert.equal(dsa.repeated, false);
});

test("trend: improving, declining, stable, new", () => {
  const p = (...v) => v.map((average) => ({ average }));
  assert.equal(trendOf(p(3, 4, 7, 8)), "IMPROVING");
  assert.equal(trendOf(p(8, 7, 4, 3)), "DECLINING");
  assert.equal(trendOf(p(6, 6.5, 6, 6.4)), "STABLE");
  assert.equal(trendOf(p(5)), "NEW");
});

test("planner weaknesses drop categories that have clearly recovered", () => {
  const a = buildWeaknessAnalytics([
    S("a", 1, [T("OS", "Deadlock", 3)]),
    S("b", 3, [T("OS", "Scheduling", 4)]),
    S("c", 6, [T("OS", "Memory", 8)]),
    S("d", 8, [T("OS", "Paging", 9)]),
  ]);
  assert.equal(a.categories[0].repeated, true);
  assert.deepEqual(toPlannerWeaknesses(a), []);
});

test("adaptation validator clamps days, drops duplicates of existing tasks, caps at 8", () => {
  const v = makeAdaptationValidator({ firstDay: 3, lastDay: 6, existingTitles: ["Revise Joins"] });
  const out = v({
    explanation: "e",
    tasks: [
      { day: 1, title: "Revise joins!", category: "CORE_CS" }, // duplicate (normalised)
      { day: 1, title: "SQL window functions", category: "CORE_CS" }, // before firstDay -> 3
      { day: 99, title: "Index drills", category: "CORE_CS" }, // after lastDay -> 6
      ...Array.from({ length: 10 }, (_, i) => ({ day: 4, title: `Extra ${i}` })),
    ],
  });
  assert.equal(out.tasks.length, 8);
  assert.equal(out.tasks[0].day, 3);
  assert.equal(out.tasks[0].source, "INTERVIEW");
  assert.equal(out.tasks[1].day, 6);
  assert.ok(!out.tasks.some((t) => /revise joins/i.test(t.title)));
  assert.throws(() => v({ explanation: "e", tasks: [{ day: 3, title: "Revise Joins" }] })); // nothing new
});

// ---- service flow with stubbed DB + fake LLM ----
const profile = { _id: "p1" };
function setup({ appliedToPlan = false, plan = true } = {}) {
  const session = new InterviewSession({
    student: "507f1f77bcf86cd799439011", drive: "507f1f77bcf86cd799439012", interviewType: "TECHNICAL", difficulty: "MEDIUM", totalQuestions: 3,
    status: "COMPLETED", appliedToPlan,
    turns: [{ index: 0, question: "Q1", category: "DBMS", topic: "Joins", answer: "a", evaluation: { score: 3, missingPoints: ["left join semantics"] } }],
    report: { overallScore: 30, weakAreas: [{ category: "DBMS", topic: "Joins", average: 3 }] },
  });
  const doc = new PreparationPlan({
    student: "507f1f77bcf86cd799439011", drive: "507f1f77bcf86cd799439012", daysAvailable: 7, targetDate: new Date(Date.now() + 7 * 864e5),
    totalEstimatedHours: 5,
    tasks: [{ day: 1, title: "Arrays basics", completed: true, completedAt: new Date() }, { day: 2, title: "Revise OS" }],
  });
  const calls = { updates: [], claimReverted: false };
  StudentProfile.findOne = async () => profile;
  InterviewSession.findOne = async () => session;
  InterviewSession.findOneAndUpdate = async (q) => (session.appliedToPlan ? null : ((session.appliedToPlan = true), session));
  InterviewSession.updateOne = async (q, u) => { if (u.appliedToPlan === false) { calls.claimReverted = true; session.appliedToPlan = false; } };
  InterviewSession.find = () => ({ select() { return this; }, sort() { return this; }, limit() { return this; }, lean: async () => [session.toObject()] });
  PreparationPlan.findOne = async () => (plan ? doc : null);
  PlacementDrive.findById = async () => ({ _id: "d", jobRole: "Dev", companyName: "Acme", driveDate: new Date(Date.now() + 7 * 864e5) });
  PreparationPlan.findOneAndUpdate = async (q, u) => {
    calls.updates.push(u);
    if (u.$push.tasks) doc.tasks.push(...u.$push.tasks.$each);
    if (u.$push.adaptations) doc.adaptations.push(u.$push.adaptations);
    if (u.$push.skillGaps) doc.skillGaps.push(...u.$push.skillGaps.$each);
    return doc;
  };
  return { session, doc, calls };
}
const fakeLLM = (reply) => setProviderForTests({ isConfigured: () => true, chatJSON: async () => JSON.stringify(reply) });

test("applyInterviewToPlan appends INTERVIEW tasks, keeps existing progress, logs the explanation", async () => {
  const { session, doc } = setup();
  fakeLLM({ explanation: "Joins were weak, so I added practice.", tasks: [{ day: 2, title: "Practise SQL joins", category: "CORE_CS", priority: "HIGH", estimatedMinutes: 60 }] });
  const r = await planAdaptationService.applyInterviewToPlan("u1", "s1");
  assert.equal(r.addedTaskCount, 1);
  assert.equal(doc.tasks.length, 3);
  assert.equal(doc.tasks[0].completed, true); // existing progress untouched
  assert.equal(doc.tasks[2].source, "INTERVIEW");
  assert.match(doc.adaptations[0].explanation, /Joins/);
  assert.equal(doc.adaptations[0].addedTaskCount, 1);
  assert.equal(doc.skillGaps[0].topic, "Joins");
  assert.equal(session.appliedToPlan, true);
  await assert.rejects(planAdaptationService.applyInterviewToPlan("u1", "s1"), (e) => e.statusCode === 409); // no double apply
});

test("failed AI call releases the claim so the student can retry", async () => {
  const { session, calls } = setup();
  setProviderForTests({ isConfigured: () => true, chatJSON: async () => "garbage" });
  await assert.rejects(planAdaptationService.applyInterviewToPlan("u1", "s1"), (e) => e.statusCode === 502);
  assert.equal(calls.claimReverted, true);
  assert.equal(session.appliedToPlan, false);
});

test("requires an active plan", async () => {
  setup({ plan: false });
  fakeLLM({});
  await assert.rejects(planAdaptationService.applyInterviewToPlan("u1", "s1"), (e) => e.statusCode === 404);
});

test("no weak areas: plan unchanged, adaptation logged with zero tasks, no AI call", async () => {
  const { session, doc } = setup();
  session.turns[0].evaluation.score = 9;
  session.report.weakAreas = [];
  let llmCalled = false;
  setProviderForTests({ isConfigured: () => true, chatJSON: async () => { llmCalled = true; return "{}"; } });
  const r = await planAdaptationService.applyInterviewToPlan("u1", "s1");
  assert.equal(r.addedTaskCount, 0);
  assert.equal(llmCalled, false);
  assert.equal(doc.tasks.length, 2);
  assert.equal(doc.adaptations[0].addedTaskCount, 0);
});
