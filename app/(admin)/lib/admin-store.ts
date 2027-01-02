"use client";

import { useSyncExternalStore } from "react";
import type { CashflowSummary, Transaction, TransactionFormValues } from "@/lib/cashflow";
import { calculateSummary } from "@/lib/cashflow";
import type { TenantType } from "@/lib/tenant";

export type TenantStatus = "aktif" | "menunggu" | "nonaktif";

export interface Tenant {
  id: string;
  slug: string;
  boothCode: string;
  tenantNumber?: number | null;
  eventDay?: number | null;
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
  /** Jenis kelamin dari aplikasi pendaftaran (:3001). */
  gender?: string;
  affiliation: string;
  session: string;
  checkedInAt: string;
  method: "QR Check-in" | "Manual";
}

/** Rekap penjualan per produk (dipakai dashboard "Produk Terlaris"). */
export interface ProductSaleRecord {
  id: string;
  productName: string;
  tenantId: string;
  tenantName: string;
  tenantNumber: number | null;
  boothCode: string;
  /** Klaster tenant — kolom "Kategori" pada daftar Top Tenant. */
  tenantCluster: string | null;
  category: string;
  unitPrice: number;
  quantitySold: number;
  orderCount: number;
  costAmount: number;
  eventDate?: string;
}

export interface TopTenantRow {
  tenantId: string;
  tenantNumber: number | null;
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
  tenantNumber: number | null;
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
  eventDayOneDate: string;
  eventDayTwoDate: string;
  timezoneLabel: string;
  previewHideData: boolean;
}

/**
 * Angka-angka dashboard yang sudah dihitung backend (SQL + agregat
 * pengunjung) — kirim angkanya saja, bukan daftar barisnya.
 */
export interface DayTenantCounts {
  total: number;
  active: number;
}

export interface AdminMetrics {
  totalTenantCount: number;
  activeTenantCount: number;
  /** Jumlah tenant (total & aktif) per hari acara ("1" | "2"). */
  tenantCountsByDay: Record<string, DayTenantCounts>;
  totalVisitorCount: number;
  /** Pengunjung per tanggal hari acara — untuk kartu per filter hari. */
  visitorCounts: Record<string, number>;
}

export interface AdminStoreState {
  isLoaded: boolean;
  // Ringkasan cashflow global (agregat SQL dari bootstrap) — bukan daftar baris,
  // jadi ukurannya tidak ikut tumbuh seiring banyaknya transaksi.
  summary: CashflowSummary;
  metrics: AdminMetrics;
  // 5 transaksi terbaru untuk dashboard ("Transaksi Terakhir").
  recentTransactions: Transaction[];
  // Rekap penjualan dari /api/admin/bootstrap (aggregate pesanan berhasil).
  productSales: ProductSaleRecord[];
  settings: AdminSettings;
  lastUpdatedAt: string | null;
}

export const INITIAL_SETTINGS: AdminSettings = {
  eventName: "UTY Growpath Expo 2026",
  eventDateLabel: "7–8 Januari 2027",
  eventDayOneDate: "2027-01-07",
  eventDayTwoDate: "2027-01-08",
  timezoneLabel: "WIB (UTC+7)",
  previewHideData: false,
};

const EMPTY_METRICS: AdminMetrics = {
  totalTenantCount: 0,
  activeTenantCount: 0,
  tenantCountsByDay: {},
  totalVisitorCount: 0,
  visitorCounts: {},
};

const EMPTY_STATE: AdminStoreState = {
  isLoaded: false,
  summary: calculateSummary([]),
  metrics: EMPTY_METRICS,
  recentTransactions: [],
  productSales: [],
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
      summary: data.summary ?? calculateSummary([]),
      metrics: { ...EMPTY_METRICS, ...data.metrics },
      recentTransactions: data.recentTransactions ?? [],
      productSales: data.productSales ?? [],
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
  // Bootstrap kini ringan (tanpa daftar transaksi), jadi muat ulang snapshot
  // adalah cara paling sederhana untuk memperbarui summary + terbaru.
  await load();
  return transaction;
}

