import "./setup.js";
import test from "node:test";
import assert from "node:assert/strict";
import { generateJSON, setProviderForTests } from "../src/ai/llm.service.js";
import { aiRateLimit, _resetRateLimitForTests } from "../src/middleware/aiRateLimit.middleware.js";
import { makePlanValidator } from "../src/services/planner/planner.validator.js";
import { computeDaysAvailable, toClientPlan } from "../src/services/planner/planner.service.js";

const fake = (replies) => {
  const calls = [];
  setProviderForTests({
    isConfigured: () => true,
    chatJSON: async (args) => {
      calls.push(args);
      return replies.shift();
    },
  });
  return calls;
};

test("generateJSON retries once on malformed JSON, then succeeds", async () => {
  const calls = fake(["not json", '{"ok":true}']);
  const out = await generateJSON({ system: "s", user: "u", validate: (r) => r });
  assert.deepEqual(out, { ok: true });
  assert.equal(calls.length, 2);
});

test("generateJSON fails with 502 after two unusable replies", async () => {
  fake(["{}", "{}"]);
  await assert.rejects(
    generateJSON({ system: "s", user: "u", validate: () => { throw new Error("bad"); } }),
    (e) => e.statusCode === 502
  );
});

test("generateJSON strips markdown fences", async () => {
  fake(['```json\n{"a":1}\n```']);
  assert.deepEqual(await generateJSON({ system: "s", user: "u", validate: (r) => r }), { a: 1 });
});

test("unconfigured provider yields 503, not a crash", async () => {
  setProviderForTests({ isConfigured: () => false });
  await assert.rejects(generateJSON({ system: "s", user: "u", validate: (r) => r }), (e) => e.statusCode === 503);
});

test("rate limiter blocks after the per-user max", () => {
  _resetRateLimitForTests();
  const req = { user: { _id: "u1" } };
  const res = { set() {} };
  let blocked = null;
  for (let i = 0; i < 25; i++) aiRateLimit(req, res, (err) => { if (err) blocked = err; });
  assert.equal(blocked.statusCode, 429);
});

test("plan validator clamps days/priorities and computes hours itself", () => {
  const validate = makePlanValidator(5);
  const out = validate({
    summary: "s",
    totalEstimatedHours: 999,
    tasks: [
      { day: 1, title: "Arrays", category: "dsa", priority: "urgent", estimatedMinutes: 60 },
      { day: 99, title: "DBMS", category: "CORE_CS", estimatedMinutes: 60 },
      { day: 3, title: "HR", category: "HR" },
    ],
  });
  assert.equal(out.tasks[0].category, "DSA");
  assert.equal(out.tasks[0].priority, "MEDIUM"); // invalid -> default
  assert.equal(out.tasks.at(-1).day, 5); // clamped
  assert.equal(out.totalEstimatedHours, 2.8); // 60+60+45 min
});

test("plan validator rejects plans with no tasks / no summary", () => {
  assert.throws(() => makePlanValidator(7)({ summary: "x", tasks: [] }));
  assert.throws(() => makePlanValidator(7)({ tasks: [{ day: 1, title: "a" }, { day: 2, title: "b" }, { day: 3, title: "c" }] }));
});

test("daysAvailable is clamped to 1..21", () => {
  const now = Date.now();
  assert.equal(computeDaysAvailable(now + 3600e3, now), 1);
  assert.equal(computeDaysAvailable(now + 5 * 864e5, now), 5);
  assert.equal(computeDaysAvailable(now + 90 * 864e5, now), 21);
});

test("toClientPlan computes progress", () => {
  const plan = toClientPlan({
    createdAt: new Date(), daysAvailable: 3,
    tasks: [{ day: 1, completed: true }, { day: 1, completed: false }, { day: 2, completed: false }],
  });
  assert.equal(plan.progress.percent, 33);
  assert.equal(plan.progress.byDay[0].completed, 1);
});
