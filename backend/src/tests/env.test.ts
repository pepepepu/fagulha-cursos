import { describe, expect, it } from "vitest";
import { parseEnv } from "../env";

const valid = {
  DATABASE_URL: "postgresql://user:pass@host.example.test/db?sslmode=require",
  JWT_SECRET: "x".repeat(32),
};

describe("parseEnv", () => {
  it("aplica os padrões e separa várias origens", () => {
    const { data } = parseEnv({ ...valid, CORS_ORIGIN: "https://a.example.test/, http://localhost:5173" });
    expect(data).toMatchObject({ PORT: 3333, JWT_EXPIRES_IN: "7d" });
    expect(data?.CORS_ORIGIN).toEqual(["https://a.example.test", "http://localhost:5173"]);
  });

  it.each([
    ["banco que não é Postgres", { DATABASE_URL: "https://example.test" }],
    ["segredo curto", { JWT_SECRET: "curto" }],
    ["duração inválida", { JWT_EXPIRES_IN: "uma semana" }],
    ["origem inválida", { CORS_ORIGIN: "meu-site" }],
    ["porta inválida", { PORT: "99999" }],
  ])("recusa %s", (_label, override) => {
    expect(parseEnv({ ...valid, ...override }).success).toBe(false);
  });
});
