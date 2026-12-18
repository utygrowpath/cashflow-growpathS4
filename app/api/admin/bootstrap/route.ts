import { asc, desc, eq } from "drizzle-orm";
import type { VisitorLog } from "@/app/(admin)/lib/admin-store";
import { requireRole } from "@/lib/auth/guard";
import { db } from "@/lib/db/client";
import { toSettings, toTenant, toTransaction } from "@/lib/db/mappers";
import { settings, tenantTransactions, tenants } from "@/lib/db/schema";

interface PesertaRow {
  id: number;
  name: string;
  status: string;
  createdAt: string;
}

/**
 * Daftar peserta dibaca langsung dari aplikasi pendaftaran (bukan DB lokal).
 * Instansi ← status (mahasiswa/umum); Sesi tidak ada padanannya → "-";
 * semua baris dianggap check-in lewat aplikasi, jadi Metode = "QR Check-in".
 * Aplikasi lain mati → daftar kosong, bukan 500.
 */
async function fetchVisitors(): Promise<VisitorLog[]> {
  const base = process.env.UTYGROWPATH_APP_URL?.replace(/\/$/, "");
  if (!base) return [];
  try {
    const res = await fetch(`${base}/api/peserta?limit=500`, {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return [];
    const body = (await res.json()) as { ok?: boolean; data?: PesertaRow[] };
    if (!body.ok || !Array.isArray(body.data)) return [];
    return body.data.map((p) => ({
      id: String(p.id),
      name: p.name,
      affiliation: p.status || "-",
      session: "-",
      checkedInAt: p.createdAt,
      method: "QR Check-in",
    }));
  } catch {
    return [];
  }
}

/**
 * Satu pintu untuk memuat seluruh data admin. Halaman mana pun hanya butuh
 * snapshot ini sekali, jadi tidak perlu empat round-trip terpisah.
 *
 * `transactions` kini = seluruh transaksi tenant (pemasukan & pengeluaran),
 * dipakai halaman /transactions untuk monitoring.
 */
export async function GET() {
  const auth = await requireRole("admin");
  if (!auth.ok) return auth.response;

  const [transactionRows, tenantRows, settingRows, visitors] = await Promise.all([
    db
      .select({ tx: tenantTransactions, tenantName: tenants.name })
      .from(tenantTransactions)
      .leftJoin(tenants, eq(tenants.id, tenantTransactions.tenantId))
      .orderBy(desc(tenantTransactions.createdAt), desc(tenantTransactions.id)),
    db.select().from(tenants).orderBy(asc(tenants.code)),
    db.select().from(settings).limit(1),
    fetchVisitors(),
  ]);

  return Response.json({
    transactions: transactionRows.map((row) => toTransaction(row.tx, row.tenantName ?? "-")),
    tenants: tenantRows.map(toTenant),
    visitors,
    settings: settingRows[0] ? toSettings(settingRows[0]) : undefined,
  });
}
