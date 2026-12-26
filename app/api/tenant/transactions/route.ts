import { count, desc, eq } from "drizzle-orm";
import { requireTenant } from "@/lib/auth/guard";
import { bad } from "@/lib/api";
import { db } from "@/lib/db/client";
import { toTenantTransaction } from "@/lib/db/mappers";
import { tenantTransactions } from "@/lib/db/schema";
import {
  getReceiptUrl,
  isAllowedReceiptType,
  MAX_RECEIPT_BYTES,
  uploadReceipt,
} from "@/lib/storage/b2";

export async function GET(request: Request) {
  const auth = await requireTenant();
  if (!auth.ok) return auth.response;

  const params = new URL(request.url).searchParams;
  const page = Math.max(1, Number.parseInt(params.get("page") ?? "", 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(params.get("limit") ?? "", 10) || 10));

  const [totalRows, rows] = await Promise.all([
    db
      .select({ count: count() })
      .from(tenantTransactions)
      .where(eq(tenantTransactions.tenantId, auth.tenantId)),
    db
      .select()
      .from(tenantTransactions)
      .where(eq(tenantTransactions.tenantId, auth.tenantId))
      .orderBy(desc(tenantTransactions.createdAt), desc(tenantTransactions.id))
      .limit(limit)
      .offset((page - 1) * limit),
  ]);

  const receiptKeys = rows
    .map((row) => row.receiptKey)
    .filter((key): key is string => Boolean(key));
  const receiptUrls = new Map<string, string>();
  await Promise.all(
    receiptKeys.map(async (key) => {
      try {
        receiptUrls.set(key, await getReceiptUrl(key));
      } catch {
        // B2 tidak terjangkau
      }
    }),
  );

  return Response.json({
    transactions: rows.map((row) =>
      toTenantTransaction(
        row,
        undefined,
        row.receiptKey ? receiptUrls.get(row.receiptKey) : undefined,
      ),
    ),
    total: totalRows[0]?.count ?? 0,
    page,
    limit,
  });
}

/**
 * Catat pengeluaran tenant. Bukti (opsional) ikut dikirim dalam satu permintaan
 * `multipart/form-data` supaya tidak ada berkas yang tersimpan di B2 tanpa
 * baris transaksi yang menyebutnya.
 */
export async function POST(request: Request) {
  const auth = await requireTenant();
  if (!auth.ok) return auth.response;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return bad("Permintaan tidak valid.");
  }

  const description = String(form.get("description") ?? "").trim();
  const amount = Number(String(form.get("amount") ?? "").replace(/\D/g, ""));
  const note = String(form.get("note") ?? "").trim();
  const receipt = form.get("receipt");

  if (description.length < 3) return bad("Keterangan pengeluaran minimal 3 karakter.");
  if (description.length > 100) return bad("Keterangan pengeluaran maksimal 100 karakter.");
  if (!Number.isSafeInteger(amount) || amount < 1) {
    return bad("Masukkan nominal pengeluaran berupa angka bulat lebih dari Rp 0.");
  }
  if (note.length > 300) return bad("Catatan maksimal 300 karakter.");

  let receiptKey: string | null = null;
  let receiptMime: string | null = null;
  let receiptName: string | null = null;

  if (receipt instanceof File && receipt.size > 0) {
    if (!isAllowedReceiptType(receipt.type)) return bad("Pilih berkas gambar atau PDF.");
    if (receipt.size > MAX_RECEIPT_BYTES) return bad("Ukuran bukti maksimal 1 MB.");

    try {
      const uploaded = await uploadReceipt(auth.tenantId, receipt);
      receiptKey = uploaded.key;
      receiptMime = uploaded.mime;
      receiptName = receipt.name.slice(0, 200);
    } catch {
      // B2 tidak terjangkau: jangan catat pengeluarannya tanpa bukti, agar
      // pengguna mengulang dengan berkas yang sama, bukan mencatat dobel.
      return bad("Bukti gagal diunggah. Coba lagi.", 502);
    }
  }

  const rows = await db
    .insert(tenantTransactions)
    .values({
      tenantId: auth.tenantId,
      description,
      type: "pengeluaran",
      amount,
      source: "pengeluaran",
      status: "tercatat",
      note: note || null,
      receiptKey,
      receiptMime,
      receiptName,
    })
    .returning();

  const receiptUrl = receiptKey
    ? await getReceiptUrl(receiptKey).catch(() => undefined)
    : undefined;

  return Response.json(toTenantTransaction(rows[0], undefined, receiptUrl), { status: 201 });
}
