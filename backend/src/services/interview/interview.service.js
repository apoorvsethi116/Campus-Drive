import { InterviewSession } from "../../models/InterviewSession.model.js";
import { PlacementDrive } from "../../models/PlacementDrive.model.js";
import { applicationService } from "../application/application.service.js";
import { generateJSON } from "../../ai/llm.service.js";
import { AppError } from "../../utils/AppError.js";
import {
  START_SYSTEM, ANSWER_SYSTEM, REPORT_SYSTEM, candidateContext, wrapAnswer,
} from "./interview.prompts.js";
import { validateFirstQuestion, makeAnswerValidator, validateNarrative } from "./interview.validator.js";
import {
  allowedActions, adaptDifficulty, buildReportStats, fallbackNarrative, compareSessions,
} from "./interview.logic.js";

const locks = new Set(); // one LLM operation at a time per student/session (stops double submits)
async function withLock(key, fn) {
  if (locks.has(key)) throw new AppError("Your previous request is still being processed. Please wait a moment.", 409);
  locks.add(key);
  try {
    return await fn();
  } finally {
    locks.delete(key);
  }
}

const json = (v) => JSON.stringify(v, null, 1);
const truncate = (s, n) => (s.length > n ? `${s.slice(0, n)}…` : s);

async function loadOwned(userId, sessionId) {
  const profile = await applicationService.getProfileOrThrow(userId);
  const session = await InterviewSession.findOne({ _id: sessionId, student: profile._id });
  if (!session) throw new AppError("Interview not found", 404);
  return { profile, session };
}

function currentTurn(session) {
  return session.turns[session.turns.length - 1];
}

async function startInterview(userId, { driveId, interviewType, difficulty, totalQuestions }) {
  const profile = await applicationService.getProfileOrThrow(userId);
  const drive = await PlacementDrive.findById(driveId);
  if (!drive || drive.status === "DRAFT") throw new AppError("Placement drive not found", 404);

  if (await InterviewSession.exists({ student: profile._id, status: "IN_PROGRESS" })) {
    throw new AppError("You already have an interview in progress. Finish or abandon it first.", 409);
  }

  return withLock(`start:${profile._id}`, async () => {
    const first = await generateJSON({
      system: START_SYSTEM,
      user: json({ interviewType, difficulty, ...candidateContext(profile, drive) }),
      validate: validateFirstQuestion,
      temperature: 0.7,
      maxTokens: 500,
    });
    try {
      return await InterviewSession.create({
        student: profile._id,
        drive: drive._id,
        companyName: drive.companyName,
        jobRole: drive.jobRole,
        interviewType,
        difficulty,
        totalQuestions,
        turns: [{ index: 0, kind: "MAIN", difficulty, ...first }],
      });
    } catch (error) {
      if (error.code === 11000) throw new AppError("You already have an interview in progress.", 409);
      throw error;
    }
  });
}

async function submitAnswer(userId, sessionId, answerText) {
  return withLock(`session:${sessionId}`, async () => {
    // Load inside the lock so a queued duplicate request sees the saved state, not a stale copy.
    const { profile, session } = await loadOwned(userId, sessionId);
    if (session.status !== "IN_PROGRESS") throw new AppError("This interview is already finished.", 400);
    const turn = currentTurn(session);
    if (turn.answer !== null) throw new AppError("The current question has already been answered.", 409);

    const drive = await PlacementDrive.findById(session.drive);
    const mainAsked = session.turns.filter((t) => t.kind === "MAIN").length;
    const allowed = allowedActions({ currentKind: turn.kind, mainAsked, totalQuestions: session.totalQuestions });

    const scores = session.turns.filter((t) => t.evaluation).map((t) => t.evaluation.score);
    const targetDifficulty = adaptDifficulty(turn.difficulty || session.difficulty, scores);
    const previous = session.turns.filter((t) => t.evaluation);

    const result = await generateJSON({
      system: ANSWER_SYSTEM,
      user:
        json({
          interviewType: session.interviewType,
          targetDifficulty,
          allowedActions: [...allowed],
          ...candidateContext(profile, drive),
          history: previous.map((t) => ({ kind: t.kind, category: t.category, topic: t.topic, question: t.question, score: t.evaluation.score })),
          recentAnswers: previous.slice(-2).map((t) => ({ question: t.question, answer: truncate(t.answer, 600) })),
          currentQuestion: { kind: turn.kind, category: turn.category, topic: turn.topic, question: turn.question },
        }) + `\n\nCandidate's answer to currentQuestion:\n${wrapAnswer(answerText)}`,
      validate: makeAnswerValidator(allowed),
      temperature: 0.4,
      maxTokens: 1800,
    });

    turn.answer = answerText;
    turn.answeredAt = new Date();
    turn.evaluation = result.evaluation;

    let nextTurn = null;
    if (result.next.action === "END") {
      await finalize(session);
    } else {
      nextTurn = {
        index: turn.index + 1,
        kind: result.next.action === "FOLLOW_UP" ? "FOLLOW_UP" : "MAIN",
        category: result.next.category,
        topic: result.next.topic,
        question: result.next.question,
        difficulty: targetDifficulty,
      };
      session.turns.push(nextTurn);
    }
    await session.save();
    return { session, evaluation: result.evaluation, completed: session.status === "COMPLETED" };
  });
}

