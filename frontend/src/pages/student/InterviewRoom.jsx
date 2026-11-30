import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Bot, User, ArrowLeft } from "lucide-react";
import { interviewService } from "../../services/interview.service.js";
import { InterviewReport, scoreTone } from "../../components/student/InterviewReport.jsx";
import { PlanUpdateCard } from "../../components/student/PlanUpdateCard.jsx";
import { Button } from "../../components/common/Button.jsx";
import { Badge } from "../../components/common/Badge.jsx";
import { Spinner } from "../../components/common/Spinner.jsx";
import { ErrorMessage } from "../../components/common/ErrorMessage.jsx";
import { ConfirmDialog } from "../../components/common/ConfirmDialog.jsx";
import { useToast } from "../../components/common/Toast.jsx";

const MAX = 4000;

function Feedback({ e }) {
  return (
    <div className="ml-10 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
      <div className="flex items-center gap-2">
        <Badge tone={scoreTone(e.score)}>{e.score}/10</Badge>
        <span className="text-xs text-slate-500">
          Correctness {e.technicalCorrectness} · Completeness {e.completeness} · Relevance {e.relevance} · Clarity {e.clarity}
          {e.problemSolving !== null && ` · Problem solving ${e.problemSolving}`}
        </span>
      </div>
      {e.correctPoints.length > 0 && <p className="mt-2"><span className="font-medium text-eligible">Good:</span> {e.correctPoints.join("; ")}</p>}
      {e.missingPoints.length > 0 && <p className="mt-1"><span className="font-medium text-pending">Missing:</span> {e.missingPoints.join("; ")}</p>}
      <p className="mt-1"><span className="font-medium text-slate-800">Tip:</span> {e.improvement}</p>
      <details className="mt-2"><summary className="cursor-pointer text-xs font-medium text-brand-700">See a stronger answer</summary><p className="mt-1">{e.strongerAnswer}</p></details>
    </div>
  );
}

export function InterviewRoom() {
  const { id } = useParams();
  const toast = useToast();
  const [session, setSession] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [answer, setAnswer] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [isEnding, setIsEnding] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    interviewService.get(id).then(setSession).catch(setLoadError);
  }, [id]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [session?.turns?.length, isSending]);

  async function send() {
    const text = answer.trim();
    if (!text || isSending) return;
    setIsSending(true);
    try {
      const result = await interviewService.answer(id, text);
      setAnswer("");
      if (result.completed) {
        setSession(await interviewService.get(id)); // includes planInfo for the "Update my plan" card
        toast.success("Interview complete. Your report is ready.");
      } else {
        setSession(result.session);
      }
    } catch (err) {
      toast.error(err.message); // the typed answer stays in the box so nothing is lost
    } finally {
      setIsSending(false);
    }
  }

  async function endNow() {
    setIsEnding(true);
    try {
      await interviewService.finish(id);
      setSession(await interviewService.get(id));
      setConfirmEnd(false);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setIsEnding(false);
    }
  }

  if (loadError) return <ErrorMessage error={loadError} />;
  if (!session) return <div className="flex justify-center py-16"><Spinner size="lg" /></div>;

  const header = (
    <div className="mb-4">
      <Link to="/student/interviews" className="mb-3 flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700"><ArrowLeft className="h-4 w-4" /> All interviews</Link>
      <h1 className="font-display text-2xl font-semibold text-slate-900">{session.companyName} · {session.jobRole}</h1>
      <p className="text-sm text-slate-500">{session.interviewType} interview · {session.difficulty} · {session.totalQuestions} questions</p>
    </div>
  );

  if (session.status === "ABANDONED") return <div className="mx-auto max-w-3xl">{header}<ErrorMessage error="This interview was abandoned." /></div>;
  if (session.status === "COMPLETED") return <div className="mx-auto max-w-3xl">{header}<div className="mb-4"><PlanUpdateCard session={session} /></div><InterviewReport session={session} /></div>;

  const mainDone = session.turns.filter((t) => t.kind === "MAIN" && t.answer !== null).length;
  const last = session.turns[session.turns.length - 1];
  const awaiting = last.answer === null;
  const answered = session.turns.some((t) => t.answer !== null);

  return (
    <div className="mx-auto flex max-w-3xl flex-col">
      {header}
      <div className="mb-3 flex items-center justify-between text-xs text-slate-500">
        <span>Question {Math.min(mainDone + 1, session.totalQuestions)} of {session.totalQuestions}{last.kind === "FOLLOW_UP" && " (follow-up)"}</span>
        <Button variant="ghost" onClick={() => setConfirmEnd(true)} className="!px-2 !py-1 text-xs">End interview</Button>
      </div>

      <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-4" aria-live="polite">
        {session.turns.map((t) => (
          <div key={t.index} className="space-y-2">
            <div className="flex gap-2">
              <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600"><Bot className="h-4 w-4" aria-label="Interviewer" /></span>
              <p className="rounded-lg bg-brand-50 px-3 py-2 text-sm text-slate-800">{t.question}</p>
            </div>
            {t.answer !== null && (
              <>
                <div className="flex flex-row-reverse gap-2">
                  <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600"><User className="h-4 w-4" aria-label="You" /></span>
                  <p className="whitespace-pre-wrap rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-800">{t.answer}</p>
                </div>
                {t.evaluation && <Feedback e={t.evaluation} />}
              </>
            )}
          </div>
        ))}
        {isSending && <p className="ml-10 flex items-center gap-2 text-sm text-slate-500"><Spinner size="sm" /> Evaluating your answer…</p>}
        <div ref={endRef} />
      </div>

      {awaiting && (
        <div className="mt-4">
          <label htmlFor="answer" className="sr-only">Your answer</label>
          <textarea
            id="answer" rows={5} value={answer} maxLength={MAX} disabled={isSending}
            onChange={(e) => setAnswer(e.target.value)}
            onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") send(); }}
            placeholder="Type your answer… (Ctrl+Enter to send)"
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus-visible:ring-2 focus-visible:ring-brand-500 disabled:bg-slate-50"
          />
          <div className="mt-2 flex items-center justify-between">
            <span className="numeric text-xs text-slate-400">{answer.length}/{MAX}</span>
            <Button onClick={send} isLoading={isSending} disabled={!answer.trim()}>Send answer</Button>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={confirmEnd}
        title="End this interview now?"
        description={answered ? "You'll get a report based on the questions answered so far." : "No questions have been answered yet, so this interview will be discarded."}
        confirmLabel="End interview"
        isLoading={isEnding}
        onConfirm={endNow}
        onCancel={() => setConfirmEnd(false)}
      />
    </div>
  );
}
