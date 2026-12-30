// In-memory counters: they start again from zero whenever the server restarts.

export const clientKey = req => req.ip || req.socket.remoteAddress || 'unknown';

// Sliding window for each client. `isBlocked` only looks; `take` also counts the call when it is allowed.
export function createRateLimiter({ limit, windowMs }) {
  const calls = new Map();
  const recent = key => (calls.get(key) || []).filter(timestamp => Date.now() - timestamp < windowMs);

  return {
    isBlocked: key => recent(key).length >= limit,
    take(key) {
      const active = recent(key);
      const allowed = active.length < limit;
      if (allowed) active.push(Date.now());
      calls.set(key, active);
      if (calls.size > 500) {
        for (const other of calls.keys()) if (!recent(other).length) calls.delete(other);
      }
      return allowed;
    }
  };
}

// One budget for everybody, renewed at midnight UTC.
export function createDailyBudget(limit) {
  let day = '';
  let used = 0;
  return {
    take() {
      const today = new Date().toISOString().slice(0, 10);
      if (today !== day) { day = today; used = 0; }
      if (used >= limit) return false;
      used += 1;
      return true;
    }
  };
}
