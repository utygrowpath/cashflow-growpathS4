import { eq } from "drizzle-orm";
import {
  fromWibDateTimeLocalValue,
  parseAmountInput,
  validateTransactionForm,
  type TransactionFormValues,
} from "@/lib/cashflow";
import { requireRole } from "@/lib/auth/guard";
import { bad, readJson, textField } from "@/lib/api";
import { db } from "@/lib/db/client";
import { toTransaction } from "@/lib/db/mappers";
import { tenantTransactions, tenants } from "@/lib/db/schema";
import { formatBusinessCategory } from "@/lib/tenant";

/**
 * Pencatatan manual transaksi tenant. Halaman admin tidak mengubah tampilan
 * maupun formulirnya, jadi pemilihan tenant datang dari pemanggil lewat
 * `tenantId` (kode tenant `TNT-xxx`, sama dengan `Tenant.id` di store admin) —
 * UI admin sendiri berperan sebagai monitor.
 */
export async function POST(request: Request) {
  const auth = await requireRole("admin");
  if (!auth.ok) return auth.response;

  const body = await readJson(request);
  if (!body) return bad("Permintaan tidak valid.");

  const type = textField(body, "type");
  if (type !== "pemasukan" && type !== "pengeluaran") {
    return bad("Jenis transaksi tidak valid.");
  }

  // Validasi yang sama dengan form di klien — diulang di server karena input
  // dari klien tidak boleh dipercaya.
  const values: TransactionFormValues = {
    type,
    amountRaw: textField(body, "amountRaw"),
    description: textField(body, "description"),
    category: textField(body, "category"),
    occurredAtLocal: textField(body, "occurredAtLocal"),
    officer: textField(body, "officer"),
    note: textField(body, "note"),
  };
  const errors = validateTransactionForm(values);
  const firstError = Object.values(errors)[0];
  if (firstError) return bad(firstError);

  const tenantId = textField(body, "tenantId");
  if (!tenantId) return bad("Sertakan tenantId (kode tenant) yang bersangkutan.");
  const tenantRows = await db
    .select({
      id: tenants.id,
      name: tenants.name,
      ownerName: tenants.ownerName,
      cluster: tenants.cluster,
      businessCategory: tenants.businessCategory,
    })
    .from(tenants)
    .where(eq(tenants.code, tenantId))
    .limit(1);
  if (!tenantRows[0]) return bad("Tenant tidak ditemukan.", 404);

  const amount = parseAmountInput(values.amountRaw)!;

  const rows = await db
    .insert(tenantTransactions)
    .values({
      tenantId: tenantRows[0].id,
      description: values.description,
      // Enum `source` hanya punya "pesanan" | "pengeluaran" — pencatatan manual
      // mengikuti jenis transaksinya karena tidak ada baris pesanan terkait.
      source: values.type === "pemasukan" ? "pesanan" : "pengeluaran",
      type: values.type,
      amount,
      note: values.note || null,
      createdAt: new Date(fromWibDateTimeLocalValue(values.occurredAtLocal)),
    })
    .returning();

  return Response.json(
    toTransaction(
      rows[0],
      tenantRows[0].name,
      tenantRows[0].ownerName,
      tenantRows[0].cluster ?? formatBusinessCategory(tenantRows[0].businessCategory),
    ),
    { status: 201 },
  );
}
