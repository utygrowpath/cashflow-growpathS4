"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  cancelAdminTransaction,
  useAdminStore,
} from "@/app/(admin)/lib/admin-store";
import {
  calculateSummary,
  formatIDR,
  type Transaction,
} from "@/lib/cashflow";
import { TransactionDetailModal } from "@/app/(admin)/components/TransactionDetailModal";
import { UmkmRecapSection } from "@/app/(admin)/components/UmkmRecapSection";
import { RoleLoadingSkeleton } from "@/app/components/RoleLoadingSkeleton";
import { CLUSTER_OPTIONS } from "@/lib/tenant";

const REGISTER_CATEGORIES = CLUSTER_OPTIONS;

/** Opsi jumlah baris per halaman daftar transaksi. */
const PAGE_SIZE_OPTIONS = [10, 30, 50] as const;

interface FeedbackBanner {
  tone: "info" | "warning";
  title: string;
  detail: string;
}

interface DateRangeSummary {
  rangeKey: string;
  total: number;
  income: number;
  expense: number;
}

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(date);
}

type TransactionsTab = "kwu" | "umkm";

function TransactionsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const activeTab: TransactionsTab =
    searchParams.get("tab") === "umkm" ? "umkm" : "kwu";

  function handleTabChange(nextTab: TransactionsTab) {
    const params = new URLSearchParams(searchParams.toString());
    if (nextTab === "umkm") {
      params.set("tab", "umkm");
    } else {
      params.delete("tab");
    }
    const query = params.toString();
    router.replace(query ? `/transactions?${query}` : "/transactions", {
      scroll: false,
    });
  }

  const { isLoaded, summary: allSummary, metrics, settings } = useAdminStore();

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

  const hideData = settings.previewHideData;
  const dayOneDate = settings.eventDayOneDate;
  const dayTwoDate = settings.eventDayTwoDate;
  const eventRangeStart = dayOneDate <= dayTwoDate ? dayOneDate : dayTwoDate;
  const eventRangeEnd = dayOneDate <= dayTwoDate ? dayTwoDate : dayOneDate;
  const summary = useMemo(
    () => (hideData ? calculateSummary([]) : allSummary),
    [hideData, allSummary]
  );
  // Total baris tanpa filter = tercatat + dibatalkan (kartu "Total Transaksi").
  const allTotal = summary.recordedCount + summary.cancelledCount;

  // Daftar baris datang dari SQL (filter + paginasi di server) — tidak pernah
  // menarik seluruh tabel ke browser, jadi tetap ringan walau datanya puluhan
  // ribu. Halaman berubah lewat tombol di bawah tabel.
  const [page, setPage] = useState(1);
  // Baris per halaman — default 10, bisa 30/50 (paginasi tetap di server).
  const [pageSize, setPageSize] = useState(10);
  const [rows, setRows] = useState<Transaction[]>([]);
  const [filteredTotal, setFilteredTotal] = useState(0);
  const [rowsLoaded, setRowsLoaded] = useState(false);
  const [loadedRequestKey, setLoadedRequestKey] = useState<string | null>(null);
  const [dateRangeSummary, setDateRangeSummary] = useState<DateRangeSummary | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  // Kembali ke halaman 1 setiap kali salah satu filter berubah (render-phase adjustment).
  const [prevFilterKey, setPrevFilterKey] = useState(
    `${tenantSearch}:${categoryFilter}:${typeFilter}:${startDate}:${endDate}:${noteSearch}:${pageSize}`
  );
  const filterKey = `${tenantSearch}:${categoryFilter}:${typeFilter}:${startDate}:${endDate}:${noteSearch}:${pageSize}`;
  if (filterKey !== prevFilterKey) {
    setPrevFilterKey(filterKey);
    setPage(1);
  }

  const displayRows = useMemo(() => (hideData ? [] : rows), [hideData, rows]);
  const displayFilteredTotal = useMemo(() => (hideData ? 0 : filteredTotal), [hideData, filteredTotal]);
  const displayRowsLoaded = useMemo(() => (hideData ? true : rowsLoaded), [hideData, rowsLoaded]);

  const totalPages = Math.max(1, Math.ceil(displayFilteredTotal / pageSize));
  const requestKey = `${filterKey}:${page}:${reloadKey}`;
  const isLoadingRows = !hideData && loadedRequestKey !== requestKey;
  const dateRangeKey = `${startDate}:${endDate}`;
  const hasDateRange = Boolean(startDate || endDate);
  const activeDateRangeSummary = dateRangeSummary?.rangeKey === dateRangeKey ? dateRangeSummary : null;
  const isLoadingDateSummary = hasDateRange && !activeDateRangeSummary && !hideData;
  const displayedTransactionTotal = hideData
    ? 0
    : hasDateRange
      ? activeDateRangeSummary?.total ?? 0
      : allTotal;
  const displayedIncome = hideData
    ? 0
    : hasDateRange
      ? activeDateRangeSummary?.income ?? 0
      : summary.totalIncome;
  const displayedExpense = hideData
    ? 0
    : hasDateRange
      ? activeDateRangeSummary?.expense ?? 0
      : summary.totalExpense;
  const resultDenominator = hasDateRange
    ? activeDateRangeSummary?.total ?? 0
    : allTotal;

  useEffect(() => {
    // Tunggu bootstrap supaya tidak ada request saat halaman masih menampilkan
    // skeleton (dan tidak sama sekali di mode sembunyikan data).
    if (!isLoaded || hideData || activeTab !== "kwu") {
      return;
    }
    let cancelled = false;
    // Debounce 300ms supaya mengetik pencahan tidak membanjiri server.
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams({ page: String(page), limit: String(pageSize) });
      if (typeFilter !== "semua") params.set("type", typeFilter);
      if (categoryFilter !== "semua") params.set("category", categoryFilter);
      if (startDate) params.set("from", startDate);
      if (endDate) params.set("to", endDate);
      if (tenantSearch.trim()) params.set("q", tenantSearch.trim());
      if (noteSearch.trim()) params.set("note", noteSearch.trim());
      fetch(`/api/admin/transactions?${params.toString()}`, {
        cache: "no-store",
        credentials: "same-origin",
      })
        .then(async (response) => {
          if (!response.ok) throw new Error("Gagal memuat transaksi.");
          return (await response.json()) as {
            rows?: Transaction[];
            total?: number;
            dateSummary?: { total?: number; income?: number; expense?: number };
          };
        })
        .then((data) => {
          if (cancelled) return;
          setRows(Array.isArray(data.rows) ? data.rows : []);
          setFilteredTotal(Number(data.total ?? 0));
          setDateRangeSummary({
            rangeKey: dateRangeKey,
            total: Number(data.dateSummary?.total ?? 0),
            income: Number(data.dateSummary?.income ?? 0),
            expense: Number(data.dateSummary?.expense ?? 0),
          });
          setRowsLoaded(true);
          setLoadedRequestKey(requestKey);
        })
        .catch(() => {
          // Tampilkan keadaan kosong daripada daftar usang diam-diam.
          if (!cancelled) {
            setRows([]);
            setFilteredTotal(0);
            setDateRangeSummary({ rangeKey: dateRangeKey, total: 0, income: 0, expense: 0 });
            setRowsLoaded(true);
            setLoadedRequestKey(requestKey);
          }
        });
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    isLoaded,
    activeTab,
    page,
    pageSize,
    reloadKey,
    hideData,
    typeFilter,
    categoryFilter,
    startDate,
    endDate,
    tenantSearch,
    noteSearch,
    requestKey,
    dateRangeKey,
  ]);

  const hasActiveKwuFilter = Boolean(
    tenantSearch.trim() ||
      categoryFilter !== "semua" ||
      typeFilter !== "semua" ||
      startDate ||
      endDate ||
      noteSearch.trim()
  );

  function resetKwuFilters() {
    setTenantSearch("");
    setCategoryFilter("semua");
    setTypeFilter("semua");
    setStartDate("");
    setEndDate("");
    setNoteSearch("");
    setCategoryOpen(false);
    setTypeOpen(false);
  }

  const activeTenantCount = hideData ? 0 : metrics.activeTenantCount;

  const selectedTransaction = useMemo(
    () => displayRows.find((tx) => tx.id === selectedTransactionId) ?? null,
    [displayRows, selectedTransactionId]
  );

  async function handleCancelTransaction(id: string, reason: string) {
    // Baris yang tampil di tabel adalah sumber kebenarannya (daftar kini dari
    // server, bukan seluruh isi store).
    const current = displayRows.find((tx) => tx.id === id) ?? null;
    if (!current || current.status === "dibatalkan") return;

    const target = await cancelAdminTransaction(id, reason);
    if (!target) return;

    setSelectedTransactionId(null);
    setFeedback({
      tone: "warning",
      title: `Transaksi ${target.tenantName} telah dibatalkan`,
      detail: `Nominal ${formatIDR(target.amount)} dikeluarkan dari Saldo Saat Ini. Status transaksi menjadi Dibatalkan.`,
    });
    // Tarik ulang halaman ini; summary di store sudah ikut dimuat ulang.
    setReloadKey((key) => key + 1);
  }

  if (!isLoaded) {
    return <RoleLoadingSkeleton layout="table" label="Data transaksi" />;
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-royal-navy sm:text-2xl">
          Transactions
        </h1>
        <p className="mt-1 text-sm text-descriptive">
          Kelola dan monitor transaksi tenant sistem (KWU) serta rekap manual
          tenant UMKM
        </p>
      </div>

      {/* Tab Navigasi Internal Halaman */}
      <div
        role="tablist"
        aria-label="Jenis transaksi"
        className="grid grid-cols-1 gap-2 border-b border-warm-border pb-3 min-[420px]:grid-cols-2 sm:flex sm:flex-wrap"
      >
        <button
          id="tab-kwu"
          type="button"
          role="tab"
          aria-selected={activeTab === "kwu"}
          aria-controls="panel-kwu"
          onClick={() => handleTabChange("kwu")}
          className={`inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus sm:justify-start sm:px-4 sm:text-sm ${
            activeTab === "kwu"
              ? "border-royal-navy bg-royal-navy text-white active:bg-royal-navy/90"
              : "border-warm-border bg-soft-ivory text-charcoal hover:bg-warm-cream active:bg-warm-cream"
          }`}
        >
          <span>Transaksi Sistem (KWU)</span>
        </button>
        <button
          id="tab-umkm"
          type="button"
          role="tab"
          aria-selected={activeTab === "umkm"}
          aria-controls="panel-umkm"
          onClick={() => handleTabChange("umkm")}
          className={`inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus sm:justify-start sm:px-4 sm:text-sm ${
            activeTab === "umkm"
              ? "border-royal-navy bg-royal-navy text-white active:bg-royal-navy/90"
              : "border-warm-border bg-soft-ivory text-charcoal hover:bg-warm-cream active:bg-warm-cream"
          }`}
        >
          <span>Rekap Manual (UMKM)</span>
        </button>
      </div>

      {activeTab === "umkm" ? (
        <div
          id="panel-umkm"
          role="tabpanel"
          aria-labelledby="tab-umkm"
        >
          <UmkmRecapSection
            dayOneDate={settings.eventDayOneDate}
            dayTwoDate={settings.eventDayTwoDate}
            hideData={hideData}
          />
        </div>
      ) : (
        <div
          id="panel-kwu"
          role="tabpanel"
          aria-labelledby="tab-kwu"
          className="space-y-4 sm:space-y-6"
        >
      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className={`flex flex-col gap-3 rounded-2xl border p-3.5 sm:flex-row sm:items-start sm:justify-between sm:p-4 ${
            feedback.tone === "warning"
              ? "border-terracotta/40 bg-terracotta/8"
              : "border-royal-navy/30 bg-soft-ivory"
          }`}
        >
          <div className="min-w-0 space-y-1">
            <p
              className={`break-words text-sm font-semibold ${
                feedback.tone === "warning"
                  ? "text-terracotta"
                  : "text-royal-navy"
              }`}
            >
              {feedback.title}
            </p>
            <p className="break-words text-sm text-charcoal">{feedback.detail}</p>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-warm-border bg-warm-cream px-4 py-2 text-xs font-medium text-charcoal transition-colors hover:bg-warm-border/50 active:bg-warm-border/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
          >
            Tutup Pesan
          </button>
        </div>
      )}

      {/* 4 Summary Cards (2x2 on tablet/desktop, 1 col on phone) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
        <div className="flex items-center gap-3.5 rounded-2xl border border-warm-border bg-soft-ivory p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-warm-cream text-royal-navy">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className="h-5 w-5">
              <circle cx="12" cy="12" r="9" />
              <path d="M14.8 9.5a2.5 2.5 0 0 0-2.3-1.5h-1a2 2 0 0 0 0 4h1a2 2 0 0 1 0 4h-1a2.5 2.5 0 0 1-2.3-1.5" />
              <path d="M12 6.5v11" />
            </svg>
          </div>
          <div className="min-w-0">
            <p className="text-xs text-descriptive">Total Transaksi</p>
            <p className="mt-0.5 truncate text-lg font-bold tabular-nums text-charcoal">
              {isLoadingDateSummary ? <span aria-label="Memuat total transaksi" className="inline-block h-6 w-12 animate-pulse rounded bg-warm-cream motion-reduce:animate-none" /> : displayedTransactionTotal}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-2xl border border-royal-navy bg-royal-navy p-4 text-white">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
              <path d="M7 17 17 7M7 7h10v10" />
            </svg>
          </div>
          <div className="min-w-0">
            <p className="text-xs text-white/80">Total Pemasukan</p>
            <p className="mt-0.5 truncate text-lg font-bold tabular-nums text-white">
              {isLoadingDateSummary ? <span aria-label="Memuat total pemasukan" className="inline-block h-6 w-32 animate-pulse rounded bg-white/20 motion-reduce:animate-none" /> : formatIDR(displayedIncome)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-2xl border border-terracotta bg-terracotta p-4 text-white">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
              <path d="M7 7 17 17M17 7v10H7" />
            </svg>
          </div>
          <div className="min-w-0">
            <p className="text-xs text-white/80">Total Pengeluaran</p>
            <p className="mt-0.5 truncate text-lg font-bold tabular-nums text-white">
              {isLoadingDateSummary ? <span aria-label="Memuat total pengeluaran" className="inline-block h-6 w-32 animate-pulse rounded bg-white/20 motion-reduce:animate-none" /> : formatIDR(displayedExpense)}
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
          <div className="min-w-0">
            <p className="text-xs text-white/80">Tenant Aktif</p>
            <p className="mt-0.5 truncate text-lg font-bold tabular-nums text-white">
              {activeTenantCount}
            </p>
          </div>
        </div>
      </div>

      {/* Filter Transaksi */}
      <section className="space-y-4 rounded-2xl border border-warm-border bg-soft-ivory p-3.5 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-charcoal">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4 text-descriptive">
              <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
            </svg>
            <h2>Filter Transaksi</h2>
          </div>
          {hasActiveKwuFilter && (
            <button
              type="button"
              onClick={resetKwuFilters}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-warm-border bg-white px-3.5 text-xs font-semibold text-charcoal transition-colors hover:bg-warm-cream active:bg-warm-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
            >
              Reset Filter
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <div className="relative sm:col-span-2 xl:col-span-1">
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
              value={tenantSearch}
              onChange={(e) => setTenantSearch(e.target.value)}
              placeholder="Cari tenant..."
              aria-label="Cari tenant"
              className="min-h-11 w-full rounded-xl border border-warm-border bg-white pl-10 pr-3.5 text-base text-charcoal placeholder:text-descriptive focus:border-royal-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus sm:text-sm"
            />
          </div>

          {/* Custom Dropdown Kategori */}
          <div className="relative">
            <button
              type="button"
              aria-label="Filter kategori tenant"
              aria-haspopup="listbox"
              aria-expanded={categoryOpen}
              onClick={() => {
                const options = ["semua", ...REGISTER_CATEGORIES];
                setActiveCategoryIndex(Math.max(0, options.indexOf(categoryFilter)));
                setCategoryOpen((prev) => !prev);
                setTypeOpen(false);
              }}
              onKeyDown={(event) => {
                const options = ["semua", ...REGISTER_CATEGORIES];
                if (event.key === "Escape") {
                  setCategoryOpen(false);
                } else if (event.key === "ArrowDown") {
                  event.preventDefault();
                  if (!categoryOpen) {
                    setActiveCategoryIndex(Math.max(0, options.indexOf(categoryFilter)));
                    setCategoryOpen(true);
                    setTypeOpen(false);
                  } else {
                    setActiveCategoryIndex((idx) => (idx + 1) % options.length);
                  }
                } else if (event.key === "ArrowUp") {
                  event.preventDefault();
                  if (!categoryOpen) {
                    setActiveCategoryIndex(Math.max(0, options.indexOf(categoryFilter)));
                    setCategoryOpen(true);
                    setTypeOpen(false);
                  } else {
                    setActiveCategoryIndex((idx) => (idx - 1 + options.length) % options.length);
                  }
                } else if (categoryOpen && (event.key === "Enter" || event.key === " ")) {
                  event.preventDefault();
                  setCategoryFilter(options[activeCategoryIndex] ?? "semua");
                  setCategoryOpen(false);
                }
              }}
              className="flex h-11 w-full cursor-pointer items-center justify-between rounded-xl border border-warm-border bg-white pl-3.5 pr-0 text-left text-sm transition-colors hover:border-royal-navy active:bg-warm-cream/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
            >
              <span className="truncate pr-2 text-charcoal">
                {categoryFilter === "semua" ? "Semua Kategori" : categoryFilter}
              </span>
              <span aria-hidden="true" className="flex h-11 w-10 shrink-0 items-center justify-center rounded-r-[11px] border-l border-warm-border bg-warm-cream text-royal-navy">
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
                      className={`flex min-h-11 cursor-pointer items-center justify-between rounded-lg px-3 text-sm transition-colors ${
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
              aria-label="Filter tipe transaksi"
              aria-haspopup="listbox"
              aria-expanded={typeOpen}
              onClick={() => {
                const options = ["semua", "pemasukan", "pengeluaran"];
                setActiveTypeIndex(Math.max(0, options.indexOf(typeFilter)));
                setTypeOpen((prev) => !prev);
                setCategoryOpen(false);
              }}
              onKeyDown={(event) => {
                const options = ["semua", "pemasukan", "pengeluaran"] as const;
                if (event.key === "Escape") {
                  setTypeOpen(false);
                } else if (event.key === "ArrowDown") {
                  event.preventDefault();
                  if (!typeOpen) {
                    setActiveTypeIndex(Math.max(0, options.indexOf(typeFilter)));
                    setTypeOpen(true);
                    setCategoryOpen(false);
                  } else {
                    setActiveCategoryIndex((idx) => (idx + 1) % options.length);
                  }
                } else if (event.key === "ArrowUp") {
                  event.preventDefault();
                  if (!typeOpen) {
                    setActiveTypeIndex(Math.max(0, options.indexOf(typeFilter)));
                    setTypeOpen(true);
                    setCategoryOpen(false);
                  } else {
                    setActiveCategoryIndex((idx) => (idx - 1 + options.length) % options.length);
                  }
                } else if (typeOpen && (event.key === "Enter" || event.key === " ")) {
                  event.preventDefault();
                  setTypeFilter(options[activeCategoryIndex] ?? "semua");
                  setTypeOpen(false);
                }
              }}
              className="flex h-11 w-full cursor-pointer items-center justify-between rounded-xl border border-warm-border bg-white pl-3.5 pr-0 text-left text-sm transition-colors hover:border-royal-navy active:bg-warm-cream/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
            >
              <span className="truncate pr-2 text-charcoal">
                {typeFilter === "semua"
                  ? "Semua Tipe"
                  : typeFilter === "pemasukan"
                    ? "Pemasukan"
                    : "Pengeluaran"}
              </span>
              <span aria-hidden="true" className="flex h-11 w-10 shrink-0 items-center justify-center rounded-r-[11px] border-l border-warm-border bg-warm-cream text-royal-navy">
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
                      className={`flex min-h-11 cursor-pointer items-center justify-between rounded-lg px-3 text-sm transition-colors ${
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

        <div className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-xs font-medium text-descriptive">
              Rentang Tanggal
            </span>
            <div
              role="group"
              aria-label="Filter cepat tanggal transaksi"
              className="grid w-full grid-cols-2 gap-1 rounded-xl border border-warm-border bg-white p-1 sm:inline-flex sm:w-fit"
            >
              {(
                [
                  {
                    key: "all",
                    label: "Semua Tanggal",
                    active: !startDate && !endDate,
                    onSelect: () => {
                      setStartDate("");
                      setEndDate("");
                    },
                  },
                  {
                    key: "event",
                    label: "Hari Acara",
                    active:
                      dayOneDate !== dayTwoDate &&
                      startDate === eventRangeStart &&
                      endDate === eventRangeEnd,
                    onSelect: () => {
                      setStartDate(eventRangeStart);
                      setEndDate(eventRangeEnd);
                    },
                  },
                  {
                    key: "day1",
                    label: "Hari 1",
                    active: startDate === dayOneDate && endDate === dayOneDate,
                    onSelect: () => {
                      setStartDate(dayOneDate);
                      setEndDate(dayOneDate);
                    },
                  },
                  {
                    key: "day2",
                    label: "Hari 2",
                    active: startDate === dayTwoDate && endDate === dayTwoDate,
                    onSelect: () => {
                      setStartDate(dayTwoDate);
                      setEndDate(dayTwoDate);
                    },
                  },
                ] as const
              ).map((preset) => (
                <button
                  key={preset.key}
                  type="button"
                  aria-pressed={preset.active}
                  onClick={preset.onSelect}
                  className={`min-h-11 cursor-pointer rounded-lg px-2.5 text-center text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus sm:px-3 ${
                    preset.active
                      ? "bg-royal-navy text-white active:bg-royal-navy/90"
                      : "text-charcoal hover:bg-warm-cream active:bg-warm-cream"
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="tx-start-date" className="mb-1.5 block text-xs font-medium text-descriptive">
                Dari Tanggal
              </label>
              <input
                id="tx-start-date"
                type="date"
                value={startDate}
                max={endDate || undefined}
                onChange={(e) => setStartDate(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-warm-border bg-white px-3.5 text-base text-charcoal shadow-xs transition-colors hover:border-royal-navy focus:border-royal-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus sm:text-sm"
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
                min={startDate || undefined}
                onChange={(e) => setEndDate(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-warm-border bg-white px-3.5 text-base text-charcoal shadow-xs transition-colors hover:border-royal-navy focus:border-royal-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus sm:text-sm"
              />
            </div>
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
          className="min-h-11 w-full rounded-xl border border-warm-border bg-white pl-10 pr-4 text-base text-charcoal placeholder:text-descriptive focus:border-royal-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus sm:text-sm"
        />
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <p className="text-xs text-descriptive">
            {hasDateRange
              ? `Menampilkan ${displayFilteredTotal} transaksi dari ${resultDenominator} transaksi pada rentang tanggal yang dipilih`
              : `Menampilkan ${displayFilteredTotal} dari ${allTotal} transaksi`}
          </p>
          {isLoadingRows && !hideData && (
            <span role="status" aria-label="Memuat transaksi" className="inline-flex h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-warm-border border-t-royal-navy motion-reduce:animate-none" />
          )}
        </div>
        <div className="flex w-full flex-nowrap items-center justify-between gap-2 sm:w-auto sm:justify-end">
          {totalPages > 1 && (
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={page <= 1}
                aria-label="Sebelumnya"
                className="inline-flex min-h-11 min-w-11 flex-none cursor-pointer items-center justify-center rounded-lg border border-warm-border bg-white text-base font-medium text-charcoal transition-colors hover:bg-warm-cream active:bg-warm-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus disabled:cursor-not-allowed disabled:opacity-50"
              >
                {"<"}
              </button>
              <span className="min-w-9 text-center text-xs tabular-nums text-descriptive">
                {page} / {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                disabled={page >= totalPages}
                aria-label="Berikutnya"
                className="inline-flex min-h-11 min-w-11 flex-none cursor-pointer items-center justify-center rounded-lg border border-warm-border bg-white text-base font-medium text-charcoal transition-colors hover:bg-warm-cream active:bg-warm-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus disabled:cursor-not-allowed disabled:opacity-50"
              >
                {">"}
              </button>
            </div>
          )}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <label htmlFor="tx-page-size" className="whitespace-nowrap text-[11px] text-descriptive sm:text-xs">
              Baris/halaman
            </label>
            <select
              id="tx-page-size"
              value={pageSize}
              onChange={(event) => setPageSize(Number(event.target.value))}
              className="min-h-11 cursor-pointer rounded-lg border border-warm-border bg-white px-2.5 text-xs font-medium text-charcoal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
            >
              {PAGE_SIZE_OPTIONS.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Daftar Transaksi: Kartu di Mobile (< 768px), Tabel di iPad & Desktop (>= 768px) */}
      <div aria-busy={isLoadingRows && !hideData}>
        {isLoadingRows && !hideData && (
          <p role="status" className="sr-only">
            Memuat transaksi sesuai filter.
          </p>
        )}

        {/* Mobile Card Layout (< 768px) */}
        <div className="space-y-3 md:hidden">
          {isLoadingRows && !hideData ? (
            Array.from({ length: 4 }, (_, index) => (
              <div
                key={`tx-mobile-loading-${index}`}
                aria-hidden="true"
                className="animate-pulse space-y-3 rounded-2xl border border-warm-border bg-soft-ivory p-4 motion-reduce:animate-none"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="h-6 w-28 rounded-full bg-warm-cream" />
                  <div className="h-5 w-24 rounded bg-warm-cream" />
                </div>
                <div className="space-y-1.5">
                  <div className="h-4 w-44 rounded bg-warm-cream" />
                  <div className="h-3 w-32 rounded bg-warm-cream" />
                </div>
                <div className="h-10 rounded-xl bg-warm-cream" />
                <div className="h-11 rounded-xl bg-warm-cream" />
              </div>
            ))
          ) : displayRows.length === 0 ? (
            displayRowsLoaded ? (
              <div className="rounded-2xl border border-warm-border bg-soft-ivory px-5 py-10 text-center text-sm text-descriptive">
                Belum ada transaksi yang sesuai dengan filter.
              </div>
            ) : null
          ) : (
            displayRows.map((tx) => {
              const tenantBusiness = tx.tenantName || "-";
              const tenantOwner = tx.tenantOwner || "-";
              const noteText =
                tx.type === "pemasukan"
                  ? tx.description || tx.note || "Pesanan masuk"
                  : tx.note || tx.description || "-";

              return (
                <article
                  key={tx.id}
                  className="space-y-3 rounded-2xl border border-warm-border bg-soft-ivory p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase ${
                        tx.type === "pemasukan"
                          ? "bg-royal-navy/10 text-royal-navy"
                          : "bg-terracotta/10 text-terracotta"
                      }`}
                    >
                      {tx.type === "pemasukan" ? "↗ PEMASUKAN" : "↘ PENGELUARAN"}
                    </span>
                    <span
                      className={`text-base font-bold tabular-nums ${
                        tx.type === "pemasukan"
                          ? "text-royal-navy"
                          : "text-terracotta"
                      }`}
                    >
                      {formatIDR(tx.amount)}
                    </span>
                  </div>

                  <div className="min-w-0">
                    <h3 className="break-words text-sm font-semibold text-charcoal">
                      {tenantBusiness}
                    </h3>
                    <p className="break-words text-xs text-descriptive">
                      {tenantOwner}
                    </p>
                  </div>

                  <dl className="grid grid-cols-2 gap-2 rounded-xl border border-warm-border bg-white p-3 text-xs">
                    <div>
                      <dt className="text-descriptive">Tanggal</dt>
                      <dd className="mt-0.5 font-medium tabular-nums text-charcoal">
                        {formatShortDate(tx.occurredAt)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-descriptive">Kategori</dt>
                      <dd className="mt-0.5 break-words font-medium text-charcoal">
                        {tx.category || "-"}
                      </dd>
                    </div>
                    <div className="col-span-2 border-t border-warm-border/60 pt-2">
                      <dt className="text-descriptive">Catatan</dt>
                      <dd className="mt-0.5 break-words text-charcoal">
                        {noteText}
                      </dd>
                    </div>
                  </dl>

                  <button
                    type="button"
                    onClick={() => setSelectedTransactionId(tx.id)}
                    className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-warm-border bg-white px-4 py-2 text-xs font-semibold text-charcoal transition-colors hover:bg-warm-cream active:bg-warm-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
                  >
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      className="h-4 w-4"
                    >
                      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                    <span>Lihat Detail</span>
                  </button>
                </article>
              );
            })
          )}
        </div>

        {/* Tablet (iPad) & Desktop Table (>= 768px) */}
        <div className="hidden overflow-x-auto rounded-2xl border border-warm-border bg-soft-ivory md:block">
          <table className="w-full min-w-[780px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-warm-border bg-warm-cream/60 text-[11px] font-semibold uppercase tracking-wider text-descriptive">
                <th className="px-3.5 py-3.5 lg:px-4">TANGGAL</th>
                <th className="px-3.5 py-3.5 lg:px-4">TENANT</th>
                <th className="px-3.5 py-3.5 lg:px-4">KATEGORI TENANT</th>
                <th className="px-3.5 py-3.5 lg:px-4">TIPE</th>
                <th className="px-3.5 py-3.5 lg:px-4">TOTAL</th>
                <th className="px-3.5 py-3.5 lg:px-4">CATATAN</th>
                <th className="px-3.5 py-3.5 text-right lg:px-4">AKSI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-warm-border/70">
              {isLoadingRows && !hideData ? (
                Array.from({ length: 5 }, (_, index) => (
                  <tr key={`transaction-loading-${index}`} aria-hidden="true" className="animate-pulse motion-reduce:animate-none">
                    <td className="px-3.5 py-3.5 lg:px-4"><div className="h-4 w-24 rounded bg-warm-cream" /></td>
                    <td className="px-3.5 py-3.5 lg:px-4"><div className="h-4 w-32 rounded bg-warm-cream" /><div className="mt-2 h-3 w-20 rounded bg-warm-cream" /></td>
                    <td className="px-3.5 py-3.5 lg:px-4"><div className="h-4 w-28 rounded bg-warm-cream" /></td>
                    <td className="px-3.5 py-3.5 lg:px-4"><div className="h-6 w-24 rounded-full bg-warm-cream" /></td>
                    <td className="px-3.5 py-3.5 lg:px-4"><div className="h-4 w-24 rounded bg-warm-cream" /></td>
                    <td className="px-3.5 py-3.5 lg:px-4"><div className="h-4 w-36 rounded bg-warm-cream" /></td>
                    <td className="px-3.5 py-3.5 lg:px-4"><div className="ml-auto h-11 w-20 rounded-xl bg-warm-cream" /></td>
                  </tr>
                ))
              ) : displayRows.length === 0 ? (
                displayRowsLoaded ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-4 py-10 text-center text-sm text-descriptive"
                    >
                      Belum ada transaksi yang sesuai dengan filter.
                    </td>
                  </tr>
                ) : null
              ) : (
                displayRows.map((tx) => {
                  const tenantBusiness = tx.tenantName || "-";
                  const tenantOwner = tx.tenantOwner || "-";
                  const noteText =
                    tx.type === "pemasukan"
                      ? tx.description || tx.note || "Pesanan masuk"
                      : tx.note || tx.description || "-";

                  return (
                  <tr
                    key={tx.id}
                    className="transition-colors hover:bg-warm-cream/40"
                  >
                    <td className="whitespace-nowrap px-3.5 py-3.5 tabular-nums text-charcoal lg:px-4">
                      {formatShortDate(tx.occurredAt)}
                    </td>
                    <td className="px-3.5 py-3.5 lg:px-4">
                      <p className="font-medium text-charcoal">
                        {tenantBusiness}
                      </p>
                      <p className="text-xs text-descriptive">{tenantOwner}</p>
                    </td>
                    <td className="px-3.5 py-3.5 text-descriptive lg:px-4">
                      {tx.category || "-"}
                    </td>
                    <td className="px-3.5 py-3.5 lg:px-4">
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
                      className={`whitespace-nowrap px-3.5 py-3.5 font-semibold tabular-nums lg:px-4 ${
                        tx.type === "pemasukan"
                          ? "text-royal-navy"
                          : "text-terracotta"
                      }`}
                    >
                      {formatIDR(tx.amount)}
                    </td>
                    <td className="max-w-xs break-words px-3.5 py-3.5 text-descriptive lg:px-4">
                      {noteText}
                    </td>
                    <td className="px-3.5 py-3.5 text-right lg:px-4">
                      <button
                        type="button"
                        onClick={() => setSelectedTransactionId(tx.id)}
                        className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-warm-border bg-white px-3.5 py-2 text-xs font-medium text-charcoal transition-colors hover:bg-warm-cream active:bg-warm-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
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
      )}
    </div>
  );
}

export default function TransactionsPage() {
  return (
    <Suspense fallback={<RoleLoadingSkeleton layout="table" label="Data transaksi" />}>
      <TransactionsPageContent />
    </Suspense>
  );
}
