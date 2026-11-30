import { interviewService } from "../../services/interview/interview.service.js";
import { planAdaptationService } from "../../services/planner/planAdaptation.service.js";
import { getWeaknessAnalytics } from "../../services/analytics/weakness.service.js";
import { applicationService } from "../../services/application/application.service.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";

export const start = asyncHandler(async (req, res) => {
  const session = await interviewService.startInterview(req.user._id, req.body);
  sendSuccess(res, { statusCode: 201, message: "Interview started", data: { session } });
});

export const answer = asyncHandler(async (req, res) => {
  const { session, evaluation, completed } = await interviewService.submitAnswer(req.user._id, req.params.id, req.body.answer);
  sendSuccess(res, { message: completed ? "Interview completed" : "Answer evaluated", data: { session, evaluation, completed } });
});

export const finish = asyncHandler(async (req, res) => {
  const session = await interviewService.finishEarly(req.user._id, req.params.id);
  sendSuccess(res, { message: "Interview ended", data: { session } });
});

export const abandon = asyncHandler(async (req, res) => {
  const session = await interviewService.abandon(req.user._id, req.params.id);
  sendSuccess(res, { message: "Interview abandoned", data: { session } });
});

export const active = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Active interview", data: { session: await interviewService.getActive(req.user._id) } });
});

export const getOne = asyncHandler(async (req, res) => {
  const session = await interviewService.get(req.user._id, req.params.id);
  const planInfo = session.status === "COMPLETED"
    ? { hasActivePlan: await planAdaptationService.hasActivePlan(req.user._id, session.drive) }
    : null;
  sendSuccess(res, { message: "Interview fetched", data: { session, planInfo } });
});

export const applyToPlan = asyncHandler(async (req, res) => {
  const result = await planAdaptationService.applyInterviewToPlan(req.user._id, req.params.id);
  sendSuccess(res, { message: result.addedTaskCount ? "Preparation plan updated" : "No plan changes needed", data: result });
});

export const weakTopics = asyncHandler(async (req, res) => {
  const profile = await applicationService.getProfileOrThrow(req.user._id);
  sendSuccess(res, { message: "Weakness analytics fetched", data: await getWeaknessAnalytics(profile._id) });
});

export const history = asyncHandler(async (req, res) => {
  const sessions = await interviewService.list(req.user._id);
  sendSuccess(res, { message: "Interviews fetched", data: { sessions, count: sessions.length } });
});

export const progress = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Progress fetched", data: await interviewService.progress(req.user._id) });
});
