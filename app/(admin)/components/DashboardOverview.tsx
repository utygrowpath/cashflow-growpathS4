"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  addAdminTransaction,
  type AdminStoreState,
  getAdminMetrics,
  getTopProducts,
  getTopTenants,
  useAdminStore,
} from "@/app/(admin)/lib/admin-store";
import {
  type CashflowSummary,
  TransactionFormValues,
  formatIDR,
  formatTimeWIB,
} from "@/lib/cashflow";
import { formatTenantNumber } from "@/lib/tenant";
import { formatEventDate } from "@/lib/event-time";
import { TransactionFormModal } from "@/app/(admin)/components/TransactionFormModal";
import { EventDaySelect } from "@/app/(admin)/components/EventDaySelect";
import { RoleLoadingSkeleton } from "@/app/components/RoleLoadingSkeleton";
import { calculateUmkmSummary, type UmkmRecapSummary } from "@/lib/umkm-recap";

interface HourlyBucket {
  label: string;
  axisLabel: string;
  income: number;
  expense: number;
}

/** Entri /api/admin/analytics/overview yang dipakai grafik per jam. */
interface OverviewDay {
  day: number;
  date: string;
  summary: CashflowSummary;
  hourly: HourlyBucket[];
}

function getJakartaDate(value: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
}

function formatEventDatePart(
  date: string,
  options: Pick<Intl.DateTimeFormatOptions, "day" | "month">,
): string {
  return new Intl.DateTimeFormat("id-ID", { ...options, timeZone: "UTC" }).format(
    new Date(`${date}T00:00:00Z`),
  );
}

function formatDashboardEventDate(
  selectedDay: "all" | 1 | 2,
  dayOneDate: string,
  dayTwoDate: string,
): string {
  if (selectedDay === 1) return formatEventDate(dayOneDate, { weekday: "long" });
  if (selectedDay === 2) return formatEventDate(dayTwoDate, { weekday: "long" });
  if (dayOneDate === dayTwoDate) return formatEventDate(dayOneDate);

  const [dayOneYear, dayOneMonth] = dayOneDate.split("-");
  const [dayTwoYear, dayTwoMonth] = dayTwoDate.split("-");
  if (dayOneYear === dayTwoYear && dayOneMonth === dayTwoMonth) {
    return `${formatEventDatePart(dayOneDate, { day: "numeric" })}-${formatEventDate(dayTwoDate)}`;
  }
  if (dayOneYear === dayTwoYear) {
    return `${formatEventDatePart(dayOneDate, { day: "numeric", month: "long" })}-${formatEventDate(dayTwoDate)}`;
  }
  return `${formatEventDate(dayOneDate)}-${formatEventDate(dayTwoDate)}`;
}

function MetricIcon({
  name,
}: {
  name:
    | "wallet"
    | "income"
    | "expense"
    | "transactions"
    | "tenants"
    | "visitors"
    | "trophy"
    | "product";
}) {
  if (name === "wallet") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
        <path d="M20 12V8H6a2 2 0 0 1-2-2c0-1.1.9-2 2-2h12v4" />
        <path d="M4 6v12c0 1.1.9 2 2 2h14v-4" />
        <path d="M18 12a2 2 0 0 0 0 4h4v-4Z" />
      </svg>
    );
  }
  if (name === "income") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
        <path d="M7 17 17 7M7 7h10v10" />
      </svg>
    );
  }
  if (name === "expense") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
        <path d="m7 7 10 10M17 7v10H7" />
      </svg>
    );
  }
  if (name === "transactions") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
        <path d="M4 6h16v14H4zM8 3v6m8-6v6M4 11h16" />
      </svg>
    );
  }
  if (name === "tenants") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    );
  }
  if (name === "trophy") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
        <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
        <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
        <path d="M4 22h16" />
        <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
        <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
        <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
      </svg>
    );
  }
  if (name === "product") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
        <path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" />
        <path d="m4.5 7.8 7.5 4.4 7.5-4.4M12 12.2V21" />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
    </svg>
  );
}

