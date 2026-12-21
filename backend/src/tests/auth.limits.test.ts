import type { FastifyInstance } from "fastify";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAttemptLimiter } from "../lib/attempt-limiter";

vi.mock("../lib/prisma", async () => (await import("./support/database")).createTestDatabase());

const { buildApp } = await import("../app");
const { LOGIN_LIMITS, REGISTER_LIMIT } = await import("../modules/auth/auth.limits");

describe("limitador de tentativas", () => {
  it("bloqueia no limite, informa a espera e libera quando a janela acaba", () => {
    let time = 0;
    const limiter = createAttemptLimiter({ limit: 2, windowMs: 60_000, now: () => time });
    limiter.add("a");
    limiter.assertAllowed("a");
    limiter.add("a");
    time = 10_000;
    expect(() => limiter.assertAllowed("a")).toThrow(expect.objectContaining({ statusCode: 429, retryAfterSeconds: 50 }));
    expect(() => limiter.assertAllowed("b")).not.toThrow();
    time = 60_000;
    expect(() => limiter.assertAllowed("a")).not.toThrow();
  });
});

describe("login e cadastro", () => {
  const password = "senha-de-teste";
  let app: FastifyInstance;
  beforeEach(async () => {
    app = await buildApp();
  });
  afterEach(() => app.close());

  const send = (url: string, payload: object, address = "203.0.113.1") =>
    app.inject({ method: "POST", url, payload, headers: { "cf-connecting-ip": address } });
  const repeat = async (times: number, run: (index: number) => Promise<unknown>) => {
    for (let index = 0; index < times; index += 1) await run(index);
  };
  const signUp = async (email: string) => {
    await send("/auth/register", { name: "Pessoa", email, password });
    return email;
  };

  it("bloqueia após senhas erradas, sem afetar a mesma conta em outro endereço", async () => {
    const email = await signUp("bloqueio@example.test");
    await repeat(LOGIN_LIMITS.perClient, () => send("/auth/login", { email, password: "errada-123" }));
    const blocked = await send("/auth/login", { email, password });
    expect(blocked.statusCode).toBe(429);
    expect(blocked.json().error).toBe("TOO_MANY_REQUESTS");
    expect(Number(blocked.headers["retry-after"])).toBeGreaterThan(0);
    expect((await send("/auth/login", { email, password }, "203.0.113.2")).statusCode).toBe(200);
  });

  it("não aceita rajada simultânea acima do limite", async () => {
    const attempts = Array.from({ length: LOGIN_LIMITS.perClient + 4 }, () =>
      send("/auth/login", { email: "rajada@example.test", password: "errada-123" }),
    );
    const statuses = (await Promise.all(attempts)).map((response) => response.statusCode);
    expect(statuses.filter((status) => status === 401)).toHaveLength(LOGIN_LIMITS.perClient);
  });

  it("limita a conta mesmo quando o endereço muda", async () => {
    const email = "distribuido@example.test";
    await repeat(LOGIN_LIMITS.perEmail, (index) =>
      send("/auth/login", { email, password: "errada-123" }, `198.51.100.${index}`),
    );
    expect((await send("/auth/login", { email, password: "errada-123" }, "192.0.2.1")).statusCode).toBe(429);
  });

  it("entrar com a senha certa não consome tentativas", async () => {
    const email = await signUp("frequente@example.test");
    await repeat(LOGIN_LIMITS.perClient + 2, async () => {
      expect((await send("/auth/login", { email, password })).statusCode).toBe(200);
    });
  });

  it("limita cadastros em massa do mesmo endereço", async () => {
    const payload = { name: "Pessoa", email: await signUp("massa@example.test"), password };
    await repeat(REGISTER_LIMIT - 1, () => send("/auth/register", payload));
    expect((await send("/auth/register", payload)).statusCode).toBe(429);
  });
});
