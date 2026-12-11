"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  addAdminTransaction,
  getAdminMetrics,
  useAdminStore,
} from "@/app/(admin)/lib/admin-store";
import {
  TransactionFormValues,
  formatDateTimeWIB,
  formatIDR,
  formatSignedIDR,
  formatTimeWIB,
} from "@/lib/cashflow";
import { TransactionFormModal } from "@/app/(admin)/components/TransactionFormModal";

interface HourlyBucket {
  label: string;
  income: number;
  expense: number;
}

export function DashboardOverview() {
  const store = useAdminStore();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const hideData = store.settings.previewHideData && !store.settings.supabaseConnected;

  const metrics = useMemo(() => {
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

  // Group active transactions by WIB hour for the trend chart
  const hourlyBuckets = useMemo<HourlyBucket[]>(() => {
    if (hideData) return [];

    const map = new Map<string, HourlyBucket>();
    const active = store.transactions.filter((tx) => tx.status === "tercatat");

    for (const tx of active) {
      const hourLabel = new Intl.DateTimeFormat("id-ID", {
        hour: "2-digit",
        hour12: false,
        timeZone: "Asia/Jakarta",
      }).format(new Date(tx.occurredAt));
      const key = `${hourLabel}:00`;
      const existing = map.get(key) ?? { label: key, income: 0, expense: 0 };
      if (tx.type === "pemasukan") {
        existing.income += tx.amount;
      } else {
        existing.expense += tx.amount;
      }
      map.set(key, existing);
    }

    return Array.from(map.values()).sort((a, b) =>
      a.label.localeCompare(b.label)
    );
  }, [store.transactions, hideData]);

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
    return [...store.transactions]
      .sort(
        (a, b) =>
          new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime()
      )
      .slice(0, 5);
  }, [store.transactions, hideData]);

  async function handleAddTransaction(values: TransactionFormValues) {
    await new Promise((resolve) => setTimeout(resolve, 160));
    const { transaction } = addAdminTransaction(values);
    setIsFormOpen(false);
    setFeedback(
      `Transaksi ${transaction.id} (${transaction.type === "pemasukan" ? "Pemasukan" : "Pengeluaran"} ${formatIDR(transaction.amount)}) berhasil dicatat.`
    );
  }

  if (!store.isLoaded) {
    return (
      <section className="rounded-2xl border border-warm-border bg-soft-ivory p-8 text-center">
        <p className="text-sm font-medium text-charcoal">
          Memuat Dashboard Overview...
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Title & Primary Action */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-royal-navy">
            Dashboard Overview
          </h1>
          <p className="mt-1 text-sm text-descriptive">
            Ringkasan operasional {store.settings.eventName}
            {store.lastUpdatedAt && !hideData && (
              <>
                {" · Diperbarui "}
                <span className="font-mono tabular-nums text-charcoal">
                  {formatDateTimeWIB(store.lastUpdatedAt)}
                </span>
              </>
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsFormOpen(true)}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-royal-navy px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-royal-navy-hover cursor-pointer"
        >
          <span aria-hidden="true" className="text-base leading-none font-semibold">
            +
          </span>
          <span>Catat Transaksi</span>
        </button>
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
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl border border-warm-border bg-warm-cream px-4 py-2 text-xs font-medium text-charcoal cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      {/* 2x3 Summary Grid (Matches legacy admin 6-card structure, styled with DESIGN.md) */}
      <section aria-label="Ringkasan metrik utama" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {/* Card 1: Total Pendapatan Bersih */}
        <div className="rounded-2xl border border-warm-border bg-soft-ivory p-5">
          <div className="flex items-center justify-between gap-2">
            <div
              aria-hidden="true"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-royal-navy/10 text-royal-navy"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
                <path d="M20 12V8H6a2 2 0 0 1-2-2c0-1.1.9-2 2-2h12v4" />
                <path d="M4 6v12c0 1.1.9 2 2 2h14v-4" />
                <path d="M18 12a2 2 0 0 0 0 4h4v-4Z" />
              </svg>
            </div>
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                metrics.currentBalance < 0
                  ? "bg-terracotta/12 text-terracotta"
                  : "bg-royal-navy/10 text-royal-navy"
              }`}
            >
              {metrics.currentBalance < 0 ? "Defisit" : "Saldo Kas"}
            </span>
          </div>
          <p className="mt-4 text-sm text-descriptive">Total Pendapatan Bersih</p>
          <p
            className={`mt-1 font-mono text-2xl font-semibold tracking-tight tabular-nums ${
              metrics.currentBalance < 0 ? "text-terracotta" : "text-charcoal"
            }`}
          >
            {formatIDR(metrics.currentBalance)}
          </p>
        </div>

        {/* Card 2: Pemasukan */}
        <div className="rounded-2xl border border-warm-border bg-soft-ivory p-5">
          <div className="flex items-center justify-between gap-2">
            <div
              aria-hidden="true"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-royal-navy/10 text-royal-navy"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
                <line x1="7" y1="17" x2="17" y2="7" />
                <polyline points="7 7 17 7 17 17" />
              </svg>
            </div>
            <span className="inline-flex items-center rounded-full bg-royal-navy/10 px-2.5 py-0.5 text-xs font-medium text-royal-navy">
              + Masuk
            </span>
          </div>
          <p className="mt-4 text-sm text-descriptive">Pemasukan</p>
          <p className="mt-1 font-mono text-2xl font-semibold tracking-tight tabular-nums text-royal-navy">
            {formatIDR(metrics.totalIncome)}
          </p>
        </div>

        {/* Card 3: Pengeluaran */}
        <div className="rounded-2xl border border-warm-border bg-soft-ivory p-5">
          <div className="flex items-center justify-between gap-2">
            <div
              aria-hidden="true"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-terracotta/12 text-terracotta"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
                <line x1="7" y1="7" x2="17" y2="17" />
                <polyline points="17 7 17 17 7 17" />
              </svg>
            </div>
            <span className="inline-flex items-center rounded-full bg-terracotta/12 px-2.5 py-0.5 text-xs font-medium text-terracotta">
              - Keluar
            </span>
          </div>
          <p className="mt-4 text-sm text-descriptive">Pengeluaran</p>
          <p className="mt-1 font-mono text-2xl font-semibold tracking-tight tabular-nums text-terracotta">
            {formatIDR(metrics.totalExpense)}
          </p>
        </div>

        {/* Card 4: Total Transaksi */}
        <div className="rounded-2xl border border-warm-border bg-soft-ivory p-5">
          <div className="flex items-center justify-between gap-2">
            <div
              aria-hidden="true"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-warm-border bg-warm-cream text-royal-navy"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
                <rect x="3" y="4" width="18" height="16" rx="2" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
            </div>
            <span className="text-xs text-descriptive">Tercatat</span>
          </div>
          <p className="mt-4 text-sm text-descriptive">Total Transaksi</p>
          <p className="mt-1 font-mono text-2xl font-semibold tracking-tight tabular-nums text-charcoal">
            {metrics.recordedCount}
          </p>
        </div>

        {/* Card 5: Tenant Aktif */}
        <div className="rounded-2xl border border-warm-border bg-soft-ivory p-5">
          <div className="flex items-center justify-between gap-2">
            <div
              aria-hidden="true"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-warm-border bg-warm-cream text-royal-navy"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
            </div>
            <span className="text-xs text-descriptive">
              dari {metrics.totalTenantCount} terdaftar
            </span>
          </div>
          <p className="mt-4 text-sm text-descriptive">Tenant Aktif</p>
          <p className="mt-1 font-mono text-2xl font-semibold tracking-tight tabular-nums text-charcoal">
            {metrics.activeTenantCount}
          </p>
        </div>

        {/* Card 6: Total Pengunjung */}
        <div className="rounded-2xl border border-warm-border bg-soft-ivory p-5">
          <div className="flex items-center justify-between gap-2">
            <div
              aria-hidden="true"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-warm-border bg-warm-cream text-royal-navy"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
                <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
              </svg>
            </div>
            <span className="text-xs text-descriptive">Check-in</span>
          </div>
          <p className="mt-4 text-sm text-descriptive">Total Pengunjung</p>
          <p className="mt-1 font-mono text-2xl font-semibold tracking-tight tabular-nums text-charcoal">
            {metrics.totalVisitorCount}
          </p>
        </div>
      </section>

      {/* Bottom 2-Column Section: Trend Chart (2 cols) + Recent Activity (1 col) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Tren Pendapatan & Pengeluaran */}
        <section
          aria-labelledby="tren-heading"
          className="rounded-2xl border border-warm-border bg-soft-ivory p-5 lg:col-span-2"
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
                Perbandingan arus kas per jam ({store.settings.eventDateLabel},{" "}
                {store.settings.timezoneLabel})
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs font-medium">
              <span className="inline-flex items-center gap-1.5 text-royal-navy">
                <span
                  aria-hidden="true"
                  className="inline-block h-2.5 w-2.5 rounded-full bg-royal-navy"
                />
                + Pemasukan
              </span>
              <span className="inline-flex items-center gap-1.5 text-terracotta">
                <span
                  aria-hidden="true"
                  className="inline-block h-2.5 w-2.5 rounded-full bg-terracotta"
                />
                - Pengeluaran
              </span>
            </div>
          </div>

          {hideData ? (
            <div className="mt-6 rounded-xl border border-warm-border bg-warm-cream p-8 text-center">
              <p className="text-sm font-medium text-charcoal">
                Grafik tren disembunyikan dalam mode pratinjau tanpa backend.
              </p>
              <p className="mt-1 text-xs text-descriptive">
                Aktifkan data lokal di menu Settings atau sambungkan Supabase
                untuk melihat tren arus kas.
              </p>
            </div>
          ) : hourlyBuckets.length === 0 ? (
            <div className="mt-6 rounded-xl border border-warm-border bg-warm-cream p-8 text-center">
              <p className="text-sm font-medium text-charcoal">
                Belum ada data transaksi tercatat untuk ditampilkan pada grafik.
              </p>
            </div>
          ) : (
            <div className="mt-6 space-y-4">
              {/* Simple accessible horizontal/vertical bar comparison */}
              <div
                role="img"
                aria-label={`Grafik tren pemasukan dan pengeluaran untuk ${hourlyBuckets.length} rentang jam. Total pemasukan ${formatIDR(metrics.totalIncome)}, total pengeluaran ${formatIDR(metrics.totalExpense)}.`}
                className="space-y-3"
              >
                {hourlyBuckets.map((bucket) => {
                  const incomePct =
                    maxBucketValue > 0
                      ? Math.max(
                          bucket.income > 0 ? 4 : 0,
                          Math.round((bucket.income / maxBucketValue) * 100)
                        )
                      : 0;
                  const expensePct =
                    maxBucketValue > 0
                      ? Math.max(
                          bucket.expense > 0 ? 4 : 0,
                          Math.round((bucket.expense / maxBucketValue) * 100)
                        )
                      : 0;

                  return (
                    <div
                      key={bucket.label}
                      className="rounded-xl border border-warm-border bg-warm-cream/60 p-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-mono font-semibold tabular-nums text-charcoal">
                          Pukul {bucket.label} WIB
                        </span>
                        <div className="flex flex-wrap gap-3 font-mono tabular-nums">
                          <span className="text-royal-navy">
                            + {formatIDR(bucket.income)}
                          </span>
                          <span className="text-terracotta">
                            - {formatIDR(bucket.expense)}
                          </span>
                        </div>
                      </div>
                      <div className="mt-2 space-y-1.5">
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-warm-border/60">
                          <div
                            className="h-full rounded-full bg-royal-navy"
                            style={{ width: `${incomePct}%` }}
                          />
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-warm-border/60">
                          <div
                            className="h-full rounded-full bg-terracotta"
                            style={{ width: `${expensePct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Non-color-dependent text summary */}
              <p className="border-t border-warm-border pt-3 text-xs text-descriptive">
                Ringkasan periode ini: total pemasukan{" "}
                <span className="font-mono font-semibold text-charcoal tabular-nums">
                  {formatIDR(metrics.totalIncome)}
                </span>{" "}
                ({metrics.incomeCount} transaksi) dan total pengeluaran{" "}
                <span className="font-mono font-semibold text-charcoal tabular-nums">
                  {formatIDR(metrics.totalExpense)}
                </span>{" "}
                ({metrics.expenseCount} transaksi).
              </p>
            </div>
          )}
        </section>

        {/* Aktivitas Terbaru */}
        <section
          aria-labelledby="aktivitas-heading"
          className="flex flex-col rounded-2xl border border-warm-border bg-soft-ivory p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <h2
              id="aktivitas-heading"
              className="text-base font-semibold text-royal-navy"
            >
              Aktivitas Terbaru
            </h2>
            <Link
              href="/transactions"
              className="text-xs font-medium text-royal-navy underline-offset-4 hover:underline"
            >
              Lihat Semua
            </Link>
          </div>

          {hideData ? (
            <div className="mt-4 flex flex-1 items-center rounded-xl border border-warm-border bg-warm-cream p-5">
              <p className="text-sm text-descriptive">
                Aktivitas disembunyikan dalam mode pratinjau tanpa backend.
              </p>
            </div>
          ) : recentTransactions.length === 0 ? (
            <div className="mt-4 flex flex-1 items-center rounded-xl border border-warm-border bg-warm-cream p-5">
              <p className="text-sm text-descriptive">
                Belum ada aktivitas transaksi tercatat.
              </p>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-warm-border">
              {recentTransactions.map((tx) => {
                const isIncome = tx.type === "pemasukan";
                const isCancelled = tx.status === "dibatalkan";

                return (
                  <li key={tx.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p
                          className={`truncate text-sm font-medium ${
                            isCancelled
                              ? "line-through text-descriptive"
                              : "text-charcoal"
                          }`}
                        >
                          {tx.description}
                        </p>
                        <p className="mt-0.5 text-xs text-descriptive">
                          {formatTimeWIB(tx.occurredAt)} · {tx.category}
                          {isCancelled ? " · Dibatalkan" : ""}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 font-mono text-xs font-semibold tabular-nums ${
                          isCancelled
                            ? "line-through text-descriptive"
                            : isIncome
                            ? "text-royal-navy"
                            : "text-terracotta"
                        }`}
                      >
                        {formatSignedIDR(tx.amount, tx.type)}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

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
