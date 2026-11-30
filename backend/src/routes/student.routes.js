import { Router } from "express";
import { authenticate } from "../middleware/auth.middleware.js";
import { authorizeRoles } from "../middleware/rbac.middleware.js";
import { validate } from "../middleware/validation.middleware.js";
import { updateProfileValidator } from "../validators/student.validator.js";
import {
  getProfile,
  updateProfile,
  listDrives,
  getDriveDetails,
} from "../controllers/student/student.controller.js";
import {
  applyToDrive,
  listApplications,
  getApplication,
  withdrawApplication,
} from "../controllers/student/application.controller.js";

import { aiRateLimit } from "../middleware/aiRateLimit.middleware.js";
import {
  driveIdParam, planIdParam, updateTaskValidator,
  startInterviewValidator, sessionIdParam, answerValidator,
} from "../validators/ai.validator.js";
import {
  generatePlan,
  regeneratePlan,
  getPlanForDrive,
  listPlans,
  getPlan,
  updateTask,
} from "../controllers/student/plan.controller.js";

import * as interview from "../controllers/student/interview.controller.js";

const router = Router();

// Every route below requires a logged-in user with the STUDENT role.
router.use(authenticate, authorizeRoles("STUDENT"));

router.get("/profile", getProfile);
router.patch("/profile", validate(updateProfileValidator), updateProfile);

router.get("/drives", listDrives);
router.get("/drives/:driveId", getDriveDetails);
router.post("/drives/:driveId/apply", applyToDrive);

router.get("/applications", listApplications);
router.get("/applications/:id", getApplication);
router.patch("/applications/:id/withdraw", withdrawApplication);

// --- AI preparation planner (LLM-backed routes are rate limited per user) ---
router.get("/plans", listPlans);
router.get("/plans/drive/:driveId", validate(driveIdParam), getPlanForDrive);
router.post("/plans/drive/:driveId", validate(driveIdParam), aiRateLimit, generatePlan);
router.post("/plans/drive/:driveId/regenerate", validate(driveIdParam), aiRateLimit, regeneratePlan);
router.get("/plans/:planId", validate(planIdParam), getPlan);
router.patch("/plans/:planId/tasks/:taskId", validate(updateTaskValidator), updateTask);

// --- AI mock interviews (static paths first so they are not captured by /:id) ---
router.get("/interviews", interview.history);
router.get("/interviews/progress", interview.progress);
router.get("/interviews/active", interview.active);
router.post("/interviews", validate(startInterviewValidator), aiRateLimit, interview.start);
router.get("/interviews/:id", validate(sessionIdParam), interview.getOne);
router.post("/interviews/:id/answer", validate(answerValidator), aiRateLimit, interview.answer);
router.post("/interviews/:id/finish", validate(sessionIdParam), aiRateLimit, interview.finish);
router.post("/interviews/:id/apply-to-plan", validate(sessionIdParam), aiRateLimit, interview.applyToPlan);
router.get("/analytics/weak-topics", interview.weakTopics);
router.post("/interviews/:id/abandon", validate(sessionIdParam), interview.abandon);

export default router;
