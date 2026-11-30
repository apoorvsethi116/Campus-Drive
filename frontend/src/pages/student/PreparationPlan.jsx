import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Sparkles, RefreshCw, CheckCircle2, Circle, Clock } from "lucide-react";
import { planService } from "../../services/plan.service.js";
import { studentService } from "../../services/student.service.js";
import { Button } from "../../components/common/Button.jsx";
import { Badge } from "../../components/common/Badge.jsx";
import { Spinner } from "../../components/common/Spinner.jsx";
import { ErrorMessage } from "../../components/common/ErrorMessage.jsx";
import { EmptyState } from "../../components/common/EmptyState.jsx";
import { ConfirmDialog } from "../../components/common/ConfirmDialog.jsx";
import { useToast } from "../../components/common/Toast.jsx";
import { formatDate } from "../../utils/formatters.js";

const PRIORITY_TONE = { HIGH: "ineligible", MEDIUM: "pending", LOW: "neutral" };
const CATEGORY_LABEL = { DSA: "DSA", CORE_CS: "Core CS", TECHNICAL: "Technical", HR: "HR", REVISION: "Revision", PROJECT: "Project", OTHER: "Other" };

function ListBlock({ title, items }) {
  if (!items?.length) return null;
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-slate-600">
        {items.map((item, i) => <li key={i}>{item}</li>)}
      </ul>
    </div>
  );
}

