import { useState } from "react";
import { Link } from "react-router-dom";
import { Sparkles } from "lucide-react";
import { interviewService } from "../../services/interview.service.js";
import { Button } from "../common/Button.jsx";
import { useToast } from "../common/Toast.jsx";

/** Shown on a completed interview report: turns the interview's weaknesses into new plan tasks. */
export function PlanUpdateCard({ session }) {
  const toast = useToast();
  const [isApplying, setIsApplying] = useState(false);
  const [result, setResult] = useState(null);
  const [applied, setApplied] = useState(session.appliedToPlan);
  const planLink = `/student/plans/${session.drive}`;
  const hasWeakness = (session.report?.weakAreas || []).length > 0;

  async function apply() {
    setIsApplying(true);
    try {
      const r = await interviewService.applyToPlan(session._id);
      setResult(r);
      setApplied(true);
      toast.success(r.addedTaskCount ? `Added ${r.addedTaskCount} tasks to your plan.` : "Your plan needed no changes.");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setIsApplying(false);
    }
  }

  return (
    <div className="rounded-lg border border-brand-500/40 bg-brand-50 p-5">
      <h2 className="flex items-center gap-2 font-display text-base font-semibold text-slate-900">
        <Sparkles className="h-4 w-4 text-brand-600" aria-hidden="true" /> Turn this interview into preparation
      </h2>

      {applied ? (
        <div className="mt-2 text-sm text-slate-700">
          <p>{result?.explanation || "This interview has already been applied to your plan."}</p>
          <Link to={planLink} className="mt-2 inline-block font-medium text-brand-700 underline">View your updated plan</Link>
        </div>
      ) : !session.planInfo?.hasActivePlan ? (
        <p className="mt-2 text-sm text-slate-700">
          You don't have a preparation plan for this drive yet.{" "}
          <Link to={planLink} className="font-medium text-brand-700 underline">Generate one</Link>, then come back to add tasks from this interview.
        </p>
      ) : (
        <>
          <p className="mt-2 text-sm text-slate-700">
            {hasWeakness
              ? "We'll add targeted tasks for your weak areas to your existing plan. Your completed tasks and progress stay as they are."
              : "No weak areas this time. You can still log it, and your plan will stay unchanged."}
          </p>
          <Button onClick={apply} isLoading={isApplying} className="mt-3">{isApplying ? "Updating your plan…" : "Update my plan"}</Button>
        </>
      )}
    </div>
  );
}
