"use client";

import { useEffect, useState } from "react";
import {
  Transaction,
  formatDateTimeWIB,
  formatIDR,
  formatSignedIDR,
} from "@/lib/cashflow";

interface TransactionDetailModalProps {
  transaction: Transaction;
  currentBalance: number;
  onClose: () => void;
  onCancelTransaction: (id: string, reason: string) => Promise<void>;
}

export function TransactionDetailModal({
  transaction,
  currentBalance,
  onClose,
  onCancelTransaction,
}: TransactionDetailModalProps) {
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !cancelling) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [cancelling, onClose]);

  const isCancelled = transaction.status === "dibatalkan";
  const isIncome = transaction.type === "pemasukan";

  // Calculate exact impact on balance if cancelled
  const projectedBalance = isIncome
    ? currentBalance - transaction.amount
    : currentBalance + transaction.amount;

  async function handleConfirmCancel(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!transaction || cancelling) return;
    const trimmed = cancelReason.trim();
    if (trimmed.length < 5) {
      setReasonError(
        "Tuliskan alasan pembatalan minimal 5 karakter untuk catatan audit."
      );
      return;
    }
    setReasonError(null);
    setCancelling(true);
    try {
      await onCancelTransaction(transaction.id, trimmed);
    } catch (error) {
      setReasonError(
        error instanceof Error ? error.message : "Pembatalan gagal. Coba lagi."
      );
    } finally {
      setCancelling(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-transaksi-title"
      aria-busy={cancelling}
      className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/45 p-4 overflow-y-auto"
    >
      <div className="my-auto w-full max-w-lg rounded-2xl border border-warm-border bg-soft-ivory shadow-lg">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-warm-border px-6 py-4">
          <div>
            <p className="font-mono text-xs text-descriptive">
              {transaction.tenantName}
            </p>
            <h2
              id="detail-transaksi-title"
              className="mt-0.5 text-lg font-semibold text-royal-navy"
            >
              Detail Transaksi
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={cancelling}
            aria-label="Tutup detail transaksi"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-warm-border bg-warm-cream px-3 text-sm font-medium text-charcoal transition-colors hover:border-royal-navy cursor-pointer"
          >
            Tutup
          </button>
        </div>

        <div className="space-y-5 p-6">
          {/* Primary amount & badges */}
          <div className="rounded-xl border border-warm-border bg-warm-cream p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  isIncome
                    ? "bg-royal-navy/10 text-royal-navy"
                    : "bg-terracotta/12 text-terracotta"
                }`}
              >
                {isIncome ? "+ Pemasukan" : "- Pengeluaran"}
              </span>
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                  isCancelled
                    ? "border-terracotta/40 bg-terracotta/10 text-terracotta"
                    : "border-warm-border bg-soft-ivory text-charcoal"
                }`}
              >
                Status: {isCancelled ? "Dibatalkan" : "Tercatat"}
              </span>
            </div>

            <p
              className={`mt-3 font-mono text-2xl font-semibold tabular-nums ${
                isCancelled
                  ? "line-through text-descriptive"
                  : isIncome
                  ? "text-royal-navy"
                  : "text-terracotta"
              }`}
            >
              {formatSignedIDR(transaction.amount, transaction.type)}
            </p>
            <p className="mt-1.5 text-sm font-medium text-charcoal">
              {transaction.description}
            </p>
          </div>

          {/* Metadata list */}
          <dl className="divide-y divide-warm-border text-sm">
            <div className="flex flex-col gap-1 py-2.5 sm:flex-row sm:justify-between">
              <dt className="text-descriptive">Waktu Transaksi</dt>
              <dd className="font-mono text-charcoal tabular-nums">
                {formatDateTimeWIB(transaction.occurredAt)}
              </dd>
            </div>
            <div className="flex flex-col gap-1 py-2.5 sm:flex-row sm:justify-between">
              <dt className="text-descriptive">Kategori</dt>
              <dd className="font-medium text-charcoal">
                {transaction.category}
              </dd>
            </div>
            <div className="flex flex-col gap-1 py-2.5 sm:flex-row sm:justify-between">
              <dt className="text-descriptive">Petugas Pencatat</dt>
              <dd className="font-medium text-charcoal">
                {transaction.officer}
              </dd>
            </div>
            {transaction.type !== "pemasukan" && (
              <div className="flex flex-col gap-1 py-2.5">
                <dt className="text-descriptive">Catatan / Nomor Nota</dt>
                <dd className="text-charcoal">
                  {transaction.note ? transaction.note : "Tidak ada catatan tambahan."}
                </dd>
              </div>
            )}
          </dl>

          {/* Cancellation Info if already cancelled */}
          {isCancelled && (
            <div className="rounded-xl border border-terracotta/35 bg-terracotta/8 p-4 text-sm">
              <p className="font-semibold text-terracotta">
                Transaksi telah dibatalkan
              </p>
              {transaction.cancelledAt && (
                <p className="mt-1 text-xs text-descriptive">
                  Waktu pembatalan:{" "}
                  <span className="font-mono tabular-nums text-charcoal">
                    {formatDateTimeWIB(transaction.cancelledAt)}
                  </span>
                </p>
              )}
              {transaction.cancelReason && (
                <p className="mt-1.5 text-charcoal">
                  Alasan: {transaction.cancelReason}
                </p>
              )}
              <p className="mt-2 text-xs text-descriptive">
                Nominal transaksi ini tidak lagi dihitung dalam Saldo Saat Ini.
              </p>
            </div>
          )}

          {/* Cancel workflow for active transaction */}
          {!isCancelled && !confirmingCancel && (
            <div className="flex flex-col-reverse gap-3 border-t border-warm-border pt-5 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={() => setConfirmingCancel(true)}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-terracotta/50 bg-warm-cream px-4 py-2.5 text-sm font-medium text-terracotta transition-colors hover:bg-terracotta/10 cursor-pointer"
              >
                Batalkan Transaksi
              </button>

              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-royal-navy px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-royal-navy-hover cursor-pointer"
              >
                Selesai
              </button>
            </div>
          )}

          {!isCancelled && confirmingCancel && (
            <form
              onSubmit={handleConfirmCancel}
              className="space-y-4 rounded-xl border border-terracotta/45 bg-warm-cream p-4"
            >
              <div className="space-y-1.5">
                <p className="text-sm font-semibold text-terracotta">
                  Konfirmasi Pembatalan Transaksi
                </p>
                <p className="text-xs text-charcoal leading-relaxed">
                  Membatalkan transaksi ini akan{" "}
                  <span className="font-semibold">
                    {isIncome ? "mengurangi" : "menambah"}
                  </span>{" "}
                  Saldo Saat Ini sebesar{" "}
                  <span className="font-mono font-semibold tabular-nums">
                    {formatIDR(transaction.amount)}
                  </span>{" "}
                  (dari{" "}
                  <span className="font-mono tabular-nums">
                    {formatIDR(currentBalance)}
                  </span>{" "}
                  menjadi{" "}
                  <span className="font-mono font-semibold tabular-nums">
                    {formatIDR(projectedBalance)}
                  </span>
                  ). Catatan tidak dihapus dan tetap tersimpan dengan status{" "}
                  <span className="font-semibold">Dibatalkan</span>.
                </p>
              </div>

              <div>
                <label
                  htmlFor="cancel-reason"
                  className="mb-1.5 block text-xs font-medium text-charcoal"
                >
                  Alasan Pembatalan{" "}
                  <span className="text-terracotta">(Wajib)</span>
                </label>
                <textarea
                  id="cancel-reason"
                  rows={2}
                  required
                  value={cancelReason}
                  onChange={(e) => {
                    setCancelReason(e.target.value);
                    setReasonError(null);
                  }}
                  aria-invalid={Boolean(reasonError)}
                  aria-describedby={reasonError ? "cancel-reason-error" : undefined}
                  placeholder="Contoh: Nominal salah input, akan dicatat ulang sesuai nota"
                  className="w-full rounded-xl border border-warm-border bg-soft-ivory px-3 py-2 text-sm text-charcoal placeholder:text-descriptive/70"
                />
                {reasonError && (
                  <p
                    id="cancel-reason-error"
                    role="alert"
                    className="mt-1 text-xs font-medium text-terracotta"
                  >
                    {reasonError}
                  </p>
                )}
              </div>

              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={cancelling}
                  onClick={() => {
                    setConfirmingCancel(false);
                    setReasonError(null);
                  }}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-warm-border bg-soft-ivory px-4 py-2 text-sm font-medium text-charcoal transition-colors hover:border-royal-navy cursor-pointer"
                >
                  Kembali
                </button>
                <button
                  type="submit"
                  disabled={cancelling}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-terracotta px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-terracotta-hover cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {cancelling && <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white motion-reduce:animate-none" />}
                  {cancelling ? "Membatalkan…" : "Ya, Batalkan Transaksi"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
