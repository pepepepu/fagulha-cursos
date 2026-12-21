import type { FastifyRequest } from "fastify";
import { createAttemptLimiter } from "../../lib/attempt-limiter";
import { UnauthorizedError } from "../../lib/errors";

const MINUTE = 60_000;
const LOGIN_WINDOW = 15 * MINUTE;

export const LOGIN_LIMITS = { perClient: 8, perEmail: 40, perAddress: 40 } as const;
export const REGISTER_LIMIT = 50;

export function clientAddress(request: FastifyRequest) {
  const forwarded = request.headers["cf-connecting-ip"];
  return typeof forwarded === "string" && forwarded ? forwarded : request.ip;
}

export function createAuthLimits() {
  const perClient = createAttemptLimiter({ limit: LOGIN_LIMITS.perClient, windowMs: LOGIN_WINDOW });
  const perEmail = createAttemptLimiter({ limit: LOGIN_LIMITS.perEmail, windowMs: LOGIN_WINDOW });
  const perAddress = createAttemptLimiter({ limit: LOGIN_LIMITS.perAddress, windowMs: LOGIN_WINDOW });
  const registrations = createAttemptLimiter({ limit: REGISTER_LIMIT, windowMs: 60 * MINUTE });

  return {
    async login<T>(address: string, email: string, attempt: () => Promise<T>): Promise<T> {
      const clientKey = `${address} ${email}`;
      const checks = [
        [perClient, clientKey],
        [perEmail, email],
        [perAddress, address],
      ] as const;
      checks.forEach(([limiter, key]) => limiter.assertAllowed(key));
      checks.forEach(([limiter, key]) => limiter.add(key));
      try {
        const result = await attempt();
        checks.forEach(([limiter, key]) => limiter.refund(key));
        perClient.clear(clientKey);
        return result;
      } catch (error) {
        if (!(error instanceof UnauthorizedError)) checks.forEach(([limiter, key]) => limiter.refund(key));
        throw error;
      }
    },
    register(address: string) {
      registrations.assertAllowed(address);
      registrations.add(address);
    },
  };
}
