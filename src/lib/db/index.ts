import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";
import fs from "fs";
import path from "path";
import { bootstrap } from "./bootstrap";

export type DB = BetterSQLite3Database<typeof schema>;

function createDb(): DB {
  const dataDir = path.join(process.cwd(), "data");
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
  const dbPath = path.join(dataDir, "kitchenos.db");
  const sqlite = new Database(dbPath);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  bootstrap(sqlite);
  return drizzle(sqlite, { schema });
}

const g = globalThis as unknown as { __kosDb?: DB };
export function getDb(): DB {
  if (!g.__kosDb) g.__kosDb = createDb();
  return g.__kosDb;
}

export const db: DB = new Proxy({} as DB, {
  get(_target, prop) {
    return Reflect.get(getDb(), prop);
  },
});

export { schema };
