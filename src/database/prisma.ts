import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "../../generated/prisma/client";
import { env } from "../config/env";

const adapter = new PrismaPg({
  connectionString: env.DATABASE_URL,
});

export const prismaClient = new PrismaClient({ adapter });

export type DbClient = PrismaClient | Prisma.TransactionClient;

export { Prisma, PrismaClient };
