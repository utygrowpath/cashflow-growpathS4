"use client";

import {
  CashflowSummary,
  formatDateTimeWIB,
  formatIDR,
} from "@/lib/cashflow";

interface SummarySectionProps {
  summary: CashflowSummary;
  lastUpdatedAt: string | null;
  onOpenNewTransaction: () => void;
}

export function SummarySection({
  summary,
  lastUpdatedAt,
  onOpenNewTransaction,
}: SummarySectionProps) {
  const isNegativeBalance = summary.currentBalance < 0;

  return (
    <section aria-labelledby="ringkasan-heading" className="space-y-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h2
            id="ringkasan-heading"
            className="text-lg font-semibold text-royal-navy"
          >
            Ringkasan Kas Operasional
          </h2>
          <p className="text-sm text-descriptive">
            {lastUpdatedAt ? (
              <>
                Diperbarui{" "}
                <span className="font-mono tabular-nums text-charcoal">
                  {formatDateTimeWIB(lastUpdatedAt)}
                </span>
              </>
            ) : (
              "Belum ada pembaruan data"
            )}
            {" · "}
            <span>
              {summary.recordedCount} transaksi tercatat
              {summary.cancelledCount > 0
                ? `, ${summary.cancelledCount} dibatalkan`
                : ""}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenNewTransaction}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-royal-navy px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-royal-navy-hover cursor-pointer"
        >
          <span aria-hidden="true" className="text-base leading-none font-semibold">
            +
          </span>
          <span>Catat Transaksi</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {/* Saldo Saat Ini */}
        <div className="rounded-2xl border border-warm-border bg-soft-ivory p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium text-descriptive">
              Saldo Saat Ini
            </p>
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                isNegativeBalance
                  ? "bg-terracotta/12 text-terracotta"
                  : "bg-royal-navy/10 text-royal-navy"
              }`}
            >
              {isNegativeBalance ? "Defisit" : "Kas Aktif"}
            </span>
          </div>
          <p
            className={`mt-3 font-mono text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl ${
              isNegativeBalance ? "text-terracotta" : "text-charcoal"
            }`}
          >
            {formatIDR(summary.currentBalance)}
          </p>
          <p className="mt-2 text-xs text-descriptive">
            Dihitung dari selisih pemasukan dan pengeluaran berstatus Tercatat.
          </p>
        </div>

        {/* Total Pemasukan */}
        <div className="rounded-2xl border border-warm-border bg-soft-ivory p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium text-descriptive">
              Total Pemasukan
            </p>
            <span className="inline-flex items-center rounded-full bg-royal-navy/10 px-2.5 py-0.5 text-xs font-medium text-royal-navy">
              + Masuk
            </span>
          </div>
          <p className="mt-3 font-mono text-2xl font-semibold tracking-tight tabular-nums text-royal-navy sm:text-3xl">
            {formatIDR(summary.totalIncome)}
          </p>
          <p className="mt-2 text-xs text-descriptive">
            Dari {summary.incomeCount} transaksi pemasukan tercatat.
          </p>
        </div>

        {/* Total Pengeluaran */}
        <div className="rounded-2xl border border-warm-border bg-soft-ivory p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium text-descriptive">
              Total Pengeluaran
            </p>
            <span className="inline-flex items-center rounded-full bg-terracotta/12 px-2.5 py-0.5 text-xs font-medium text-terracotta">
              - Keluar
            </span>
          </div>
          <p className="mt-3 font-mono text-2xl font-semibold tracking-tight tabular-nums text-terracotta sm:text-3xl">
            {formatIDR(summary.totalExpense)}
          </p>
          <p className="mt-2 text-xs text-descriptive">
            Dari {summary.expenseCount} transaksi pengeluaran tercatat.
          </p>
        </div>
      </div>
    </section>
  );
}
