import type { CashflowSummary, Transaction } from "@/lib/cashflow";
import type { AdminSettings, Tenant } from "@/app/(admin)/lib/admin-store";
import type {
  TenantOrder,
  TenantOrderItem,
  TenantProduct,
  TenantTransaction,
} from "@/lib/tenant-preview";
import {
  orderItems,
  orders,
  products,
  settings,
  tenantTransactions,
  tenants,
} from "./schema";

type TenantRow = typeof tenants.$inferSelect;
type SettingsRow = typeof settings.$inferSelect;
type ProductRow = typeof products.$inferSelect;
type OrderRow = typeof orders.$inferSelect;
type OrderItemRow = typeof orderItems.$inferSelect;
type TenantTxRow = typeof tenantTransactions.$inferSelect;

/** Baris agregat SQL (SUM/COUNT per status & tipe) → ringkasan cashflow. */
export interface CashflowSummaryRow {
  income: string | number;
  expense: string | number;
  recorded: string | number;
  cancelled: string | number;
  income_count: string | number;
  expense_count: string | number;
}

export function toCashflowSummary(row: CashflowSummaryRow | undefined): CashflowSummary {
  const totalIncome = Number(row?.income ?? 0);
  const totalExpense = Number(row?.expense ?? 0);
  return {
    currentBalance: totalIncome - totalExpense,
    totalIncome,
    totalExpense,
    recordedCount: Number(row?.recorded ?? 0),
    cancelledCount: Number(row?.cancelled ?? 0),
    incomeCount: Number(row?.income_count ?? 0),
    expenseCount: Number(row?.expense_count ?? 0),
  };
}
/** Kolom transaksi yang benar-benar dipakai — select boleh dipangkas (bootstrap). */
type TenantTxFields = Pick<
  TenantTxRow,
  | "id"
  | "createdAt"
  | "description"
  | "type"
  | "amount"
  | "status"
  | "note"
  | "cancelledAt"
  | "cancelReason"
>;

/**
 * Baris DB → bentuk yang dikonsumsi halaman admin. Sumbernya transaksi tenant,
 * jadi kolom Petugas yang tidak ada di data tenant diisi "-".
 * `category` diambil dari klaster/kategori usaha tenant agar filter kategori
 * di halaman admin /transactions cocok dengan data nyata.
 * `id` tetap uuid untuk kunci baris & aksi batalkan; yang ditampilkan di
 * kolom Kode adalah `tenantName`.
 */
export function toTransaction(
  row: TenantTxFields,
  tenantName: string,
  tenantOwner = "-",
  category = "-",
): Transaction {
  return {
    id: row.id,
    tenantName,
    tenantOwner,
    occurredAt: row.createdAt.toISOString(),
    description: row.description,
    category,
    type: row.type,
    amount: row.amount,
    status: row.status,
    officer: tenantOwner,
    note: row.note ?? undefined,
    cancelledAt: row.cancelledAt?.toISOString(),
    cancelReason: row.cancelReason ?? undefined,
  };
}

export function toTenant(
  row: TenantRow,
  accountUsername?: string | null,
  hasProducts?: boolean,
): Tenant {
  return {
    id: row.code,
    slug: row.slug,
    tenantNumber: row.tenantNumber,
    eventDay: row.eventDay ?? null,
    username: accountUsername ?? row.username ?? undefined,
    // Pendaftaran lewat /register belum mengisi booth; admin mengisinya
    // lewat data booth. Tampilkan kosong, jangan "-".
    boothCode: row.boothCode ?? "",
    name: row.name,
    email: row.email ?? undefined,
    tenantType: row.tenantType ?? undefined,
    npm: row.npm ?? undefined,
    prodi: row.prodi ?? undefined,
    cluster: row.cluster ?? "",
    picName: row.ownerName,
    contact: row.phone ?? "-",
    feeAmount: row.feeAmount,
    paid: row.paid,
    status: row.status,
    hasProducts,
    createdAt: row.createdAt.toISOString(),
  };
}

export function toSettings(row: SettingsRow): AdminSettings {
  return {
    eventName: row.eventName,
    eventDateLabel: row.eventDateLabel,
    eventDayOneDate: row.eventDayOneDate,
    eventDayTwoDate: row.eventDayTwoDate,
    timezoneLabel: row.timezoneLabel,
    previewHideData: row.previewHideData,
  };
}

export function toTenantProduct(row: ProductRow): TenantProduct {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    price: row.price,
    stock: row.stock,
    category: row.category,
    active: row.active,
  };
}

export function toTenantOrder(row: OrderRow, items: TenantOrderItem[]): TenantOrder {
  return {
    id: row.id,
    orderNumber: row.orderNumber,
    items,
    total: row.total,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    validatedAt: row.validatedAt?.toISOString(),
    rejectionReason: row.rejectionReason ?? undefined,
  };
}

export function toTenantOrderItem(row: OrderItemRow): TenantOrderItem {
  return {
    productId: row.productId ?? undefined,
    name: row.name,
    quantity: row.quantity,
    unitPrice: row.unitPrice,
  };
}

/**
 * `receiptUrl` diisi hanya saat membaca (presigned, kedaluwarsa ±1 jam) —
 * yang disimpan di DB tetap kuncinya.
 */
export function toTenantTransaction(
  row: TenantTxRow,
  items?: TenantOrderItem[],
  receiptUrl?: string,
): TenantTransaction {
  return {
    id: row.id,
    orderId: row.orderId ?? undefined,
    description: row.description,
    type: row.type,
    amount: row.amount,
    source: row.source,
    status: row.status,
    items,
    note: row.note ?? undefined,
    receiptName: row.receiptName ?? undefined,
    receiptMime: row.receiptMime ?? undefined,
    receiptUrl,
    createdAt: row.createdAt.toISOString(),
    cancelledAt: row.cancelledAt?.toISOString(),
  };
}
