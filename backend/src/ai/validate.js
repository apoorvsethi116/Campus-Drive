/** Tiny helpers for validating/cleaning LLM output. They throw on structural problems and clamp/trim soft ones. */
export function str(v, { max = 2000, required = false, name = "field" } = {}) {
  if (v === undefined || v === null || v === "") {
    if (required) throw new Error(`${name} is missing`);
    return "";
  }
  return String(v).trim().slice(0, max);
}

export function num(v, { min = 0, max = 100, name = "number" } = {}) {
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`${name} must be a number`);
  return Math.min(max, Math.max(min, n));
}

export function arr(v, { max = 50, name = "list" } = {}) {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v)) throw new Error(`${name} must be a list`);
  return v.slice(0, max);
}

export function strList(v, opts = {}) {
  return arr(v, opts).map((x) => str(x, { max: opts.itemMax ?? 300 })).filter(Boolean);
}

export function oneOf(v, allowed, fallback) {
  const s = String(v ?? "").toUpperCase();
  return allowed.includes(s) ? s : fallback;
}
