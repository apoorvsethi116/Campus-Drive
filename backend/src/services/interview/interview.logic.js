/** Pure interview rules: no DB, no LLM. Unit tested in tests/interview.test.js. */
import { INTERVIEW_DIFFICULTIES } from "../../models/InterviewSession.model.js";

const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const round1 = (n) => Math.round(n * 10) / 10;

/** Which actions are legal after the current answer. */
export function allowedActions({ currentKind, mainAsked, totalQuestions }) {
  const allowed = new Set();
  if (currentKind === "MAIN") allowed.add("FOLLOW_UP"); // at most one follow-up per main question
  if (mainAsked < totalQuestions) allowed.add("NEXT_QUESTION");
  if (mainAsked >= totalQuestions) allowed.add("END");
  return allowed;
}

/** Force the model's suggestion into something legal. Returns {action, question?} or throws if unusable. */
export function resolveNext(next, allowed) {
  const question = String(next?.question ?? "").trim();
  let action = String(next?.action ?? "").toUpperCase();

  if (allowed.has("END") && !allowed.has("NEXT_QUESTION")) {
    // Final question group: the model may only follow up or end.
    return action === "FOLLOW_UP" && allowed.has("FOLLOW_UP") && question ? { action, question } : { action: "END" };
  }
  // More main questions still owed: a question is mandatory.
  if (!question) throw new Error("next.question is required");
  if (!allowed.has(action)) action = allowed.has("NEXT_QUESTION") ? "NEXT_QUESTION" : "FOLLOW_UP";
  return { action, question };
}

/** Raise/lower difficulty from the last two scores (0-10). */
export function adaptDifficulty(current, scores) {
  const recent = scores.slice(-2);
  if (recent.length < 2) return current;
  const avg = mean(recent);
  const i = INTERVIEW_DIFFICULTIES.indexOf(current);
  if (avg >= 8) return INTERVIEW_DIFFICULTIES[Math.min(i + 1, INTERVIEW_DIFFICULTIES.length - 1)];
  if (avg <= 4) return INTERVIEW_DIFFICULTIES[Math.max(i - 1, 0)];
  return current;
}

export function dimensionMean(e) {
  const dims = [e.technicalCorrectness, e.completeness, e.relevance, e.clarity, e.problemSolving].filter(
    (d) => typeof d === "number"
  );
  return round1(mean(dims));
}

/** Deterministic report numbers. The LLM only adds narrative on top; it never decides scores. */
export function buildReportStats(turns) {
  const answered = turns.filter((t) => t.evaluation);
  const byCat = new Map();
  for (const t of answered) {
    const c = byCat.get(t.category) || { scores: [], topics: new Map() };
    c.scores.push(t.evaluation.score);
    c.topics.set(t.topic, [...(c.topics.get(t.topic) || []), t.evaluation.score]);
    byCat.set(t.category, c);
  }
  const categoryScores = [...byCat].map(([category, c]) => ({
    category,
    average: round1(mean(c.scores)),
    count: c.scores.length,
  }));
  const weakAreas = [...byCat]
    .filter(([, c]) => mean(c.scores) < 6)
    .map(([category, c]) => {
      const [topic, scores] = [...c.topics].sort((a, b) => mean(a[1]) - mean(b[1]))[0];
      return { category, topic: topic || category, average: round1(mean(c.scores)) };
    })
    .sort((a, b) => a.average - b.average);
  const brief = (t) => ({ index: t.index, question: t.question, score: t.evaluation.score });
  return {
    overallScore: Math.round(mean(answered.map((t) => t.evaluation.score)) * 10),
    categoryScores,
    correctQuestions: answered.filter((t) => t.evaluation.score >= 7).map(brief),
    improvementQuestions: answered.filter((t) => t.evaluation.score < 6).map(brief),
    weakAreas,
  };
}

export function fallbackNarrative(stats) {
  const strong = stats.categoryScores.filter((c) => c.average >= 7).map((c) => c.category);
  return {
    technicalStrengths: strong.length ? strong.map((c) => `Solid performance in ${c}`) : [],
    weakAreaSummary: stats.weakAreas.map((w) => `${w.category} (${w.topic}) averaged ${w.average}/10`),
    recommendations: stats.weakAreas.map((w) => `Revise ${w.topic} and practise ${w.category} questions`),
    nextSteps: ["Review the evaluation of each answer", "Retake a mock interview after revising weak areas"],
  };
}

/** Compare the newest completed session with the one before it. */
export function compareSessions(latest, previous) {
  if (!latest || !previous) return null;
  const prevByCat = new Map((previous.categoryScores || []).map((c) => [c.category, c.average]));
  return {
    overallDelta: latest.overallScore - previous.overallScore,
    categoryDeltas: (latest.categoryScores || [])
      .filter((c) => prevByCat.has(c.category))
      .map((c) => ({ category: c.category, delta: round1(c.average - prevByCat.get(c.category)) })),
  };
}
