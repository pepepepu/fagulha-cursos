import type { FastifyInstance } from "fastify";
import { NotFoundError } from "../../lib/errors";
import { orNotFound } from "../../lib/prisma-errors";
import { idParams } from "../../lib/schemas";
import { containerCreateSchema, containerUpdateSchema, orderedIdsSchema } from "./admin.schemas";
import { assertCategoriesExist, uniqueSlug } from "./admin.shared";
import type { ContainerStore } from "./containers.store";

export const containerAdminRoutes = (store: ContainerStore) => async (app: FastifyInstance) => {
  const createSchema = containerCreateSchema(store.maxCategories);
  const updateSchema = containerUpdateSchema(store.maxCategories);

  app.get("/", async () => ({ items: await store.list() }));

  app.get("/:id", async (request) => store.load(idParams.parse(request.params).id));

  app.post("/", async (request, reply) => {
    const { categoryIds = [], slug, ...input } = createSchema.parse(request.body);
    if (input.isPublished) await store.assertPublishable?.(null);
    await assertCategoriesExist(categoryIds);
    const created = await store.create(
      { ...input, slug: await uniqueSlug(slug || input.title, store.slugExists) },
      categoryIds,
    );
    return reply.status(201).send(await store.load(created.id));
  });

  app.patch("/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    const { categoryIds, slug, ...input } = updateSchema.parse(request.body);
    const current = await store.find(id);
    if (!current) throw new NotFoundError(store.resource);
    if (input.isPublished && !current.isPublished) await store.assertPublishable?.(id);
    await assertCategoriesExist(categoryIds);
    const nextSlug = slug ? await uniqueSlug(slug, store.slugExists, current.slug) : undefined;
    await store.update(id, { ...input, ...(nextSlug && { slug: nextSlug }) }, categoryIds);
    return store.load(id);
  });

  app.delete("/:id", async (request, reply) => {
    await store.remove(idParams.parse(request.params).id).catch(orNotFound(store.resource));
    return reply.status(204).send();
  });

  app.put(store.childrenPath, async (request) => {
    const { id } = idParams.parse(request.params);
    const { ids } = orderedIdsSchema.parse(request.body);
    if (!(await store.find(id))) throw new NotFoundError(store.resource);
    await store.setChildren(id, ids);
    return store.load(id);
  });
};
