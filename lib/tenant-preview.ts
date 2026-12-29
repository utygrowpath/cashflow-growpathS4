import { useSyncExternalStore } from "react";
import { PRODUCT_CATEGORIES } from "@/lib/tenant-product";

export { PRODUCT_CATEGORIES };
export type { ProductInput } from "@/lib/tenant-product";

export type TenantTransactionType = "pemasukan" | "pengeluaran";

export interface TenantProduct {
  id: string;
  name: string;
  description: string;
  price: number;
  stock: number;
  category: string;
  active: boolean;
}

export interface TenantOrderItem {
  productId?: string;
  name: string;
  quantity: number;
  unitPrice: number;
}

export interface TenantOrder {
  id: string;
  orderNumber: string;
  items: TenantOrderItem[];
  total: number;
  status: "menunggu" | "berhasil" | "ditolak";
  createdAt?: string;
  validatedAt?: string;
  rejectionReason?: string;
}

export interface TenantTransaction {
  id: string;
  orderId?: string;
  description: string;
  type: TenantTransactionType;
  amount: number;
  source: "pesanan" | "pengeluaran";
  status: "tercatat" | "dibatalkan";
  items?: TenantOrderItem[];
  note?: string;
  receiptName?: string;
  receiptMime?: string;
  /** Presigned URL dari server — kedaluwarsa, jangan disimpan. */
  receiptUrl?: string;
  createdAt?: string;
  cancelledAt?: string;
}

export interface TenantPreviewData {
  slug: string;
  tenantName: string;
  sellerName: string;
  booth: string;
  status: "aktif" | "menunggu" | "nonaktif";
  tenantNumber?: number | null;
  eventDay?: number | null;
  email: string;
  phone: string;
  businessCategory: string;
  joinedAt: string;
  summary: {
    income: number;
    expense: number;
    balance: number;
    activeProducts: number;
    activeTransactions: number;
  };
  products: TenantProduct[];
  latestTransactions: TenantTransaction[];
}

export interface TenantSnapshot {
  data: TenantPreviewData;
  isLoaded: boolean;
  storageError: boolean;
}

/**
 * Pemicu membuka detail pesanan dari notifikasi "Pesanan baru masuk".
 * Cukup di memori proses: navigasi notifikasi → halaman pesanan terjadi dalam
 * satu sesi aplikasi, jadi tidak perlu localStorage/sessionStorage.
 */
let orderToOpen: string | null = null;

export function setOrderToOpen(orderId: string): void {
  orderToOpen = orderId;
}

/** Ambil sekali lalu kosongkan — dipanggil halaman pesanan saat mount. */
export function takeOrderToOpen(): string | null {
  const orderId = orderToOpen;
  orderToOpen = null;
  return orderId;
}

const EMPTY: TenantPreviewData = {
  slug: "",
  tenantName: "",
  sellerName: "",
  booth: "",
  status: "menunggu",
  email: "",
  phone: "",
  businessCategory: "",
  joinedAt: "",
  summary: {
    income: 0,
    expense: 0,
    balance: 0,
    activeProducts: 0,
    activeTransactions: 0,
  },
  products: [],
  latestTransactions: [],
};

const INITIAL: TenantSnapshot = { data: EMPTY, isLoaded: false, storageError: false };
const SERVER_SNAPSHOT: TenantSnapshot = INITIAL;

let snapshot: TenantSnapshot = INITIAL;
const listeners = new Set<() => void>();
let reloadInFlight: Promise<void> | null = null;
let retryTimer: ReturnType<typeof setTimeout> | null = null;

function emit() {
  for (const listener of listeners) listener();
}

function setNext(next: TenantSnapshot) {
  snapshot = next;
  emit();
}

/**
 * Muat ulang seluruh data tenant dari server. Panggilan berulang digabung jadi
 * satu request supaya banyak mutasi berurutan tidak membanjiri server.
 */