export async function cancelAdminTransaction(
  id: string,
  reason: string
): Promise<Transaction | null> {
  const updated = await mutate<Transaction>(
    `/api/admin/transactions/${encodeURIComponent(id)}/cancel`,
    { method: "POST", body: JSON.stringify({ reason }) }
  );
  await load();
  return updated;
}

// Daftar tenant dikelola halaman sendiri (GET /api/admin/tenants dipanggil
// saat halaman dibuka), jadi mutasi di bawah hanya memanggil API — halaman
// yang memuat ulang daftarnya setelah berhasil.

export async function addAdminTenant(
  input: Omit<Tenant, "id" | "createdAt" | "slug">
): Promise<Tenant> {
  const created = await mutate<Tenant>("/api/admin/tenants", {
    method: "POST",
    body: JSON.stringify(input),
  });
  void load();
  return created;
}

/** Edit data tenant (modal "Ubah" di halaman Tenants). Kolom yang tidak ada
 * di DB (npm/prodi/username) diabaikan oleh API. */
export async function updateAdminTenant(
  id: string,
  partial: Partial<Omit<Tenant, "id" | "createdAt">>
): Promise<Tenant> {
  const updated = await mutate<Tenant>(
    `/api/admin/tenants/${encodeURIComponent(id)}`,
    { method: "PATCH", body: JSON.stringify(partial) }
  );
  void load();
  return updated;
}

export async function deleteAdminTenant(id: string): Promise<void> {
  await mutate<{ ok: boolean }>(
    `/api/admin/tenants/${encodeURIComponent(id)}`,
    { method: "DELETE" }
  );
  void load();
}

/**
 * Reset password akun login tenant oleh Admin (tanpa password lama).
 * Kontrak untuk tim backend: POST /api/admin/tenants/[id]/password
 * Body: { newPassword: string } -> Response: { ok: true } atau { error: string }
 */
export async function resetAdminTenantPassword(
  id: string,
  newPassword: string
): Promise<void> {
  const response = await fetch(
    `/api/admin/tenants/${encodeURIComponent(id)}/password`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ newPassword }),
    }
  );
  const body = (await response.json().catch(() => null)) as {
    error?: string;
  } | null;
  if (response.status === 404 && !body?.error) {
    throw new Error(
      "Endpoint backend POST /api/admin/tenants/[id]/password belum tersedia."
    );
  }
  if (!response.ok) {
    throw new Error(
      body?.error ?? "Gagal mereset password tenant. Coba lagi."
    );
  }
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

/** Angka dashboard — sudah dihitung backend (lihat AdminMetrics). */
export function getAdminMetrics(state: AdminStoreState) {
  return {
    ...state.summary,
    activeTenantCount: state.metrics.activeTenantCount,
    totalTenantCount: state.metrics.totalTenantCount,
    totalVisitorCount: state.metrics.totalVisitorCount,
  };
}

/** Peringkat tenant: jumlah transaksi tertinggi, lalu net revenue tertinggi. */
export function getTopTenants(state: AdminStoreState): TopTenantRow[] {
  const byTenant = new Map<string, TopTenantRow>();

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
        tenantNumber: sale.tenantNumber,
        boothCode: sale.boothCode,
        tenantName: sale.tenantName,
        // Klaster tenant bawaan rekap penjualan; fallback kategori produk.
        category: sale.tenantCluster || sale.category,
        transactionCount: sale.orderCount,
        grossRevenue: gross,
        netRevenue: net,
      });
    }
  }

  return Array.from(byTenant.values()).sort(
    (a, b) =>
      b.netRevenue - a.netRevenue ||
      b.transactionCount - a.transactionCount ||
      a.tenantName.localeCompare(b.tenantName)
  );
}

/** Produk terlaris: kuantitas terjual tertinggi, lalu revenue tertinggi. */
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
      tenantNumber: item.tenantNumber,
      boothCode: item.boothCode,
      category: item.category,
      unitPrice: item.unitPrice,
      quantitySold: item.quantitySold,
      orderCount: item.orderCount,
      totalRevenue: item.unitPrice * item.quantitySold,
    }));
}

/** Produk #1 terlaris lintas tenant. */
export function getTopProduct(
  state: AdminStoreState
): TopProductSummary | null {
  return getTopProducts(state)[0] ?? null;
}
