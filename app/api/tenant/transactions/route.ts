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
