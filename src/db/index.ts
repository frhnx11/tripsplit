import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { env } from "@/env";
import * as schema from "./schema";

// Reuse one connection pool across hot reloads in development.
const globalForDb = globalThis as unknown as { pgClient?: postgres.Sql };

const client =
  globalForDb.pgClient ??
  postgres(env.DATABASE_URL, {
    max: 10,
    // Azure Database for PostgreSQL requires TLS; local Postgres does not.
    ssl: env.DATABASE_URL.includes("localhost") ? false : "require",
  });

if (env.NODE_ENV !== "production") globalForDb.pgClient = client;

export const db = drizzle(client, { schema, casing: "snake_case" });
/** Raw postgres.js client (used for LISTEN/NOTIFY). */
export const pg = client;
export type Db = typeof db;
