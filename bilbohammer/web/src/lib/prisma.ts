// src/lib/prisma.ts — helper único y seguro para server
import { PrismaClient } from "@prisma/client";
import { stagingUrl } from "../../staging.mjs";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? new PrismaClient({
  datasourceUrl: stagingUrl(process.env),
  // log: ["query", "error", "warn"],
});

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

export default prisma;
