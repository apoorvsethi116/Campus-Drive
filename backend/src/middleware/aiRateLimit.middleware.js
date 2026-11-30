import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";

// In-memory sliding window per user. Fine for a single instance; swap for Redis if scaled out.
const hits = new Map();

export function aiRateLimit(req, res, next) {
  const key = String(req.user?._id || req.ip);
  const now = Date.now();
  const windowStart = now - env.ai.rateLimitWindowMs;
  const recent = (hits.get(key) || []).filter((t) => t > windowStart);

  if (recent.length >= env.ai.rateLimitMax) {
    const retryAfter = Math.ceil((recent[0] + env.ai.rateLimitWindowMs - now) / 1000);
    res.set("Retry-After", String(retryAfter));
    return next(new AppError(`Too many AI requests. Try again in ${Math.ceil(retryAfter / 60)} minute(s).`, 429));
  }
  recent.push(now);
  hits.set(key, recent);
  next();
}

export function _resetRateLimitForTests() {
  hits.clear();
}
