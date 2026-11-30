import "./setup.js";
import test from "node:test";
import assert from "node:assert/strict";
import {
  allowedActions, resolveNext, adaptDifficulty, buildReportStats, compareSessions, dimensionMean,
} from "../src/services/interview/interview.logic.js";
import { makeAnswerValidator } from "../src/services/interview/interview.validator.js";

test("allowedActions: follow-up only after a MAIN question; END only when quota reached", () => {
  assert.deepEqual([...allowedActions({ currentKind: "MAIN", mainAsked: 2, totalQuestions: 5 })].sort(), ["FOLLOW_UP", "NEXT_QUESTION"]);
  assert.deepEqual([...allowedActions({ currentKind: "FOLLOW_UP", mainAsked: 2, totalQuestions: 5 })], ["NEXT_QUESTION"]);
  assert.deepEqual([...allowedActions({ currentKind: "MAIN", mainAsked: 5, totalQuestions: 5 })].sort(), ["END", "FOLLOW_UP"]);
  assert.deepEqual([...allowedActions({ currentKind: "FOLLOW_UP", mainAsked: 5, totalQuestions: 5 })], ["END"]);
});

test("resolveNext coerces illegal model choices", () => {
  const mid = allowedActions({ currentKind: "FOLLOW_UP", mainAsked: 1, totalQuestions: 5 });
  assert.equal(resolveNext({ action: "FOLLOW_UP", question: "Q?" }, mid).action, "NEXT_QUESTION");
  assert.throws(() => resolveNext({ action: "NEXT_QUESTION" }, mid)); // question mandatory
  const last = allowedActions({ currentKind: "FOLLOW_UP", mainAsked: 5, totalQuestions: 5 });
  assert.equal(resolveNext({ action: "NEXT_QUESTION", question: "Extra?" }, last).action, "END"); // cannot exceed quota
  const lastMain = allowedActions({ currentKind: "MAIN", mainAsked: 5, totalQuestions: 5 });
  assert.equal(resolveNext({ action: "FOLLOW_UP", question: "Why?" }, lastMain).action, "FOLLOW_UP");
  assert.equal(resolveNext({ action: "END" }, lastMain).action, "END");
});

test("adaptDifficulty moves with recent performance and stays in range", () => {
  assert.equal(adaptDifficulty("MEDIUM", [9, 8]), "HARD");
  assert.equal(adaptDifficulty("HARD", [9, 9]), "HARD");
  assert.equal(adaptDifficulty("MEDIUM", [2, 3]), "EASY");
  assert.equal(adaptDifficulty("EASY", [1, 1]), "EASY");
  assert.equal(adaptDifficulty("MEDIUM", [9]), "MEDIUM"); // not enough data
});

test("answer validator computes score from dimensions, ignoring a model-supplied score", () => {
  const v = makeAnswerValidator(allowedActions({ currentKind: "MAIN", mainAsked: 1, totalQuestions: 4 }));
  const out = v({
    evaluation: { score: 10, technicalCorrectness: 4, completeness: 6, relevance: 8, clarity: 6, problemSolving: null },
    next: { action: "NEXT_QUESTION", category: "dbms", topic: "Indexes", question: "What is an index?" },
  });
  assert.equal(out.evaluation.score, 6);
  assert.equal(out.evaluation.problemSolving, null);
  assert.equal(out.next.category, "DBMS");
  assert.throws(() => v({ next: { question: "x" } })); // no evaluation
});

const turn = (i, category, topic, score) => ({ index: i, category, topic, question: `Q${i}`, evaluation: { score } });

test("report stats are deterministic and flag weak areas", () => {
  const stats = buildReportStats([turn(0, "DSA", "Arrays", 8), turn(1, "DBMS", "Joins", 3), turn(2, "DBMS", "Indexes", 5), turn(3, "OS", "Deadlock", 7)]);
  assert.equal(stats.overallScore, 58); // mean 5.75 -> 58
  assert.deepEqual(stats.weakAreas.map((w) => w.category), ["DBMS"]);
  assert.equal(stats.weakAreas[0].topic, "Joins"); // weakest topic in the weak category
  assert.equal(stats.correctQuestions.length, 2);
  assert.equal(stats.improvementQuestions.length, 2);
});

test("compareSessions reports deltas", () => {
  const c = compareSessions(
    { overallScore: 70, categoryScores: [{ category: "DBMS", average: 7 }] },
    { overallScore: 55, categoryScores: [{ category: "DBMS", average: 4.5 }] }
  );
  assert.equal(c.overallDelta, 15);
  assert.equal(c.categoryDeltas[0].delta, 2.5);
  assert.equal(compareSessions(null, {}), null);
});

test("dimensionMean ignores non-applicable dimensions", () => {
  assert.equal(dimensionMean({ technicalCorrectness: 8, completeness: 6, relevance: 6, clarity: 8, problemSolving: null }), 7);
});
