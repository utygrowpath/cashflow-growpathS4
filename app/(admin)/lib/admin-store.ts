"use client";

import { useSyncExternalStore } from "react";
import {
  INITIAL_TRANSACTIONS,
  Transaction,
  TransactionFormValues,
  calculateSummary,
  fromWibDateTimeLocalValue,
  generateTransactionId,
  parseAmountInput,
} from "@/lib/cashflow";
import type { TenantType } from "@/lib/tenant";

export type TenantStatus = "aktif" | "menunggu" | "nonaktif";

export interface Tenant {
  id: string;
  boothCode: string;
  tenantType?: TenantType;
  username?: string;
  npm?: string;
  name: string;
  email?: string;
  prodi?: string;
  cluster: string;
  picName: string;
  contact: string;
  feeAmount: number;
  paid: boolean;
  status: TenantStatus;
  hasProducts?: boolean;
  createdAt: string;
}

export interface VisitorLog {
  id: string;
  name: string;
  affiliation: string;
  session: string;
  checkedInAt: string;
  method: "QR Check-in" | "Manual";
}

export interface ProductSaleRecord {
  id: string;
  productName: string;
  tenantId: string;
  tenantName: string;
  boothCode: string;
  category: string;
  unitPrice: number;
  quantitySold: number;
  orderCount: number;
  costAmount: number;
}

export interface TopTenantRow {
  tenantId: string;
  boothCode: string;
  tenantName: string;
  category: string;
  transactionCount: number;
  grossRevenue: number;
  netRevenue: number;
}

export interface TopProductSummary {
  id: string;
  productName: string;
  tenantName: string;
  boothCode: string;
  category: string;
  unitPrice: number;
  quantitySold: number;
  orderCount: number;
  totalRevenue: number;
}

export interface AdminSettings {
  eventName: string;
  eventDateLabel: string;
  timezoneLabel: string;
  supabaseConnected: boolean;
  previewHideData: boolean;
}

export interface AdminStoreState {
  isLoaded: boolean;
  transactions: Transaction[];
  tenants: Tenant[];
  visitors: VisitorLog[];
  productSales: ProductSaleRecord[];
  settings: AdminSettings;
  lastUpdatedAt: string | null;
}

const STORAGE_KEY = "uty_growpath_expo_admin_v1";

export const INITIAL_TENANTS: Tenant[] = [
  {
    id: "TNT-001",
    boothCode: "B-04",
    name: "Kopi Nalar Yogyakarta",
    cluster: "Kuliner",
    picName: "Arif Budiman",
    contact: "0812-3400-1104",
    feeAmount: 500000,
    paid: true,
    status: "aktif",
    createdAt: "2026-12-07T01:15:00.000Z",
  },
  {
    id: "TNT-002",
    boothCode: "B-05",
    name: "Dapur Sekar",
    cluster: "Kuliner",
    picName: "Siti Rahma",
    contact: "0813-2200-1105",
    feeAmount: 500000,
    paid: true,
    status: "aktif",
    createdAt: "2026-12-07T01:20:00.000Z",
  },
  {
    id: "TNT-003",
    boothCode: "B-06",
    name: "Nusa Craft Studio",
    cluster: "Kerajinan",
    picName: "Rendra Mahendra",
    contact: "0857-8800-1106",
    feeAmount: 500000,
    paid: true,
    status: "aktif",
    createdAt: "2026-12-07T01:25:00.000Z",
  },
  {
    id: "TNT-004",
    boothCode: "A-02",
    name: "UTY Career & Tech Hub",
    cluster: "Bisnis digital",
    picName: "Dina Kartika",
    contact: "0821-7700-1102",
    feeAmount: 0,
    paid: true,
    status: "aktif",
    createdAt: "2026-12-07T01:30:00.000Z",
  },
  {
    id: "TNT-005",
    boothCode: "C-01",
    name: "Sari Herbal Nusantara",
    cluster: "Industri",
    picName: "Hendra Wijaya",
    contact: "0819-5500-1109",
    feeAmount: 350000,
    paid: false,
    status: "menunggu",
    createdAt: "2026-12-07T02:00:00.000Z",
  },
];

