import type { FastifyInstance } from "fastify";
import { flashcardAdminRoutes } from "../flashcards/flashcards.admin";
import { quizAdminRoutes } from "../quizzes/quizzes.admin";
import { categoryAdminRoutes } from "./categories.admin";
import { containerAdminRoutes } from "./containers.admin";
import { courseStore, formationStore, moduleStore } from "./containers.store";
import { lessonAdminRoutes } from "./lessons.admin";

export async function adminRoutes(app: FastifyInstance) {
  app.addHook("preHandler", app.requireRole("TEACHER"));

  await app.register(containerAdminRoutes(formationStore), { prefix: "/formations" });
  await app.register(containerAdminRoutes(moduleStore), { prefix: "/modules" });
  await app.register(containerAdminRoutes(courseStore), { prefix: "/courses" });
  await app.register(lessonAdminRoutes, { prefix: "/lessons" });
  await app.register(categoryAdminRoutes, { prefix: "/categories" });
  await app.register(flashcardAdminRoutes, { prefix: "/flashcards" });
  await app.register(quizAdminRoutes, { prefix: "/quizzes" });
}
