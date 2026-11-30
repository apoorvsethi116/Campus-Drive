import { groqProvider } from "./providers/groq.provider.js";
import { AppError } from "../utils/AppError.js";

const PROVIDERS = { groq: groqProvider };
let override = null; // tests inject a fake provider here

export function setProviderForTests(provider) {
  override = provider;
}

function getProvider() {
  return override || PROVIDERS[process.env.AI_PROVIDER || "groq"] || groqProvider;
}

export function isAIConfigured() {
  return getProvider().isConfigured();
}

function parseJSON(text) {
  const cleaned = String(text).trim().replace(/^```(?:json)?\s*|\s*```$/g, "");
  return JSON.parse(cleaned);
}

/**
 * Ask the model for JSON and validate it before anything is saved.
 * `validate(raw)` must return the cleaned value or throw. If the model returns
 * malformed/invalid JSON we retry once, feeding the problem back to it.
 */
export async function generateJSON({ system, user, history = [], validate, temperature, maxTokens }) {
  const provider = getProvider();
  if (!provider.isConfigured()) {
    throw new AppError(
      "AI features are not configured. Set GROQ_API_KEY and GROQ_MODEL in backend/.env (see .env.example).",
      503
    );
  }

  const messages = [
    { role: "system", content: `${system}\n\nRespond with a single valid JSON object only. No prose, no markdown.` },
    ...history,
    { role: "user", content: user },
  ];

  let lastProblem = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    const msgs = attempt === 0 ? messages : [...messages, { role: "user", content: `Your previous reply was invalid (${lastProblem}). Return corrected JSON only.` }];
    const text = await provider.chatJSON({ messages: msgs, temperature, maxTokens });
    try {
      return validate(parseJSON(text));
    } catch (error) {
      lastProblem = error.message.slice(0, 200);
    }
  }
  throw new AppError("The AI returned an unusable response. Please try again.", 502);
}
