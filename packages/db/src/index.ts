import { PrismaClient } from "@prisma/client";

export * from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

const createPrismaClient = (): PrismaClient =>
  globalForPrisma.prisma ??
  new PrismaClient({ log: process.env["NODE_ENV"] === "development" ? ["warn", "error"] : ["error"] });

export const prisma = new Proxy({} as PrismaClient, {
  get(_target, property) {
    const client = createPrismaClient();
    const value = Reflect.get(client, property, client);
    return typeof value === "function" ? value.bind(client) : value;
  }
});

if (process.env["NODE_ENV"] !== "production") globalForPrisma.prisma = createPrismaClient();

export * from "./tenancy";
export * from "./audit";
