import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().max(65_535).default(3333),
  HOST: z.string().min(1).default("0.0.0.0"),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/, error: "DATABASE_URL precisa ser uma URL postgresql://" }),
  JWT_SECRET: z.string().min(32, "JWT_SECRET precisa ter pelo menos 32 caracteres"),
  JWT_EXPIRES_IN: z
    .string()
    .regex(/^\d+(\.\d+)?\s*[a-z]*$/i, "JWT_EXPIRES_IN precisa ser uma duração como 7d ou 12h")
    .default("7d"),
  CORS_ORIGIN: z
    .string()
    .default("http://localhost:5173")
    .transform((value) =>
      value
        .split(",")
        .map((origin) => origin.trim().replace(/\/+$/, ""))
        .filter(Boolean),
    )
    .pipe(z.array(z.url("CORS_ORIGIN precisa ser uma lista de URLs separadas por vírgula")).min(1)),
});

export const parseEnv = (source: NodeJS.ProcessEnv) => envSchema.safeParse(source);

const parsed = parseEnv(process.env);

if (!parsed.success) {
  console.error("❌ Variáveis de ambiente inválidas:");
  console.error(z.prettifyError(parsed.error));
  process.exit(1);
}

export const env = parsed.data;
