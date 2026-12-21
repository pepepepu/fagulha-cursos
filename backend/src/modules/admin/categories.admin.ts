import type { FastifyInstance } from "fastify";
import { ConflictError } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { orNotFound } from "../../lib/prisma-errors";
import { stripDiacritics } from "../../lib/sanitize";
import { idParams } from "../../lib/schemas";
import { categoryCreateSchema, categoryUpdateSchema } from "./admin.schemas";
import { uniqueSlug } from "./admin.shared";

type CategoryRow = { id: string; slug: string; name: string; icon: string | null; color: string | null };
const dto = (c: CategoryRow) => ({ id: c.id, slug: c.slug, name: c.name, icon: c.icon, color: c.color });

const comparable = (name: string) => stripDiacritics(name).toLowerCase();
const slugExists = async (slug: string) => (await prisma.category.count({ where: { slug } })) > 0;

async function assertNameAvailable(name: string, currentId?: string) {
  const categories = await prisma.category.findMany({ select: { id: true, name: true } });
  const clash = categories.some((c) => c.id !== currentId && comparable(c.name) === comparable(name));
  if (clash) throw new ConflictError("Já existe uma categoria com esse nome");
}

export async function categoryAdminRoutes(app: FastifyInstance) {
  app.get("/", async () => {
    const categories = await prisma.category.findMany({
      orderBy: { name: "asc" },
      include: { _count: { select: { formations: true, modules: true, courses: true } } },
    });
    return {
      items: categories.map(({ _count, ...c }) => ({
        ...dto(c),
        usage: _count.formations + _count.modules + _count.courses,
      })),
    };
  });

  app.post("/", async (request, reply) => {
    const { name, icon, color } = categoryCreateSchema.parse(request.body);
    await assertNameAvailable(name);
    const slug = await uniqueSlug(name, slugExists);
    const category = await prisma.category.create({ data: { name, slug, icon: icon ?? null, color: color ?? null } });
    return reply.status(201).send({ ...dto(category), usage: 0 });
  });

  app.patch("/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    const input = categoryUpdateSchema.parse(request.body);
    if (input.name) await assertNameAvailable(input.name, id);
    const category = await prisma.category.update({ where: { id }, data: input }).catch(orNotFound("Categoria"));
    return dto(category);
  });

  app.delete("/:id", async (request, reply) => {
    const { id } = idParams.parse(request.params);
    await prisma.category.delete({ where: { id } }).catch(orNotFound("Categoria"));
    return reply.status(204).send();
  });
}
