import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { studentService } from "../../services/student.service.js";
import { interviewService } from "../../services/interview.service.js";
import { Select } from "../../components/common/Select.jsx";
import { Button } from "../../components/common/Button.jsx";
import { Spinner } from "../../components/common/Spinner.jsx";
import { ErrorMessage } from "../../components/common/ErrorMessage.jsx";
import { EmptyState } from "../../components/common/EmptyState.jsx";
import { useToast } from "../../components/common/Toast.jsx";

const TYPES = [
  { value: "TECHNICAL", label: "Technical" },
  { value: "HR", label: "HR" },
  { value: "MIXED", label: "Mixed (technical + HR)" },
];
const DIFFICULTIES = [{ value: "EASY", label: "Easy" }, { value: "MEDIUM", label: "Medium" }, { value: "HARD", label: "Hard" }];

export function InterviewSetup() {
  const navigate = useNavigate();
  const toast = useToast();
  const [params] = useSearchParams();
  const [drives, setDrives] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [form, setForm] = useState({ driveId: params.get("driveId") || "", interviewType: "MIXED", difficulty: "MEDIUM", totalQuestions: "5" });
  const [isStarting, setIsStarting] = useState(false);

  useEffect(() => {
    studentService.listDrives().then((r) => setDrives(r.drives)).catch(setLoadError);
  }, []);

  const selected = drives?.find((d) => d._id === form.driveId);
  const set = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    if (!form.driveId) return toast.error("Choose a placement drive first.");
    setIsStarting(true);
    try {
      const session = await interviewService.start({ ...form, totalQuestions: Number(form.totalQuestions) });
      navigate(`/student/interviews/${session._id}`);
    } catch (err) {
      if (err.statusCode === 409) {
        const active = await interviewService.getActive().catch(() => null);
        if (active) return navigate(`/student/interviews/${active._id}`);
      }
      toast.error(err.message);
    } finally {
      setIsStarting(false);
    }
  }

  if (loadError) return <ErrorMessage error={loadError} />;
  if (!drives) return <div className="flex justify-center py-16"><Spinner size="lg" /></div>;
  if (drives.length === 0) return <EmptyState title="No placement drives available" description="Mock interviews are tailored to a drive. Check back when drives are open." />;

  return (
    <div className="mx-auto max-w-lg">
      <h1 className="font-display text-2xl font-semibold text-slate-900">New mock interview</h1>
      <p className="mt-1 text-sm text-slate-500">Questions are generated from the drive's job description and your profile.</p>
      <form onSubmit={submit} className="mt-6 flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-6">
        <Select id="driveId" name="driveId" label="Placement drive" value={form.driveId} onChange={set} placeholder="Select a drive"
          options={drives.map((d) => ({ value: d._id, label: `${d.companyName} — ${d.jobRole}` }))} />
        {selected && <p className="-mt-2 text-xs text-slate-500">Role: {selected.jobRole}</p>}
        <Select id="interviewType" name="interviewType" label="Interview type" value={form.interviewType} onChange={set} options={TYPES} />
        <Select id="difficulty" name="difficulty" label="Starting difficulty (adapts to your answers)" value={form.difficulty} onChange={set} options={DIFFICULTIES} />
        <Select id="totalQuestions" name="totalQuestions" label="Number of questions" value={form.totalQuestions} onChange={set}
          options={[3, 5, 7, 10].map((n) => ({ value: String(n), label: `${n} questions` }))} />
        <Button type="submit" isLoading={isStarting}>{isStarting ? "Preparing your interviewer…" : "Start interview"}</Button>
      </form>
    </div>
  );
}
