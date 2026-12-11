import { useSyncExternalStore } from "react";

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

export interface TenantTransaction {
  id: string;
  description: string;
  type: TenantTransactionType;
  amount: number;
  source: "pesanan" | "pengeluaran";
  status: "tercatat" | "dibatalkan";
  items?: TenantOrderItem[];
  note?: string;
  receiptName?: string;
  receiptDataUrl?: string;
  createdAt?: string;
  cancelledAt?: string;
}

export interface TenantPreviewData {
  tenantName: string;
  sellerName: string;
  booth: string;
  paymentMethod: string;
  products: TenantProduct[];
  transactions: TenantTransaction[];
}

export interface TenantPreviewSnapshot {
  data: TenantPreviewData;
  storageError: boolean;
}

export const TENANT_PREVIEW_STORAGE_KEY = "uty_growpath_tenant_preview_v2";

export const PRODUCT_CATEGORIES = [
  "Makanan & Minuman",
  "Camilan",
  "Kerajinan",
  "Pakaian & Aksesori",
  "Lainnya",
] as const;

const SAMPLE_ORDER_ITEMS: Record<string, TenantOrderItem[]> = {
  "transaction-1": [
    { productId: "product-1", name: "Nasi Padi", quantity: 1, unitPrice: 18000 },
    { productId: "product-2", name: "Es Teh Padi", quantity: 4, unitPrice: 7000 },
  ],
  "transaction-3": [
    { productId: "product-1", name: "Nasi Padi", quantity: 2, unitPrice: 18000 },
    { productId: "product-3", name: "Pisang Goreng", quantity: 3, unitPrice: 12000 },
  ],
};

export const INITIAL_TENANT_PREVIEW: TenantPreviewData = {
  tenantName: "Kedai Padi",
  sellerName: "Ayu Pratama",
  booth: "B-07",
  paymentMethod: "QRIS",
  products: [
    { id: "product-1", name: "Nasi Padi", description: "Menu nasi untuk contoh katalog.", price: 18000, stock: 20, category: "Makanan & Minuman", active: true },
    { id: "product-2", name: "Es Teh Padi", description: "Minuman segar untuk contoh katalog.", price: 7000, stock: 30, category: "Makanan & Minuman", active: true },
    { id: "product-3", name: "Pisang Goreng", description: "Camilan untuk contoh katalog.", price: 12000, stock: 0, category: "Camilan", active: false },
  ],
  transactions: [
    { id: "transaction-1", description: "Pesanan #GP-014", type: "pemasukan", amount: 46000, source: "pesanan", status: "tercatat", items: SAMPLE_ORDER_ITEMS["transaction-1"] },
    { id: "transaction-2", description: "Belanja bahan baku", type: "pengeluaran", amount: 125000, source: "pengeluaran", status: "tercatat" },
    { id: "transaction-3", description: "Pesanan #GP-013", type: "pemasukan", amount: 72000, source: "pesanan", status: "tercatat", items: SAMPLE_ORDER_ITEMS["transaction-3"] },
  ],
};

const SERVER_SNAPSHOT: TenantPreviewSnapshot = {
  data: INITIAL_TENANT_PREVIEW,
  storageError: false,
};

let previewSnapshot: TenantPreviewSnapshot | null = null;
const previewListeners = new Set<() => void>();

function readStoredPreview(): TenantPreviewData {
  const raw = window.localStorage.getItem(TENANT_PREVIEW_STORAGE_KEY);
  if (!raw) return INITIAL_TENANT_PREVIEW;

  const parsed = JSON.parse(raw) as Partial<TenantPreviewData>;
  const products = Array.isArray(parsed.products)
    ? parsed.products.map((product) => ({
        ...product,
        description: typeof product.description === "string" ? product.description : "",
        stock: Number.isSafeInteger(product.stock) && product.stock >= 0 ? product.stock : 0,
        category: PRODUCT_CATEGORIES.includes(product.category as (typeof PRODUCT_CATEGORIES)[number])
          ? product.category
          : "Lainnya",
      }))
    : INITIAL_TENANT_PREVIEW.products;

  const transactions = Array.isArray(parsed.transactions)
    ? parsed.transactions.map((transaction) => ({
        ...transaction,
        source: transaction.source ?? (transaction.type === "pemasukan" ? "pesanan" : "pengeluaran"),
        status: transaction.status ?? "tercatat",
        items: transaction.items ?? SAMPLE_ORDER_ITEMS[transaction.id],
      }))
    : INITIAL_TENANT_PREVIEW.transactions;

  return {
    tenantName: typeof parsed.tenantName === "string" ? parsed.tenantName : INITIAL_TENANT_PREVIEW.tenantName,
    sellerName: typeof parsed.sellerName === "string" ? parsed.sellerName : INITIAL_TENANT_PREVIEW.sellerName,
    booth: typeof parsed.booth === "string" ? parsed.booth : INITIAL_TENANT_PREVIEW.booth,
    paymentMethod: typeof parsed.paymentMethod === "string" ? parsed.paymentMethod : INITIAL_TENANT_PREVIEW.paymentMethod,
    products,
    transactions,
  };
}

function getSnapshot(): TenantPreviewSnapshot {
  if (previewSnapshot) return previewSnapshot;

  try {
    previewSnapshot = { data: readStoredPreview(), storageError: false };
  } catch {
    previewSnapshot = { data: INITIAL_TENANT_PREVIEW, storageError: true };
  }

  return previewSnapshot;
}

function subscribe(listener: () => void) {
  previewListeners.add(listener);
  function handleStorage(event: StorageEvent) {
    if (event.key === TENANT_PREVIEW_STORAGE_KEY || event.key === null) {
      previewSnapshot = null;
      for (const subscriber of previewListeners) subscriber();
    }
  }
  window.addEventListener("storage", handleStorage);
  return () => {
    previewListeners.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

function getServerSnapshot() {
  return SERVER_SNAPSHOT;
}

export function useTenantPreview() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function saveTenantPreview(data: TenantPreviewData) {
  let storageError = false;
  try {
    window.localStorage.setItem(TENANT_PREVIEW_STORAGE_KEY, JSON.stringify(data));
  } catch {
    storageError = true;
  }

  previewSnapshot = { data, storageError };
  for (const subscriber of previewListeners) subscriber();
  return !storageError;
}

export function createTenantRecordId(prefix: string) {
  return `${prefix}-${globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36)}`;
}
