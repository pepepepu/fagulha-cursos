import type { FastifyInstance } from "fastify";
import { idParams } from "../../lib/schemas";
import { flashcardLearnRoutes } from "../flashcards/flashcards.learn";
import { quizLearnRoutes } from "../quizzes/quizzes.learn";
import { getDashboard } from "./dashboard.service";
import { enrollmentRoutes } from "./enrollment.routes";
import { getCourseOverview, getFormationTrack, getModuleTrack, openLesson, setLessonCompletion } from "./learn.service";

export async function learnRoutes(app: FastifyInstance) {
  app.addHook("preHandler", app.authenticate);
  await app.register(enrollmentRoutes);
  await app.register(flashcardLearnRoutes);
  await app.register(quizLearnRoutes);

  app.get("/dashboard", async (request) => getDashboard(request.user.sub));

  app.get("/formations/:id", async (request) =>
    getFormationTrack(idParams.parse(request.params).id, request.user.sub),
  );
  app.get("/modules/:id", async (request) => getModuleTrack(idParams.parse(request.params).id, request.user.sub));
  app.get("/courses/:id", async (request) => getCourseOverview(idParams.parse(request.params).id, request.user.sub));

  app.get("/lessons/:id", async (request) => openLesson(idParams.parse(request.params).id, request.user.sub));
  app.post("/lessons/:id/complete", async (request) =>
    setLessonCompletion(idParams.parse(request.params).id, request.user.sub, true),
  );
  app.delete("/lessons/:id/complete", async (request) =>
    setLessonCompletion(idParams.parse(request.params).id, request.user.sub, false),
  );
}
