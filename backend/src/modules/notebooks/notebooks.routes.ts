import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { ConflictError, NotFoundError } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { assertCompleteOrder, idParams } from "../../lib/schemas";
import { cleanMarkdown, plainText } from "../../lib/sanitize";

const NOTEBOOK_COLORS = [
  "ember",
  "amber",
  "sand",
  "sage",
  "teal",
  "sky",
  "indigo",
  "plum",
  "rose",
  "graphite",
] as const;
const NOTEBOOK_COVERS = ["plain", "dots", "grid", "lines", "geometric", "organic"] as const;

const title = plainText({ min: 1, max: 120, label: "Título" });
const notebookCreate = z.object({
  title,
  color: z.enum(NOTEBOOK_COLORS).default("ember"),
  cover: z.enum(NOTEBOOK_COVERS).default("plain"),
});
const notebookUpdate = notebookCreate.partial();
const noteCreate = z.object({ title: title.optional() });
const noteUpdate = z.object({
  title: title.optional(),
  contentMd: z
    .string()
    .transform(cleanMarkdown)
    .pipe(z.string().max(500_000, "Anotação muito longa"))
    .optional(),
  baseUpdatedAt: z.coerce.date().optional(),
});
const listQuery = z.object({ q: z.string().trim().max(120).optional() });
const orderBody = z.object({ ids: z.array(z.uuid()).max(2000) });

const noteSummary = {
  id: true,
  title: true,
  orderIndex: true,
  updatedAt: true,
  createdAt: true,
  contentMd: true,
} as const;

const excerpt = (md: string) =>
  md
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\$\$[\s\S]*?\$\$/g, " ")
    .replace(/[#>*_`~\-[\]()!|]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 160);

type NoteRow = { id: string; title: string; orderIndex: number; updatedAt: Date; createdAt: Date; contentMd: string };

const toSummary = ({ contentMd, ...note }: NoteRow) => ({ ...note, excerpt: excerpt(contentMd) });

export async function notebookRoutes(app: FastifyInstance) {
  app.addHook("preHandler", app.authenticate);

  const ownNotebook = async (id: string, userId: string) => {
    const notebook = await prisma.notebook.findFirst({ where: { id, userId } });
    if (!notebook) throw new NotFoundError("Caderno");
    return notebook;
  };

  const ownNote = async (id: string, userId: string) => {
    const note = await prisma.note.findFirst({ where: { id, notebook: { userId } } });
    if (!note) throw new NotFoundError("Anotação");
    return note;
  };

  const touch = (notebookId: string) =>
    prisma.notebook.update({ where: { id: notebookId }, data: { updatedAt: new Date() } });

  app.get("/", async (request) => {
    const notebooks = await prisma.notebook.findMany({
      where: { userId: request.user.sub },
      orderBy: { updatedAt: "desc" },
      include: { _count: { select: { notes: true } } },
    });
    return {
      notebooks: notebooks.map(({ _count, userId: _userId, ...n }) => ({ ...n, noteCount: _count.notes })),
    };
  });

  app.post("/", async (request, reply) => {
    const input = notebookCreate.parse(request.body);
    const notebook = await prisma.notebook.create({ data: { ...input, userId: request.user.sub } });
    const { userId: _userId, ...rest } = notebook;
    return reply.status(201).send({ ...rest, noteCount: 0 });
  });

  app.get("/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    const { q } = listQuery.parse(request.query);
    const notebook = await ownNotebook(id, request.user.sub);
    const notes = await prisma.note.findMany({
      where: {
        notebookId: id,
        ...(q && {
          OR: [
            { title: { contains: q, mode: "insensitive" as const } },
            { contentMd: { contains: q, mode: "insensitive" as const } },
          ],
        }),
      },
      orderBy: { orderIndex: "asc" },
      select: noteSummary,
    });
    const { userId: _userId, ...rest } = notebook;
    return { notebook: rest, notes: notes.map(toSummary) };
  });

  app.patch("/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    const input = notebookUpdate.parse(request.body);
    await ownNotebook(id, request.user.sub);
    const notebook = await prisma.notebook.update({
      where: { id },
      data: input,
      include: { _count: { select: { notes: true } } },
    });
    const { _count, userId: _userId, ...rest } = notebook;
    return { ...rest, noteCount: _count.notes };
  });

  app.delete("/:id", async (request, reply) => {
    const { id } = idParams.parse(request.params);
    await ownNotebook(id, request.user.sub);
    await prisma.notebook.delete({ where: { id } });
    return reply.status(204).send();
  });

  app.post("/:id/notes", async (request, reply) => {
    const { id } = idParams.parse(request.params);
    const input = noteCreate.parse(request.body ?? {});
    await ownNotebook(id, request.user.sub);
    const first = await prisma.note.aggregate({ where: { notebookId: id }, _min: { orderIndex: true } });
    const note = await prisma.note.create({
      data: {
        notebookId: id,
        title: input.title ?? "Sem título",
        orderIndex: (first._min.orderIndex ?? 1) - 1,
      },
    });
    await touch(id);
    return reply.status(201).send(note);
  });

  app.put("/:id/notes/order", async (request) => {
    const { id } = idParams.parse(request.params);
    const { ids } = orderBody.parse(request.body);
    await ownNotebook(id, request.user.sub);
    const notes = await prisma.note.findMany({ where: { notebookId: id }, select: { id: true } });
    assertCompleteOrder(notes.map((note) => note.id), ids, "A lista precisa conter todas as anotações do caderno");
    await prisma.$executeRaw`
      UPDATE notes SET order_index = position.index - 1
      FROM unnest(${ids}::uuid[]) WITH ORDINALITY AS position(id, index)
      WHERE notes.id = position.id AND notes.notebook_id = ${id}::uuid
    `;
    return { ok: true };
  });

  app.get("/notes/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    return ownNote(id, request.user.sub);
  });

  app.patch("/notes/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    const { baseUpdatedAt, ...changes } = noteUpdate.parse(request.body);
    await ownNote(id, request.user.sub);
    const { count } = await prisma.note.updateMany({ where: { id, updatedAt: baseUpdatedAt }, data: changes });
    const note = await ownNote(id, request.user.sub);
    if (count === 0) {
      const alreadySaved =
        (changes.title ?? note.title) === note.title && (changes.contentMd ?? note.contentMd) === note.contentMd;
      if (!alreadySaved) throw new ConflictError("Esta anotação foi alterada em outra aba ou aparelho", "NOTE_CHANGED");
      return note;
    }
    await touch(note.notebookId);
    return note;
  });

  app.delete("/notes/:id", async (request, reply) => {
    const { id } = idParams.parse(request.params);
    const current = await ownNote(id, request.user.sub);
    await prisma.note.delete({ where: { id } });
    await touch(current.notebookId);
    return reply.status(204).send();
  });
}
