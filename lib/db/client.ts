import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import * as schema from "./schema";

export type Db = PostgresJsDatabase<typeof schema>;

/** Objek transaksi Drizzle — dipakai helper yang harus ikut satu transaksi. */
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

function createDb(): Db {
  // prepare:false supaya tetap jalan kalau DATABASE_URL dipindah ke pooler
  // transaction mode (port 6543) yang tidak mendukung prepared statement.
  // max_pipeline:1 — di pooler transaction, query paralel (Promise.all) pada
  // satu koneksi harus merebut sesi server bersama (±15) dan menunggu lama
  // sampai kena statement timeout atau menggantung; dengan pipeline serial,
  // tiap koneksi hanya memakai satu sesi saat berjalan. Terukur: burst 7
  // query gagal dengan pipeline bawaan (100), jalan dengan ini.
  // Vercel dapat menjalankan beberapa instance serverless sekaligus. Pool kecil
  // per instance mencegah seluruh instance menghabiskan batas koneksi Supabase.
  const sql = postgres(process.env.DATABASE_URL!, { max: 1, prepare: false, max_pipeline: 1 });
  return drizzle(sql, { schema });
}

// Singleton supaya hot-reload dev server tidak membuka koneksi baru tiap render.
const globalForDb = globalThis as unknown as { db?: Db };

export const db: Db = globalForDb.db ?? (globalForDb.db = createDb());