export const INITIAL_VISITORS: VisitorLog[] = [
  {
    id: "VIS-0001",
    name: "Aulia Rahmawati",
    affiliation: "Mahasiswa Informatika UTY",
    session: "Sesi Pagi (08:00–12:00)",
    checkedInAt: "2026-12-07T01:35:00.000Z",
    method: "QR Check-in",
  },
  {
    id: "VIS-0002",
    name: "Fajar Nugroho",
    affiliation: "Alumni UTY",
    session: "Sesi Pagi (08:00–12:00)",
    checkedInAt: "2026-12-07T01:52:00.000Z",
    method: "QR Check-in",
  },
  {
    id: "VIS-0003",
    name: "Maya Kusuma",
    affiliation: "Umum / Mitra Industri",
    session: "Sesi Pagi (08:00–12:00)",
    checkedInAt: "2026-12-07T02:18:00.000Z",
    method: "Manual",
  },
  {
    id: "VIS-0004",
    name: "Rizky Ramadhan",
    affiliation: "Mahasiswa Sistem Informasi UTY",
    session: "Sesi Pagi (08:00–12:00)",
    checkedInAt: "2026-12-07T03:05:00.000Z",
    method: "QR Check-in",
  },
];

export const INITIAL_PRODUCT_SALES: ProductSaleRecord[] = [
  {
    id: "PRD-001",
    productName: "Es Kopi Susu Nalar",
    tenantId: "TNT-001",
    tenantName: "Kopi Nalar Yogyakarta",
    boothCode: "B-04",
    category: "Kuliner",
    unitPrice: 18000,
    quantitySold: 46,
    orderCount: 34,
    costAmount: 276000,
  },
  {
    id: "PRD-002",
    productName: "Matcha Oat Latte",
    tenantId: "TNT-001",
    tenantName: "Kopi Nalar Yogyakarta",
    boothCode: "B-04",
    category: "Kuliner",
    unitPrice: 22000,
    quantitySold: 19,
    orderCount: 15,
    costAmount: 152000,
  },
  {
    id: "PRD-003",
    productName: "Nasi Ayam Bakar Sekar",
    tenantId: "TNT-002",
    tenantName: "Dapur Sekar",
    boothCode: "B-05",
    category: "Kuliner",
    unitPrice: 25000,
    quantitySold: 31,
    orderCount: 26,
    costAmount: 310000,
  },
  {
    id: "PRD-004",
    productName: "Tote Bag Batik Nusa",
    tenantId: "TNT-003",
    tenantName: "Nusa Craft Studio",
    boothCode: "B-06",
    category: "Kerajinan",
    unitPrice: 45000,
    quantitySold: 14,
    orderCount: 12,
    costAmount: 260000,
  },
  {
    id: "PRD-005",
    productName: "Wedang Jahe Rempah",
    tenantId: "TNT-005",
    tenantName: "Sari Herbal Nusantara",
    boothCode: "C-01",
    category: "Industri",
    unitPrice: 15000,
    quantitySold: 12,
    orderCount: 9,
    costAmount: 72000,
  },
];

export const INITIAL_SETTINGS: AdminSettings = {
  eventName: "UTY Growpath Expo 2026",
  eventDateLabel: "Jumat, 18 Desember 2026",
  timezoneLabel: "WIB (UTC+7)",
  supabaseConnected: false,
  previewHideData: false,
};

const SERVER_SNAPSHOT: AdminStoreState = {
  isLoaded: false,
  transactions: [],
  tenants: [],
  visitors: [],
  productSales: [],
  settings: INITIAL_SETTINGS,
  lastUpdatedAt: null,
};

let clientSnapshot: AdminStoreState | null = null;
const listeners = new Set<() => void>();

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

