import Groq from "groq-sdk";
import { env } from "../../config/env.js";
import { AppError } from "../../utils/AppError.js";

/**
 * Provider contract (any future provider must implement the same):
 *   isConfigured(): boolean
 *   chatJSON({ messages, temperature, maxTokens }): Promise<string>  // raw JSON text
 * Everything above this layer (llm.service.js) is provider-agnostic.
 */
let client;

function getClient() {
  if (!client) {
    client = new Groq({
      apiKey: env.ai.groqApiKey,
      ...(env.ai.groqBaseUrl ? { baseURL: env.ai.groqBaseUrl } : {}),
      timeout: env.ai.timeoutMs,
      maxRetries: env.ai.maxRetries, // SDK retries 429/5xx/connection errors with backoff
    });
  }
  return client;
}

function mapError(error) {
  const status = error?.status;
  if (status === 429) return new AppError("The AI service is busy right now. Please retry in a minute.", 429);
  if (status === 401 || status === 403) return new AppError("The AI service rejected the server's credentials. Contact the administrator.", 502);
  if (status === 404 || status === 400) return new AppError("The configured AI model is unavailable or the request was rejected. Check GROQ_MODEL.", 502);
  if (error?.name === "APIConnectionTimeoutError") return new AppError("The AI service took too long to respond. Please try again.", 504);
  return new AppError("The AI service is temporarily unavailable. Please try again.", 502);
}

export const groqProvider = {
  name: "groq",
  isConfigured: () => Boolean(env.ai.groqApiKey && env.ai.groqModel),

  async chatJSON({ messages, temperature = 0.4, maxTokens = 2500 }) {
    try {
      const completion = await getClient().chat.completions.create({
        model: env.ai.groqModel,
        messages,
        temperature,
        max_tokens: maxTokens,
        response_format: { type: "json_object" },
      });
      return completion.choices?.[0]?.message?.content ?? "";
    } catch (error) {
      console.error("[ai] Groq request failed:", error?.status, error?.message);
      throw mapError(error);
    }
  },
};
