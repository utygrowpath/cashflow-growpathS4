"use client";

import { useEffect, useMemo, useState } from "react";
import { useAdminStore } from "@/app/(admin)/lib/admin-store";
import { calculateSummary, formatIDR, wibDateKey } from "@/lib/cashflow";
import { RoleLoadingSkeleton } from "@/app/components/RoleLoadingSkeleton";

interface CategoryPerformance {
  category: string;
  total: number;
  count: number;
}

function formatShortDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    timeZone: "Asia/Jakarta",
  }).format(date);
}

export default function AnalyticsPage() {
  const { isLoaded, transactions, tenants, settings } = useAdminStore();
  const hideData = settings.previewHideData;
  const [mounted, setMounted] = useState(false);
  const [categoryPerformance, setCategoryPerformance] = useState<CategoryPerformance[]>([]);
  const [categoryLoaded, setCategoryLoaded] = useState(false);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => setMounted(true));
    return () => window.cancelAnimationFrame(id);
  }, []);

  // Performa kategori usaha dihitung di server (SQL) — di sini hanya menariknya.
  useEffect(() => {
    if (hideData) return;
    let cancelled = false;
    fetch("/api/admin/analytics/categories", { cache: "no-store", credentials: "same-origin" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { categories?: CategoryPerformance[] } | null) => {
        if (!cancelled) {
          if (Array.isArray(data?.categories)) setCategoryPerformance(data.categories);
          setCategoryLoaded(true);
        }
      })
      .catch(() => {
        // Biarkan grafik kosong — jangan menampilkan angka karangan.
        if (!cancelled) setCategoryLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [hideData]);

  const activeTransactions = useMemo(
    () =>
      hideData
        ? []
        : transactions.filter((tx) => tx.status === "tercatat"),
    [hideData, transactions]
  );

  const summary = useMemo(
    () => calculateSummary(activeTransactions),
    [activeTransactions]
  );

  const incomeTransactions = useMemo(
    () => activeTransactions.filter((tx) => tx.type === "pemasukan"),
    [activeTransactions]
  );

  const activeTenantCount = useMemo(
    () => (hideData ? 0 : tenants.filter((t) => t.status === "aktif").length),
    [hideData, tenants]
  );

  const totalTenantCount = useMemo(
    () => (hideData ? 0 : tenants.length),
    [hideData, tenants]
  );

  // Perbandingan Revenue 2 Hari Acara (Hari 1 & Hari 2). Dihitung per hari WIB;
  // Hari 1 = hari pemasukan pertama, Hari 2 = hari kalender berikutnya
  // (tampil dengan 0 bila belum ada transaksi — bukan tanggal uji setelah acara).
  const dailyComparison = useMemo(() => {
    const byDate = new Map<string, { date: string; revenue: number; count: number }>();
    for (const tx of incomeTransactions) {
      const key = wibDateKey(tx.occurredAt);
      if (!key) continue;
      const existing = byDate.get(key) ?? {
        date: key,
        revenue: 0,
        count: 0,
      };
      existing.revenue += tx.amount;
      existing.count += 1;
      byDate.set(key, existing);
    }
    const first = [...byDate.keys()].sort()[0];
    if (!first) return [];
    const next = new Date(`${first}T00:00:00Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    const second = next.toISOString().slice(0, 10);
    return [first, second].map(
      (key) => byDate.get(key) ?? { date: key, revenue: 0, count: 0 },
    );
  }, [incomeTransactions]);

  const maxDailyValue = useMemo(() => {
    let max = 1;
    for (const d of dailyComparison) {
      if (d.revenue > max) max = d.revenue;
    }
    return max;
  }, [dailyComparison]);

  // Performa per kategori usaha — datang dari /api/admin/analytics/categories.
  const categoryStats = useMemo(
    () => (hideData ? [] : [...categoryPerformance].sort((a, b) => b.total - a.total)),
    [categoryPerformance, hideData]
  );

  const maxCategoryTotal = useMemo(
    () => Math.max(1, ...categoryStats.map((c) => c.total)),
    [categoryStats]
  );

  const totalFlow = summary.totalIncome + summary.totalExpense;
  const incomeShare =
    totalFlow > 0 ? Math.round((summary.totalIncome / totalFlow) * 100) : 0;
  const expenseShare = totalFlow > 0 ? 100 - incomeShare : 0;

  if (!isLoaded) {
    return <RoleLoadingSkeleton layout="chart" label="Data analitik" />;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-royal-navy">
          Analytics
        </h1>
        <p className="mt-1 text-sm text-descriptive">
          Evaluasi performa penjualan, kategori usaha, dan arus kas selama 2 hari acara.
        </p>
      </div>

      {/* 4 Summary Cards (2x2) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex items-center justify-between rounded-2xl border border-royal-navy bg-royal-navy p-5 text-white">
          <div>
            <p className="text-xs font-medium text-white/80">Total Revenue</p>
            <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-white">
              {formatIDR(summary.totalIncome)}
            </p>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-white">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
              <circle cx="12" cy="12" r="9" />
              <path d="M14.8 9.5a2.5 2.5 0 0 0-2.3-1.5h-1a2 2 0 0 0 0 4h1a2 2 0 0 1 0 4h-1a2.5 2.5 0 0 1-2.3-1.5" />
              <path d="M12 6.5v11" />
            </svg>
          </span>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-charcoal bg-charcoal p-5 text-white">
          <div>
            <p className="text-xs font-medium text-white/80">Total Transaksi</p>
            <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-white">
              {activeTransactions.length}
            </p>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-white">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
              <rect width="20" height="14" x="2" y="5" rx="2" />
              <path d="M2 10h20" />
            </svg>
          </span>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-warm-border bg-soft-ivory p-5">
          <div>
            <p className="text-xs font-medium text-descriptive">Total Tenant</p>
            <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-charcoal">
              {totalTenantCount}
            </p>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-warm-cream text-royal-navy">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
          </span>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-terracotta bg-terracotta p-5 text-white">
          <div>
            <p className="text-xs font-medium text-white/80">Tenant Aktif</p>
            <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-white">
              {activeTenantCount}
            </p>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-white">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="m16 11 2 2 4-4" />
            </svg>
          </span>
        </div>
      </div>

      {/* Perbandingan Revenue Hari 1 vs Hari 2 */}
      <section className="rounded-2xl border border-warm-border bg-soft-ivory p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-royal-navy">
              Perbandingan Revenue Harian
            </h2>
            <p className="text-xs text-descriptive">
              Total revenue yang tercatat pada hari pelaksanaan acara
            </p>
          </div>
        </div>

        {dailyComparison.length === 0 ? (
          <p className="mt-4 rounded-xl border border-warm-border bg-white p-4 text-center text-sm text-descriptive">
            Belum ada data revenue untuk dibandingkan.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {dailyComparison.map((day, idx) => (
              <div
                key={day.date}
                className="rounded-xl border border-warm-border bg-white p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="font-semibold text-charcoal">
                    Hari {idx + 1} · {formatShortDate(day.date)}
                  </span>
                  <div className="flex items-center gap-3 text-xs font-semibold">
                    <span className="text-descriptive">
                      {day.count} transaksi
                    </span>
                    <span className="text-royal-navy">
                      {formatIDR(day.revenue)}
                    </span>
                  </div>
                </div>
                <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-warm-cream">
                  <div
                    className="h-full rounded-full bg-royal-navy transition-all duration-700 ease-out"
                    style={{
                      width: mounted
                        ? `${Math.round((day.revenue / maxDailyValue) * 100)}%`
                        : "0%",
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 2 Columns: Performa Kategori & Distribusi Tipe */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-warm-border bg-soft-ivory p-5">
          <h2 className="text-base font-semibold text-royal-navy">
            Performa per Kategori Usaha
          </h2>
          <p className="mt-0.5 text-xs text-descriptive">
            Kontribusi pemasukan berdasarkan kategori tenant
          </p>

          <div className="mt-4 space-y-3">
            {categoryStats.length === 0 && (
              <p className="text-xs text-descriptive">
                {hideData
                  ? "Mode pratinjau aktif — data disembunyikan."
                  : categoryLoaded
                    ? "Belum ada pemasukan tercatat."
                    : "Memuat data kategori..."}
              </p>
            )}
            {categoryStats.map((item) => (
              <div key={item.category} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-charcoal">
                    {item.category} ({item.count} transaksi)
                  </span>
                  <span className="font-semibold text-royal-navy">
                    {formatIDR(item.total)}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-warm-cream">
                  <div
                    className="h-full rounded-full bg-royal-navy transition-all duration-700 ease-out"
                    style={{
                      width: mounted
                        ? `${Math.round((item.total / maxCategoryTotal) * 100)}%`
                        : "0%",
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-warm-border bg-soft-ivory p-5">
          <h2 className="text-base font-semibold text-royal-navy">
            Rasio Pemasukan vs Pengeluaran
          </h2>
          <p className="mt-0.5 text-xs text-descriptive">
            Proporsi arus kas masuk dan keluar selama acara
          </p>

          <div className="mt-5 space-y-4">
            <div className="rounded-xl border border-warm-border bg-white p-4">
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold text-royal-navy">
                  Pemasukan ({incomeShare}%)
                </span>
                <span className="font-mono font-semibold text-royal-navy">
                  {formatIDR(summary.totalIncome)}
                </span>
              </div>
              <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-warm-cream">
                <div
                  className="h-full rounded-full bg-royal-navy transition-all duration-700 ease-out"
                  style={{ width: mounted ? `${incomeShare}%` : "0%" }}
                />
              </div>
            </div>

            <div className="rounded-xl border border-warm-border bg-white p-4">
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold text-terracotta">
                  Pengeluaran ({expenseShare}%)
                </span>
                <span className="font-mono font-semibold text-terracotta">
                  {formatIDR(summary.totalExpense)}
                </span>
              </div>
              <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-warm-cream">
                <div
                  className="h-full rounded-full bg-terracotta transition-all duration-700 ease-out"
                  style={{ width: mounted ? `${expenseShare}%` : "0%" }}
                />
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
