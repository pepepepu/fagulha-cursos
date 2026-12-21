import cors from "@fastify/cors";
import Fastify from "fastify";
import { env } from "./env";
import { registerAuth } from "./plugins/auth";
import { registerErrorHandler } from "./plugins/error-handler";
import { adminRoutes } from "./modules/admin/admin.routes";
import { authRoutes } from "./modules/auth/auth.routes";
import { catalogRoutes } from "./modules/catalog/catalog.routes";
import { healthRoutes } from "./modules/health/health.routes";
import { learnRoutes } from "./modules/progress/learn.routes";
import { notebookRoutes } from "./modules/notebooks/notebooks.routes";
import { usersRoutes } from "./modules/users/users.routes";

const BODY_LIMIT = 5 * 1024 * 1024;

export async function buildApp() {
  const app = Fastify({
    bodyLimit: BODY_LIMIT,
    logger: env.NODE_ENV === "test" ? false : { level: env.NODE_ENV === "production" ? "info" : "debug" },
  });

  await app.register(cors, {
    origin: env.CORS_ORIGIN,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  });

  await registerAuth(app);
  registerErrorHandler(app);

  await app.register(healthRoutes);
  await app.register(authRoutes, { prefix: "/auth" });
  await app.register(usersRoutes, { prefix: "/users" });
  await app.register(catalogRoutes, { prefix: "/catalog" });
  await app.register(adminRoutes, { prefix: "/admin" });
  await app.register(learnRoutes, { prefix: "/learn" });
  await app.register(notebookRoutes, { prefix: "/notebooks" });

  return app;
}
