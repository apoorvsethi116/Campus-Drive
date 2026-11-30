import { TrendingUp, TrendingDown, Minus, Repeat } from "lucide-react";
import { Badge } from "../common/Badge.jsx";
import { CATEGORY_LABEL } from "./InterviewReport.jsx";

const TREND = {
  IMPROVING: { label: "Improving", tone: "eligible", Icon: TrendingUp },
  DECLINING: { label: "Declining", tone: "ineligible", Icon: TrendingDown },
  STABLE: { label: "Stable", tone: "neutral", Icon: Minus },
  NEW: { label: "First attempt", tone: "neutral", Icon: Minus },
};

function Spark({ series }) {
  return (
    <div className="flex h-8 items-end gap-1" role="img" aria-label={`Scores over time: ${series.map((p) => p.average).join(", ")}`}>
      {series.map((p) => (
        <div key={p.sessionId} title={`${p.average}/10`} style={{ height: `${Math.max(p.average * 10, 8)}%` }}
          className={`w-2 rounded-t ${p.average >= 7 ? "bg-eligible" : p.average >= 6 ? "bg-pending" : "bg-ineligible"}`} />
      ))}
    </div>
  );
}

export function WeakTopics({ analytics }) {
  if (!analytics || analytics.sessionCount === 0) return null;
  const rows = analytics.categories;

  return (
    <div className="mt-6 rounded-lg border border-slate-200 bg-white p-5">
      <h2 className="text-sm font-semibold text-slate-900">Strengths and weak topics over time</h2>
      <p className="mt-1 text-xs text-slate-500">Across your last {analytics.sessionCount} completed interview{analytics.sessionCount > 1 ? "s" : ""}. Under 6/10 counts as weak.</p>
      <ul className="mt-3 divide-y divide-slate-100">
        {rows.map((c) => {
          const t = TREND[c.trend];
          return (
            <li key={c.category} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-slate-800">
                  {CATEGORY_LABEL[c.category] || c.category}
                  {c.repeated && <span className="ml-2 inline-flex items-center gap-1 text-xs font-normal text-ineligible"><Repeat className="h-3 w-3" aria-hidden="true" />Weak in {c.sessionsWeak} interviews</span>}
                </p>
                {c.weakTopics.length > 0 && <p className="text-xs text-slate-500">Trouble spots: {c.weakTopics.map((x) => x.topic).join(", ")}</p>}
              </div>
              <Spark series={c.series} />
              <span className="numeric w-14 text-right text-sm text-slate-700">{c.average}/10</span>
              <Badge tone={t.tone}><t.Icon className="h-3 w-3" aria-hidden="true" />{t.label}</Badge>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
