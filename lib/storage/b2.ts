import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

/** Batas bukti pengeluaran, dipakai di klien dan server. */
export const MAX_RECEIPT_BYTES = 1_000_000;

const EXTENSION_BY_TYPE: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "application/pdf": "pdf",
};

/** Hanya gambar atau PDF — tipe lain tidak akan bisa ditampilkan di UI. */
export function isAllowedReceiptType(mime: string): boolean {
  return mime.startsWith("image/") || mime === "application/pdf";
}

function extensionFor(mime: string): string {
  return EXTENSION_BY_TYPE[mime] ?? (mime.startsWith("image/") ? "img" : "bin");
}

/**
 * Kredensial B2 disuntikkan langsung — jangan pakai `loadSharedConfigFiles`
 * dari dokumentasi AWS (itu untuk skrip lokal yang membaca ~/.aws).
 * Client dibuat saat pertama dipakai supaya nilai env terbaru (dev me-reload
 * `.env.local`) ikut terbaca.
 */
let client: S3Client | null = null;

function getClient(): S3Client {
  if (!client) {
    client = new S3Client({
      region: process.env.B2_REGION,
      endpoint: process.env.B2_ENDPOINT,
      credentials: {
        accessKeyId: process.env.B2_KEY_ID ?? "",
        secretAccessKey: process.env.B2_APP_KEY ?? "",
      },
    });
  }
  return client;
}

/**
 * Simpan bukti ke bucket privat. Nama berkas dibuat di server (`crypto.randomUUID`)
 * supaya nama milik pengguna tidak pernah ikut masuk ke key.
 */
export async function uploadReceipt(
  tenantId: string,
  file: File,
): Promise<{ key: string; mime: string }> {
  const mime = file.type;
  const extension = extensionFor(mime);
  const key = `receipts/${tenantId}/${crypto.randomUUID()}.${extension}`;

  await getClient().send(
    new PutObjectCommand({
      Bucket: process.env.B2_BUCKET,
      Key: key,
      Body: Buffer.from(await file.arrayBuffer()),
      ContentType: mime,
    }),
  );

  return { key, mime };
}

/** Presigned GET — kedaluwarsa, jadi jangan pernah disimpan ke DB. */
export async function getReceiptUrl(key: string): Promise<string> {
  return getSignedUrl(
    getClient(),
    new GetObjectCommand({ Bucket: process.env.B2_BUCKET, Key: key }),
    { expiresIn: 3600 },
  );
}
