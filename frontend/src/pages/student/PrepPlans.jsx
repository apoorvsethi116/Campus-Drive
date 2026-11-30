import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Sparkles } from "lucide-react";
import { planService } from "../../services/plan.service.js";
import { Spinner } from "../../components/common/Spinner.jsx";
import { ErrorMessage } from "../../components/common/ErrorMessage.jsx";
import { EmptyState } from "../../components/common/EmptyState.jsx";
import { formatDate } from "../../utils/formatters.js";

export function PrepPlans() {
  const [plans, setPlans] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    planService.list().then(setPlans).catch(setError);
  }, []);

  if (error) return <ErrorMessage error={error} />;
  if (!plans) return <div className="flex justify-center py-16"><Spinner size="lg" /></div>;

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="font-display text-2xl font-semibold text-slate-900">Preparation</h1>
      <p className="mt-1 text-sm text-slate-500">Your AI preparation plans and progress.</p>
      <div className="mt-6">
        {plans.length === 0 ? (
          <EmptyState icon={Sparkles} title="No plans yet" description="Open a placement drive and choose “AI Preparation Plan”."
            action={<Link to="/student/drives" className="text-sm font-medium text-brand-600">Browse drives</Link>} />
        ) : (
          <ul className="space-y-3">
            {plans.map((p) => (
              <li key={p._id}>
                <Link to={`/student/plans/${p.drive?._id}`} className="block rounded-lg border border-slate-200 bg-white p-4 hover:border-brand-500">
                  <div className="flex items-center justify-between">
                    <p className="font-medium text-slate-900">{p.drive?.companyName} · {p.drive?.jobRole}</p>
                    <span className="numeric text-sm text-slate-500">{p.progress.percent}%</span>
                  </div>
                  <p className="text-xs text-slate-500">Drive on {formatDate(p.drive?.driveDate)} · {p.progress.completed}/{p.progress.total} tasks</p>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full bg-brand-500" style={{ width: `${p.progress.percent}%` }} /></div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
