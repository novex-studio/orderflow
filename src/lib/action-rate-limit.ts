import {authSecondaryStorage} from "@/lib/auth-secondary-storage";

type Bucket = {count: number; resetAt: number};
const memoryBuckets = new Map<string, Bucket>();

export async function consumeRateLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  if (!Number.isSafeInteger(limit) || limit < 1 || !Number.isSafeInteger(windowSeconds) || windowSeconds < 1) {
    throw new TypeError("Invalid rate limit configuration");
  }
  if (!authSecondaryStorage && process.env.VERCEL_ENV === "production") {
    // Production rate limits must be shared across serverless instances.
    return false;
  }
  if (authSecondaryStorage) {
    try {
      const count = await authSecondaryStorage.increment(`action-rate:${key}`, windowSeconds);
      return count <= limit;
    } catch (error) {
      console.error("[rate-limit] Redis unavailable; rejecting protected action", error);
      return false;
    }
  }
  const now = Date.now();
  const current = memoryBuckets.get(key);
  if (!current || current.resetAt <= now) {
    memoryBuckets.set(key, {count: 1, resetAt: now + windowSeconds * 1000});
    return true;
  }
  current.count += 1;
  return current.count <= limit;
}
