/**
 * Aturan produk dipakai di dua tempat: form di klien dan route di server.
 * Satu fungsi ini supaya pesan galat dan keputusannya tidak pernah berbeda.
 */

export const PRODUCT_CATEGORIES = [
  "Makanan & Minuman",
  "Camilan",
  "Kerajinan",
  "Pakaian & Aksesori",
  "Lainnya",
] as const;

export interface ProductInput {
  name: string;
  description: string;
  price: number;
  stock: number;
  category: string;
  active: boolean;
}

/**
 * `existing` diisi saat mengedit. State lama yang memang sudah (aktif, stok 0)
 * — misalnya habis terjual — tetap boleh disimpan; yang dicegah adalah
 * pengguna yang menyetel stok ke 0 sambil tetap aktif.
 */
export function validateProduct(
  input: ProductInput,
  existing?: { active: boolean; stock: number },
): string | null {
  if (input.name.length < 2) return "Nama produk minimal 2 karakter.";
  if (input.name.length > 80) return "Nama produk maksimal 80 karakter.";
  if (input.description.length > 240) return "Deskripsi produk maksimal 240 karakter.";
  if (!Number.isSafeInteger(input.price) || input.price < 1) {
    return "Harga harus berupa angka bulat lebih dari Rp 0.";
  }
  if (!Number.isSafeInteger(input.stock) || input.stock < 0) {
    return "Stok harus berupa angka bulat, minimal 0.";
  }
  if (!(PRODUCT_CATEGORIES as readonly string[]).includes(input.category)) {
    return "Pilih kategori produk.";
  }
  const alreadySoldOut = existing ? existing.active && existing.stock === 0 : false;
  if (input.active && input.stock === 0 && !alreadySoldOut) {
    return "Produk aktif untuk dijual harus memiliki stok lebih dari 0.";
  }
  if (!existing && !input.active) {
    return "Centang status aktif dan bisa dijual sebelum menambahkan produk.";
  }
  return null;
}