/** Scores are computed in code; the model only writes narrative. If it fails, a deterministic narrative is saved instead. */
async function finalize(session) {
  const stats = buildReportStats(session.turns);
  let narrative;
  let narrativeSource = "AI";
  try {
    narrative = await generateJSON({
      system: REPORT_SYSTEM,
      user: json({
        interviewType: session.interviewType,
        company: session.companyName,
        role: session.jobRole,
        scores: stats,
        transcript: session.turns.filter((t) => t.evaluation).map((t) => ({
          category: t.category, topic: t.topic, question: t.question, score: t.evaluation.score,
          missing: t.evaluation.missingPoints,
        })),
      }),
      validate: validateNarrative,
      temperature: 0.4,
      maxTokens: 1200,
    });
  } catch (error) {
    console.error("[interview] report narrative failed, using fallback:", error.message);
    narrative = fallbackNarrative(stats);
    narrativeSource = "FALLBACK";
  }
  session.report = { ...stats, ...narrative, narrativeSource };
  session.status = "COMPLETED";
  session.completedAt = new Date();
}

async function finishEarly(userId, sessionId) {
  return withLock(`session:${sessionId}`, async () => {
    const { session } = await loadOwned(userId, sessionId);
    if (session.status !== "IN_PROGRESS") throw new AppError("This interview is already finished.", 400);
    const last = currentTurn(session);
    if (last.answer === null) session.turns.pop(); // drop the unanswered question
    if (!session.turns.length) {
      session.status = "ABANDONED";
    } else {
      await finalize(session);
    }
    await session.save();
    return session;
  });
}

async function abandon(userId, sessionId) {
  const { session } = await loadOwned(userId, sessionId);
  if (session.status !== "IN_PROGRESS") throw new AppError("This interview is already finished.", 400);
  session.status = "ABANDONED";
  await session.save();
  return session;
}

async function getActive(userId) {
  const profile = await applicationService.getProfileOrThrow(userId);
  return InterviewSession.findOne({ student: profile._id, status: "IN_PROGRESS" });
}

async function get(userId, sessionId) {
  return (await loadOwned(userId, sessionId)).session;
}

async function list(userId) {
  const profile = await applicationService.getProfileOrThrow(userId);
  return InterviewSession.find({ student: profile._id, status: { $ne: "ABANDONED" } })
    .select("companyName jobRole interviewType difficulty totalQuestions status report.overallScore report.categoryScores completedAt createdAt")
    .sort({ createdAt: -1 })
    .limit(50);
}

async function progress(userId) {
  const profile = await applicationService.getProfileOrThrow(userId);
  const done = await InterviewSession.find({ student: profile._id, status: "COMPLETED" })
    .select("companyName jobRole interviewType difficulty report.overallScore report.categoryScores completedAt")
    .sort({ completedAt: 1 })
    .limit(30)
    .lean();
  const series = done.map((s) => ({
    _id: s._id, companyName: s.companyName, jobRole: s.jobRole, interviewType: s.interviewType,
    difficulty: s.difficulty, completedAt: s.completedAt,
    overallScore: s.report.overallScore, categoryScores: s.report.categoryScores,
  }));
  const [previous, latest] = series.slice(-2);
  return { series, comparison: series.length >= 2 ? compareSessions(latest, previous) : null };
}

export const interviewService = { startInterview, submitAnswer, finishEarly, abandon, getActive, get, list, progress };