function readClientSnapshot(): AdminStoreState {
  if (clientSnapshot !== null) {
    return clientSnapshot;
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AdminStoreState>;
      if (Array.isArray(parsed.transactions)) {
        clientSnapshot = {
          isLoaded: true,
          transactions: parsed.transactions,
          tenants: Array.isArray(parsed.tenants)
            ? parsed.tenants
            : [],
          visitors: Array.isArray(parsed.visitors)
            ? parsed.visitors
            : [],
          productSales: Array.isArray(parsed.productSales)
            ? parsed.productSales
            : [],
          settings: {
            ...INITIAL_SETTINGS,
            ...(parsed.settings ?? {}),
          },
          lastUpdatedAt: parsed.lastUpdatedAt ?? new Date().toISOString(),
        };
        return clientSnapshot;
      }
    }
  } catch {
    // Fallback to initial operational state
  }

const INITIAL_TENANT_TRANSACTIONS: Transaction[] = [
  {
    id: "TRX-1001",
    type: "pemasukan",
    amount: 36000,
    category: "Kuliner",
    description: "2x Es Kopi Susu Nalar",
    officer: "Arif Budiman",
    occurredAt: "2026-12-18T09:15:00+07:00",
    status: "tercatat",
    note: "ID Order: #ORD-101 · Pesanan pembeli a.n. Nadia",
  },
  {
    id: "TRX-1002",
    type: "pengeluaran",
    amount: 45000,
    category: "Kuliner",
    description: "Beli es batu & cup plastik",
    officer: "Arif Budiman",
    occurredAt: "2026-12-18T09:40:00+07:00",
    status: "tercatat",
    note: "Pengeluaran operasional tenant: es batu 2 kantong & cup 50 pcs",
  },
  {
    id: "TRX-1003",
    type: "pemasukan",
    amount: 55000,
    category: "Kuliner",
    description: "2x Rice Bowl Ayam Sambal Matah",
    officer: "Ayu Pratama",
    occurredAt: "2026-12-18T10:05:00+07:00",
    status: "tercatat",
    note: "ID Order: #ORD-102 · Pesanan pembeli a.n. Bagas",
  },
  {
    id: "TRX-1004",
    type: "pengeluaran",
    amount: 25000,
    category: "Kuliner",
    description: "Beli plastik kresek & tisu",
    officer: "Ayu Pratama",
    occurredAt: "2026-12-18T10:30:00+07:00",
    status: "tercatat",
    note: "Pengeluaran operasional tenant: kresek 1 pack & tisu makan",
  },
  {
    id: "TRX-1005",
    type: "pemasukan",
    amount: 85000,
    category: "Kerajinan",
    description: "1x Totebag Kanvas Ecoprint",
    officer: "Rendra Mahendra",
    occurredAt: "2026-12-18T11:10:00+07:00",
    status: "tercatat",
    note: "ID Order: #ORD-103 · Pesanan pembeli a.n. Sinta",
  },
];

  clientSnapshot = {
    isLoaded: true,
    transactions: INITIAL_TENANT_TRANSACTIONS,
    tenants: INITIAL_TENANTS,
    visitors: INITIAL_VISITORS,
    productSales: INITIAL_PRODUCT_SALES,
    settings: INITIAL_SETTINGS,
    lastUpdatedAt: new Date().toISOString(),
  };
  return clientSnapshot;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  function handleStorage(event: StorageEvent) {
    if (event.key === STORAGE_KEY) {
      clientSnapshot = null;
      emitChange();
    }
  }
  window.addEventListener("storage", handleStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

function commitState(next: Omit<AdminStoreState, "isLoaded" | "lastUpdatedAt">): boolean {
  const updatedIso = new Date().toISOString();
  clientSnapshot = {
    ...next,
    isLoaded: true,
    lastUpdatedAt: updatedIso,
  };
  emitChange();

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(clientSnapshot));
    return true;
  } catch {
    return false;
  }
}

export function useAdminStore(): AdminStoreState {
  return useSyncExternalStore(
    subscribe,
    readClientSnapshot,
    () => SERVER_SNAPSHOT
  );
}

