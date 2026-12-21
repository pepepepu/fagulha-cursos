import "dotenv/config";
import { PrismaNeon } from "@prisma/adapter-neon";
import { Prisma, PrismaClient } from "../src/generated/prisma/client";

const [emailArg, roleArg] = process.argv.slice(2);
const email = emailArg?.trim().toLowerCase();
const role = roleArg?.trim().toUpperCase();

if (!email || (role !== "TEACHER" && role !== "STUDENT")) {
  console.error("Uso: npm run user:role -- <email> <TEACHER|STUDENT>");
  process.exit(1);
}

const connectionString = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!connectionString) throw new Error("Defina DATABASE_URL_UNPOOLED no .env");

const prisma = new PrismaClient({ adapter: new PrismaNeon({ connectionString }) });

try {
  const user = await prisma.user.update({ where: { email }, data: { role } });
  console.log(`✅ ${user.name} <${user.email}> agora é ${user.role}.`);
  console.log("   Recarregue o app para ver o novo papel.");
} catch (error) {
  const missing = error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025";
  console.error(missing ? `❌ Nenhum usuário com o e-mail ${email}.` : error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
