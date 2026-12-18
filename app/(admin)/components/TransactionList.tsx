"use client";

import {
  ALL_CATEGORIES,
  Transaction,
  TransactionStatus,
  TransactionType,
  formatDateWIB,
  formatSignedIDR,
  formatTimeWIB,
} from "@/lib/cashflow";

export type TypeFilter = "semua" | TransactionType;
export type StatusFilter = "semua" | TransactionStatus;

interface TransactionListProps {
  transactions: Transaction[];
  totalCount: number;
  searchQuery: string;
  onSearchQueryChange: (value: string) => void;
  typeFilter: TypeFilter;
  onTypeFilterChange: (value: TypeFilter) => void;
  categoryFilter: string;
  onCategoryFilterChange: (value: string) => void;
  statusFilter: StatusFilter;
  onStatusFilterChange: (value: StatusFilter) => void;
  onResetFilters: () => void;
  onSelectTransaction: (transaction: Transaction) => void;
  onOpenNewTransaction: () => void;
}

const TYPE_FILTER_OPTIONS: { value: TypeFilter; label: string }[] = [
  { value: "semua", label: "Semua Jenis" },
  { value: "pemasukan", label: "+ Pemasukan" },
  { value: "pengeluaran", label: "- Pengeluaran" },
];

export function TransactionList({
  transactions,
  totalCount,
  searchQuery,
  onSearchQueryChange,
  typeFilter,
  onTypeFilterChange,
  categoryFilter,
  onCategoryFilterChange,
  statusFilter,
  onStatusFilterChange,
  onResetFilters,
  onSelectTransaction,
  onOpenNewTransaction,
}: TransactionListProps) {
  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    typeFilter !== "semua" ||
    categoryFilter !== "semua" ||
    statusFilter !== "semua";

  const scopeParts: string[] = [];
  if (typeFilter === "pemasukan") scopeParts.push("jenis Pemasukan");
  if (typeFilter === "pengeluaran") scopeParts.push("jenis Pengeluaran");
  if (categoryFilter !== "semua") scopeParts.push(`kategori ${categoryFilter}`);
  if (statusFilter === "tercatat") scopeParts.push("status Tercatat");
  if (statusFilter === "dibatalkan") scopeParts.push("status Dibatalkan");
  if (searchQuery.trim() !== "") {
    scopeParts.push(`kata kunci "${searchQuery.trim()}"`);
  }

  return (
    <section
      aria-labelledby="daftar-transaksi-heading"
      className="rounded-2xl border border-warm-border bg-soft-ivory"
    >
      {/* Header & Filters */}
      <div className="space-y-4 border-b border-warm-border p-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2
              id="daftar-transaksi-heading"
              className="text-lg font-semibold text-royal-navy"
            >
              Daftar Transaksi
            </h2>
            <p className="text-sm text-descriptive">
              Urutan dari transaksi terbaru. Semua waktu ditampilkan dalam WIB.
            </p>
          </div>
        </div>

        {/* Search and select filters */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-5">
            <label
              htmlFor="cari-transaksi"
              className="mb-1.5 block text-xs font-medium text-descriptive"
            >
              Cari keterangan, kode, atau petugas
            </label>
            <input
              id="cari-transaksi"
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              placeholder="Contoh: konsumsi, GPE-0002, Rina"
              className="min-h-11 w-full rounded-xl border border-warm-border bg-warm-cream px-3.5 py-2 text-sm text-charcoal placeholder:text-descriptive/70"
            />
          </div>

          <div className="md:col-span-4">
            <label
              htmlFor="filter-kategori"
              className="mb-1.5 block text-xs font-medium text-descriptive"
            >
              Kategori
            </label>
            <select
              id="filter-kategori"
              value={categoryFilter}
              onChange={(e) => onCategoryFilterChange(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-warm-border bg-warm-cream px-3.5 py-2 text-sm text-charcoal"
            >
              <option value="semua">Semua Kategori</option>
              {ALL_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="filter-status"
              className="mb-1.5 block text-xs font-medium text-descriptive"
            >
              Status Transaksi
            </label>
            <select
              id="filter-status"
              value={statusFilter}
              onChange={(e) =>
                onStatusFilterChange(e.target.value as StatusFilter)
              }
              className="min-h-11 w-full rounded-xl border border-warm-border bg-warm-cream px-3.5 py-2 text-sm text-charcoal"
            >
              <option value="semua">Semua Status</option>
              <option value="tercatat">Tercatat</option>
              <option value="dibatalkan">Dibatalkan</option>
            </select>
          </div>
        </div>

        {/* Type chip filters & active scope indicator */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div
            role="group"
            aria-label="Filter jenis transaksi"
            className="flex flex-wrap items-center gap-2"
          >
            {TYPE_FILTER_OPTIONS.map((option) => {
              const isActive = typeFilter === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => onTypeFilterChange(option.value)}
                  className={`min-h-11 rounded-full border px-4 py-2 text-xs font-medium transition-colors cursor-pointer ${
                    isActive
                      ? "border-royal-navy bg-royal-navy text-white"
                      : "border-warm-border bg-warm-cream text-charcoal hover:border-royal-navy/50"
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-warm-border bg-warm-cream px-4 py-2 text-xs font-medium text-terracotta transition-colors hover:border-terracotta cursor-pointer"
            >
              Hapus Semua Filter
            </button>
          )}
        </div>

        {/* Scope summary */}
        <div
          aria-live="polite"
          className="rounded-xl border border-warm-border bg-warm-cream/70 px-3.5 py-2.5 text-xs text-descriptive"
        >
          Menampilkan{" "}
          <span className="font-semibold text-charcoal">
            {transactions.length}
          </span>{" "}
          dari{" "}
          <span className="font-semibold text-charcoal">{totalCount}</span>{" "}
          transaksi
          {scopeParts.length > 0 ? ` (${scopeParts.join(" · ")})` : " (semua catatan)"}.
        </div>
      </div>

      {/* Empty States */}
      {totalCount === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
          <p className="text-base font-semibold text-charcoal">
            Belum ada transaksi tercatat
          </p>
          <p className="mt-1.5 max-w-md text-sm text-descriptive">
            Mulai catat dana operasional awal, pemasukan tiket/tenant, atau
            pengeluaran lapangan agar saldo kas selalu terpantau.
          </p>
          <button
            type="button"
            onClick={onOpenNewTransaction}
            className="mt-5 inline-flex min-h-11 items-center justify-center rounded-xl bg-royal-navy px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-royal-navy-hover cursor-pointer"
          >
            + Catat Transaksi Pertama
          </button>
        </div>
      ) : transactions.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
          <p className="text-base font-semibold text-charcoal">
            Tidak ada transaksi yang sesuai filter
          </p>
          <p className="mt-1.5 max-w-md text-sm text-descriptive">
            Ubah kata kunci pencarian atau hapus filter aktif untuk melihat
            seluruh catatan kas.
          </p>
          <button
            type="button"
            onClick={onResetFilters}
            className="mt-5 inline-flex min-h-11 items-center justify-center rounded-xl border border-warm-border bg-warm-cream px-5 py-2.5 text-sm font-medium text-charcoal transition-colors hover:border-royal-navy cursor-pointer"
          >
            Hapus Semua Filter
          </button>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-warm-border bg-warm-cream/60 text-xs font-semibold text-descriptive">
                  <th scope="col" className="px-5 py-3.5">
                    Waktu (WIB)
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Keterangan
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Kategori
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Jenis
                  </th>
                  <th scope="col" className="px-4 py-3.5 text-right">
                    Nominal
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Status
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-right">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-warm-border">
                {transactions.map((tx) => {
                  const isCancelled = tx.status === "dibatalkan";
                  const isIncome = tx.type === "pemasukan";

                  return (
                    <tr
                      key={tx.id}
                      className={
                        isCancelled ? "bg-warm-cream/40 text-descriptive" : ""
                      }
                    >
                      <td className="whitespace-nowrap px-5 py-4 align-top">
                        <div className="font-mono text-xs font-medium tabular-nums text-charcoal">
                          {formatTimeWIB(tx.occurredAt)}
                        </div>
                        <div className="mt-0.5 text-xs text-descriptive">
                          {formatDateWIB(tx.occurredAt)}
                        </div>
                      </td>

                      <td className="max-w-xs px-4 py-4 align-top">
                        <p
                          className={`font-medium ${
                            isCancelled
                              ? "line-through text-descriptive"
                              : "text-charcoal"
                          }`}
                        >
                          {tx.description}
                        </p>
                        <p className="mt-1 text-xs text-descriptive">
                          <span className="font-mono">{tx.tenantName}</span>
                          {" · Petugas: "}
                          {tx.officer}
                        </p>
                      </td>

                      <td className="px-4 py-4 align-top text-xs text-charcoal">
                        {tx.category}
                      </td>

                      <td className="whitespace-nowrap px-4 py-4 align-top">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${
                            isIncome
                              ? "bg-royal-navy/10 text-royal-navy"
                              : "bg-terracotta/12 text-terracotta"
                          }`}
                        >
                          {isIncome ? "+ Pemasukan" : "- Pengeluaran"}
                        </span>
                      </td>

                      <td
                        className={`whitespace-nowrap px-4 py-4 text-right align-top font-mono text-sm font-semibold tabular-nums ${
                          isCancelled
                            ? "line-through text-descriptive"
                            : isIncome
                            ? "text-royal-navy"
                            : "text-terracotta"
                        }`}
                      >
                        {formatSignedIDR(tx.amount, tx.type)}
                      </td>

                      <td className="whitespace-nowrap px-4 py-4 align-top">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium ${
                            isCancelled
                              ? "border-terracotta/40 bg-terracotta/10 text-terracotta"
                              : "border-warm-border bg-warm-cream text-charcoal"
                          }`}
                        >
                          {isCancelled ? "Dibatalkan" : "Tercatat"}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-5 py-3.5 text-right align-top">
                        <button
                          type="button"
                          onClick={() => onSelectTransaction(tx)}
                          aria-label={`Lihat detail transaksi ${tx.tenantName}: ${tx.description}`}
                          className="inline-flex min-h-11 items-center justify-center rounded-xl border border-warm-border bg-warm-cream px-3.5 py-2 text-xs font-medium text-royal-navy transition-colors hover:border-royal-navy cursor-pointer"
                        >
                          Detail
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <ul
            aria-label="Daftar transaksi"
            className="divide-y divide-warm-border md:hidden"
          >
            {transactions.map((tx) => {
              const isCancelled = tx.status === "dibatalkan";
              const isIncome = tx.type === "pemasukan";

              return (
                <li
                  key={tx.id}
                  className={`p-4 space-y-3 ${
                    isCancelled ? "bg-warm-cream/40" : ""
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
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
                            : "border-warm-border bg-warm-cream text-charcoal"
                        }`}
                      >
                        {isCancelled ? "Dibatalkan" : "Tercatat"}
                      </span>
                    </div>
                    <span className="font-mono text-xs tabular-nums text-descriptive">
                      {formatDateWIB(tx.occurredAt)}, {formatTimeWIB(tx.occurredAt)}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <p
                      className={`text-sm font-medium ${
                        isCancelled
                          ? "line-through text-descriptive"
                          : "text-charcoal"
                      }`}
                    >
                      {tx.description}
                    </p>
                    <p className="text-xs text-descriptive">
                      {tx.category} · <span className="font-mono">{tx.tenantName}</span> ·{" "}
                      {tx.officer}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-1">
                    <p
                      className={`font-mono text-base font-semibold tabular-nums ${
                        isCancelled
                          ? "line-through text-descriptive"
                          : isIncome
                          ? "text-royal-navy"
                          : "text-terracotta"
                      }`}
                    >
                      {formatSignedIDR(tx.amount, tx.type)}
                    </p>

                    <button
                      type="button"
                      onClick={() => onSelectTransaction(tx)}
                      aria-label={`Lihat detail transaksi ${tx.tenantName}: ${tx.description}`}
                      className="inline-flex min-h-11 items-center justify-center rounded-xl border border-warm-border bg-warm-cream px-4 py-2 text-xs font-medium text-royal-navy transition-colors hover:border-royal-navy cursor-pointer"
                    >
                      Detail
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
