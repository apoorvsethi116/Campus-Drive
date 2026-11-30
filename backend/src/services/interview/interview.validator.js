import { str, num, strList, oneOf } from "../../ai/validate.js";
import { INTERVIEW_CATEGORIES } from "../../models/InterviewSession.model.js";
import { resolveNext, dimensionMean } from "./interview.logic.js";

const question = (q) => ({
  category: oneOf(q.category, INTERVIEW_CATEGORIES, "OTHER"),
  topic: str(q.topic, { max: 100 }),
  question: str(q.question, { max: 800, required: true, name: "question" }),
});

export const validateFirstQuestion = (raw) => question(raw);

export function makeAnswerValidator(allowed) {
  return (raw) => {
    const e = raw.evaluation;
    if (!e || typeof e !== "object") throw new Error("evaluation is missing");
    const dim = (v, name) => Math.round(num(v, { min: 0, max: 10, name }));
    const evaluation = {
      technicalCorrectness: dim(e.technicalCorrectness, "technicalCorrectness"),
      completeness: dim(e.completeness, "completeness"),
      relevance: dim(e.relevance, "relevance"),
      clarity: dim(e.clarity, "clarity"),
      problemSolving: e.problemSolving === null || e.problemSolving === undefined ? null : dim(e.problemSolving, "problemSolving"),
      correctPoints: strList(e.correctPoints, { max: 6 }),
      missingPoints: strList(e.missingPoints, { max: 6 }),
      improvement: str(e.improvement, { max: 500 }),
      strongerAnswer: str(e.strongerAnswer, { max: 1200 }),
    };
    evaluation.score = dimensionMean(evaluation);

    const next = resolveNext(raw.next, allowed);
    return { evaluation, next: next.action === "END" ? next : { ...next, ...question(raw.next) } };
  };
}

export function validateNarrative(raw) {
  const out = {
    technicalStrengths: strList(raw.technicalStrengths, { max: 6 }),
    weakAreaSummary: strList(raw.weakAreaSummary, { max: 6 }),
    recommendations: strList(raw.recommendations, { max: 8 }),
    nextSteps: strList(raw.nextSteps, { max: 6 }),
  };
  if (!out.recommendations.length) throw new Error("recommendations missing");
  return out;
}
