import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { PrismaPGlite } from "pglite-prisma-adapter";
import { PrismaClient } from "../../generated/prisma/client";

const MIGRATIONS = join(import.meta.dirname, "../../../prisma/migrations");

export const queryLog = { count: 0 };

export async function createTestDatabase() {
  const db = new PGlite();
  const folders = readdirSync(MIGRATIONS, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  for (const folder of folders) {
    await db.exec(readFileSync(join(MIGRATIONS, folder, "migration.sql"), "utf8"));
  }
  const prisma = new PrismaClient({ adapter: new PrismaPGlite(db), log: [{ emit: "event", level: "query" }] });
  prisma.$on("query", () => {
    queryLog.count += 1;
  });
  return { prisma };
}
