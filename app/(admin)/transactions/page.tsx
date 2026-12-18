"use client";

import { useMemo, useState } from "react";
import {
  cancelAdminTransaction,
  useAdminStore,
} from "@/app/(admin)/lib/admin-store";
import {
  calculateSummary,
  formatIDR,
} from "@/lib/cashflow";
import { TransactionDetailModal } from "@/app/(admin)/components/TransactionDetailModal";

const REGISTER_CATEGORIES = [
  "Kuliner",
  "Kerajinan",
  "Jasa",
  "Bisnis digital",
  "Industri",
] as const;

interface FeedbackBanner {
  tone: "info" | "warning";
  title: string;
  detail: string;
}

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export default function TransactionsPage() {
  const { isLoaded, transactions, tenants, settings } = useAdminStore();

  const [tenantSearch, setTenantSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("semua");
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [activeCategoryIndex, setActiveCategoryIndex] = useState(0);
  const [typeFilter, setTypeFilter] = useState<"semua" | "pemasukan" | "pengeluaran">("semua");
  const [typeOpen, setTypeOpen] = useState(false);
  const [activeTypeIndex, setActiveTypeIndex] = useState(0);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [noteSearch, setNoteSearch] = useState("");

  const [selectedTransactionId, setSelectedTransactionId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<FeedbackBanner | null>(null);

  const hideData = settings.previewHideData && !settings.supabaseConnected;
  const visibleTransactions = useMemo(
    () => (hideData ? [] : transactions),
    [hideData, transactions]
  );

  const activeTenantCount = useMemo(
    () => (hideData ? 0 : tenants.filter((t) => t.status === "aktif").length),
    [hideData, tenants]
  );

  const summary = useMemo(
    () => calculateSummary(visibleTransactions),
    [visibleTransactions]
  );

  const filteredTransactions = useMemo(() => {
    const tQuery = tenantSearch.trim().toLowerCase();
    const nQuery = noteSearch.trim().toLowerCase();

    return [...visibleTransactions]
      .sort(
        (a, b) =>
          new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime() ||
          b.id.localeCompare(a.id)
      )
      .filter((tx) => {
        if (typeFilter !== "semua" && tx.type !== typeFilter) return false;
        if (
          categoryFilter !== "semua" &&
          tx.category.toLowerCase() !== categoryFilter.toLowerCase()
        ) {
          return false;
        }
        const txDate = tx.occurredAt.slice(0, 10);
        if (startDate && txDate < startDate) return false;
        if (endDate && txDate > endDate) return false;
        if (tQuery) {
          const tenantHay = `${tx.officer} ${tx.description}`.toLowerCase();
          if (!tenantHay.includes(tQuery)) return false;
        }
        if (nQuery) {
          const noteHay = `${tx.description} ${tx.note ?? ""}`.toLowerCase();
          if (!noteHay.includes(nQuery)) return false;
        }
        return true;
      });
  }, [
    visibleTransactions,
    tenantSearch,
    categoryFilter,
    typeFilter,
    startDate,
    endDate,
    noteSearch,
  ]);

  const selectedTransaction = useMemo(
    () =>
      visibleTransactions.find((tx) => tx.id === selectedTransactionId) ?? null,
    [visibleTransactions, selectedTransactionId]
  );

  async function handleCancelTransaction(id: string, reason: string) {
    await new Promise((resolve) => setTimeout(resolve, 140));
    const { target, savedToStorage } = cancelAdminTransaction(id, reason);
    if (!target) return;

    setSelectedTransactionId(null);
    setFeedback({
      tone: savedToStorage ? "info" : "warning",
      title: `Transaksi ${target.id} dibatalkan`,
      detail: savedToStorage
        ? "Status transaksi diperbarui menjadi dibatalkan."
        : "Perubahan tampil di layar, tetapi gagal disimpan ke penyimpanan lokal.",
    });
  }

  if (!isLoaded) {
    return (
      <section className="rounded-2xl border border-warm-border bg-soft-ivory p-8 text-center">
        <p className="text-sm font-medium text-charcoal">
          Memuat data transaksi...
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-royal-navy">
          Transactions
        </h1>
        <p className="mt-1 text-sm text-descriptive">
          Kelola dan monitor semua transaksi tenant
        </p>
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
            className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl border border-warm-border bg-warm-cream px-4 py-2 text-xs font-medium text-charcoal cursor-pointer"
          >
            Tutup Pesan
          </button>
        </div>
      )}

      {/* 4 Summary Cards (2x2) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex items-center gap-3.5 rounded-2xl border border-warm-border bg-soft-ivory p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-warm-cream text-royal-navy">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className="h-5 w-5">
              <circle cx="12" cy="12" r="9" />
              <path d="M14.8 9.5a2.5 2.5 0 0 0-2.3-1.5h-1a2 2 0 0 0 0 4h1a2 2 0 0 1 0 4h-1a2.5 2.5 0 0 1-2.3-1.5" />
              <path d="M12 6.5v11" />
            </svg>
          </div>
          <div>
            <p className="text-xs text-descriptive">Total Transaksi</p>
            <p className="mt-0.5 text-lg font-bold text-charcoal">
              {visibleTransactions.length}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-2xl border border-royal-navy bg-royal-navy p-4 text-white">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
              <path d="M7 17 17 7M7 7h10v10" />
            </svg>
          </div>
          <div>
            <p className="text-xs text-white/80">Total Pemasukan</p>
            <p className="mt-0.5 text-lg font-bold text-white">
              {formatIDR(summary.totalIncome)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-2xl border border-terracotta bg-terracotta p-4 text-white">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
              <path d="M7 7 17 17M17 7v10H7" />
            </svg>
          </div>
          <div>
            <p className="text-xs text-white/80">Total Pengeluaran</p>
            <p className="mt-0.5 text-lg font-bold text-white">
              {formatIDR(summary.totalExpense)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-2xl border border-charcoal bg-charcoal p-4 text-white">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
          </div>
          <div>
            <p className="text-xs text-white/80">Tenant Aktif</p>
            <p className="mt-0.5 text-lg font-bold text-white">
              {activeTenantCount}
            </p>
          </div>
        </div>
      </div>

      {/* Filter Transaksi */}
      <section className="space-y-4 rounded-2xl border border-warm-border bg-soft-ivory p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-charcoal">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4 text-descriptive">
            <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
          </svg>
          <h2>Filter Transaksi</h2>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="relative">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-descriptive"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <input
              type="search"
              value={tenantSearch}
              onChange={(e) => setTenantSearch(e.target.value)}
              placeholder="Cari tenant..."
              aria-label="Cari tenant"
              className="min-h-10 w-full rounded-xl border border-warm-border bg-white pl-9 pr-3 text-sm text-charcoal placeholder:text-descriptive focus:border-royal-navy focus:outline-none"
            />
          </div>

          {/* Custom Dropdown Kategori */}
          <div className="relative">
            <button
              type="button"
              aria-haspopup="listbox"
              aria-expanded={categoryOpen}
              onClick={() => {
                const options = ["semua", ...REGISTER_CATEGORIES];
                setActiveCategoryIndex(Math.max(0, options.indexOf(categoryFilter)));
                setCategoryOpen((prev) => !prev);
                setTypeOpen(false);
              }}
              className="flex h-10 w-full items-center justify-between rounded-xl border border-warm-border bg-white pl-3.5 pr-0 text-left text-sm transition-colors hover:border-royal-navy cursor-pointer"
            >
              <span className="text-charcoal">
                {categoryFilter === "semua" ? "Semua Kategori" : categoryFilter}
              </span>
              <span aria-hidden="true" className="flex h-10 w-9 shrink-0 items-center justify-center rounded-r-[11px] border-l border-warm-border bg-warm-cream text-royal-navy">
                <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d={categoryOpen ? "m5 12.5 5-5 5 5" : "m5 7.5 5 5 5-5"} />
                </svg>
              </span>
            </button>
            {categoryOpen && (
              <div
                role="listbox"
                aria-label="Filter kategori"
                className="absolute inset-x-0 top-full z-30 mt-1.5 max-h-60 space-y-1 overflow-y-auto rounded-xl border border-warm-border bg-soft-ivory p-1.5 shadow-lg"
              >
                {["semua", ...REGISTER_CATEGORIES].map((cat, index) => {
                  const selected = categoryFilter === cat;
                  const isActive = activeCategoryIndex === index;
                  return (
                    <div
                      key={cat}
                      role="option"
                      aria-selected={selected}
                      onMouseEnter={() => setActiveCategoryIndex(index)}
                      onClick={() => {
                        setCategoryFilter(cat);
                        setCategoryOpen(false);
                      }}
                      className={`flex min-h-9 cursor-pointer items-center justify-between rounded-lg px-3 text-sm transition-colors ${
                        isActive
                          ? "bg-royal-navy text-white"
                          : "text-charcoal hover:bg-warm-cream"
                      }`}
                    >
                      <span>{cat === "semua" ? "Semua Kategori" : cat}</span>
                      {selected && <span aria-hidden="true" className="font-semibold">✓</span>}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Custom Dropdown Tipe Transaksi */}
          <div className="relative">
            <button
              type="button"
              aria-haspopup="listbox"
              aria-expanded={typeOpen}
              onClick={() => {
                const options = ["semua", "pemasukan", "pengeluaran"];
                setActiveTypeIndex(Math.max(0, options.indexOf(typeFilter)));
                setTypeOpen((prev) => !prev);
                setCategoryOpen(false);
              }}
              className="flex h-10 w-full items-center justify-between rounded-xl border border-warm-border bg-white pl-3.5 pr-0 text-left text-sm transition-colors hover:border-royal-navy cursor-pointer"
            >
              <span className="text-charcoal">
                {typeFilter === "semua"
                  ? "Semua Tipe"
                  : typeFilter === "pemasukan"
                    ? "Pemasukan"
                    : "Pengeluaran"}
              </span>
              <span aria-hidden="true" className="flex h-10 w-9 shrink-0 items-center justify-center rounded-r-[11px] border-l border-warm-border bg-warm-cream text-royal-navy">
                <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d={typeOpen ? "m5 12.5 5-5 5 5" : "m5 7.5 5 5 5-5"} />
                </svg>
              </span>
            </button>
            {typeOpen && (
              <div
                role="listbox"
                aria-label="Filter tipe transaksi"
                className="absolute inset-x-0 top-full z-30 mt-1.5 space-y-1 rounded-xl border border-warm-border bg-soft-ivory p-1.5 shadow-lg"
              >
                {(
                  [
                    { value: "semua", label: "Semua Tipe" },
                    { value: "pemasukan", label: "Pemasukan" },
                    { value: "pengeluaran", label: "Pengeluaran" },
                  ] as const
                ).map((opt, index) => {
                  const selected = typeFilter === opt.value;
                  const isActive = activeTypeIndex === index;
                  return (
                    <div
                      key={opt.value}
                      role="option"
                      aria-selected={selected}
                      onMouseEnter={() => setActiveTypeIndex(index)}
                      onClick={() => {
                        setTypeFilter(opt.value);
                        setTypeOpen(false);
                      }}
                      className={`flex min-h-9 cursor-pointer items-center justify-between rounded-lg px-3 text-sm transition-colors ${
                        isActive
                          ? "bg-royal-navy text-white"
                          : "text-charcoal hover:bg-warm-cream"
                      }`}
                    >
                      <span>{opt.label}</span>
                      {selected && <span aria-hidden="true" className="font-semibold">✓</span>}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div>
            <label htmlFor="tx-start-date" className="mb-1.5 block text-xs font-medium text-descriptive">
              Dari Tanggal
            </label>
            <input
              id="tx-start-date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="min-h-10 w-full rounded-xl border border-warm-border bg-white px-3.5 text-sm text-charcoal shadow-xs transition-colors hover:border-royal-navy focus:border-royal-navy focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="tx-end-date" className="mb-1.5 block text-xs font-medium text-descriptive">
              Sampai Tanggal
            </label>
            <input
              id="tx-end-date"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="min-h-10 w-full rounded-xl border border-warm-border bg-white px-3.5 text-sm text-charcoal shadow-xs transition-colors hover:border-royal-navy focus:border-royal-navy focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* Search Catatan */}
      <div className="relative">
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-descriptive"
        >
          <circle cx="11" cy="11" r="8" />
          <path d="m21 21-4.3-4.3" />
        </svg>
        <input
          type="search"
          value={noteSearch}
          onChange={(e) => setNoteSearch(e.target.value)}
          placeholder="Cari di catatan..."
          aria-label="Cari di catatan"
          className="min-h-10 w-full rounded-xl border border-warm-border bg-white pl-10 pr-4 text-sm text-charcoal placeholder:text-descriptive focus:border-royal-navy focus:outline-none"
        />
      </div>

      <p className="text-xs text-descriptive">
        Menampilkan {filteredTransactions.length} dari {visibleTransactions.length} transaksi
      </p>

      {/* Tabel Transaksi */}
      <div className="overflow-x-auto rounded-2xl border border-warm-border bg-soft-ivory">
        <table className="w-full min-w-[780px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-warm-border bg-warm-cream/60 text-[11px] font-semibold uppercase tracking-wider text-descriptive">
              <th className="px-4 py-3.5">TANGGAL</th>
              <th className="px-4 py-3.5">TENANT</th>
              <th className="px-4 py-3.5">TIPE</th>
              <th className="px-4 py-3.5">TOTAL</th>
              <th className="px-4 py-3.5">CATATAN</th>
              <th className="px-4 py-3.5 text-right">AKSI</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-warm-border/70">
            {filteredTransactions.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-10 text-center text-sm text-descriptive"
                >
                  Belum ada transaksi yang sesuai dengan filter.
                </td>
              </tr>
            ) : (
              filteredTransactions.map((tx) => {
                const matchedTenant = tenants.find(
                  (t) =>
                    t.picName.toLowerCase() === (tx.officer ?? "").toLowerCase() ||
                    t.name.toLowerCase() === (tx.officer ?? "").toLowerCase() ||
                    tx.description.toLowerCase().includes(t.name.toLowerCase())
                );
                const tenantBusiness = matchedTenant?.name || tx.officer || "Tenant";
                const tenantOwner = matchedTenant?.picName || tx.officer || "-";
                const noteText =
                  tx.type === "pemasukan"
                    ? tx.description || tx.note || "Pesanan masuk"
                    : tx.note || tx.description || "-";

                return (
                <tr
                  key={tx.id}
                  className="transition-colors hover:bg-warm-cream/40"
                >
                  <td className="px-4 py-3.5 text-charcoal">
                    {formatShortDate(tx.occurredAt)}
                  </td>
                  <td className="px-4 py-3.5">
                    <p className="font-medium text-charcoal">
                      {tenantBusiness}
                    </p>
                    <p className="text-xs text-descriptive">{tenantOwner}</p>
                  </td>
                  <td className="px-4 py-3.5">
                    <span
                      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase ${
                        tx.type === "pemasukan"
                          ? "bg-royal-navy/10 text-royal-navy"
                          : "bg-terracotta/10 text-terracotta"
                      }`}
                    >
                      {tx.type === "pemasukan" ? "↗ PEMASUKAN" : "↘ PENGELUARAN"}
                    </span>
                  </td>
                  <td
                    className={`px-4 py-3.5 font-semibold ${
                      tx.type === "pemasukan"
                        ? "text-royal-navy"
                        : "text-terracotta"
                    }`}
                  >
                    {formatIDR(tx.amount)}
                  </td>
                  <td className="px-4 py-3.5 text-descriptive">
                    {noteText}
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => setSelectedTransactionId(tx.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-warm-border bg-white px-3 py-1.5 text-xs font-medium text-charcoal transition-colors hover:bg-warm-cream cursor-pointer"
                    >
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        className="h-3.5 w-3.5"
                      >
                        <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                      <span>Detail</span>
                    </button>
                  </td>
                </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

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
