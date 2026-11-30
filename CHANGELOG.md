# Changelog

## Phase 1 — Foundation + Groq
- Added `groq-sdk` and a provider-agnostic AI layer (`backend/src/ai/`): JSON-mode calls, output validation with one corrective retry, timeouts, SDK retries, friendly 429/502/503/504 errors.
- Per-user in-memory rate limit for LLM routes (`AI_RATE_LIMIT_*`).
- `npm run verify:groq` for a single end-to-end Groq request.
- Fixes: regex injection in drive search; students could open DRAFT drives; `graduationYear` could not be edited.
- Optional new fields: `PlacementDrive.requiredSkills`, `StudentProfile.projects/experience/resumeSummary` (+ validators, TPO drive form, seed data).
- Test setup with built-in `node:test` (no new test deps).

## Phase 2 — Preparation planner
- `PreparationPlan` model (one ACTIVE plan per student+drive via partial unique index; older versions archived).
- Planner service: plan sized to days until drive (max 21), validated/normalised output, duplicate-generation lock, regenerate keeps completed tasks out of the new plan.
- Endpoints under `/api/student/plans`: list, get by drive, generate, regenerate, get, toggle task.
- Frontend: toast system, Preparation list + plan page (progress, daily tasks, regenerate), "AI Preparation Plan" button on drive page, richer profile form.

## Phase 3 — AI mock interviews
- `InterviewSession` model (turns with answer + evaluation embedded, report, `inputMode` field for future voice). Partial unique index: one IN_PROGRESS interview per student.
- Conversational flow: one LLM call per answer returns the evaluation and the next step (follow-up / next question / end). Server enforces the rules: max one follow-up per main question, question quota, no repeats via history, difficulty adapts to the last two scores.
- Scores are computed in code (mean of the five dimensions); the model only writes feedback text and the report narrative. If the narrative call fails, a deterministic report is saved instead.
- Candidate answers are delimited as untrusted data in prompts. Duplicate/concurrent submits are blocked by a per-session lock.
- Endpoints under `/api/student/interviews`: start, answer, finish, abandon, active, get, history, progress (latest-vs-previous comparison).
- Frontend: setup, chat-style interview room with per-answer feedback, report, history with progress chart and comparison; links from the drive page and sidebar.
- 11 new tests (logic, validators, and a full flow test with a fake provider and stubbed DB).

## Phase 4 — Improvement loop and analytics
- Weakness analytics (`services/analytics/`): per-category averages, per-session series, trend (improving/declining/stable), "repeated" = weak (<6/10) in 2+ interviews, plus recurring weak topics. Pure logic, unit tested.
- `POST /api/student/interviews/:id/apply-to-plan`: appends 3-8 tasks (`source: "INTERVIEW"`) to the ACTIVE plan for that drive, targeting this interview's weak areas and repeated weaknesses from history. Existing tasks and completion state are never edited; new skill gaps are added; an entry with the explanation is written to the plan's adaptation log. Applies once per interview (atomic claim, released if the AI call fails). No weak areas means no AI call and a zero-task log entry.
- Plan (re)generation now automatically receives repeated interview weaknesses.
- `GET /api/student/analytics/weak-topics`.
- Frontend: "Update my plan" card on the report (handles no-plan / already-applied states), weak-topics panel with trends on the Mock Interviews page, full adaptation log on the plan page.
- 8 new tests (28 total).