export function DashboardOverview() {
  const store = useAdminStore();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isTopProductsOpen, setIsTopProductsOpen] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [chartMounted, setChartMounted] = useState(false);
  const [selectedEventDay, setSelectedEventDay] = useState<"all" | 1 | 2>("all");
  const [activeBucketLabel, setActiveBucketLabel] = useState<string | null>(null);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => setChartMounted(true));
    return () => window.cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    if (!isTopProductsOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsTopProductsOpen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isTopProductsOpen]);

  const hideData = store.settings.previewHideData;

  // Grafik per jam dihitung di SQL — browser hanya menarik bucket-nya.
  const [overview, setOverview] = useState<OverviewDay[] | null>(null);
  useEffect(() => {
    // Tunggu bootstrap supaya tanggal acara sudah final — tanpa ini grafik
    // sempat menarik data dengan tanggal placeholder lalu menarik ulang.
    if (!store.isLoaded || hideData) return;
    let cancelled = false;
    fetch("/api/admin/analytics/overview", { cache: "no-store", credentials: "same-origin" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Gagal memuat grafik harian.");
        return (await response.json()) as { days?: OverviewDay[] };
      })
      .then((data) => {
        if (!cancelled) setOverview(Array.isArray(data.days) ? data.days : []);
      })
      .catch(() => {
        // Gagal memuat: grafik tampil kosong, halaman tetap bisa dipakai.
        if (!cancelled) setOverview([]);
      });
    return () => {
      cancelled = true;
    };
  }, [store.isLoaded, hideData, store.settings.eventDayOneDate, store.settings.eventDayTwoDate]);

  // Ringkasan rekap UMKM untuk kartu saldo gabungan — dihitung SQL di
  // /api/admin/umkm-recaps, browser hanya menerima angkanya (limit=1: baris
  // daftar tidak dipakai di sini).
  const [umkmSummaries, setUmkmSummaries] = useState<Record<string, UmkmRecapSummary> | null>(null);
  useEffect(() => {
    if (!store.isLoaded || hideData) return;
    let cancelled = false;
    fetch("/api/admin/umkm-recaps?limit=1", { cache: "no-store", credentials: "same-origin" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Gagal memuat rekap UMKM.");
        return (await response.json()) as { summaries?: Record<string, UmkmRecapSummary> };
      })
      .then((data) => {
        if (!cancelled) setUmkmSummaries(data.summaries ?? {});
      })
      .catch(() => {
        // Gagal memuat: kartu tampil nol, halaman tetap bisa dipakai.
        if (!cancelled) setUmkmSummaries({});
      });
    return () => {
      cancelled = true;
    };
  }, [store.isLoaded, hideData]);

  const baseMetrics = useMemo(() => {
    if (hideData) {
      return {
        currentBalance: 0,
        totalIncome: 0,
        totalExpense: 0,
        recordedCount: 0,
        cancelledCount: 0,
        incomeCount: 0,
        expenseCount: 0,
        activeTenantCount: 0,
        totalTenantCount: 0,
        totalVisitorCount: 0,
      };
    }
    return getAdminMetrics(store);
  }, [store, hideData]);

  const selectedDays = useMemo(() => selectedEventDay === "all"
    ? overview ?? []
    : (overview ?? []).filter((entry) => entry.day === selectedEventDay), [overview, selectedEventDay]);

  const umkmSummary = useMemo(() => {
    if (hideData || !umkmSummaries) {
      return calculateUmkmSummary([]);
    }
    return umkmSummaries[String(selectedEventDay)] ?? calculateUmkmSummary([]);
  }, [hideData, umkmSummaries, selectedEventDay]);

  const metrics = useMemo(() => {
    if (hideData) return baseMetrics;
    const summaries = selectedDays.map((entry) => entry.summary);
    const totalIncome = summaries.reduce((total, summary) => total + summary.totalIncome, 0);
    const totalExpense = summaries.reduce((total, summary) => total + summary.totalExpense, 0);
    // Jumlah pengunjung per hari sudah dihitung backend (metrics.visitorCounts).
    const selectedDate = selectedEventDay === 1
      ? store.settings.eventDayOneDate
      : store.settings.eventDayTwoDate;
    const dayTenants = selectedEventDay === "all"
      ? null
      : store.metrics.tenantCountsByDay?.[String(selectedEventDay)];
    return {
      ...baseMetrics,
      currentBalance: totalIncome - totalExpense,
      totalIncome,
      totalExpense,
      recordedCount: summaries.reduce((total, summary) => total + summary.recordedCount, 0),
      cancelledCount: summaries.reduce((total, summary) => total + summary.cancelledCount, 0),
      incomeCount: summaries.reduce((total, summary) => total + summary.incomeCount, 0),
      expenseCount: summaries.reduce((total, summary) => total + summary.expenseCount, 0),
      activeTenantCount: selectedEventDay === "all"
        ? baseMetrics.activeTenantCount
        : dayTenants?.active ?? 0,
      totalTenantCount: selectedEventDay === "all"
        ? baseMetrics.totalTenantCount
        : dayTenants?.total ?? 0,
      totalVisitorCount: selectedEventDay === "all"
        ? baseMetrics.totalVisitorCount
        : store.metrics.visitorCounts[selectedDate] ?? 0,
    };
  }, [baseMetrics, hideData, selectedDays, selectedEventDay, store.metrics, store.settings.eventDayOneDate, store.settings.eventDayTwoDate]);

  const combinedBalance = metrics.currentBalance + umkmSummary.netBalance;
  const combinedIncome = metrics.totalIncome + umkmSummary.totalIncome;
  const combinedExpense = metrics.totalExpense + umkmSummary.totalExpense;

  const hourlyBuckets = useMemo<HourlyBucket[]>(() => {
    if (hideData || !overview) return [];
    if (selectedEventDay === "all") {
      return overview.flatMap((entry) => entry.hourly.map((bucket) => ({
        ...bucket,
        label: `Hari ${entry.day} · ${bucket.label}`,
        axisLabel: `H${entry.day} ${bucket.axisLabel}`,
      })));
    }
    return overview.find((entry) => entry.day === selectedEventDay)?.hourly ?? [];
  }, [hideData, overview, selectedEventDay]);

  const maxBucketValue = useMemo(() => {
    let max = 0;
    for (const b of hourlyBuckets) {
      if (b.income > max) max = b.income;
      if (b.expense > max) max = b.expense;
    }
    return max;
  }, [hourlyBuckets]);

  const recentTransactions = useMemo(() => {
    if (hideData) return [];
    return store.recentTransactions
      .filter((transaction) => selectedDays.some((entry) => entry.date === getJakartaDate(transaction.occurredAt)))
      .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
      .slice(0, 5);
  }, [store.recentTransactions, hideData, selectedDays]);

  const dayProductSales = useMemo(() => {
    if (selectedEventDay !== "all") {
      const selectedDate = selectedEventDay === 1
        ? store.settings.eventDayOneDate
        : store.settings.eventDayTwoDate;
      return store.productSales.filter((sale) => sale.eventDate === selectedDate);
    }
    const grouped = new Map<string, AdminStoreState["productSales"][number]>();
    for (const sale of store.productSales) {
      const existing = grouped.get(sale.id);
      if (existing) {
        existing.quantitySold += sale.quantitySold;
        existing.orderCount += sale.orderCount;
      } else grouped.set(sale.id, { ...sale });
    }
    return [...grouped.values()];
  }, [store.productSales, store.settings.eventDayOneDate, store.settings.eventDayTwoDate, selectedEventDay]);

  const rankedStore = useMemo(() => ({ ...store, productSales: dayProductSales }), [store, dayProductSales]);

  const topTenants = useMemo(() => {
    if (hideData) return [];
    return getTopTenants(rankedStore)
      .filter((tenant) => tenant.transactionCount > 0)
      .slice(0, 5);
  }, [rankedStore, hideData]);

  const topProducts = useMemo(() => {
    if (hideData) return [];
    return getTopProducts(rankedStore);
  }, [rankedStore, hideData]);

  const topProduct = topProducts[0] ?? null;

  async function handleAddTransaction(values: TransactionFormValues) {
    const transaction = await addAdminTransaction(values);
    setIsFormOpen(false);
    setFeedback(
      `Transaksi ${transaction.tenantName} (${transaction.type === "pemasukan" ? "Pemasukan" : "Pengeluaran"} ${formatIDR(transaction.amount)}) berhasil dicatat.`
    );
  }

  // Tunggu juga grafik per jam (bukan saat mode sembunyikan data) supaya
  // chart tidak berkedip dari kosong ke terisi.
  if (!store.isLoaded || (!hideData && overview === null)) {
    return <RoleLoadingSkeleton layout="overview" label="Ringkasan dashboard" />;
  }

  return (
    <div className="space-y-5">
      {/* Header Row: Title + Subtitle on left, Date pill + Primary Action on right */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-royal-navy">
            Dashboard Overview
          </h1>
          <p className="mt-1 text-sm text-descriptive">
            Ringkasan performa dan aktivitas terkini {store.settings.eventName}.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <EventDaySelect
              id="dashboard-event-day"
              label="Pilih periode dashboard"
              value={String(selectedEventDay)}
              onChange={(value) => setSelectedEventDay(value === "all" ? "all" : Number(value) as 1 | 2)}
              options={[
                { value: "all", label: "Semua Hari" },
                { value: "1", label: `Hari 1` },
                { value: "2", label: `Hari 2` },
              ]}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex min-h-11 items-center rounded-xl border border-warm-border bg-soft-ivory px-3.5 text-xs font-medium text-descriptive">
            {formatDashboardEventDate(
              selectedEventDay,
              store.settings.eventDayOneDate,
              store.settings.eventDayTwoDate,
            )}
          </span>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-col gap-3 rounded-2xl border border-royal-navy/30 bg-soft-ivory p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="text-sm font-medium text-royal-navy">{feedback}</p>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl border border-warm-border bg-warm-cream px-4 py-2 text-xs font-semibold text-charcoal"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Row 1-2: 2x3 Metric Grid (Screenshot layout + Tenant toned card polish) */}
      <section
        aria-label="Ringkasan metrik utama"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3"
      >
        {/* 1. Total Pendapatan Bersih */}
        <article className="relative isolate overflow-hidden rounded-2xl border border-charcoal bg-charcoal p-5 text-white">
          <Image
            src="/motif/motif2.png"
            alt=""
            width={160}
            height={160}
            className="pointer-events-none absolute -right-8 -top-8 -z-10 h-28 w-28 object-contain opacity-15"
          />
          <div className="flex items-center justify-between gap-2">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-white">
              <MetricIcon name="wallet" />
            </span>
          </div>
          <p className="mt-4 text-xs font-medium text-white/85">
            Total Pendapatan Bersih
          </p>
          <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums text-white">
            {formatIDR(combinedBalance)}
          </p>
          <p className="mt-2 break-words text-[11px] tabular-nums text-white/75">
            KWU: {formatIDR(metrics.currentBalance)} | UMKM:{" "}
            {formatIDR(umkmSummary.netBalance)}
          </p>
        </article>

        {/* 2. Pemasukan */}
        <article className="rounded-2xl border border-royal-navy bg-royal-navy p-5 text-white">
          <div className="flex items-center justify-between gap-2">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-white">
              <MetricIcon name="income" />
            </span>
          </div>
          <p className="mt-4 text-xs font-medium text-white/85">Pemasukan</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums text-white">
            {formatIDR(combinedIncome)}
          </p>
          <p className="mt-2 break-words text-[11px] tabular-nums text-white/75">
            KWU: {formatIDR(metrics.totalIncome)} | UMKM:{" "}
            {formatIDR(umkmSummary.totalIncome)}
          </p>
        </article>

        {/* 3. Pengeluaran */}
        <article className="rounded-2xl border border-terracotta bg-terracotta p-5 text-white">
          <div className="flex items-center justify-between gap-2">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-white">
              <MetricIcon name="expense" />
            </span>
          </div>
          <p className="mt-4 text-xs font-medium text-white/85">Pengeluaran</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums text-white">
            {formatIDR(combinedExpense)}
          </p>
          <p className="mt-2 break-words text-[11px] tabular-nums text-white/75">
            KWU: {formatIDR(metrics.totalExpense)} | UMKM:{" "}
            {formatIDR(umkmSummary.totalExpense)}
          </p>
        </article>

        {/* 4. Total Transaksi */}
        <article className="rounded-2xl border border-warm-border bg-soft-ivory p-5 text-charcoal">
          <div className="flex items-center justify-between gap-2">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-focus/12 text-amber-focus">
              <MetricIcon name="transactions" />
            </span>
          </div>
          <p className="mt-4 text-xs font-medium text-descriptive">
            Total Transaksi
          </p>
          <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums text-charcoal">
            {metrics.recordedCount}
          </p>
        </article>

        {/* 5. Tenant Aktif */}
        <article className="rounded-2xl border border-warm-border bg-soft-ivory p-5 text-charcoal">
          <div className="flex items-center justify-between gap-2">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-royal-navy/10 text-royal-navy">
              <MetricIcon name="tenants" />
            </span>
          </div>
          <p className="mt-4 text-xs font-medium text-descriptive">
            Tenant Aktif
          </p>
          <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums text-charcoal">
            {metrics.activeTenantCount}
          </p>
        </article>

        {/* 6. Total Pengunjung */}
        <article className="rounded-2xl border border-warm-border bg-soft-ivory p-5 text-charcoal">
          <div className="flex items-center justify-between gap-2">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-terracotta/10 text-terracotta">
              <MetricIcon name="visitors" />
            </span>
          </div>
          <p className="mt-4 text-xs font-medium text-descriptive">
            Total Pengunjung
          </p>
          <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums text-charcoal">
            {metrics.totalVisitorCount}
          </p>
        </article>
      </section>

      {/* Row 3: Tren Pendapatan & Pengeluaran (2/3 di xl) + Aktivitas Terbaru (1/3 di xl) */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <section
          aria-labelledby="tren-heading"
          className="rounded-2xl border border-warm-border bg-soft-ivory p-4 sm:p-5 xl:col-span-2"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2
                id="tren-heading"
                className="text-base font-semibold text-royal-navy"
              >
                Tren Pendapatan &amp; Pengeluaran
              </h2>
              <p className="mt-0.5 text-xs text-descriptive">
                {selectedEventDay === "all"
                  ? "Perbandingan arus kas per jam pada semua hari acara (Khusus Tenant KWU)."
                  : `Perbandingan arus kas per jam, ${formatEventDate(selectedEventDay === 1 ? store.settings.eventDayOneDate : store.settings.eventDayTwoDate)} (Khusus Tenant KWU).`}
              </p>
            </div>
          </div>

          {hideData ? (
            <div className="mt-5 rounded-xl border border-warm-border bg-warm-cream p-8 text-center">
              <p className="text-sm font-semibold text-royal-navy">
                Grafik tren disembunyikan dalam mode pratinjau
              </p>
              <p className="mt-1 text-xs text-descriptive">
                Aktifkan data lokal di menu Settings atau sambungkan Supabase
                untuk melihat tren arus kas.
              </p>
            </div>
          ) : !hourlyBuckets.some((bucket) => bucket.income > 0 || bucket.expense > 0) ? (
            <div className="mt-5 rounded-xl border border-warm-border bg-warm-cream p-8 text-center">
              <p className="text-sm font-semibold text-royal-navy">
                Belum ada data transaksi tercatat
              </p>
            </div>
          ) : (
            <div className="mt-5 space-y-3">
              <div
                role="region"
                aria-label={`Grafik tren ${selectedEventDay === "all" ? "semua hari" : `Hari ${selectedEventDay}`}. Geser untuk melihat seluruh jam.`}
                tabIndex={0}
                className="overflow-x-auto rounded-xl border border-warm-border bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
              >
                <div
                  role="img"
                  aria-label={`Grafik pemasukan dan pengeluaran per jam. Total pemasukan ${formatIDR(hourlyBuckets.reduce((total, bucket) => total + bucket.income, 0))}, total pengeluaran ${formatIDR(hourlyBuckets.reduce((total, bucket) => total + bucket.expense, 0))}.`}
                  className={`flex ${selectedEventDay === "all" ? "min-w-[1200px]" : "min-w-[720px]"} flex-col justify-between p-4 pt-24`}
                >
                <div className="flex h-72 gap-3">
                  {/* Y-Axis */}
                  <div className="relative h-full w-16 shrink-0 text-right text-[11px] font-medium text-descriptive">
                    {[1, 0.75, 0.5, 0.25, 0].map((ratio) => (
                      <span
                        key={ratio}
                        className="absolute right-0 -translate-y-1/2 font-mono tabular-nums"
                        style={{ bottom: `${ratio * 100}%` }}
                      >
                        {formatIDR(Math.round(maxBucketValue * ratio))}
                      </span>
                    ))}
                  </div>

                  {/* Bars + Gridlines */}
                  <div className="relative flex flex-1 items-end gap-4">
                    <div className="pointer-events-none absolute inset-0">
                      {[1, 0.75, 0.5, 0.25, 0].map((ratio) => (
                        <div
                          key={ratio}
                          className="absolute inset-x-0 border-b border-dashed border-warm-border/80"
                          style={{ bottom: `${ratio * 100}%` }}
                        />
                      ))}
                    </div>

                    {hourlyBuckets.map((bucket, index) => {
                      const incomePct =
                        maxBucketValue > 0
                          ? Math.max(
                              bucket.income > 0 ? 6 : 2,
                              Math.round((bucket.income / maxBucketValue) * 100)
                            )
                          : 2;
                      const expensePct =
                        maxBucketValue > 0
                          ? Math.max(
                              bucket.expense > 0 ? 6 : 2,
                              Math.round((bucket.expense / maxBucketValue) * 100)
                            )
                          : 2;
                      const tooltipAlignment = index < 2
                        ? "left-0"
                        : index >= hourlyBuckets.length - 2
                          ? "right-0"
                          : "left-1/2 -translate-x-1/2";

                      const isActiveBucket = activeBucketLabel === bucket.label;

                      return (
                        <button
                          key={bucket.label}
                          type="button"
                          aria-label={`${bucket.label} WIB: Pemasukan ${formatIDR(bucket.income)}, Pengeluaran ${formatIDR(bucket.expense)}`}
                          aria-pressed={isActiveBucket}
                          onClick={() =>
                            setActiveBucketLabel((prev) =>
                              prev === bucket.label ? null : bucket.label
                            )
                          }
                          onBlur={() =>
                            setActiveBucketLabel((prev) =>
                              prev === bucket.label ? null : prev
                            )
                          }
                          className={`group relative z-10 flex h-full flex-1 cursor-pointer items-end justify-center gap-1.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus hover:z-20 ${
                            isActiveBucket ? "z-20" : ""
                          }`}
                        >
                          {/* Hover & Tap Tooltip */}
                          <div
                            className={`pointer-events-none absolute z-30 w-48 rounded-xl border border-white/10 bg-charcoal p-2.5 text-left text-[11px] text-white shadow-lg transition-all duration-150 group-hover:translate-y-0 group-hover:scale-100 group-hover:opacity-100 ${
                              isActiveBucket
                                ? "translate-y-0 scale-100 opacity-100"
                                : "-translate-y-1 scale-95 opacity-0"
                            } ${tooltipAlignment}`}
                            style={{
                              bottom: `calc(${Math.min(Math.max(incomePct, expensePct), 62)}% + 10px)`,
                            }}
                          >
                            <p className="border-b border-white/15 pb-1 font-mono font-semibold text-white">
                              {bucket.label} WIB
                            </p>
                            <div className="mt-1.5 space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="inline-flex items-center gap-1.5 text-white/80">
                                  <span className="h-2 w-2 rounded-full bg-royal-navy ring-1 ring-white/40" />
                                  Pemasukan
                                </span>
                                <span className="font-mono font-semibold text-white">
                                  +{formatIDR(bucket.income)}
                                </span>
                              </div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="inline-flex items-center gap-1.5 text-white/80">
                                  <span className="h-2 w-2 rounded-full bg-terracotta ring-1 ring-white/40" />
                                  Pengeluaran
                                </span>
                                <span className="font-mono font-semibold text-white">
                                  −{formatIDR(bucket.expense)}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div
                            className="w-full max-w-7 rounded-t-lg bg-royal-navy transition-all duration-700 ease-out"
                            style={{ height: chartMounted ? `${incomePct}%` : "0%" }}
                          />
                          <div
                            className="w-full max-w-7 rounded-t-lg bg-terracotta transition-all duration-700 ease-out"
                            style={{ height: chartMounted ? `${expensePct}%` : "0%" }}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* X-Axis Labels */}
                <div className="mt-2.5 flex gap-3">
                  <div className="w-16 shrink-0" />
                  <div className="flex flex-1 gap-4">
                    {hourlyBuckets.map((bucket) => (
                      <span
                        key={bucket.label}
                        className="flex-1 text-center font-mono text-[11px] font-medium text-descriptive"
                      >
                        {bucket.axisLabel}
                      </span>
                    ))}
                  </div>
                </div>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Aktivitas Terbaru */}
        <section
          aria-labelledby="aktivitas-heading"
          className="flex flex-col rounded-2xl border border-warm-border bg-soft-ivory p-5"
        >
          <div className="flex items-center justify-between gap-3">
            <h2
              id="aktivitas-heading"
              className="text-base font-semibold text-royal-navy"
            >
              Aktivitas Terbaru
            </h2>
            <Link
              href="/transactions"
              className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl border border-warm-border bg-warm-cream px-3 text-xs font-semibold text-royal-navy hover:border-royal-navy"
            >
              Lihat semua
            </Link>
          </div>

          {hideData ? (
            <div className="mt-4 flex flex-1 items-center rounded-xl border border-warm-border bg-warm-cream p-5">
              <p className="text-sm text-descriptive">
                Aktivitas disembunyikan dalam mode pratinjau tanpa backend.
              </p>
            </div>
          ) : recentTransactions.length === 0 ? (
            <div className="mt-4 flex flex-1 items-center justify-center rounded-xl border border-warm-border bg-warm-cream p-5 text-center">
              <p className="text-sm text-descriptive">
                Belum ada aktivitas transaksi tercatat.
              </p>
            </div>
          ) : (
            <ul className="mt-3 divide-y divide-warm-border">
              {recentTransactions.map((tx) => {
                const isIncome = tx.type === "pemasukan";
                const isCancelled = tx.status === "dibatalkan";

                return (
                  <li
                    key={tx.id}
                    className="flex items-start gap-3 py-3 first:pt-1 last:pb-1"
                  >
                    <span
                      aria-hidden="true"
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        isIncome
                          ? "bg-royal-navy/10 text-royal-navy"
                          : "bg-terracotta/10 text-terracotta"
                      }`}
                    >
                      <MetricIcon name={isIncome ? "income" : "expense"} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <p
                          className={`truncate text-sm font-semibold ${
                            isCancelled
                              ? "text-descriptive line-through"
                              : "text-charcoal"
                          }`}
                        >
                          {tx.tenantName}
                        </p>
                        <span className="shrink-0 font-mono text-[11px] tabular-nums text-descriptive">
                          {formatTimeWIB(tx.occurredAt)}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-descriptive">
                        Kategori: {tx.category}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-descriptive">
                        {tx.description}
                      </p>
                      <p
                        className={`mt-1 text-xs font-semibold tabular-nums ${
                          isCancelled
                            ? "text-descriptive line-through"
                            : isIncome
                            ? "text-royal-navy"
                            : "text-terracotta"
                        }`}
                      >
                        {isIncome ? "+" : "−"} {formatIDR(tx.amount)}
                        {isCancelled ? " · Dibatalkan" : ""}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Row 4: Top Tenant (2/3 di xl) + Top Produk Terjual (1/3 di xl) */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        {/* Top Tenant (Transaksi Terbanyak & Net Revenue Tertinggi) */}
        <section
          aria-labelledby="top-tenant-heading"
          className="rounded-2xl border border-warm-border bg-soft-ivory p-4 sm:p-5 xl:col-span-2"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-focus/12 text-amber-focus"
              >
                <MetricIcon name="trophy" />
              </span>
              <div>
                <h2
                  id="top-tenant-heading"
                  className="text-base font-semibold text-royal-navy"
                >
                  Top Tenant
                </h2>
                <p className="text-xs text-descriptive">
                  Diurutkan dari jumlah transaksi terbanyak dan net revenue
                  tertinggi.
                </p>
              </div>
            </div>
          </div>

          {hideData ? (
            <div className="mt-4 rounded-xl border border-warm-border bg-warm-cream p-6 text-center text-sm text-descriptive">
              Peringkat tenant disembunyikan dalam mode pratinjau tanpa backend.
            </div>
          ) : topTenants.length === 0 ? (
            <div className="mt-4 rounded-xl border border-warm-border bg-warm-cream p-6 text-center text-sm text-descriptive">
              Belum ada tenant yang bertransaksi pada periode ini.
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="mt-4 hidden overflow-x-auto sm:block">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-warm-border text-xs font-semibold text-descriptive">
                      <th scope="col" className="pb-3 pr-3">
                        Tenant
                      </th>
                      <th scope="col" className="px-3 pb-3">
                        Kategori
                      </th>
                      <th scope="col" className="px-3 pb-3 text-right">
                        Transaksi
                      </th>
                      <th scope="col" className="pb-3 pl-3 text-right">
                        Net Revenue
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-warm-border">
                    {topTenants.map((tenant, index) => (
                      <tr key={tenant.tenantId}>
                        <td className="py-3.5 pr-3">
                          <div className="flex items-center gap-3">
                            <span
                              aria-label={`Peringkat ${index + 1}`}
                              className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono text-xs font-semibold ${
                                index === 0
                                  ? "bg-amber-focus text-white"
                                  : "border border-warm-border bg-warm-cream text-charcoal"
                              }`}
                            >
                              {index + 1}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-charcoal">
                                {tenant.tenantName}
                              </p>
                              <p className="text-xs text-descriptive">
                                {formatTenantNumber(tenant.tenantNumber)}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3.5 text-xs text-descriptive">
                          {tenant.category}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3.5 text-right font-mono font-semibold tabular-nums text-charcoal">
                          {tenant.transactionCount}
                        </td>
                        <td
                          className={`whitespace-nowrap py-3.5 pl-3 text-right font-mono font-semibold tabular-nums ${
                            tenant.netRevenue < 0
                              ? "text-terracotta"
                              : "text-royal-navy"
                          }`}
                        >
                          {formatIDR(tenant.netRevenue)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Stacked List */}
              <ul className="mt-4 divide-y divide-warm-border sm:hidden">
                {topTenants.map((tenant, index) => (
                  <li key={tenant.tenantId} className="space-y-1.5 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-xs font-semibold ${
                            index === 0
                              ? "bg-amber-focus text-white"
                              : "border border-warm-border bg-warm-cream text-charcoal"
                          }`}
                        >
                          {index + 1}
                        </span>
                        <p className="truncate text-sm font-semibold text-charcoal">
                          {tenant.tenantName}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-xs text-descriptive">
                        {tenant.transactionCount} trx
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 pl-8 text-xs">
                      <span className="text-descriptive">
                        {formatTenantNumber(tenant.tenantNumber)} · {tenant.category}
                      </span>
                      <span
                        className={`font-mono font-semibold tabular-nums ${
                          tenant.netRevenue < 0
                            ? "text-terracotta"
                            : "text-royal-navy"
                        }`}
                      >
                        {formatIDR(tenant.netRevenue)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        {/* Top Produk Terjual (1 Produk Terlaris) */}
        <section
          aria-labelledby="top-product-heading"
          className="relative isolate flex flex-col justify-between gap-4 overflow-hidden rounded-2xl border border-royal-navy bg-royal-navy p-5 text-white"
        >
          <Image
            src="/motif/motif2.png"
            alt=""
            width={180}
            height={180}
            className="pointer-events-none absolute -bottom-10 -right-10 -z-10 h-36 w-36 object-contain opacity-15"
          />

          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white"
                >
                  <MetricIcon name="product" />
                </span>
                <h2
                  id="top-product-heading"
                  className="text-base font-semibold text-white"
                >
                  Top Produk Terjual
                </h2>
              </div>
              <span className="inline-flex rounded-full border border-white/25 bg-white/15 px-2.5 py-0.5 text-xs font-semibold text-white">
                #1 Terlaris
              </span>
            </div>

            {hideData || !topProduct ? (
              <div className="mt-5 rounded-xl border border-white/20 bg-white/10 p-4 text-sm text-white/85">
                {hideData
                  ? "Produk terlaris disembunyikan dalam mode pratinjau."
                  : "Belum ada data penjualan produk."}
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                <div>
                  <p className="text-xs font-medium text-white/80">
                    {topProduct.category} · {formatTenantNumber(topProduct.tenantNumber)}
                  </p>
                  <p className="mt-1 text-xl font-semibold leading-snug text-white">
                    {topProduct.productName}
                  </p>
                  <p className="mt-1 text-sm text-white/85">
                    {topProduct.tenantName}
                  </p>
                </div>

                <dl className="grid flex-1 grid-cols-1 gap-3 border-t border-white/20 pt-4">
                  <div className="flex flex-col justify-center rounded-xl bg-white/10 p-4">
                    <dt className="text-xs text-white/80">Terjual</dt>
                    <dd className="mt-1 font-mono text-xl font-semibold tabular-nums text-white">
                      {topProduct.quantitySold} pcs
                    </dd>
                  </div>
                  <div className="flex flex-col justify-center rounded-xl bg-white/10 p-4">
                    <dt className="text-xs text-white/80">Revenue</dt>
                    <dd className="mt-1 font-mono text-base font-semibold tabular-nums text-white">
                      {formatIDR(topProduct.totalRevenue)}
                    </dd>
                  </div>
                </dl>
              </div>
            )}
          </div>

          {!hideData && topProduct && (
            <div className="mt-4 space-y-3 border-t border-white/20 pt-4">

              {topProducts.length > 1 && (
                <button
                  type="button"
                  onClick={() => setIsTopProductsOpen(true)}
                  className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-white/25 bg-white/12 px-4 text-xs font-semibold text-white transition-colors hover:bg-white/20"
                >
                  <span>Produk Lainnya</span>
                </button>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Modal Daftar Peringkat Top Produk (#1, #2, #3, dst.) */}
      {isTopProductsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="top-products-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-charcoal/45 p-4"
        >
          <div className="my-auto w-full max-w-2xl rounded-2xl border border-warm-border bg-soft-ivory shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-warm-border px-5 py-4 sm:px-6">
              <div>
                <h2
                  id="top-products-modal-title"
                  className="text-lg font-semibold text-royal-navy"
                >
                  Peringkat Top Produk Terjual
                </h2>
                <p className="mt-0.5 text-xs text-descriptive">
                  Diurutkan dari banyaknya jumlah produk yang terjual.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsTopProductsOpen(false)}
                aria-label="Tutup daftar top produk"
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-warm-border bg-warm-cream px-3 text-sm font-semibold text-charcoal hover:border-royal-navy"
              >
                Tutup
              </button>
            </div>

            <div className="max-h-[70dvh] overflow-y-auto p-5 sm:p-6">
              {/* Desktop Table */}
              <div className="hidden overflow-x-auto sm:block">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-warm-border text-xs font-semibold text-descriptive">
                      <th scope="col" className="pb-3 pr-3">
                        Produk
                      </th>
                      <th scope="col" className="px-3 pb-3">
                        Tenant
                      </th>
                      <th scope="col" className="px-3 pb-3 text-right">
                        Terjual
                      </th>
                      <th scope="col" className="pb-3 pl-3 text-right">
                        Revenue
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-warm-border">
                    {topProducts.map((product, index) => (
                      <tr key={product.id}>
                        <td className="py-3.5 pr-3">
                          <div className="flex items-center gap-3">
                            <span
                              aria-label={`Peringkat ${index + 1}`}
                              className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono text-xs font-semibold ${
                                index === 0
                                  ? "bg-amber-focus text-white"
                                  : index === 1
                                  ? "bg-royal-navy text-white"
                                  : index === 2
                                  ? "bg-terracotta text-white"
                                  : "border border-warm-border bg-warm-cream text-charcoal"
                              }`}
                            >
                              {index + 1}
                            </span>
                            <div className="min-w-0">
                              <p className="font-semibold text-charcoal">
                                {product.productName}
                              </p>
                              <p className="text-xs text-descriptive">
                                {product.category} ·{" "}
                                <span className="font-mono tabular-nums">
                                  {formatIDR(product.unitPrice)}
                                </span>
                                /pcs
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3.5">
                          <p className="text-sm font-medium text-charcoal">
                            {product.tenantName}
                          </p>
                          <p className="font-mono text-xs text-descriptive">
                            {formatTenantNumber(product.tenantNumber)}
                          </p>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3.5 text-right font-mono tabular-nums">
                          <p className="font-semibold text-charcoal">
                            {product.quantitySold} pcs
                          </p>
                        </td>
                        <td className="whitespace-nowrap py-3.5 pl-3 text-right font-mono font-semibold tabular-nums text-royal-navy">
                          {formatIDR(product.totalRevenue)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Stacked List */}
              <ul className="divide-y divide-warm-border sm:hidden">
                {topProducts.map((product, index) => (
                  <li key={product.id} className="space-y-1.5 py-3 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-xs font-semibold ${
                            index === 0
                              ? "bg-amber-focus text-white"
                              : index === 1
                              ? "bg-royal-navy text-white"
                              : index === 2
                              ? "bg-terracotta text-white"
                              : "border border-warm-border bg-warm-cream text-charcoal"
                          }`}
                        >
                          {index + 1}
                        </span>
                        <p className="truncate text-sm font-semibold text-charcoal">
                          {product.productName}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-charcoal">
                        {product.quantitySold} pcs
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 pl-8 text-xs">
                      <span className="truncate text-descriptive">
                        {product.tenantName} ({formatTenantNumber(product.tenantNumber)})
                      </span>
                      <span className="shrink-0 font-mono font-semibold tabular-nums text-royal-navy">
                        {formatIDR(product.totalRevenue)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Modal Catat Transaksi */}
      {isFormOpen && (
        <TransactionFormModal
          onClose={() => setIsFormOpen(false)}
          onSubmit={handleAddTransaction}
        />
      )}
    </div>
  );
}
