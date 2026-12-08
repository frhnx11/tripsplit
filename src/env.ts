import "server-only";
import { z } from "zod";

/**
 * Server-side environment, validated once at startup.
 * Optional keys (Google OAuth, Anthropic) let the core app run without them.
 */
const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  /** App queries. On Neon: the pooled address (host ends in "-pooler"). */
  DATABASE_URL: z.url(),
  /** Direct (unpooled) address, for migrations. Falls back to DATABASE_URL. */
  DATABASE_URL_UNPOOLED: z.url().optional(),
  AUTH_SECRET: z.string().optional(),
  AUTH_GOOGLE_ID: z.string().optional(),
  AUTH_GOOGLE_SECRET: z.string().optional(),
  /** Claude, for AI stop ideas. Without it the Ideas sheet says it isn't set up. */
  ANTHROPIC_API_KEY: z.string().optional(),
  NEXT_PUBLIC_APP_URL: z.url().default("http://localhost:3000"),
  /**
   * How live updates reach other server instances. "local" (one instance, the
   * deployed setup) delivers in memory. "postgres" adds LISTEN/NOTIFY for
   * several instances; it holds one database connection open permanently and
   * needs a direct (not pooled) connection.
   */
  REALTIME_FANOUT: z.enum(["local", "postgres"]).default("local"),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment variables:", z.treeifyError(parsed.error));
  throw new Error("Invalid environment variables");
}

export const env = parsed.data;
