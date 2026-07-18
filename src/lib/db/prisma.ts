/**
 * What this file does: Creates the shared Prisma client instance used by repositories.
 * What calls it: Every repository under src/repositories imports this client.
 * What it calls: PrismaClient from @prisma/client.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * creating a new PrismaClient per request instead of reusing one in development.
 */

import { PrismaClient } from "@prisma/client";

declare global {
  // eslint-disable-next-line no-var
  var prismaGlobal: PrismaClient | undefined;
}

export const prisma =
  global.prismaGlobal ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"]
  });

if (process.env.NODE_ENV !== "production") {
  global.prismaGlobal = prisma;
}

// ⚠️ SENIOR NOTE: Reusing the client in development avoids runaway connections when Fast Refresh reloads modules.
