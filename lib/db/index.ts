import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as {
  __taPgPool?: Pool;
  __taDrizzleDb?: ReturnType<typeof drizzle<typeof schema>>;
};

function getConnectionString(): string {
  const url = process.env.DATABASE_URL || process.env.DATABASE_URL_UNPOOLED;
  if (!url) {
    throw new Error("DATABASE_URL is not configured. Set it in .env / .env.production.");
  }
  return url;
}

export function getPool(): Pool {
  if (!globalForDb.__taPgPool) {
    let connectionString = getConnectionString();
    const disableSsl =
      process.env.DATABASE_SSL === "false" || connectionString.includes("sslmode=disable");

    if (!disableSsl) {
      connectionString = connectionString.replace(
        /([?&])sslmode=(prefer|require|verify-ca)(?=&|$)/gi,
        "$1sslmode=verify-full"
      );
    }

    const isServerless = Boolean(process.env.VERCEL);
    globalForDb.__taPgPool = new Pool({
      connectionString,
      ssl: disableSsl ? false : { rejectUnauthorized: true },
      max: Number(process.env.DATABASE_POOL_MAX || (isServerless ? 2 : 10)),
      idleTimeoutMillis: isServerless ? 10_000 : 30_000,
      connectionTimeoutMillis: 15_000,
      ...(isServerless ? { allowExitOnIdle: true } : {}),
    });
  }
  return globalForDb.__taPgPool;
}

export function getDb() {
  if (!globalForDb.__taDrizzleDb) {
    globalForDb.__taDrizzleDb = drizzle(getPool(), { schema });
  }
  return globalForDb.__taDrizzleDb;
}

export { schema };
