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

export type TenantStatus = "aktif" | "menunggu" | "nonaktif";

export interface Tenant {
  id: string;
  boothCode: string;
  name: string;
  cluster: string;
  picName: string;
  contact: string;
  feeAmount: number;
  paid: boolean;
  status: TenantStatus;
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
    cluster: "Kriya & Kreatif",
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
    cluster: "Teknologi & Karier",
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
    cluster: "UMKM Binaan",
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

export const INITIAL_SETTINGS: AdminSettings = {
  eventName: "UTY Growpath Expo 2026",
  eventDateLabel: "7 Desember 2026",
  timezoneLabel: "WIB (UTC+7)",
  supabaseConnected: false,
  previewHideData: false,
};

const SERVER_SNAPSHOT: AdminStoreState = {
  isLoaded: false,
  transactions: [],
  tenants: [],
  visitors: [],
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
            : INITIAL_TENANTS,
          visitors: Array.isArray(parsed.visitors)
            ? parsed.visitors
            : INITIAL_VISITORS,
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

  clientSnapshot = {
    isLoaded: true,
    transactions: INITIAL_TRANSACTIONS,
    tenants: INITIAL_TENANTS,
    visitors: INITIAL_VISITORS,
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
    settings: current.settings,
  });

  return { target, savedToStorage };
}

export function addAdminTenant(
  input: Omit<Tenant, "id" | "createdAt">
): { tenant: Tenant; savedToStorage: boolean } {
  const current = readClientSnapshot();
  const seq = String(current.tenants.length + 1).padStart(3, "0");
  const tenant: Tenant = {
    ...input,
    id: `TNT-${seq}`,
    createdAt: new Date().toISOString(),
  };

  const savedToStorage = commitState({
    transactions: current.transactions,
    tenants: [tenant, ...current.tenants],
    visitors: current.visitors,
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
