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
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h2
            id="ringkasan-heading"
            className="text-base font-semibold text-royal-navy"
          >
            Ringkasan kas operasional
          </h2>
          <p className="text-xs text-descriptive sm:text-sm">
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
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-royal-navy px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-royal-navy-hover"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            className="h-4 w-4 shrink-0"
          >
            <path d="M12 5v14M5 12h14" />
          </svg>
          <span>Catat transaksi</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {/* Saldo Saat Ini */}
        <article className="rounded-2xl border border-charcoal bg-charcoal p-4 text-white sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
                  <path d="M20 12V8H6a2 2 0 0 1-2-2c0-1.1.9-2 2-2h12v4" />
                  <path d="M4 6v12c0 1.1.9 2 2 2h14v-4" />
                  <path d="M18 12a2 2 0 0 0 0 4h4v-4Z" />
                </svg>
              </span>
              <h3 className="text-xs font-medium text-white/90">
                Saldo saat ini
              </h3>
            </div>
            <span className="inline-flex items-center rounded-full border border-white/25 bg-white/15 px-2.5 py-0.5 text-xs font-semibold text-white">
              {isNegativeBalance ? "Defisit" : "Kas Aktif"}
            </span>
          </div>
          <p className="mt-3 text-2xl font-semibold tracking-tight tabular-nums text-white">
            {formatIDR(summary.currentBalance)}
          </p>
          <p className="mt-1.5 text-xs text-white/75">
            Selisih pemasukan &amp; pengeluaran berstatus Tercatat.
          </p>
        </article>

        {/* Total Pemasukan */}
        <article className="rounded-2xl border border-royal-navy bg-royal-navy p-4 text-white sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
                  <path d="M7 17 17 7M7 7h10v10" />
                </svg>
              </span>
              <h3 className="text-xs font-medium text-white/90">
                Total pemasukan
              </h3>
            </div>
            <span className="inline-flex items-center rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold text-white">
              + Masuk
            </span>
          </div>
          <p className="mt-3 text-2xl font-semibold tracking-tight tabular-nums text-white">
            {formatIDR(summary.totalIncome)}
          </p>
          <p className="mt-1.5 text-xs text-white/75">
            Dari {summary.incomeCount} transaksi pemasukan tercatat.
          </p>
        </article>

        {/* Total Pengeluaran */}
        <article className="rounded-2xl border border-terracotta bg-terracotta p-4 text-white sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
                  <path d="m7 7 10 10M17 7v10H7" />
                </svg>
              </span>
              <h3 className="text-xs font-medium text-white/90">
                Total pengeluaran
              </h3>
            </div>
            <span className="inline-flex items-center rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold text-white">
              − Keluar
            </span>
          </div>
          <p className="mt-3 text-2xl font-semibold tracking-tight tabular-nums text-white">
            {formatIDR(summary.totalExpense)}
          </p>
          <p className="mt-1.5 text-xs text-white/75">
            Dari {summary.expenseCount} transaksi pengeluaran tercatat.
          </p>
        </article>
      </div>
    </section>
  );
}
