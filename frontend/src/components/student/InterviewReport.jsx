import { CheckCircle2, AlertTriangle } from "lucide-react";
import { Badge } from "../common/Badge.jsx";

export const CATEGORY_LABEL = {
  DSA: "DSA", DBMS: "DBMS", OS: "Operating Systems", CN: "Networks", OOP: "OOP",
  SYSTEM_DESIGN: "System Design", WEB: "Web", PROJECT: "Projects", BEHAVIORAL: "HR / Behavioral", OTHER: "Other",
};

export const scoreTone = (s) => (s >= 7 ? "eligible" : s >= 5 ? "pending" : "ineligible");

function List({ title, items, empty }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      {items?.length ? (
        <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-slate-600">{items.map((x, i) => <li key={i}>{x}</li>)}</ul>
      ) : <p className="mt-2 text-sm text-slate-500">{empty}</p>}
    </div>
  );
}

export function InterviewReport({ session }) {
  const r = session.report;
  if (!r) return null;
  const evaluated = session.turns.filter((t) => t.evaluation);

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-slate-200 bg-white p-5">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Overall score</p>
        <p className="numeric mt-1 text-4xl font-semibold text-slate-900">{r.overallScore}<span className="text-lg text-slate-400">/100</span></p>
        <div className="mt-4 space-y-2">
          {r.categoryScores.map((c) => (
            <div key={c.category}>
              <div className="flex justify-between text-xs text-slate-600">
                <span>{CATEGORY_LABEL[c.category] || c.category} ({c.count})</span><span className="numeric">{c.average}/10</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                <div className={`h-full ${c.average >= 7 ? "bg-eligible" : c.average >= 5 ? "bg-pending" : "bg-ineligible"}`} style={{ width: `${c.average * 10}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <List title="Technical strengths" items={r.technicalStrengths} empty="No standout strengths yet — keep practising." />
        <List title="Weak areas" items={r.weakAreaSummary} empty="No weak areas detected." />
        <List title="Recommendations" items={r.recommendations} empty="—" />
        <List title="Suggested next steps" items={r.nextSteps} empty="—" />
      </div>
      {r.narrativeSource === "FALLBACK" && (
        <p className="text-xs text-slate-500">The AI summary was unavailable, so this narrative was generated from your scores only.</p>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900"><CheckCircle2 className="h-4 w-4 text-eligible" aria-hidden="true" />Answered well ({r.correctQuestions.length})</h3>
          <ul className="mt-2 space-y-1 text-sm text-slate-600">{r.correctQuestions.map((q) => <li key={q.index}>{q.question} <span className="numeric text-slate-400">· {q.score}/10</span></li>)}</ul>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900"><AlertTriangle className="h-4 w-4 text-pending" aria-hidden="true" />Needs improvement ({r.improvementQuestions.length})</h3>
          <ul className="mt-2 space-y-1 text-sm text-slate-600">{r.improvementQuestions.map((q) => <li key={q.index}>{q.question} <span className="numeric text-slate-400">· {q.score}/10</span></li>)}</ul>
        </div>
      </div>

      <h2 className="pt-2 font-display text-lg font-semibold text-slate-900">Question by question</h2>
      {evaluated.map((t) => (
        <details key={t.index} className="rounded-lg border border-slate-200 bg-white p-4">
          <summary className="flex cursor-pointer items-center justify-between gap-3 text-sm font-medium text-slate-800">
            <span>{t.question}</span><Badge tone={scoreTone(t.evaluation.score)}>{t.evaluation.score}/10</Badge>
          </summary>
          <div className="mt-3 space-y-2 text-sm text-slate-600">
            <p><span className="font-medium text-slate-800">Your answer:</span> {t.answer}</p>
            {t.evaluation.correctPoints.length > 0 && <p><span className="font-medium text-eligible">Correct:</span> {t.evaluation.correctPoints.join("; ")}</p>}
            {t.evaluation.missingPoints.length > 0 && <p><span className="font-medium text-pending">Missing:</span> {t.evaluation.missingPoints.join("; ")}</p>}
            <p><span className="font-medium text-slate-800">Improve:</span> {t.evaluation.improvement}</p>
            <p className="rounded-lg bg-slate-50 p-3"><span className="font-medium text-slate-800">Stronger answer:</span> {t.evaluation.strongerAnswer}</p>
          </div>
        </details>
      ))}
    </div>
  );
}
