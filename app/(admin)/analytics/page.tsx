"use client";

import { useMemo } from "react";
import { getAdminMetrics, useAdminStore } from "@/app/(admin)/lib/admin-store";
import { formatIDR } from "@/lib/cashflow";

interface CategoryBreakdown {
  category: string;
  count: number;
  total: number;
  sharePct: number;
}

export default function AnalyticsPage() {
  const store = useAdminStore();
  const hideData =
    store.settings.previewHideData && !store.settings.supabaseConnected;

  const activeTransactions = useMemo(() => {
    if (hideData) return [];
    return store.transactions.filter((tx) => tx.status === "tercatat");
  }, [store.transactions, hideData]);

  const metrics = useMemo(
    () =>
      hideData
        ? {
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
          }
        : getAdminMetrics(store),
    [store, hideData]
  );

  const incomeByCategory = useMemo<CategoryBreakdown[]>(() => {
    const map = new Map<string, { count: number; total: number }>();
    for (const tx of activeTransactions) {
      if (tx.type !== "pemasukan") continue;
      const cur = map.get(tx.category) ?? { count: 0, total: 0 };
      cur.count += 1;
      cur.total += tx.amount;
      map.set(tx.category, cur);
    }
    return Array.from(map.entries())
      .map(([category, val]) => ({
        category,
        count: val.count,
        total: val.total,
        sharePct:
          metrics.totalIncome > 0
            ? Math.round((val.total / metrics.totalIncome) * 100)
            : 0,
      }))
      .sort((a, b) => b.total - a.total);
  }, [activeTransactions, metrics.totalIncome]);

  const expenseByCategory = useMemo<CategoryBreakdown[]>(() => {
    const map = new Map<string, { count: number; total: number }>();
    for (const tx of activeTransactions) {
      if (tx.type !== "pengeluaran") continue;
      const cur = map.get(tx.category) ?? { count: 0, total: 0 };
      cur.count += 1;
      cur.total += tx.amount;
      map.set(tx.category, cur);
    }
    return Array.from(map.entries())
      .map(([category, val]) => ({
        category,
        count: val.count,
        total: val.total,
        sharePct:
          metrics.totalExpense > 0
            ? Math.round((val.total / metrics.totalExpense) * 100)
            : 0,
      }))
      .sort((a, b) => b.total - a.total);
  }, [activeTransactions, metrics.totalExpense]);

  const expenseRatio =
    metrics.totalIncome > 0
      ? Math.round((metrics.totalExpense / metrics.totalIncome) * 100)
      : 0;

  if (!store.isLoaded) {
    return (
      <section className="rounded-2xl border border-warm-border bg-soft-ivory p-8 text-center">
        <p className="text-sm font-medium text-charcoal">Memuat analitik...</p>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-royal-navy">
          Analytics
        </h1>
        <p className="mt-1 text-sm text-descriptive">
          Komposisi pemasukan dan pengeluaran berdasarkan kategori transaksi
          berstatus Tercatat.
        </p>
      </div>

      {/* Key Operational Ratios (aligned with Tenant toned metric cards) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <article className="rounded-2xl border border-amber-focus bg-amber-focus p-4 text-white sm:p-5">
          <div className="flex items-center gap-2.5">
            <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
                <path d="M4 19V5M4 19h16M7 15l4-4 3 2 6-7" />
              </svg>
            </span>
            <h2 className="text-xs font-medium text-white/90">
              Rasio pengeluaran
            </h2>
          </div>
          <p className="mt-3 text-2xl font-semibold tabular-nums text-white">
            {expenseRatio}%
          </p>
          <p className="mt-1 text-xs text-white/80">
            {formatIDR(metrics.totalExpense)} dari {formatIDR(metrics.totalIncome)}
          </p>
        </article>

        <article className="rounded-2xl border border-royal-navy bg-royal-navy p-4 text-white sm:p-5">
          <div className="flex items-center gap-2.5">
            <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
                <path d="M7 17 17 7M7 7h10v10" />
              </svg>
            </span>
            <h2 className="text-xs font-medium text-white/90">
              Rata-rata pemasukan
            </h2>
          </div>
          <p className="mt-3 text-2xl font-semibold tabular-nums text-white">
            {formatIDR(
              metrics.incomeCount > 0
                ? Math.round(metrics.totalIncome / metrics.incomeCount)
                : 0
            )}
          </p>
          <p className="mt-1 text-xs text-white/80">
            Dari {metrics.incomeCount} transaksi pemasukan
          </p>
        </article>

        <article className="rounded-2xl border border-terracotta bg-terracotta p-4 text-white sm:p-5">
          <div className="flex items-center gap-2.5">
            <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
                <path d="m7 7 10 10M17 7v10H7" />
              </svg>
            </span>
            <h2 className="text-xs font-medium text-white/90">
              Rata-rata pengeluaran
            </h2>
          </div>
          <p className="mt-3 text-2xl font-semibold tabular-nums text-white">
            {formatIDR(
              metrics.expenseCount > 0
                ? Math.round(metrics.totalExpense / metrics.expenseCount)
                : 0
            )}
          </p>
          <p className="mt-1 text-xs text-white/80">
            Dari {metrics.expenseCount} transaksi pengeluaran
          </p>
        </article>
      </div>

      {/* Breakdown by Category */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Income Breakdown */}
        <section className="rounded-2xl border border-warm-border bg-soft-ivory p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-royal-navy">
              Pemasukan per Kategori
            </h2>
            <span className="rounded-full bg-royal-navy/10 px-2.5 py-0.5 text-xs font-medium text-royal-navy">
              + {formatIDR(metrics.totalIncome)}
            </span>
          </div>

          {incomeByCategory.length === 0 ? (
            <p className="mt-6 text-sm text-descriptive">
              Belum ada data pemasukan tercatat.
            </p>
          ) : (
            <div className="mt-5 space-y-4">
              {incomeByCategory.map((item) => (
                <div key={item.category} className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="font-medium text-charcoal">
                      {item.category}{" "}
                      <span className="text-xs font-normal text-descriptive">
                        ({item.count} transaksi)
                      </span>
                    </span>
                    <span className="font-mono text-xs font-semibold tabular-nums text-royal-navy">
                      {formatIDR(item.total)} ({item.sharePct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-warm-border/60">
                    <div
                      className="h-full rounded-full bg-royal-navy"
                      style={{ width: `${Math.max(4, item.sharePct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Expense Breakdown */}
        <section className="rounded-2xl border border-warm-border bg-soft-ivory p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-royal-navy">
              Pengeluaran per Kategori
            </h2>
            <span className="rounded-full bg-terracotta/12 px-2.5 py-0.5 text-xs font-medium text-terracotta">
              - {formatIDR(metrics.totalExpense)}
            </span>
          </div>

          {expenseByCategory.length === 0 ? (
            <p className="mt-6 text-sm text-descriptive">
              Belum ada data pengeluaran tercatat.
            </p>
          ) : (
            <div className="mt-5 space-y-4">
              {expenseByCategory.map((item) => (
                <div key={item.category} className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="font-medium text-charcoal">
                      {item.category}{" "}
                      <span className="text-xs font-normal text-descriptive">
                        ({item.count} transaksi)
                      </span>
                    </span>
                    <span className="font-mono text-xs font-semibold tabular-nums text-terracotta">
                      {formatIDR(item.total)} ({item.sharePct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-warm-border/60">
                    <div
                      className="h-full rounded-full bg-terracotta"
                      style={{ width: `${Math.max(4, item.sharePct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
