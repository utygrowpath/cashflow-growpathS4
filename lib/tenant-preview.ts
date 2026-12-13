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

export interface TenantOrder {
  id: string;
  orderNumber: string;
  items: TenantOrderItem[];
  total: number;
  status: "menunggu" | "berhasil" | "ditolak";
  createdAt?: string;
  validatedAt?: string;
  rejectionReason?: string;
  incomeTransactionId?: string;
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
  orders: TenantOrder[];
}

export interface TenantPreviewSnapshot {
  data: TenantPreviewData;
  isLoaded: boolean;
  storageError: boolean;
}

export const TENANT_PREVIEW_STORAGE_KEY = "uty_growpath_tenant_preview_v2";
export const TENANT_ORDER_TO_OPEN_KEY = "uty_growpath_order_to_open";
export const TENANT_NOTIFIED_ORDERS_KEY = "uty_growpath_notified_orders_v1";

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
    { id: "product-1", name: "Nasi Padi", description: "Nasi putih dengan lauk pilihan.", price: 18000, stock: 20, category: "Makanan & Minuman", active: true },
    { id: "product-2", name: "Es Teh Padi", description: "Teh manis dingin.", price: 7000, stock: 30, category: "Makanan & Minuman", active: true },
    { id: "product-3", name: "Pisang Goreng", description: "Pisang goreng hangat.", price: 12000, stock: 0, category: "Camilan", active: false },
  ],
  transactions: [
    { id: "transaction-1", description: "Pesanan #GP-014", type: "pemasukan", amount: 46000, source: "pesanan", status: "tercatat", items: SAMPLE_ORDER_ITEMS["transaction-1"] },
    { id: "transaction-2", description: "Belanja bahan baku", type: "pengeluaran", amount: 125000, source: "pengeluaran", status: "tercatat" },
    { id: "transaction-3", description: "Pesanan #GP-013", type: "pemasukan", amount: 72000, source: "pesanan", status: "tercatat", items: SAMPLE_ORDER_ITEMS["transaction-3"] },
  ],
  orders: [
    {
      id: "order-014",
      orderNumber: "GP-014",
      items: SAMPLE_ORDER_ITEMS["transaction-1"],
      total: 46000,
      status: "berhasil",
      createdAt: "2026-12-11T15:13:00+07:00",
      validatedAt: "2026-12-11T15:18:00+07:00",
      incomeTransactionId: "transaction-1",
    },
    {
      id: "order-013",
      orderNumber: "GP-013",
      items: SAMPLE_ORDER_ITEMS["transaction-3"],
      total: 72000,
      status: "berhasil",
      createdAt: "2026-12-11T14:42:00+07:00",
      validatedAt: "2026-12-11T14:47:00+07:00",
      incomeTransactionId: "transaction-3",
    },
    {
      id: "order-015",
      orderNumber: "GP-015",
      items: [
        { productId: "product-1", name: "Nasi Padi", quantity: 1, unitPrice: 18000 },
        { productId: "product-2", name: "Es Teh Padi", quantity: 1, unitPrice: 7000 },
      ],
      total: 25000,
      status: "menunggu",
      createdAt: "2026-12-12T10:15:00+07:00",
    },
  ],
};

const SERVER_SNAPSHOT: TenantPreviewSnapshot = {
  data: INITIAL_TENANT_PREVIEW,
  isLoaded: false,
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
  const orders = Array.isArray(parsed.orders)
    ? parsed.orders
    : [
        ...transactions
          .filter((transaction) => transaction.type === "pemasukan" && transaction.source === "pesanan")
          .map((transaction, index) => {
            const orderNumber = transaction.description.match(/#([\w-]+)/)?.[1] ?? `GP-${String(index + 1).padStart(3, "0")}`;
            const isRecorded = transaction.status === "tercatat";
            return {
              id: `order-${transaction.id}`,
              orderNumber,
              items: transaction.items ?? [],
              total: transaction.amount,
              status: isRecorded ? "berhasil" as const : "ditolak" as const,
              createdAt: transaction.createdAt,
              validatedAt: transaction.createdAt,
              rejectionReason: isRecorded ? undefined : "Pesanan dibatalkan.",
              incomeTransactionId: isRecorded ? transaction.id : undefined,
            };
          }),
        {
          ...INITIAL_TENANT_PREVIEW.orders.find((order) => order.status === "menunggu")!,
          items: (products.filter((product) => product.active && product.stock > 0).slice(0, 2).map((product) => ({
            productId: product.id,
            name: product.name,
            quantity: 1,
            unitPrice: product.price,
          }))),
        },
      ].filter((order) => order.items.length > 0);

  return {
    tenantName: typeof parsed.tenantName === "string" ? parsed.tenantName : INITIAL_TENANT_PREVIEW.tenantName,
    sellerName: typeof parsed.sellerName === "string" ? parsed.sellerName : INITIAL_TENANT_PREVIEW.sellerName,
    booth: typeof parsed.booth === "string" ? parsed.booth : INITIAL_TENANT_PREVIEW.booth,
    paymentMethod: typeof parsed.paymentMethod === "string" ? parsed.paymentMethod : INITIAL_TENANT_PREVIEW.paymentMethod,
    products,
    transactions,
    orders,
  };
}

function getSnapshot(): TenantPreviewSnapshot {
  if (previewSnapshot) return previewSnapshot;

  try {
    previewSnapshot = { data: readStoredPreview(), isLoaded: true, storageError: false };
  } catch {
    previewSnapshot = { data: INITIAL_TENANT_PREVIEW, isLoaded: true, storageError: true };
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

  previewSnapshot = { data, isLoaded: true, storageError };
  for (const subscriber of previewListeners) subscriber();
  return !storageError;
}

export function resolveTenantOrder(
  data: TenantPreviewData,
  orderId: string,
  outcome: { status: "berhasil" } | { status: "ditolak"; rejectionReason: string },
): TenantPreviewData | null {
  const order = data.orders.find((item) => item.id === orderId);
  if (!order || order.status !== "menunggu") return null;

  const validatedAt = new Date().toISOString();
  if (outcome.status === "ditolak") {
    const rejectionReason = outcome.rejectionReason.trim();
    if (!rejectionReason) return null;
    return {
      ...data,
      orders: data.orders.map((item) => item.id === orderId
        ? { ...item, status: "ditolak", rejectionReason, validatedAt }
        : item),
    };
  }

  const existingIncome = data.transactions.find((transaction) => (
    transaction.type === "pemasukan" && transaction.source === "pesanan" && (
      transaction.orderId === order.id ||
      transaction.id === order.incomeTransactionId ||
      transaction.description === `Pesanan #${order.orderNumber}`
    )
  ));
  const incomeTransactionId = existingIncome?.id ?? createTenantRecordId("transaction");
  const transactions = existingIncome
    ? data.transactions
    : [{
        id: incomeTransactionId,
        orderId: order.id,
        description: `Pesanan #${order.orderNumber}`,
        type: "pemasukan" as const,
        amount: order.total,
        source: "pesanan" as const,
        status: "tercatat" as const,
        items: order.items,
        createdAt: validatedAt,
      }, ...data.transactions];

  return {
    ...data,
    transactions,
    orders: data.orders.map((item) => item.id === orderId
      ? { ...item, status: "berhasil", validatedAt, incomeTransactionId }
      : item),
  };
}

export function createTenantRecordId(prefix: string) {
  return `${prefix}-${globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36)}`;
}
