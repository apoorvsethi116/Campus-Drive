import { plannerService } from "../../services/planner/planner.service.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";

export const generatePlan = asyncHandler(async (req, res) => {
  const plan = await plannerService.generatePlan(req.user._id, req.params.driveId, { regenerate: false });
  sendSuccess(res, { statusCode: 201, message: "Preparation plan generated", data: { plan } });
});

export const regeneratePlan = asyncHandler(async (req, res) => {
  const plan = await plannerService.generatePlan(req.user._id, req.params.driveId, { regenerate: true });
  sendSuccess(res, { message: "Preparation plan regenerated", data: { plan } });
});

export const getPlanForDrive = asyncHandler(async (req, res) => {
  const plan = await plannerService.getActivePlanForDrive(req.user._id, req.params.driveId);
  sendSuccess(res, { message: "Plan fetched", data: { plan } }); // plan may be null: "no plan yet" is not an error
});

export const listPlans = asyncHandler(async (req, res) => {
  const plans = await plannerService.listPlans(req.user._id, { includeArchived: req.query.includeArchived === "true" });
  sendSuccess(res, { message: "Plans fetched", data: { plans, count: plans.length } });
});

export const getPlan = asyncHandler(async (req, res) => {
  const plan = await plannerService.getPlan(req.user._id, req.params.planId);
  sendSuccess(res, { message: "Plan fetched", data: { plan } });
});

export const updateTask = asyncHandler(async (req, res) => {
  const plan = await plannerService.setTaskCompletion(req.user._id, req.params.planId, req.params.taskId, req.body.completed);
  sendSuccess(res, { message: "Task updated", data: { plan } });
});
