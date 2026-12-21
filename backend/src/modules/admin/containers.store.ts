import { ConflictError, NotFoundError } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { assertCompleteOrder } from "../../lib/schemas";
import { ACTIVE_LESSON, categoriesWithIdSelect, flattenCategories } from "../content/content.queries";
import { MAX_CATEGORIES } from "./admin.schemas";
import { assertAllExist, categoryLinks } from "./admin.shared";

type ContainerData = { title: string; slug: string; description?: string | null; isPublished?: boolean };
type ContainerPatch = Partial<ContainerData> & { isArchived?: boolean };

type CategoryRow = { id: string; slug: string; name: string; icon: string | null; color: string | null };

type ContainerRow = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  isPublished: boolean;
  isArchived: boolean;
  createdAt: Date;
  updatedAt: Date;
  categories: { category: CategoryRow }[];
};

const containerDto = (item: ContainerRow) => ({
  id: item.id,
  slug: item.slug,
  title: item.title,
  description: item.description,
  isPublished: item.isPublished,
  isArchived: item.isArchived,
  createdAt: item.createdAt,
  updatedAt: item.updatedAt,
  categories: flattenCategories(item),
});

type ContainerSummary = ReturnType<typeof containerDto> & { childCount: number };
type ContainerDetail = ContainerSummary & {
  children: { id: string; title: string; isPublished: boolean; isArchived: boolean }[];
};

export type ContainerStore = {
  resource: string;
  maxCategories: number;
  childrenPath: string;
  slugExists: (slug: string) => Promise<boolean>;
  find: (id: string) => Promise<{ slug: string; isPublished: boolean } | null>;
  list: () => Promise<ContainerSummary[]>;
  load: (id: string) => Promise<ContainerDetail>;
  create: (data: ContainerData, categoryIds: string[]) => Promise<{ id: string }>;
  update: (id: string, data: ContainerPatch, categoryIds: string[] | undefined) => Promise<unknown>;
  remove: (id: string) => Promise<unknown>;
  setChildren: (id: string, ids: string[]) => Promise<unknown>;
  assertPublishable?: (id: string | null) => Promise<void>;
};

const childSelect = { id: true, title: true, isPublished: true, isArchived: true } as const;
const findSelect = { slug: true, isPublished: true } as const;
const replaceCategories = (ids: string[] | undefined) =>
  ids && { categories: { deleteMany: {}, create: categoryLinks(ids) } };

export const formationStore: ContainerStore = {
  resource: "Formação",
  maxCategories: MAX_CATEGORIES.formations,
  childrenPath: "/:id/modules",
  slugExists: async (slug) => (await prisma.formation.count({ where: { slug } })) > 0,
  find: (id) => prisma.formation.findUnique({ where: { id }, select: findSelect }),
  list: async () => {
    const items = await prisma.formation.findMany({
      orderBy: { createdAt: "desc" },
      include: { ...categoriesWithIdSelect, _count: { select: { modules: true } } },
    });
    return items.map((item) => ({ ...containerDto(item), childCount: item._count.modules }));
  },
  load: async (id) => {
    const item = await prisma.formation.findUnique({
      where: { id },
      include: {
        ...categoriesWithIdSelect,
        modules: {
          orderBy: { orderIndex: "asc" },
          select: { module: { select: { ...childSelect, _count: { select: { courses: true } } } } },
        },
      },
    });
    if (!item) throw new NotFoundError("Formação");
    const children = item.modules.map(({ module: { _count, ...child } }) => ({ ...child, childCount: _count.courses }));
    return { ...containerDto(item), childCount: children.length, children };
  },
  create: (data, categoryIds) =>
    prisma.formation.create({ data: { ...data, categories: { create: categoryLinks(categoryIds) } } }),
  update: (id, data, categoryIds) =>
    prisma.formation.update({ where: { id }, data: { ...data, ...replaceCategories(categoryIds) } }),
  remove: (id) => prisma.formation.delete({ where: { id } }),
  setChildren: async (formationId, ids) => {
    assertAllExist(await prisma.module.count({ where: { id: { in: ids } } }), ids.length, "módulo");
    await prisma.$transaction([
      prisma.formationModule.deleteMany({ where: { formationId } }),
      prisma.formationModule.createMany({
        data: ids.map((moduleId, orderIndex) => ({ formationId, moduleId, orderIndex })),
      }),
    ]);
  },
};

