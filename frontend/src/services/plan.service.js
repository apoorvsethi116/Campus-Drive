import { api } from "./api.js";

export const planService = {
  async list() {
    const { data } = await api.get("/student/plans");
    return data.data.plans;
  },
  async getForDrive(driveId) {
    const { data } = await api.get(`/student/plans/drive/${driveId}`);
    return data.data.plan; // null when no plan exists yet
  },
  async generate(driveId) {
    // LLM call: can take 10-30s, so allow a longer timeout than the default
    const { data } = await api.post(`/student/plans/drive/${driveId}`, null, { timeout: 60000 });
    return data.data.plan;
  },
  async regenerate(driveId) {
    const { data } = await api.post(`/student/plans/drive/${driveId}/regenerate`, null, { timeout: 60000 });
    return data.data.plan;
  },
  async setTaskCompleted(planId, taskId, completed) {
    const { data } = await api.patch(`/student/plans/${planId}/tasks/${taskId}`, { completed });
    return data.data.plan;
  },
};
