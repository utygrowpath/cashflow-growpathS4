"use client";

import { useMemo, useState } from "react";
import {
  addAdminTransaction,
  cancelAdminTransaction,
  useAdminStore,
} from "@/app/(admin)/lib/admin-store";
import {
  TransactionFormValues,
  calculateSummary,
  formatDateTimeWIB,
  formatIDR,
} from "@/lib/cashflow";
import { SummarySection } from "@/app/(admin)/components/SummarySection";
import {
  StatusFilter,
  TransactionList,
  TypeFilter,
} from "@/app/(admin)/components/TransactionList";
import { TransactionFormModal } from "@/app/(admin)/components/TransactionFormModal";
import { TransactionDetailModal } from "@/app/(admin)/components/TransactionDetailModal";

interface FeedbackBanner {
  tone: "info" | "warning";
  title: string;
  detail: string;
}

export default function TransactionsPage() {
  const { isLoaded, transactions, lastUpdatedAt, settings } = useAdminStore();

  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("semua");
  const [categoryFilter, setCategoryFilter] = useState("semua");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("semua");

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [selectedTransactionId, setSelectedTransactionId] = useState<
    string | null
  >(null);
  const [feedback, setFeedback] = useState<FeedbackBanner | null>(null);

  const hideData = settings.previewHideData && !settings.supabaseConnected;
  const visibleTransactions = useMemo(
    () => (hideData ? [] : transactions),
    [hideData, transactions]
  );

  const summary = useMemo(
    () => calculateSummary(visibleTransactions),
    [visibleTransactions]
  );

  const filteredTransactions = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return [...visibleTransactions]
      .sort(
        (a, b) =>
          new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime() ||
          b.id.localeCompare(a.id)
      )
      .filter((tx) => {
        if (typeFilter !== "semua" && tx.type !== typeFilter) return false;
        if (categoryFilter !== "semua" && tx.category !== categoryFilter) {
          return false;
        }
        if (statusFilter !== "semua" && tx.status !== statusFilter) {
          return false;
        }
        if (query) {
          const haystack =
            `${tx.id} ${tx.description} ${tx.category} ${tx.officer} ${tx.note ?? ""}`.toLowerCase();
          if (!haystack.includes(query)) return false;
        }
        return true;
      });
  }, [
    visibleTransactions,
    searchQuery,
    typeFilter,
    categoryFilter,
    statusFilter,
  ]);

  const selectedTransaction = useMemo(
    () =>
      visibleTransactions.find((tx) => tx.id === selectedTransactionId) ?? null,
    [visibleTransactions, selectedTransactionId]
  );

  function handleResetFilters() {
    setSearchQuery("");
    setTypeFilter("semua");
    setCategoryFilter("semua");
    setStatusFilter("semua");
  }

  async function handleAddTransaction(values: TransactionFormValues) {
    await new Promise((resolve) => setTimeout(resolve, 160));
    const { transaction, savedToStorage } = addAdminTransaction(values);
    setIsFormOpen(false);

    if (!savedToStorage) {
      setFeedback({
        tone: "warning",
        title: `Transaksi ${transaction.id} tampil di layar, tetapi gagal disimpan ke penyimpanan lokal`,
        detail:
          "Periksa ruang penyimpanan peramban agar catatan tidak hilang saat halaman dimuat ulang.",
      });
      return;
    }

    setFeedback({
      tone: "info",
      title: `Transaksi ${transaction.id} berhasil dicatat`,
      detail: `${transaction.type === "pemasukan" ? "Pemasukan" : "Pengeluaran"} sebesar ${formatIDR(transaction.amount)} (${transaction.description}) telah dimasukkan ke saldo.`,
    });
  }

  function handleCancelTransaction(id: string, reason: string) {
    const { target, savedToStorage } = cancelAdminTransaction(id, reason);
    if (!target) return;
    setSelectedTransactionId(null);

    if (!savedToStorage) {
      setFeedback({
        tone: "warning",
        title: `Pembatalan ${target.id} tampil di layar, tetapi gagal disimpan ke penyimpanan lokal`,
        detail: "Periksa ruang penyimpanan peramban Anda.",
      });
      return;
    }

    setFeedback({
      tone: "warning",
      title: `Transaksi ${target.id} telah dibatalkan`,
      detail: `Nominal ${formatIDR(target.amount)} dikeluarkan dari Saldo Saat Ini. Catatan tetap tersimpan dengan status Dibatalkan.`,
    });
  }

  function handleExportCsv() {
    if (filteredTransactions.length === 0) return;
    const headers = [
      "Kode",
      "Waktu (WIB)",
      "Jenis",
      "Kategori",
      "Keterangan",
      "Nominal (IDR)",
      "Status",
      "Petugas",
      "Catatan",
    ];
    const escapeCell = (val: string) =>
      `"${val.replaceAll('"', '""')}"`;

    const rows = filteredTransactions.map((tx) => [
      tx.id,
      formatDateTimeWIB(tx.occurredAt),
      tx.type === "pemasukan" ? "Pemasukan" : "Pengeluaran",
      tx.category,
      tx.description,
      String(tx.type === "pemasukan" ? tx.amount : -tx.amount),
      tx.status === "tercatat" ? "Tercatat" : "Dibatalkan",
      tx.officer,
      tx.note ?? "",
    ]);

    const csvContent = [
      headers.map(escapeCell).join(","),
      ...rows.map((row) => row.map(escapeCell).join(",")),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "cashflow-uty-growpath-expo.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  if (!isLoaded) {
    return (
      <section className="rounded-2xl border border-warm-border bg-soft-ivory p-8 text-center">
        <p className="text-sm font-medium text-charcoal">
          Memuat daftar transaksi...
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-royal-navy">
            Transactions
          </h1>
          <p className="mt-1 text-sm text-descriptive">
            Pencatatan, pencarian, pemeriksaan, dan pembatalan arus kas hari
            pelaksanaan.
          </p>
        </div>

        <button
          type="button"
          disabled={filteredTransactions.length === 0}
          onClick={handleExportCsv}
          className="inline-flex min-h-11 items-center justify-center rounded-xl border border-warm-border bg-soft-ivory px-4 py-2 text-xs font-medium text-royal-navy transition-colors hover:border-royal-navy disabled:opacity-50 cursor-pointer"
        >
          Unduh CSV ({filteredTransactions.length})
        </button>
      </div>

      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className={`flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-start sm:justify-between ${
            feedback.tone === "warning"
              ? "border-terracotta/40 bg-terracotta/8"
              : "border-royal-navy/30 bg-soft-ivory"
          }`}
        >
          <div className="space-y-1">
            <p
              className={`text-sm font-semibold ${
                feedback.tone === "warning"
                  ? "text-terracotta"
                  : "text-royal-navy"
              }`}
            >
              {feedback.title}
            </p>
            <p className="text-sm text-charcoal">{feedback.detail}</p>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl border border-warm-border bg-warm-cream px-4 py-2 text-xs font-medium text-charcoal cursor-pointer"
          >
            Tutup Pesan
          </button>
        </div>
      )}

      <SummarySection
        summary={summary}
        lastUpdatedAt={hideData ? null : lastUpdatedAt}
        onOpenNewTransaction={() => setIsFormOpen(true)}
      />

      <TransactionList
        transactions={filteredTransactions}
        totalCount={visibleTransactions.length}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        typeFilter={typeFilter}
        onTypeFilterChange={setTypeFilter}
        categoryFilter={categoryFilter}
        onCategoryFilterChange={setCategoryFilter}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        onResetFilters={handleResetFilters}
        onSelectTransaction={(tx) => setSelectedTransactionId(tx.id)}
        onOpenNewTransaction={() => setIsFormOpen(true)}
      />

      {isFormOpen && (
        <TransactionFormModal
          onClose={() => setIsFormOpen(false)}
          onSubmit={handleAddTransaction}
        />
      )}

      {selectedTransaction && (
        <TransactionDetailModal
          key={selectedTransaction.id}
          transaction={selectedTransaction}
          currentBalance={summary.currentBalance}
          onClose={() => setSelectedTransactionId(null)}
          onCancelTransaction={handleCancelTransaction}
        />
      )}
    </div>
  );
}
