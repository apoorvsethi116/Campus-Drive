import { api } from "./api.js";

const LLM_TIMEOUT = { timeout: 60000 }; // evaluation calls can take a while

export const interviewService = {
  async start(payload) {
    const { data } = await api.post("/student/interviews", payload, LLM_TIMEOUT);
    return data.data.session;
  },
  async answer(id, answer) {
    const { data } = await api.post(`/student/interviews/${id}/answer`, { answer }, LLM_TIMEOUT);
    return data.data; // { session, evaluation, completed }
  },
  async finish(id) {
    const { data } = await api.post(`/student/interviews/${id}/finish`, null, LLM_TIMEOUT);
    return data.data.session;
  },
  async abandon(id) {
    await api.post(`/student/interviews/${id}/abandon`);
  },
  async getActive() {
    const { data } = await api.get("/student/interviews/active");
    return data.data.session;
  },
  async get(id) {
    const { data } = await api.get(`/student/interviews/${id}`);
    return { ...data.data.session, planInfo: data.data.planInfo }; // planInfo: { hasActivePlan } once completed
  },
  async applyToPlan(id) {
    const { data } = await api.post(`/student/interviews/${id}/apply-to-plan`, null, LLM_TIMEOUT);
    return data.data; // { plan, addedTaskCount, explanation? }
  },
  async weakTopics() {
    const { data } = await api.get("/student/analytics/weak-topics");
    return data.data; // { sessionCount, categories, repeatedWeakCategories }
  },
  async history() {
    const { data } = await api.get("/student/interviews");
    return data.data.sessions;
  },
  async progress() {
    const { data } = await api.get("/student/interviews/progress");
    return data.data; // { series, comparison }
  },
};