export function PreparationPlan() {
  const { driveId } = useParams();
  const toast = useToast();
  const [drive, setDrive] = useState(null);
  const [plan, setPlan] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [confirmRegen, setConfirmRegen] = useState(false);
  const [pendingTask, setPendingTask] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [d, p] = await Promise.all([studentService.getDriveDetails(driveId), planService.getForDrive(driveId)]);
        if (!cancelled) { setDrive(d.drive); setPlan(p); }
      } catch (err) {
        if (!cancelled) setLoadError(err);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [driveId]);

  async function runGeneration(regenerate) {
    setIsGenerating(true);
    try {
      const next = regenerate ? await planService.regenerate(driveId) : await planService.generate(driveId);
      setPlan(next);
      toast.success(regenerate ? "Plan regenerated. Your earlier version is kept in history." : "Your preparation plan is ready.");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setIsGenerating(false);
      setConfirmRegen(false);
    }
  }

  async function toggleTask(task) {
    setPendingTask(task._id);
    try {
      setPlan(await planService.setTaskCompleted(plan._id, task._id, !task.completed));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setPendingTask(null);
    }
  }

  const tasksByDay = useMemo(() => {
    const map = new Map();
    (plan?.tasks || []).forEach((t) => map.set(t.day, [...(map.get(t.day) || []), t]));
    return [...map.entries()].sort((a, b) => a[0] - b[0]);
  }, [plan]);

  if (isLoading) return <div className="flex justify-center py-16"><Spinner size="lg" /></div>;
  if (loadError) return <ErrorMessage error={loadError} />;

  return (
    <div className="mx-auto max-w-4xl">
      <Link to={`/student/drives/${driveId}`} className="mb-4 flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700">
        <ArrowLeft className="h-4 w-4" /> Back to drive
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900">Preparation plan</h1>
          <p className="text-sm text-slate-500">{drive?.companyName} · {drive?.jobRole} · Drive on {formatDate(drive?.driveDate)}</p>
        </div>
        {plan && (
          <Button variant="secondary" onClick={() => setConfirmRegen(true)} isLoading={isGenerating}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" /> Regenerate
          </Button>
        )}
      </div>

      {!plan ? (
        <div className="mt-6">
          <EmptyState
            icon={Sparkles}
            title="No plan for this drive yet"
            description="We'll build a day-by-day plan from your profile, this drive's job description and the days left before it."
            action={<Button onClick={() => runGeneration(false)} isLoading={isGenerating}>{isGenerating ? "Generating (up to 30s)…" : "Generate AI Preparation Plan"}</Button>}
          />
        </div>
      ) : (
        <>
          <div className="mt-6 rounded-lg border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium text-slate-700">{plan.progress.completed} of {plan.progress.total} tasks done</span>
              <span className="numeric text-slate-500">{plan.progress.percent}% · ~{plan.totalEstimatedHours}h total · v{plan.version}</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={plan.progress.percent} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full bg-brand-500 transition-all" style={{ width: `${plan.progress.percent}%` }} />
            </div>
            <p className="mt-3 text-sm text-slate-600">{plan.summary}</p>
            {plan.adaptations?.length > 0 && (
              <div className="mt-3 rounded-lg bg-brand-50 px-3 py-2 text-xs text-brand-700">
                <p className="font-medium">Updated after your mock interviews</p>
                <ul className="mt-1 space-y-1">
                  {[...plan.adaptations].reverse().map((a, i) => (
                    <li key={i}><span className="text-brand-600">{formatDate(a.at)}{a.addedTaskCount ? ` · +${a.addedTaskCount} tasks` : ""}:</span> {a.explanation}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <ListBlock title="Your strengths" items={plan.strengths} />
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <h3 className="text-sm font-semibold text-slate-900">Skill gaps</h3>
              {plan.skillGaps.length === 0 ? <p className="mt-2 text-sm text-slate-500">No major gaps identified.</p> : (
                <ul className="mt-2 space-y-2">
                  {plan.skillGaps.map((g, i) => (
                    <li key={i} className="text-sm text-slate-600">
                      <Badge tone={PRIORITY_TONE[g.priority]}>{g.priority}</Badge> <span className="font-medium text-slate-800">{g.topic}</span>
                      {g.reason && <span className="block text-xs text-slate-500">{g.reason}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <ListBlock title="DSA practice" items={plan.dsaRecommendations} />
            <ListBlock title="Core CS" items={plan.coreCSPlan} />
            <ListBlock title="Technical interview" items={plan.technicalPrep} />
            <ListBlock title="HR preparation" items={plan.hrPrep} />
          </div>

          <h2 className="mt-8 font-display text-lg font-semibold text-slate-900">Daily tasks</h2>
          <div className="mt-3 space-y-4">
            {tasksByDay.map(([day, tasks]) => (
              <section key={day} aria-label={`Day ${day}`} className={`rounded-lg border bg-white p-4 ${day === plan.progress.currentDay ? "border-brand-500" : "border-slate-200"}`}>
                <h3 className="text-sm font-semibold text-slate-900">
                  Day {day} {day === plan.progress.currentDay && <Badge tone="brand">Today</Badge>}
                  {plan.revisionSchedule.find((r) => r.day === day) && <span className="ml-2 text-xs font-normal text-slate-500">Revision: {plan.revisionSchedule.find((r) => r.day === day).focus}</span>}
                </h3>
                <ul className="mt-2 divide-y divide-slate-100">
                  {tasks.map((t) => (
                    <li key={t._id} className="flex items-start gap-3 py-2.5">
                      <button
                        onClick={() => toggleTask(t)}
                        disabled={pendingTask === t._id}
                        aria-pressed={t.completed}
                        aria-label={`${t.completed ? "Mark incomplete" : "Mark complete"}: ${t.title}`}
                        className="mt-0.5 text-slate-400 hover:text-brand-600 disabled:opacity-50"
                      >
                        {t.completed ? <CheckCircle2 className="h-5 w-5 text-eligible" /> : <Circle className="h-5 w-5" />}
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className={`text-sm font-medium ${t.completed ? "text-slate-400 line-through" : "text-slate-800"}`}>{t.title}</p>
                        {t.description && <p className="text-xs text-slate-500">{t.description}</p>}
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <Badge tone="neutral">{CATEGORY_LABEL[t.category]}</Badge>
                          <Badge tone={PRIORITY_TONE[t.priority]}>{t.priority}</Badge>
                          <span className="flex items-center gap-1"><Clock className="h-3 w-3" aria-hidden="true" />{t.estimatedMinutes} min</span>
                          {t.source === "INTERVIEW" && <Badge tone="brand">From mock interview</Badge>}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </>
      )}

      <ConfirmDialog
        isOpen={confirmRegen}
        title="Regenerate this plan?"
        description="A new version is created from your current profile. Tasks you've already completed won't be repeated, and your old version stays in your history."
        confirmLabel="Regenerate"
        isLoading={isGenerating}
        onConfirm={() => runGeneration(true)}
        onCancel={() => setConfirmRegen(false)}
      />
    </div>
  );
}
