# Implementation status

## Done
- Phase 1 (except live Groq check, see below), Phase 2 and Phase 3 and Phase 4 (backend + frontend).

## Pending
- Phase 5 (all optional/polish): explainable resume-to-job matching for recruiters (never overriding eligibility); TPO placement-readiness analytics (aggregate plan progress and interview scores per branch/drive, no individual sensitive data beyond what TPOs already see); security pass (helmet, request size limits, Redis-backed limiter if scaling out); deployment notes.
- Ideas, not required: auto-suggest "Update my plan" right when an interview completes; let students compare any two interviews, not only latest vs previous.
- Phase 5: optional resume matching, TPO readiness analytics, extra tests.

## Modified/added files (Phase 4)
- backend: `services/analytics/{weakness.logic,weakness.service}.js`, `services/planner/{adaptation,planAdaptation.service}.js`; edited `planner.service.js`, `planner.prompts.js`, `controllers/student/interview.controller.js`, `routes/student.routes.js`; test `phase4.test.js`.
- frontend: `components/student/{PlanUpdateCard,WeakTopics}.jsx`; edited `services/interview.service.js`, `InterviewRoom.jsx`, `Interviews.jsx`, `PreparationPlan.jsx`.

## Modified/added files (Phase 3)
- backend: `models/InterviewSession.model.js`, `services/interview/*` (logic, prompts, validator, service), `controllers/student/interview.controller.js`; edited `validators/ai.validator.js`, `routes/student.routes.js`; tests `interview.test.js`, `interview-flow.test.js`.
- frontend: `services/interview.service.js`, `pages/student/{Interviews,InterviewSetup,InterviewRoom}.jsx`, `components/student/InterviewReport.jsx`; edited `App.jsx`, `Sidebar.jsx`, `DriveDetails.jsx`.

## Modified/added files (Phases 1-2)
- backend: `src/ai/*`, `src/middleware/aiRateLimit.middleware.js`, `src/models/PreparationPlan.model.js`, `src/services/planner/*`, `src/controllers/student/plan.controller.js`, `src/validators/ai.validator.js`, `src/scripts/verifyGroq.js`, `tests/*`; edited `config/env.js`, `.env.example`, student/drive models, controllers, validators, routes, seed.
- frontend: `components/common/Toast.jsx`, `services/plan.service.js`, `pages/student/PreparationPlan.jsx`, `pages/student/PrepPlans.jsx`; edited `main.jsx`, `App.jsx`, `Sidebar.jsx`, `DriveDetails.jsx`, `Profile.jsx`, `DriveForm.jsx`.

## Verified
- 28 backend tests pass (`npm test`); all backend files pass `node --check`; routes import cleanly; frontend `vite build` succeeds.

## Not verified (known gaps)
- No live Groq call: my sandbox cannot reach api.groq.com. Run `npm run verify:groq` after setting `GROQ_API_KEY` and `GROQ_MODEL`.
- Interview flow is tested with a fake LLM and stubbed DB calls only. No end-to-end run against MongoDB (none available in my sandbox). Please run `npm run seed`, start both apps, and try the plan flow.

## Known issues / notes
- "Update my plan" is student-triggered (explicit, rate limited) rather than automatic. Applying an interview whose drive date has passed is refused.
- Weak topic names come from the LLM ("Joins" vs "SQL joins" may be counted separately), so "repeated" is decided at category level; topics are shown as detail.
- Locks and rate limits are in-memory (single instance).
- Interview answers are evaluated by the LLM, so scores can vary between runs; the five-dimension mean keeps them internally consistent.
- Evaluations are shown immediately after each answer, including the stronger answer; the TPO cannot yet see interview data (Phase 5).
- Rate limiter is in-memory (single instance).
- Students can generate a plan for any OPEN drive, eligible or not.
- JSON mode is used rather than strict json_schema because schema support varies by model; validation happens server-side.
