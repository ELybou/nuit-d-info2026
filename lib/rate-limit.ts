type RateLimitEntry = {
  count: number;
  resetAt: number;
};

const WINDOW_MS = 60_000;
const MAX_MESSAGES_PER_WINDOW = 5;
const MAX_TRACKED_ADDRESSES = 10_000;
const requests = new Map<string, RateLimitEntry>();

export function checkPostRateLimit(address: string, now = Date.now()) {
  let entry = requests.get(address);

  if (!entry || entry.resetAt <= now) {
    entry = { count: 0, resetAt: now + WINDOW_MS };
  }

  if (entry.count >= MAX_MESSAGES_PER_WINDOW) {
    requests.set(address, entry);
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }

  entry.count += 1;
  requests.delete(address);
  requests.set(address, entry);

  if (requests.size > MAX_TRACKED_ADDRESSES) {
    const oldestAddress = requests.keys().next().value;
    if (oldestAddress) requests.delete(oldestAddress);
  }

  return { allowed: true, retryAfterSeconds: 0 };
}
