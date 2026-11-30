// Usage: npm run verify:groq   (needs GROQ_API_KEY and GROQ_MODEL in backend/.env)
import "../config/env.js";
import { generateJSON } from "../ai/llm.service.js";

try {
  const result = await generateJSON({
    system: "You are a connectivity check.",
    user: 'Return {"status":"ok","note":"<one short sentence>"}',
    validate: (r) => {
      if (r.status !== "ok") throw new Error("status must be ok");
      return r;
    },
    maxTokens: 1024,
  });
  console.log("[verify:groq] SUCCESS", result);
} catch (error) {
  console.error("[verify:groq] FAILED:", error.message);
  process.exit(1);
}
