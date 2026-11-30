import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Mic, TrendingUp, TrendingDown } from "lucide-react";
import { interviewService } from "../../services/interview.service.js";
import { WeakTopics } from "../../components/student/WeakTopics.jsx";
import { Badge } from "../../components/common/Badge.jsx";
import { Spinner } from "../../components/common/Spinner.jsx";
import { ErrorMessage } from "../../components/common/ErrorMessage.jsx";
import { EmptyState } from "../../components/common/EmptyState.jsx";
import { scoreTone, CATEGORY_LABEL } from "../../components/student/InterviewReport.jsx";
import { formatDate } from "../../utils/formatters.js";

export function Interviews() {
  const [sessions, setSessions] = useState(null);
  const [progress, setProgress] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    Promise.all([interviewService.history(), interviewService.progress(), interviewService.weakTopics()])
      .then(([s, p, a]) => { setSessions(s); setProgress(p); setAnalytics(a); })
      .catch(setError);
  }, []);

  if (error) return <ErrorMessage error={error} />;
  if (!sessions) return <div className="flex justify-center py-16"><Spinner size="lg" /></div>;

  const inProgress = sessions.find((s) => s.status === "IN_PROGRESS");
  const cmp = progress?.comparison;
  const series = progress?.series || [];

  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900">Mock interviews</h1>
          <p className="mt-1 text-sm text-slate-500">Practise company-specific interviews and track your progress.</p>
        </div>
        <Link to="/student/interviews/new" className="rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-600">New interview</Link>
      </div>

      {inProgress && (
        <Link to={`/student/interviews/${inProgress._id}`} className="mt-4 block rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-pending">
          You have an interview in progress ({inProgress.companyName}). Click to continue.
        </Link>
      )}

      {series.length >= 2 && (
        <div className="mt-6 rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Your progress</h2>
          <div className="mt-3 flex h-24 items-end gap-2" role="img" aria-label={`Overall scores over time: ${series.map((s) => s.overallScore).join(", ")}`}>
            {series.map((s) => (
              <div key={s._id} className="flex flex-1 flex-col items-center justify-end gap-1">
                <span className="numeric text-[10px] text-slate-500">{s.overallScore}</span>
                <div className="w-full rounded-t bg-brand-500" style={{ height: `${Math.max(s.overallScore, 4)}%` }} title={`${s.companyName}: ${s.overallScore}`} />
              </div>
            ))}
          </div>
          {cmp && (
            <div className="mt-4 text-sm text-slate-600">
              <p className="flex items-center gap-1.5">
                {cmp.overallDelta >= 0 ? <TrendingUp className="h-4 w-4 text-eligible" aria-hidden="true" /> : <TrendingDown className="h-4 w-4 text-ineligible" aria-hidden="true" />}
                Latest vs previous: <span className="numeric font-medium">{cmp.overallDelta >= 0 ? "+" : ""}{cmp.overallDelta}</span> points overall
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {cmp.categoryDeltas.map((c) => (
                  <Badge key={c.category} tone={c.delta > 0 ? "eligible" : c.delta < 0 ? "ineligible" : "neutral"}>
                    {CATEGORY_LABEL[c.category] || c.category} {c.delta > 0 ? "+" : ""}{c.delta}
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <WeakTopics analytics={analytics} />

      <div className="mt-6">
        {sessions.length === 0 ? (
          <EmptyState icon={Mic} title="No interviews yet" description="Start a mock interview tailored to one of the placement drives."
            action={<Link to="/student/interviews/new" className="text-sm font-medium text-brand-600">Start your first interview</Link>} />
        ) : (
          <ul className="space-y-3">
            {sessions.map((s) => (
              <li key={s._id}>
                <Link to={`/student/interviews/${s._id}`} className="flex items-center justify-between rounded-lg border border-slate-200 bg-white p-4 hover:border-brand-500">
                  <div>
                    <p className="font-medium text-slate-900">{s.companyName} · {s.jobRole}</p>
                    <p className="text-xs text-slate-500">{s.interviewType} · {s.difficulty} · {formatDate(s.completedAt || s.createdAt)}</p>
                  </div>
                  {s.status === "COMPLETED" ? <Badge tone={scoreTone(s.report.overallScore / 10)}>{s.report.overallScore}/100</Badge> : <Badge tone="pending">In progress</Badge>}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