export function reloadTenantPreview(): Promise<void> {
  if (reloadInFlight) return reloadInFlight;

  reloadInFlight = (async () => {
    try {
      const response = await fetch("/api/tenant/bootstrap", {
        cache: "no-store",
        credentials: "same-origin",
      });
      if (response.status === 401) {
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- sengaja hard reload buang cache sesi
        window.location.assign("/login");
        return;
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = (await response.json()) as TenantPreviewData;
      setNext({ data, isLoaded: true, storageError: false });
      if (retryTimer) {
        clearTimeout(retryTimer);
        retryTimer = null;
      }
    } catch {
      setNext({ data: snapshot.data, isLoaded: true, storageError: true });
      // Coba lagi otomatis supaya koneksi yang putus sesaat tidak membuat
      // halaman kosong selamanya.
      if (!retryTimer) retryTimer = setTimeout(() => { retryTimer = null; void reloadTenantPreview(); }, 3000);
    } finally {
      reloadInFlight = null;
    }
  })();

  return reloadInFlight;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) void reloadTenantPreview();
  return () => {
    listeners.delete(listener);
  };
}

const getSnapshot = () => snapshot;
const getServerSnapshot = () => SERVER_SNAPSHOT;

export function useTenantPreview(): TenantSnapshot {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/**
 * Kirim perubahan ke server; pesan galat dari API dilempar ulang sebagai
 * `Error` supaya form bisa menampilkannya. Berhasil → snapshot dimuat ulang.
 */
async function mutate(url: string, init: RequestInit): Promise<void> {
  let response: Response;
  try {
    response = await fetch(url, { credentials: "same-origin", ...init });
  } catch {
    throw new Error("Tidak dapat terhubung ke server. Periksa koneksi Anda.");
  }
  if (!response.ok) {
    let message = `Permintaan gagal (HTTP ${response.status}).`;
    try {
      const body = (await response.json()) as { error?: unknown };
      if (typeof body.error === "string" && body.error) message = body.error;
    } catch {
      // respons bukan JSON — pakai pesan default
    }
    throw new Error(message);
  }
  await reloadTenantPreview();
}

const jsonInit = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

/* ------------------------------- Mutasi ------------------------------- */

export function addTenantProduct(input: {
  name: string;
  description: string;
  price: number;
  stock: number;
  category: string;
  active: boolean;
}): Promise<void> {
  return mutate("/api/tenant/products", jsonInit("POST", input));
}

export function updateTenantProduct(
  id: string,
  input: {
    name: string;
    description: string;
    price: number;
    stock: number;
    category: string;
    active: boolean;
  },
): Promise<void> {
  return mutate(`/api/tenant/products/${encodeURIComponent(id)}`, jsonInit("PATCH", input));
}

export function deleteTenantProduct(id: string): Promise<void> {
  return mutate(`/api/tenant/products/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export function acceptTenantOrder(id: string): Promise<void> {
  return mutate(`/api/tenant/orders/${encodeURIComponent(id)}/accept`, { method: "POST" });
}

export function rejectTenantOrder(id: string, reason: string): Promise<void> {
  return mutate(`/api/tenant/orders/${encodeURIComponent(id)}/reject`, jsonInit("POST", { rejectionReason: reason }));
}

/** `FormData` berisi kolom transaksi + berkas bukti opsional (multipart). */
export function addTenantTransaction(form: FormData): Promise<void> {
  return mutate("/api/tenant/transactions", { method: "POST", body: form });
}

export function updateTenantProfile(patch: { name?: string; phone?: string }): Promise<void> {
  return mutate("/api/tenant/profile", jsonInit("PATCH", patch));
}

export function changeTenantPassword(input: {
  currentPassword: string;
  newPassword: string;
  confirmation: string;
}): Promise<void> {
  return mutate("/api/tenant/password", jsonInit("POST", input));
}

/** Pesanan pembeli dari menu publik — sengaja tidak menyentuh snapshot tenant. */
export async function placePublicOrder(
  slug: string,
  items: { productId: string; quantity: number }[],
): Promise<{ orderNumber: string; total: number }> {
  let response: Response;
  try {
    response = await fetch(`/api/public/${encodeURIComponent(slug)}/orders`, jsonInit("POST", { items }));
  } catch {
    throw new Error("Tidak dapat terhubung ke server. Periksa koneksi Anda.");
  }
  if (!response.ok) {
    let message = "Pesanan gagal dikirim. Coba lagi.";
    try {
      const body = (await response.json()) as { error?: unknown };
      if (typeof body.error === "string" && body.error) message = body.error;
    } catch {
      // respons bukan JSON — pakai pesan default
    }
    throw new Error(message);
  }
  return (await response.json()) as { orderNumber: string; total: number };
}

/** Pesan singkat untuk banner gagal-muat di semua halaman tenant. */
export const STORAGE_ERROR_COPY =
  "Gagal memuat data dari server. Perubahan tidak dapat disimpan — coba muat ulang halaman.";
