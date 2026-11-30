/** Pure weakness analytics over completed interview sessions. No DB, no LLM. */
const WEAK_BELOW = 6; // category/topic average under 6/10 counts as weak
const round1 = (n) => Math.round(n * 10) / 10;
const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const norm = (s) => String(s || "").trim().toLowerCase();

export function trendOf(series) {
  if (series.length < 2) return "NEW";
  const half = Math.floor(series.length / 2);
  const delta = mean(series.slice(-half).map((s) => s.average)) - mean(series.slice(0, half).map((s) => s.average));
  return delta >= 1 ? "IMPROVING" : delta <= -1 ? "DECLINING" : "STABLE";
}

/**
 * @param sessions [{ _id, completedAt, turns: [{ category, topic, evaluation: { score } }] }]
 * @returns categories sorted weakest first. `repeated` = weak in at least two sessions.
 */
export function buildWeaknessAnalytics(sessions) {
  const ordered = [...sessions].sort((a, b) => new Date(a.completedAt) - new Date(b.completedAt));
  const cats = new Map();

  for (const s of ordered) {
    const perCat = new Map();
    for (const t of s.turns || []) {
      if (!t.evaluation || typeof t.evaluation.score !== "number") continue;
      const arr = perCat.get(t.category) || [];
      arr.push(t);
      perCat.set(t.category, arr);
    }
    for (const [category, turns] of perCat) {
      const c = cats.get(category) || { category, series: [], topics: new Map() };
      c.series.push({ sessionId: String(s._id), completedAt: s.completedAt, average: round1(mean(turns.map((t) => t.evaluation.score))) });
      for (const t of turns) {
        if (t.evaluation.score >= WEAK_BELOW) continue;
        const key = norm(t.topic) || category;
        const topic = c.topics.get(key) || { topic: t.topic || category, scores: [] };
        topic.scores.push(t.evaluation.score);
        c.topics.set(key, topic);
      }
      cats.set(category, c);
    }
  }

  const categories = [...cats.values()].map((c) => {
    const sessionsWeak = c.series.filter((p) => p.average < WEAK_BELOW).length;
    return {
      category: c.category,
      sessionsSeen: c.series.length,
      sessionsWeak,
      average: round1(mean(c.series.map((p) => p.average))),
      latestAverage: c.series.at(-1).average,
      trend: trendOf(c.series),
      repeated: sessionsWeak >= 2,
      series: c.series,
      weakTopics: [...c.topics.values()]
        .map((t) => ({ topic: t.topic, count: t.scores.length, average: round1(mean(t.scores)) }))
        .sort((a, b) => b.count - a.count || a.average - b.average)
        .slice(0, 5),
    };
  });
  categories.sort((a, b) => a.average - b.average);
  return { sessionCount: ordered.length, categories, repeatedWeakCategories: categories.filter((c) => c.repeated).map((c) => c.category) };
}

/** Compact form handed to the LLM: only categories still weak, or weak repeatedly and not clearly recovered. */
export function toPlannerWeaknesses(analytics) {
  return analytics.categories
    .filter((c) => c.repeated || (c.latestAverage < WEAK_BELOW && c.sessionsSeen >= 1))
    .filter((c) => !(c.repeated && c.trend === "IMPROVING" && c.latestAverage >= WEAK_BELOW))
    .map((c) => ({
      category: c.category,
      weakTopics: c.weakTopics.map((t) => t.topic),
      averageScore: c.average,
      latestScore: c.latestAverage,
      interviewsSeen: c.sessionsSeen,
      interviewsWeak: c.sessionsWeak,
      trend: c.trend,
      repeated: c.repeated,
    }));
}
