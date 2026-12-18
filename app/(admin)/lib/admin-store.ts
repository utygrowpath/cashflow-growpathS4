"use client";

import { useSyncExternalStore } from "react";
import type { Transaction, TransactionFormValues } from "@/lib/cashflow";
import { calculateSummary } from "@/lib/cashflow";

export type TenantStatus = "aktif" | "menunggu" | "nonaktif";

export interface Tenant {
  id: string;
  slug: string;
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

export const INITIAL_SETTINGS: AdminSettings = {
  eventName: "UTY Growpath Expo 2026",
  eventDateLabel: "7 Desember 2026",
  timezoneLabel: "WIB (UTC+7)",
  previewHideData: false,
};

const EMPTY_STATE: AdminStoreState = {
  isLoaded: false,
  transactions: [],
  tenants: [],
  visitors: [],
  settings: INITIAL_SETTINGS,
  lastUpdatedAt: null,
};

let snapshot: AdminStoreState = EMPTY_STATE;
let loadStarted = false;
const listeners = new Set<() => void>();

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

function publish(next: AdminStoreState) {
  snapshot = next;
  emitChange();
}

async function load(): Promise<void> {
  try {
    const response = await fetch("/api/admin/bootstrap", { cache: "no-store" });
    // Sesi habis: route menjawab 401, bukan data. Muat ulang penuh supaya
    // cache router dan data store ikut dibuang, bukan hanya URL-nya.
    if (response.status === 401) {
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- sengaja hard reload
      window.location.assign("/login");
      return;
    }
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const data = (await response.json()) as Partial<AdminStoreState>;
    publish({
      isLoaded: true,
      transactions: data.transactions ?? [],
      tenants: data.tenants ?? [],
      visitors: data.visitors ?? [],
      settings: { ...INITIAL_SETTINGS, ...data.settings },
      lastUpdatedAt: new Date().toISOString(),
    });
  } catch {
    // Server kebetulan sedang restart — coba lagi, jangan biarkan layar kosong
    // diam-diam. shortcut: kalau server mati total layar berputar tanpa pesan,
    // tambahkan `error` ke state kalau itu pernah jadi masalah.
    window.setTimeout(load, 3000);
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (!loadStarted) {
    loadStarted = true;
    void load();
  }
  return () => {
    listeners.delete(listener);
  };
}

function commit(partial: Partial<AdminStoreState>) {
  publish({ ...snapshot, ...partial, lastUpdatedAt: new Date().toISOString() });
}

/** Panggilan mutation: lempar Error berisi pesan server supaya bisa ditampilkan. */
async function mutate<T>(path: string, init: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...init.headers },
  });
  const body = (await response.json().catch(() => null)) as { error?: string } | null;
  if (!response.ok) {
    throw new Error(body?.error ?? "Perubahan gagal disimpan. Coba lagi.");
  }
  return body as T;
}

export function useAdminStore(): AdminStoreState {
  return useSyncExternalStore(subscribe, () => snapshot, () => EMPTY_STATE);
}

export async function addAdminTransaction(
  values: TransactionFormValues
): Promise<Transaction> {
  const transaction = await mutate<Transaction>("/api/admin/transactions", {
    method: "POST",
    body: JSON.stringify(values),
  });
  commit({ transactions: [transaction, ...snapshot.transactions] });
  return transaction;
}

export async function cancelAdminTransaction(
  id: string,
  reason: string
): Promise<Transaction | null> {
  const target = snapshot.transactions.find((tx) => tx.id === id) ?? null;
  if (!target || target.status === "dibatalkan") return null;

  const updated = await mutate<Transaction>(
    `/api/admin/transactions/${encodeURIComponent(id)}/cancel`,
    { method: "POST", body: JSON.stringify({ reason }) }
  );
  commit({
    transactions: snapshot.transactions.map((tx) => (tx.id === id ? updated : tx)),
  });
  return updated;
}

export async function addAdminTenant(
  input: Omit<Tenant, "id" | "createdAt" | "slug">
): Promise<Tenant> {
  const tenant = await mutate<Tenant>("/api/admin/tenants", {
    method: "POST",
    body: JSON.stringify(input),
  });
  commit({ tenants: [tenant, ...snapshot.tenants] });
  return tenant;
}

export async function updateTenantStatus(
  id: string,
  status: TenantStatus,
  paid?: boolean
): Promise<void> {
  const updated = await mutate<Tenant>(
    `/api/admin/tenants/${encodeURIComponent(id)}`,
    { method: "PATCH", body: JSON.stringify({ status, paid }) }
  );
  commit({ tenants: snapshot.tenants.map((t) => (t.id === id ? updated : t)) });
}

export async function addAdminVisitor(
  input: Omit<VisitorLog, "id" | "checkedInAt">
): Promise<VisitorLog> {
  const visitor = await mutate<VisitorLog>("/api/admin/visitors", {
    method: "POST",
    body: JSON.stringify(input),
  });
  commit({ visitors: [visitor, ...snapshot.visitors] });
  return visitor;
}

export async function updateAdminSettings(
  partial: Partial<AdminSettings>
): Promise<void> {
  const updated = await mutate<AdminSettings>("/api/admin/settings", {
    method: "PATCH",
    body: JSON.stringify(partial),
  });
  commit({ settings: updated });
}

export async function resetAdminDemoData(): Promise<void> {
  await mutate<{ ok: boolean }>("/api/admin/reset", { method: "POST" });
  // Data berganti banyak, jadi muat ulang seluruh snapshot.
  await load();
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
