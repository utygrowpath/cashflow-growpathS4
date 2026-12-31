"use client";

import { useEffect, useMemo, useState } from "react";
import { useAdminStore } from "@/app/(admin)/lib/admin-store";
import { calculateSummary, formatIDR, type CashflowSummary } from "@/lib/cashflow";
import { RoleLoadingSkeleton } from "@/app/components/RoleLoadingSkeleton";
import { EventDaySelect } from "@/app/(admin)/components/EventDaySelect";
import { formatEventDayLabel } from "@/lib/event-time";

interface CategoryPerformance {
  category: string;
  total: number;
  count: number;
}

/** Entri /api/admin/analytics/overview — agregat per hari acara. */
interface OverviewDay {
  day: number;
  date: string;
  revenue: number;
  count: number;
  summary: CashflowSummary;
}

export default function AnalyticsPage() {
  const { isLoaded, metrics, settings } = useAdminStore();
  const hideData = settings.previewHideData;
  const [mounted, setMounted] = useState(false);
  const [categoryResult, setCategoryResult] = useState<{
    key: string;
    categories: CategoryPerformance[];
    error: boolean;
  } | null>(null);
  const [selectedDay, setSelectedDay] = useState<"all" | 1 | 2>("all");
  const categoryRequestKey = `${selectedDay}:${settings.eventDayOneDate}:${settings.eventDayTwoDate}`;

  useEffect(() => {
    const id = window.requestAnimationFrame(() => setMounted(true));
    return () => window.cancelAnimationFrame(id);
  }, []);

  // Performa kategori usaha dihitung di server (SQL) — di sini hanya menariknya.
  useEffect(() => {
    // Tunggu bootstrap: tanggal acara dari settings ikut menentukan key
    // request, jadi fetch jalan sekali dengan tanggal yang benar (bukan dua
    // kali: placeholder dulu, lalu tanggal asli).
    if (!isLoaded || hideData) return;
    let cancelled = false;
    fetch(`/api/admin/analytics/categories?day=${selectedDay}`, { cache: "no-store", credentials: "same-origin" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Gagal memuat kategori.");
        return (await response.json()) as { categories?: CategoryPerformance[] };
      })
      .then((data) => {
        if (!cancelled) {
          setCategoryResult({
            key: categoryRequestKey,
            categories: Array.isArray(data.categories) ? data.categories : [],
            error: false,
          });
        }
      })
      .catch(() => {
        if (!cancelled) setCategoryResult({ key: categoryRequestKey, categories: [], error: true });
      });
    return () => {
      cancelled = true;
    };
  }, [isLoaded, categoryRequestKey, hideData, selectedDay]);

  // Ringkasan & perbandingan harian juga dihitung di server (SQL) — browser
  // tidak lagi menyaring ribuan transaksi untuk angka-angka ini.
  const [overview, setOverview] = useState<OverviewDay[] | null>(null);
  useEffect(() => {
    // Tunggu bootstrap supaya tanggal acara sudah final (satu fetch, bukan
    // dua: placeholder lalu tanggal asli).
    if (!isLoaded || hideData) return;
    let cancelled = false;
    fetch("/api/admin/analytics/overview", { cache: "no-store", credentials: "same-origin" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Gagal memuat ringkasan harian.");
        return (await response.json()) as { days?: OverviewDay[] };
      })
      .then((data) => {
        if (!cancelled) setOverview(Array.isArray(data.days) ? data.days : []);
      })
      .catch(() => {
        if (!cancelled) setOverview([]);
      });
    return () => {
      cancelled = true;
    };
  }, [isLoaded, hideData, settings.eventDayOneDate, settings.eventDayTwoDate]);

  const summary = useMemo(() => {
    const zero = calculateSummary([]);
    if (hideData || !overview) return zero;
    return overview
      .filter((entry) => selectedDay === "all" || entry.day === selectedDay)
      .reduce((acc, entry) => {
        const s = entry.summary;
        return {
          currentBalance: acc.currentBalance + s.currentBalance,
          totalIncome: acc.totalIncome + s.totalIncome,
          totalExpense: acc.totalExpense + s.totalExpense,
          recordedCount: acc.recordedCount + s.recordedCount,
          cancelledCount: acc.cancelledCount + s.cancelledCount,
          incomeCount: acc.incomeCount + s.incomeCount,
          expenseCount: acc.expenseCount + s.expenseCount,
        };
      }, zero);
  }, [hideData, overview, selectedDay]);

  // Angka tenant datang sebagai angka dari backend — mengikuti filter
  // Semua hari / Hari 1 / Hari 2 sesuai label event_day pada tiap tenant.
  const selectedDayTenants =
    selectedDay === "all"
      ? { total: metrics.totalTenantCount, active: metrics.activeTenantCount }
      : metrics.tenantCountsByDay?.[String(selectedDay)] ?? { total: 0, active: 0 };
  const activeTenantCount = hideData ? 0 : selectedDayTenants.active;
  const totalTenantCount = hideData ? 0 : selectedDayTenants.total;

  // Filter Hari 1/Hari 2 berlaku juga pada grafik perbandingan revenue.
  const dailyComparison = useMemo(() => {
    if (hideData || !overview) return [];
    return overview
      .map((entry) => ({
        day: entry.day,
        date: entry.date,
        revenue: entry.revenue,
        count: entry.count,
      }))
      .filter((item) => selectedDay === "all" || item.day === selectedDay);
  }, [hideData, overview, selectedDay]);

  const maxDailyValue = useMemo(() => {
    let max = 1;
    for (const d of dailyComparison) {
      if (d.revenue > max) max = d.revenue;
    }
    return max;
  }, [dailyComparison]);

  // Performa per kategori usaha — datang dari /api/admin/analytics/categories.
  const categoryLoadState = hideData
    ? "hidden"
    : categoryResult?.key !== categoryRequestKey
      ? "loading"
      : categoryResult.error
        ? "error"
        : "loaded";
  const categoryStats = useMemo(
    () => (categoryLoadState !== "loaded" ? [] : [...(categoryResult?.categories ?? [])].sort((a, b) => b.total - a.total)),
    [categoryLoadState, categoryResult]
  );

  const maxCategoryTotal = useMemo(
    () => Math.max(1, ...categoryStats.map((c) => c.total)),
    [categoryStats]
  );

  const totalFlow = summary.totalIncome + summary.totalExpense;
  const incomeShare =
    totalFlow > 0 ? Math.round((summary.totalIncome / totalFlow) * 100) : 0;
  const expenseShare = totalFlow > 0 ? 100 - incomeShare : 0;

  // Tunggu juga ringkasan dari server supaya kartu tidak berkedip ke nol.
  if (!isLoaded || (!hideData && overview === null)) {
    return <RoleLoadingSkeleton layout="chart" label="Data analitik" />;
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-royal-navy sm:text-2xl">
          Analytics
        </h1>
        <p className="mt-1 text-sm text-descriptive">
          Evaluasi performa penjualan, kategori usaha, dan arus kas selama 2 hari acara (Khusus Tenant KWU).
        </p>
      </div>

      <EventDaySelect
        id="analytics-event-day"
        label="Filter hari analytics"
        value={String(selectedDay)}
        onChange={(value) => setSelectedDay(value === "all" ? "all" : value === "1" ? 1 : 2)}
        options={[
          { value: "all", label: `Semua hari` },
          { value: "1", label: `Hari 1` },
          { value: "2", label: `Hari 2` },
        ]}
      />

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
              {summary.recordedCount}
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
            {dailyComparison.map((day) => (
              <div
                key={day.date}
                className="rounded-xl border border-warm-border bg-white p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="font-semibold text-charcoal">
                    Hari {day.day}, {formatEventDayLabel(day.date)}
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

          <div className="mt-4 space-y-3" aria-busy={categoryLoadState === "loading"}>
            {categoryLoadState === "loading" ? (
              <div role="status" aria-label="Memuat performa kategori" className="space-y-3">
                <span className="sr-only">Memuat performa kategori usaha</span>
                {Array.from({ length: 5 }, (_, index) => (
                  <div key={index} aria-hidden="true" className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="h-3 w-28 rounded bg-warm-cream" />
                      <span className="h-3 w-20 rounded bg-warm-cream" />
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-warm-cream" />
                  </div>
                ))}
              </div>
            ) : categoryLoadState === "hidden" ? (
              <p className="text-xs text-descriptive">Mode pratinjau aktif, data disembunyikan.</p>
            ) : categoryLoadState === "error" ? (
              <p role="alert" className="text-xs text-terracotta">Data kategori gagal dimuat. Muat ulang halaman untuk mencoba lagi.</p>
            ) : categoryStats.length === 0 ? (
              <p className="text-xs text-descriptive">Belum ada pemasukan tercatat.</p>
            ) : (
              categoryStats.map((item, index) => (
                <div
                  key={item.category}
                  className="category-row-enter space-y-1.5"
                  style={{ animationDelay: `${Math.min(index * 55, 275)}ms` }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-xs">
                    <span className="min-w-0 break-words font-medium text-charcoal">
                      {item.category} ({item.count} transaksi)
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums text-royal-navy">
                      {formatIDR(item.total)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-warm-cream">
                    <div
                      className="category-bar-enter h-full rounded-full bg-royal-navy transition-all duration-700 ease-out"
                      style={{
                        width: mounted
                          ? `${Math.round((item.total / maxCategoryTotal) * 100)}%`
                          : "0%",
                        animationDelay: `${Math.min(index * 55, 275) + 80}ms`,
                      }}
                    />
                  </div>
                </div>
              ))
            )}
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
