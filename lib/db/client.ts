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
  // max 20: koneksi RTT ke Supabase EU (~130 ms) lama dipakai per pesanan,
  // jadi koneksi idle yang menunggu hanya membatasi throughput event.
  const sql = postgres(process.env.DATABASE_URL!, { max: 20, prepare: false });
  return drizzle(sql, { schema });
}

// Singleton supaya hot-reload dev server tidak membuka koneksi baru tiap render.
const globalForDb = globalThis as unknown as { db?: Db };

export const db: Db = globalForDb.db ?? (globalForDb.db = createDb());