export function addAdminTransaction(values: TransactionFormValues): {
  transaction: Transaction;
  savedToStorage: boolean;
} {
  const current = readClientSnapshot();
  const parsedAmount = parseAmountInput(values.amountRaw);
  if (parsedAmount === null) {
    throw new Error("Nominal tidak valid. Periksa kembali angka yang dimasukkan.");
  }

  const transaction: Transaction = {
    id: generateTransactionId(current.transactions.length),
    occurredAt: fromWibDateTimeLocalValue(values.occurredAtLocal),
    description: values.description.trim(),
    category: values.category,
    type: values.type,
    amount: parsedAmount,
    status: "tercatat",
    officer: values.officer.trim(),
    note: values.note.trim() ? values.note.trim() : undefined,
  };

  const savedToStorage = commitState({
    transactions: [transaction, ...current.transactions],
    tenants: current.tenants,
    visitors: current.visitors,
    productSales: current.productSales,
    settings: current.settings,
  });

  return { transaction, savedToStorage };
}

export function cancelAdminTransaction(
  id: string,
  reason: string
): { target: Transaction | null; savedToStorage: boolean } {
  const current = readClientSnapshot();
  const target = current.transactions.find((tx) => tx.id === id) ?? null;
  if (!target || target.status === "dibatalkan") {
    return { target: null, savedToStorage: true };
  }

  const cancelledAt = new Date().toISOString();
  const nextTransactions = current.transactions.map((tx) =>
    tx.id === id
      ? {
          ...tx,
          status: "dibatalkan" as const,
          cancelledAt,
          cancelReason: reason,
        }
      : tx
  );

  const savedToStorage = commitState({
    transactions: nextTransactions,
    tenants: current.tenants,
    visitors: current.visitors,
    productSales: current.productSales,
    settings: current.settings,
  });

  return { target, savedToStorage };
}

export function addAdminTenant(
  input: Omit<Tenant, "id" | "createdAt" | "boothCode"> & {
    boothCode?: string;
    createdAt?: string;
  }
): { tenant: Tenant; savedToStorage: boolean } {
  const current = readClientSnapshot();
  const normalizedUsername = input.username?.trim().toLocaleLowerCase("id-ID");
  const existingTenant = normalizedUsername
    ? current.tenants.find(
        (tenant) =>
          tenant.username?.trim().toLocaleLowerCase("id-ID") === normalizedUsername
      )
    : undefined;
  if (existingTenant) {
    return { tenant: existingTenant, savedToStorage: true };
  }

  const seq = String(current.tenants.length + 1).padStart(3, "0");
  const tenant: Tenant = {
    ...input,
    boothCode: input.boothCode ?? `T-${seq}`,
    id: `TNT-${seq}`,
    createdAt: input.createdAt ?? new Date().toISOString(),
  };

  const savedToStorage = commitState({
    transactions: current.transactions,
    tenants: [tenant, ...current.tenants],
    visitors: current.visitors,
    productSales: current.productSales,
    settings: current.settings,
  });

  return { tenant, savedToStorage };
}

export function updateTenantStatus(
  id: string,
  status: TenantStatus,
  paid?: boolean
): boolean {
  const current = readClientSnapshot();
  const nextTenants = current.tenants.map((t) =>
    t.id === id ? { ...t, status, paid: paid ?? t.paid } : t
  );
  return commitState({
    transactions: current.transactions,
    tenants: nextTenants,
    visitors: current.visitors,
    productSales: current.productSales,
    settings: current.settings,
  });
}

export function updateAdminTenant(
  id: string,
  partial: Partial<Omit<Tenant, "id" | "createdAt">>
): boolean {
  const current = readClientSnapshot();
  const nextTenants = current.tenants.map((t) =>
    t.id === id ? { ...t, ...partial } : t
  );
  return commitState({
    transactions: current.transactions,
    tenants: nextTenants,
    visitors: current.visitors,
    productSales: current.productSales,
    settings: current.settings,
  });
}

export function deleteAdminTenant(id: string): boolean {
  const current = readClientSnapshot();
  const nextTenants = current.tenants.filter((t) => t.id !== id);
  return commitState({
    transactions: current.transactions,
    tenants: nextTenants,
    visitors: current.visitors,
    productSales: current.productSales,
    settings: current.settings,
  });
}