export const moduleStore: ContainerStore = {
  resource: "Módulo",
  maxCategories: MAX_CATEGORIES.modules,
  childrenPath: "/:id/courses",
  slugExists: async (slug) => (await prisma.module.count({ where: { slug } })) > 0,
  find: (id) => prisma.module.findUnique({ where: { id }, select: findSelect }),
  list: async () => {
    const items = await prisma.module.findMany({
      orderBy: { createdAt: "desc" },
      include: { ...categoriesWithIdSelect, _count: { select: { courses: true } } },
    });
    return items.map((item) => ({ ...containerDto(item), childCount: item._count.courses }));
  },
  load: async (id) => {
    const item = await prisma.module.findUnique({
      where: { id },
      include: {
        ...categoriesWithIdSelect,
        courses: {
          orderBy: { orderIndex: "asc" },
          select: { course: { select: { ...childSelect, _count: { select: { lessons: true } } } } },
        },
      },
    });
    if (!item) throw new NotFoundError("Módulo");
    const children = item.courses.map(({ course: { _count, ...child } }) => ({ ...child, childCount: _count.lessons }));
    return { ...containerDto(item), childCount: children.length, children };
  },
  create: (data, categoryIds) =>
    prisma.module.create({ data: { ...data, categories: { create: categoryLinks(categoryIds) } } }),
  update: (id, data, categoryIds) =>
    prisma.module.update({ where: { id }, data: { ...data, ...replaceCategories(categoryIds) } }),
  remove: (id) => prisma.module.delete({ where: { id } }),
  setChildren: async (moduleId, ids) => {
    assertAllExist(await prisma.course.count({ where: { id: { in: ids } } }), ids.length, "curso");
    await prisma.$transaction([
      prisma.moduleCourse.deleteMany({ where: { moduleId } }),
      prisma.moduleCourse.createMany({
        data: ids.map((courseId, orderIndex) => ({ moduleId, courseId, orderIndex })),
      }),
    ]);
  },
};

export const courseStore: ContainerStore = {
  resource: "Curso",
  maxCategories: MAX_CATEGORIES.courses,
  childrenPath: "/:id/lessons/order",
  slugExists: async (slug) => (await prisma.course.count({ where: { slug } })) > 0,
  find: (id) => prisma.course.findUnique({ where: { id }, select: findSelect }),
  list: async () => {
    const items = await prisma.course.findMany({
      orderBy: { createdAt: "desc" },
      include: { ...categoriesWithIdSelect, _count: { select: { lessons: true } } },
    });
    return items.map((item) => ({ ...containerDto(item), childCount: item._count.lessons }));
  },
  load: async (id) => {
    const item = await prisma.course.findUnique({
      where: { id },
      include: {
        ...categoriesWithIdSelect,
        lessons: {
          orderBy: { orderIndex: "asc" },
          select: { id: true, title: true, isArchived: true, updatedAt: true },
        },
        modules: { select: { module: { select: { id: true, title: true } } } },
      },
    });
    if (!item) throw new NotFoundError("Curso");
    return {
      ...containerDto(item),
      childCount: item.lessons.length,
      children: item.lessons.map((lesson) => ({ ...lesson, isPublished: !lesson.isArchived })),
      usedIn: item.modules.map((link) => link.module),
    };
  },
  create: (data, categoryIds) =>
    prisma.course.create({ data: { ...data, categories: { create: categoryLinks(categoryIds) } } }),
  update: (id, data, categoryIds) =>
    prisma.course.update({ where: { id }, data: { ...data, ...replaceCategories(categoryIds) } }),
  remove: (id) => prisma.course.delete({ where: { id } }),
  setChildren: async (courseId, ids) => {
    const lessons = await prisma.lesson.findMany({ where: { courseId }, select: { id: true } });
    assertCompleteOrder(
      lessons.map((lesson) => lesson.id),
      ids,
      "A lista de aulas mudou. Atualize a página e reordene de novo.",
    );
    await prisma.$transaction([
      ...ids.map((id, index) => prisma.lesson.update({ where: { id }, data: { orderIndex: -(index + 1) } })),
      ...ids.map((id, orderIndex) => prisma.lesson.update({ where: { id }, data: { orderIndex } })),
    ]);
  },
  assertPublishable: async (courseId) => {
    const lessons = courseId ? await prisma.lesson.count({ where: { courseId, ...ACTIVE_LESSON } }) : 0;
    if (lessons === 0) {
      throw new ConflictError("Adicione pelo menos uma aula (não arquivada) antes de publicar o curso");
    }
  },
};
