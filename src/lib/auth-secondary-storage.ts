import {Redis} from "@upstash/redis";
import type {SecondaryStorage} from "better-auth";

const prefix = "orderflow:better-auth:";
const incrementWithExpiry = `
local value = redis.call("INCR", KEYS[1])
if value == 1 then
  redis.call("EXPIRE", KEYS[1], ARGV[1])
end
return value
`;

export function createAuthSecondaryStorage(url?: string, token?: string): SecondaryStorage | undefined {
  if (!url || !token) return undefined;

  const redis = new Redis({url, token, enableTelemetry: false});

  return {
    get: (key) => redis.get(`${prefix}${key}`),
    getAndDelete: (key) => redis.getdel(`${prefix}${key}`),
    async increment(key, ttl) {
      if (!Number.isSafeInteger(ttl) || ttl <= 0) {
        throw new TypeError("Redis increment TTL must be a positive integer");
      }
      const value = await redis.eval<number>(incrementWithExpiry, [`${prefix}${key}`], [ttl]);
      return Number(value);
    },
    async set(key, value, ttl) {
      if (ttl && ttl > 0) {
        await redis.set(`${prefix}${key}`, value, {ex: ttl});
      } else {
        await redis.set(`${prefix}${key}`, value);
      }
    },
    async delete(key) {
      await redis.del(`${prefix}${key}`);
    }
  };
}

export const authSecondaryStorage = createAuthSecondaryStorage(
  process.env.UPSTASH_REDIS_REST_URL,
  process.env.UPSTASH_REDIS_REST_TOKEN
);