export function addAdminVisitor(
  input: Omit<VisitorLog, "id" | "checkedInAt">
): { visitor: VisitorLog; savedToStorage: boolean } {
  const current = readClientSnapshot();
  const seq = String(current.visitors.length + 1).padStart(4, "0");
  const visitor: VisitorLog = {
    ...input,
    id: `VIS-${seq}`,
    checkedInAt: new Date().toISOString(),
  };

  const savedToStorage = commitState({
    transactions: current.transactions,
    tenants: current.tenants,
    visitors: [visitor, ...current.visitors],
    productSales: current.productSales,
    settings: current.settings,
  });

  return { visitor, savedToStorage };
}

export function updateAdminSettings(partial: Partial<AdminSettings>): boolean {
  const current = readClientSnapshot();
  return commitState({
    transactions: current.transactions,
    tenants: current.tenants,
    visitors: current.visitors,
    productSales: current.productSales,
    settings: {
      ...current.settings,
      ...partial,
    },
  });
}

export function resetAdminDemoData(): boolean {
  return commitState({
    transactions: INITIAL_TRANSACTIONS,
    tenants: INITIAL_TENANTS,
    visitors: INITIAL_VISITORS,
    productSales: INITIAL_PRODUCT_SALES,
    settings: INITIAL_SETTINGS,
  });
}

export function getAdminMetrics(state: AdminStoreState) {
  const cashflow = calculateSummary(state.transactions);
  const activeTenantCount = state.tenants.filter(
    (t) => t.status === "aktif"
  ).length;
  const totalVisitorCount = state.visitors.length;

  return {
    ...cashflow,
    activeTenantCount,
    totalTenantCount: state.tenants.length,
    totalVisitorCount,
  };
}

/**
 * Computes Top Tenants sorted by highest transaction count and highest net revenue.
 */
export function getTopTenants(state: AdminStoreState): TopTenantRow[] {
  const byTenant = new Map<string, TopTenantRow>();

  for (const tenant of state.tenants) {
    byTenant.set(tenant.id, {
      tenantId: tenant.id,
      boothCode: tenant.boothCode,
      tenantName: tenant.name,
      category: tenant.cluster,
      transactionCount: 0,
      grossRevenue: 0,
      netRevenue: 0,
    });
  }

  for (const sale of state.productSales) {
    const gross = sale.unitPrice * sale.quantitySold;
    const net = gross - sale.costAmount;
    const existing = byTenant.get(sale.tenantId);

    if (existing) {
      existing.transactionCount += sale.orderCount;
      existing.grossRevenue += gross;
      existing.netRevenue += net;
    } else {
      byTenant.set(sale.tenantId, {
        tenantId: sale.tenantId,
        boothCode: sale.boothCode,
        tenantName: sale.tenantName,
        category: sale.category,
        transactionCount: sale.orderCount,
        grossRevenue: gross,
        netRevenue: net,
      });
    }
  }

  return Array.from(byTenant.values()).sort(
    (a, b) =>
      b.transactionCount - a.transactionCount ||
      b.netRevenue - a.netRevenue ||
      a.tenantName.localeCompare(b.tenantName)
  );
}

/**
 * Returns all sold products ranked by quantity sold (desc), then total revenue (desc).
 */
export function getTopProducts(state: AdminStoreState): TopProductSummary[] {
  return [...state.productSales]
    .sort((a, b) => {
      const revA = a.unitPrice * a.quantitySold;
      const revB = b.unitPrice * b.quantitySold;
      return b.quantitySold - a.quantitySold || revB - revA;
    })
    .map((item) => ({
      id: item.id,
      productName: item.productName,
      tenantName: item.tenantName,
      boothCode: item.boothCode,
      category: item.category,
      unitPrice: item.unitPrice,
      quantitySold: item.quantitySold,
      orderCount: item.orderCount,
      totalRevenue: item.unitPrice * item.quantitySold,
    }));
}

/**
 * Returns the single #1 best-selling product across all tenants.
 */
export function getTopProduct(
  state: AdminStoreState
): TopProductSummary | null {
  return getTopProducts(state)[0] ?? null;
}
