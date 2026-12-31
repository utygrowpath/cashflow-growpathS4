"use client";

import { useEffect, useState } from "react";
import { formatIDR } from "@/lib/cashflow";
import { formatEventDate } from "@/lib/event-time";
import {
  type EventDay,
  type SaveUmkmRecapInput,
  type UmkmRecap,
  type UmkmRecapSummary,
} from "@/lib/umkm-recap";
import { UmkmRecapFormModal } from "@/app/(admin)/components/UmkmRecapFormModal";

interface UmkmRecapSectionProps {
  dayOneDate: string;
  dayTwoDate: string;
  hideData: boolean;
}

interface FeedbackBanner {
  tone: "info" | "warning";
  title: string;
  detail?: string;
}

const PAGE_SIZE_OPTIONS = [10, 30, 50] as const;

const EMPTY_SUMMARY: UmkmRecapSummary = {
  count: 0,
  totalIncome: 0,
  totalExpense: 0,
  netBalance: 0,
};
const EMPTY_SUMMARIES: Record<string, UmkmRecapSummary> = {
  all: EMPTY_SUMMARY,
  "1": EMPTY_SUMMARY,
  "2": EMPTY_SUMMARY,
};

export function UmkmRecapSection({
  dayOneDate,
  dayTwoDate,
  hideData,
}: UmkmRecapSectionProps) {
  // Daftar & ringkasan datang dari /api/admin/umkm-recaps (filter hari,
  // pencarian, dan paginasi dihitung server — kartu menerima angka siap pakai).
  const [recaps, setRecaps] = useState<UmkmRecap[]>([]);
  const [filteredTotal, setFilteredTotal] = useState(0);
  const [summaries, setSummaries] = useState<Record<string, UmkmRecapSummary>>(EMPTY_SUMMARIES);
  const [error, setError] = useState(false);
  const [loadedRequestKey, setLoadedRequestKey] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [dayFilter, setDayFilter] = useState<"all" | EventDay>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [feedback, setFeedback] = useState<FeedbackBanner | null>(null);

  // Kembali ke halaman 1 setiap kali filter atau ukuran halaman berubah.
  const filterKey = `${dayFilter}:${searchQuery}:${pageSize}`;
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey);
  if (filterKey !== prevFilterKey) {
    setPrevFilterKey(filterKey);
    setPage(1);
  }

  const [formState, setFormState] = useState<
    | { open: false }
    | { open: true; mode: "create" }
    | { open: true; mode: "edit"; recap: UmkmRecap }
  >({ open: false });

  const [deleteTarget, setDeleteTarget] = useState<UmkmRecap | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (!deleteTarget) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !isDeleting) {
        setDeleteTarget(null);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [deleteTarget, isDeleting]);

  // Kunci permintaan supaya tabel menampilkan skeleton saat halaman atau
  // filter berganti (pola sama dengan tab Transaksi Sistem KWU).
  const requestKey = `${filterKey}:${page}:${reloadKey}`;

  useEffect(() => {
    if (hideData) return;
    let cancelled = false;
    // Debounce 300ms supaya mengetik pencarian tidak membanjiri server.
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams({
        day: String(dayFilter),
        page: String(page),
        limit: String(pageSize),
      });
      if (searchQuery.trim()) params.set("q", searchQuery.trim());
      fetch(`/api/admin/umkm-recaps?${params.toString()}`, {
        cache: "no-store",
        credentials: "same-origin",
      })
        .then(async (response) => {
          if (!response.ok) throw new Error("Gagal memuat rekap UMKM.");
          return (await response.json()) as {
            recaps?: UmkmRecap[];
            total?: number;
            summaries?: Record<string, UmkmRecapSummary>;
          };
        })
        .then((data) => {
          if (cancelled) return;
          setRecaps(Array.isArray(data.recaps) ? data.recaps : []);
          setFilteredTotal(Number(data.total ?? 0));
          setSummaries(data.summaries ?? EMPTY_SUMMARIES);
          setError(false);
          setLoadedRequestKey(requestKey);
        })
        .catch(() => {
          // Tampilkan panel gagal-muat, bukan daftar usang diam-diam.
          if (cancelled) return;
          setRecaps([]);
          setFilteredTotal(0);
          setError(true);
          setLoadedRequestKey(requestKey);
        });
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [hideData, dayFilter, page, pageSize, searchQuery, reloadKey, requestKey]);

  const effectiveLoading = !hideData && loadedRequestKey !== requestKey;
  const effectiveError = !hideData && error;
  const hasLoadedOnce = loadedRequestKey !== null;
  // Baris halaman yang sedang tampil. "Ada data sama sekali" diambil dari
  // ringkasan total supaya pesan "belum ada" vs "filter tidak cocok" tetap
  // tepat walau daftar kini hanya memuat satu halaman.
  const baseRecaps = hideData ? [] : recaps;
  const hasAnyRecaps = summaries.all.count > 0;
  const summary = hideData ? EMPTY_SUMMARY : summaries[String(dayFilter)] ?? EMPTY_SUMMARY;
  const totalPages = Math.max(1, Math.ceil((hideData ? 0 : filteredTotal) / pageSize));
  const currentPage = Math.min(page, totalPages);

  const hasActiveFilter = dayFilter !== "all" || Boolean(searchQuery.trim());
  const defaultFormDay: EventDay = dayFilter === 2 ? 2 : 1;

  function formatDayLabel(day: EventDay): string {
    return `Hari ${day} (${formatEventDate(day === 1 ? dayOneDate : dayTwoDate)})`;
  }

  async function handleSaveRecap(input: SaveUmkmRecapInput) {
    if (!formState.open) return;

    const editing = formState.mode === "edit";
    const response = await fetch(
      editing ? `/api/admin/umkm-recaps/${formState.recap.id}` : "/api/admin/umkm-recaps",
      {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(input),
      },
    );
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      throw new Error(body?.error ?? "Gagal menyimpan rekap. Coba lagi.");
    }

    setFormState({ open: false });
    setReloadKey((key) => key + 1);
    if (editing) {
      setFeedback({
        tone: "info",
        title: `Rekap ${input.tenantName} diperbarui`,
        detail: `Hari ${input.eventDay} · Pemasukan ${formatIDR(input.income)} · Pengeluaran ${formatIDR(input.expense)} · Bersih ${formatIDR(input.income - input.expense)}.`,
      });
      return;
    }
    setFeedback({
      tone: "info",
      title: `Rekap ${input.tenantName} berhasil disimpan`,
    });
  }

  async function handleConfirmDelete() {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);
    const response = await fetch(`/api/admin/umkm-recaps/${deleteTarget.id}`, {
      method: "DELETE",
      credentials: "same-origin",
    });
    setIsDeleting(false);
    if (response.ok) {
      setFeedback({
        tone: "warning",
        title: `Rekap ${deleteTarget.tenantName} dihapus`,
      });
      setReloadKey((key) => key + 1);
    } else {
      setFeedback({
        tone: "warning",
        title: "Rekap gagal dihapus. Coba lagi.",
      });
    }
    setDeleteTarget(null);
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Feedback Banner */}
      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className={`flex flex-col gap-3 rounded-2xl border p-3.5 sm:flex-row sm:justify-between sm:p-4 ${
            feedback.detail ? "sm:items-start" : "sm:items-center"
          } ${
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
            {feedback.detail && (
              <p className="break-words text-sm text-charcoal">{feedback.detail}</p>
            )}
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

      {/* 3 Summary Cards Khusus Rekap UMKM (1 col mobile -> 2 col iPad -> 3 col desktop lebar) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
        <div className="flex items-center gap-3.5 rounded-2xl border border-royal-navy bg-royal-navy p-4 text-white">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="h-5 w-5"
            >
              <path d="M7 17 17 7M7 7h10v10" />
            </svg>
          </div>
          <div className="min-w-0">
            <p className="text-xs text-white/80">Total Pemasukan UMKM</p>
            <p className="mt-0.5 truncate text-lg font-bold tabular-nums text-white">
              {effectiveLoading ? (
                <span
                  aria-label="Memuat pemasukan UMKM"
                  className="inline-block h-6 w-28 animate-pulse rounded bg-white/20 motion-reduce:animate-none"
                />
              ) : (
                formatIDR(summary.totalIncome)
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-2xl border border-terracotta bg-terracotta p-4 text-white">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="h-5 w-5"
            >
              <path d="M7 7 17 17M17 7v10H7" />
            </svg>
          </div>
          <div className="min-w-0">
            <p className="text-xs text-white/80">Total Pengeluaran UMKM</p>
            <p className="mt-0.5 truncate text-lg font-bold tabular-nums text-white">
              {effectiveLoading ? (
                <span
                  aria-label="Memuat pengeluaran UMKM"
                  className="inline-block h-6 w-28 animate-pulse rounded bg-white/20 motion-reduce:animate-none"
                />
              ) : (
                formatIDR(summary.totalExpense)
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-2xl border border-charcoal bg-charcoal p-4 text-white sm:col-span-2 xl:col-span-1">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              className="h-5 w-5"
            >
              <path d="M20 12V8H6a2 2 0 0 1-2-2c0-1.1.9-2 2-2h12v4" />
              <path d="M4 6v12c0 1.1.9 2 2 2h14v-4" />
              <path d="M18 12a2 2 0 0 0 0 4h4v-4Z" />
            </svg>
          </div>
          <div className="min-w-0">
            <p className="text-xs text-white/80">Pendapatan Bersih UMKM</p>
            <p className="mt-0.5 truncate text-lg font-bold tabular-nums text-white">
              {effectiveLoading ? (
                <span
                  aria-label="Memuat bersih UMKM"
                  className="inline-block h-6 w-28 animate-pulse rounded bg-white/20 motion-reduce:animate-none"
                />
              ) : (
                formatIDR(summary.netBalance)
              )}
            </p>
          </div>
        </div>
      </div>

      {/* Toolbar: Filter Hari, Cari Nama Tenant, Tombol Input */}
      <section className="flex flex-col gap-3 rounded-2xl border border-warm-border bg-soft-ivory p-3.5 sm:p-4 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between xl:justify-start">
          <div
            role="group"
            aria-label="Filter hari event"
            className="grid w-full grid-cols-3 gap-1 rounded-xl border border-warm-border bg-white p-1 sm:inline-flex sm:w-fit"
          >
            {(
              [
                { value: "all" as const, label: "Semua Hari" },
                { value: 1 as const, label: "Hari 1" },
                { value: 2 as const, label: "Hari 2" },
              ] as const
            ).map((option) => {
              const selected = dayFilter === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setDayFilter(option.value)}
                  className={`min-h-11 cursor-pointer rounded-lg px-2.5 text-center text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus sm:px-3.5 ${
                    selected
                      ? "bg-royal-navy text-white active:bg-royal-navy/90"
                      : "text-charcoal hover:bg-warm-cream active:bg-warm-cream"
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setFormState({ open: true, mode: "create" })}
            className="inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-royal-navy px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-royal-navy/90 active:bg-royal-navy/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus xl:hidden"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              className="h-4 w-4"
            >
              <path d="M12 5v14M5 12h14" />
            </svg>
            <span>Input Rekap</span>
          </button>
        </div>

        <div className="flex flex-col gap-3 xl:flex-1 xl:flex-row xl:items-center xl:justify-end">
          <div className="relative min-w-0 w-full xl:max-w-xs">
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
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Cari nama tenant..."
              aria-label="Cari nama tenant UMKM"
              className="min-h-11 w-full rounded-xl border border-warm-border bg-white pl-10 pr-3.5 text-base text-charcoal placeholder:text-descriptive focus:border-royal-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus sm:text-sm"
            />
          </div>

          <button
            type="button"
            onClick={() => setFormState({ open: true, mode: "create" })}
            className="hidden min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-royal-navy px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-royal-navy/90 active:bg-royal-navy/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus xl:inline-flex"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              className="h-4 w-4"
            >
              <path d="M12 5v14M5 12h14" />
            </svg>
            <span>Input Rekap</span>
          </button>
        </div>
      </section>

      {/* Info Count & Pagination (pola sama dengan tab Transaksi Sistem KWU) */}
      {hasLoadedOnce && !effectiveError && !hideData && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-descriptive">
            {filteredTotal > 0
              ? `Menampilkan ${recaps.length} dari ${filteredTotal} rekap manual UMKM`
              : "Menampilkan 0 rekap manual UMKM"}
          </p>
          <div className="flex w-full flex-nowrap items-center justify-between gap-2 sm:w-auto sm:justify-end">
            {totalPages > 1 && (
              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  disabled={currentPage <= 1}
                  aria-label="Sebelumnya"
                  className="inline-flex min-h-11 min-w-11 flex-none cursor-pointer items-center justify-center rounded-lg border border-warm-border bg-white text-base font-medium text-charcoal transition-colors hover:bg-warm-cream active:bg-warm-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {"<"}
                </button>
                <span className="min-w-9 text-center text-xs tabular-nums text-descriptive">
                  {currentPage} / {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setPage((current) => Math.min(totalPages, current + 1))
                  }
                  disabled={currentPage >= totalPages}
                  aria-label="Berikutnya"
                  className="inline-flex min-h-11 min-w-11 flex-none cursor-pointer items-center justify-center rounded-lg border border-warm-border bg-white text-base font-medium text-charcoal transition-colors hover:bg-warm-cream active:bg-warm-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {">"}
                </button>
              </div>
            )}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <label
                htmlFor="umkm-page-size"
                className="whitespace-nowrap text-[11px] text-descriptive sm:text-xs"
              >
                Baris/halaman
              </label>
              <select
                id="umkm-page-size"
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
      )}

      {/* Main Content Area: Error / HideData / Loading / Empty / Table */}
      {effectiveError ? (
        <div
          role="alert"
          className="flex flex-col items-center justify-center rounded-2xl border border-terracotta/35 bg-soft-ivory px-6 py-12 text-center"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-terracotta/12 text-terracotta">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="h-6 w-6"
            >
              <circle cx="12" cy="12" r="9" />
              <path d="M12 8v4M12 16h.01" />
            </svg>
          </div>
          <h3 className="mt-4 text-base font-semibold text-charcoal">
            Gagal memuat data rekap UMKM
          </h3>
          <p className="mt-1 max-w-md text-sm text-descriptive">
            Terjadi gangguan saat mengambil data dari server. Silakan coba muat
            ulang beberapa saat lagi.
          </p>
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            className="mt-5 inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl bg-royal-navy px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-royal-navy/90 active:bg-royal-navy/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
          >
            Coba Lagi
          </button>
        </div>
      ) : hideData ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-warm-border bg-soft-ivory px-6 py-12 text-center">
          <h3 className="text-base font-semibold text-royal-navy">
            Data rekap disembunyikan dalam mode pratinjau
          </h3>
          <p className="mt-1 max-w-md text-sm text-descriptive">
            Nonaktifkan opsi sembunyikan data di menu Pengaturan untuk melihat
            daftar rekap manual UMKM.
          </p>
        </div>
      ) : (
        <div aria-busy={effectiveLoading}>
          {effectiveLoading && (
            <p role="status" className="sr-only">
              Memuat daftar rekap manual UMKM.
            </p>
          )}

          {/* Mobile Card Layout (< 768px) */}
          <div className="space-y-3 md:hidden">
            {effectiveLoading ? (
              Array.from({ length: 3 }, (_, index) => (
                <div
                  key={`umkm-mobile-loading-${index}`}
                  aria-hidden="true"
                  className="animate-pulse space-y-3 rounded-2xl border border-warm-border bg-soft-ivory p-4 motion-reduce:animate-none"
                >
                  <div className="h-6 w-36 rounded-full bg-warm-cream" />
                  <div className="h-5 w-48 rounded bg-warm-cream" />
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    <div className="h-12 rounded-xl bg-warm-cream" />
                    <div className="h-12 rounded-xl bg-warm-cream" />
                    <div className="h-12 rounded-xl bg-warm-cream" />
                  </div>
                  <div className="flex gap-2.5 pt-1">
                    <div className="h-11 flex-1 rounded-xl bg-warm-cream" />
                    <div className="h-11 flex-1 rounded-xl bg-warm-cream" />
                  </div>
                </div>
              ))
            ) : recaps.length === 0 ? (
              <div className="rounded-2xl border border-warm-border bg-soft-ivory px-5 py-10 text-center">
                <div className="mx-auto flex max-w-md flex-col items-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-warm-cream text-royal-navy">
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      className="h-6 w-6"
                    >
                      <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" />
                      <rect x="9" y="3" width="6" height="4" rx="1" />
                      <path d="M9 12h6M9 16h4" />
                    </svg>
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-charcoal">
                    {!hasAnyRecaps
                      ? "Belum ada rekap manual UMKM"
                      : "Tidak ada rekap yang cocok dengan filter"}
                  </h3>
                  <p className="mt-1 text-sm text-descriptive">
                    {!hasAnyRecaps
                      ? "Masukkan total pemasukan dan pengeluaran harian tenant UMKM dari catatan PJ lapangan."
                      : "Coba ubah pilihan hari event atau kata kunci pencarian nama tenant."}
                  </p>
                  <div className="mt-5 flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row">
                    {hasAnyRecaps && hasActiveFilter && (
                      <button
                        type="button"
                        onClick={() => {
                          setDayFilter("all");
                          setSearchQuery("");
                        }}
                        className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-warm-border bg-white px-4 py-2 text-xs font-semibold text-charcoal hover:bg-warm-cream active:bg-warm-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
                      >
                        Reset Filter
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setFormState({ open: true, mode: "create" })
                      }
                      className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-royal-navy px-4 py-2 text-xs font-semibold text-white hover:bg-royal-navy/90 active:bg-royal-navy/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
                    >
                      <span>+ Input Rekap</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              recaps.map((recap) => {
                const net = recap.income - recap.expense;
                return (
                  <article
                    key={recap.id}
                    className="space-y-3 rounded-2xl border border-warm-border bg-soft-ivory p-4"
                  >
                    <div className="space-y-1.5">
                      <span className="inline-flex items-center rounded-full bg-warm-cream px-2.5 py-1 text-xs font-semibold text-royal-navy">
                        {formatDayLabel(recap.eventDay)}
                      </span>
                      <h3 className="break-words text-base font-semibold text-charcoal">
                        {recap.tenantName}
                      </h3>
                    </div>

                    <dl className="grid grid-cols-1 gap-2 rounded-xl border border-warm-border bg-white p-3 text-xs min-[400px]:grid-cols-3">
                      <div className="flex items-center justify-between min-[400px]:block">
                        <dt className="text-descriptive">Pemasukan</dt>
                        <dd className="font-semibold tabular-nums text-royal-navy min-[400px]:mt-0.5">
                          {formatIDR(recap.income)}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between border-t border-warm-border/60 pt-1.5 min-[400px]:block min-[400px]:border-t-0 min-[400px]:pt-0">
                        <dt className="text-descriptive">Pengeluaran</dt>
                        <dd className="font-semibold tabular-nums text-terracotta min-[400px]:mt-0.5">
                          {formatIDR(recap.expense)}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between border-t border-warm-border/60 pt-1.5 min-[400px]:block min-[400px]:border-t-0 min-[400px]:pt-0">
                        <dt className="text-descriptive">Bersih</dt>
                        <dd
                          className={`font-semibold tabular-nums min-[400px]:mt-0.5 ${
                            net < 0 ? "text-terracotta" : "text-charcoal"
                          }`}
                        >
                          {formatIDR(net)}
                        </dd>
                      </div>
                    </dl>

                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          setFormState({
                            open: true,
                            mode: "edit",
                            recap,
                          })
                        }
                        className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-warm-border bg-white px-3 text-xs font-semibold text-charcoal transition-colors hover:bg-warm-cream active:bg-warm-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(recap)}
                        className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-terracotta/35 bg-white px-3 text-xs font-semibold text-terracotta transition-colors hover:bg-terracotta/10 active:bg-terracotta/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
                      >
                        Hapus
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </div>

          {/* Tablet (iPad) & Desktop Table (>= 768px) */}
          <div className="hidden overflow-x-auto rounded-2xl border border-warm-border bg-soft-ivory md:block">
            <table className="w-full min-w-[660px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-warm-border bg-warm-cream/60 text-[11px] font-semibold uppercase tracking-wider text-descriptive">
                  <th className="px-3.5 py-3.5 lg:px-4">HARI</th>
                  <th className="px-3.5 py-3.5 lg:px-4">NAMA TENANT</th>
                  <th className="px-3.5 py-3.5 lg:px-4">PEMASUKAN</th>
                  <th className="px-3.5 py-3.5 lg:px-4">PENGELUARAN</th>
                  <th className="px-3.5 py-3.5 lg:px-4">BERSIH</th>
                  <th className="px-3.5 py-3.5 text-right lg:px-4">AKSI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-warm-border/70">
                {effectiveLoading ? (
                  Array.from({ length: 4 }, (_, index) => (
                    <tr
                      key={`umkm-loading-${index}`}
                      aria-hidden="true"
                      className="animate-pulse motion-reduce:animate-none"
                    >
                      <td className="px-3.5 py-3.5 lg:px-4">
                        <div className="h-6 w-28 rounded-full bg-warm-cream" />
                      </td>
                      <td className="px-3.5 py-3.5 lg:px-4">
                        <div className="h-4 w-40 rounded bg-warm-cream" />
                      </td>
                      <td className="px-3.5 py-3.5 lg:px-4">
                        <div className="h-4 w-24 rounded bg-warm-cream" />
                      </td>
                      <td className="px-3.5 py-3.5 lg:px-4">
                        <div className="h-4 w-24 rounded bg-warm-cream" />
                      </td>
                      <td className="px-3.5 py-3.5 lg:px-4">
                        <div className="h-4 w-24 rounded bg-warm-cream" />
                      </td>
                      <td className="px-3.5 py-3.5 lg:px-4">
                        <div className="ml-auto flex justify-end gap-2">
                          <div className="h-11 w-16 rounded-lg bg-warm-cream" />
                          <div className="h-11 w-16 rounded-lg bg-warm-cream" />
                        </div>
                      </td>
                    </tr>
                  ))
                ) : recaps.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center">
                      <div className="mx-auto flex max-w-md flex-col items-center">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-warm-cream text-royal-navy">
                          <svg
                            aria-hidden="true"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            className="h-6 w-6"
                          >
                            <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" />
                            <rect x="9" y="3" width="6" height="4" rx="1" />
                            <path d="M9 12h6M9 16h4" />
                          </svg>
                        </div>
                        <h3 className="mt-4 text-base font-semibold text-charcoal">
                          {!hasAnyRecaps
                            ? "Belum ada rekap manual UMKM"
                            : "Tidak ada rekap yang cocok dengan filter"}
                        </h3>
                        <p className="mt-1 text-sm text-descriptive">
                          {!hasAnyRecaps
                            ? "Masukkan total pemasukan dan pengeluaran harian tenant UMKM dari catatan PJ lapangan."
                            : "Coba ubah pilihan hari event atau kata kunci pencarian nama tenant."}
                        </p>
                        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                          {hasAnyRecaps && hasActiveFilter && (
                            <button
                              type="button"
                              onClick={() => {
                                setDayFilter("all");
                                setSearchQuery("");
                              }}
                              className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-warm-border bg-white px-4 py-2 text-xs font-semibold text-charcoal hover:bg-warm-cream active:bg-warm-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
                            >
                              Reset Filter
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setFormState({ open: true, mode: "create" })
                            }
                            className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-royal-navy px-4 py-2 text-xs font-semibold text-white hover:bg-royal-navy/90 active:bg-royal-navy/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
                          >
                            <span>+ Input Rekap</span>
                          </button>
                        </div>
                      </div>
                    </td>
                  </tr>
                ) : (
                  recaps.map((recap) => {
                    const net = recap.income - recap.expense;
                    return (
                      <tr
                        key={recap.id}
                        className="transition-colors hover:bg-warm-cream/40"
                      >
                        <td className="px-3.5 py-3.5 lg:px-4">
                          <span className="inline-flex items-center whitespace-nowrap rounded-full bg-warm-cream px-2.5 py-1 text-xs font-semibold text-royal-navy">
                            {formatDayLabel(recap.eventDay)}
                          </span>
                        </td>
                        <td className="px-3.5 py-3.5 font-medium text-charcoal lg:px-4">
                          {recap.tenantName}
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-3.5 font-semibold tabular-nums text-royal-navy lg:px-4">
                          {formatIDR(recap.income)}
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-3.5 font-semibold tabular-nums text-terracotta lg:px-4">
                          {formatIDR(recap.expense)}
                        </td>
                        <td
                          className={`whitespace-nowrap px-3.5 py-3.5 font-semibold tabular-nums lg:px-4 ${
                            net < 0 ? "text-terracotta" : "text-charcoal"
                          }`}
                        >
                          {formatIDR(net)}
                        </td>
                        <td className="px-3.5 py-3.5 text-right lg:px-4">
                          <div className="inline-flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setFormState({
                                  open: true,
                                  mode: "edit",
                                  recap,
                                })
                              }
                              className="inline-flex min-h-11 cursor-pointer items-center rounded-xl border border-warm-border bg-white px-3.5 text-xs font-medium text-charcoal transition-colors hover:bg-warm-cream active:bg-warm-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(recap)}
                              className="inline-flex min-h-11 cursor-pointer items-center rounded-xl border border-terracotta/35 bg-white px-3.5 text-xs font-medium text-terracotta transition-colors hover:bg-terracotta/10 active:bg-terracotta/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
                            >
                              Hapus
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Tambah / Edit — existingRecaps kini hanya berisi halaman aktif
          (daftar dari server), jadi peringatan duplikat bersifat best-effort. */}
      {formState.open && (
        <UmkmRecapFormModal
          mode={formState.mode}
          initialRecap={formState.mode === "edit" ? formState.recap : null}
          defaultEventDay={defaultFormDay}
          dayOneDate={dayOneDate}
          dayTwoDate={dayTwoDate}
          existingRecaps={baseRecaps}
          onClose={() => setFormState({ open: false })}
          onSubmit={handleSaveRecap}
        />
      )}

      {/* Modal Konfirmasi Hapus */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="umkm-delete-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/45 p-4"
          onClick={(event) => {
            if (event.target === event.currentTarget && !isDeleting) {
              setDeleteTarget(null);
            }
          }}
        >
          <div className="w-full max-w-md rounded-2xl border border-warm-border bg-soft-ivory p-6 shadow-lg">
            <h2
              id="umkm-delete-title"
              className="text-lg font-semibold text-charcoal"
            >
              Hapus rekap manual ini?
            </h2>
            <p className="mt-2 text-sm text-descriptive">
              Data akan dihapus dari akumulasi Dashboard.
            </p>  
            <div className="mt-5 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={isDeleting}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-warm-border bg-white px-4 text-sm font-medium text-charcoal hover:bg-warm-cream active:bg-warm-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus disabled:cursor-not-allowed disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-terracotta px-4 text-sm font-semibold text-white hover:bg-terracotta/90 active:bg-terracotta/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus disabled:cursor-not-allowed disabled:opacity-65"
              >
                {isDeleting ? "Menghapus..." : "Ya, Hapus"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
