import { drizzle } from "drizzle-orm/neon-http";
import { neon } from "@neondatabase/serverless";
import * as schema from "@/lib/db/schema";

let _db: ReturnType<typeof drizzle> | null = null;

export function db() {
  if (!_db) {
    if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");
    const sql = neon(process.env.DATABASE_URL);
    _db = drizzle(sql, { schema });
  }
  return _db;
}
