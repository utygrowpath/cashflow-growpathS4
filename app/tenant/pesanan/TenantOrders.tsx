"use client";

import Image from "next/image";
import Link from "next/link";
import type { FormEvent } from "react";
import { RoleLoadingSkeleton } from "@/app/components/RoleLoadingSkeleton";
import { useEffect, useRef, useState } from "react";
import { formatIDR } from "@/lib/cashflow";
import { showModalWithContainerFocus } from "@/lib/dialog-focus";
import {
  acceptTenantOrder,
  rejectTenantOrder,
  STORAGE_ERROR_COPY,
  takeOrderToOpen,
  useTenantPreview,
  type TenantOrder,
} from "@/lib/tenant-preview";
import { TenantFeedbackDialog, type TenantFeedback } from "@/app/tenant/components/TenantFeedbackDialog";

type OrderFilter = "semua" | TenantOrder["status"];

const FILTERS: { value: OrderFilter; label: string }[] = [
  { value: "semua", label: "Semua" },
  { value: "menunggu", label: "Menunggu" },
  { value: "berhasil", label: "Berhasil" },
  { value: "ditolak", label: "Ditolak" },
];

/** Opsi jumlah baris per halaman daftar pesanan. */
const PAGE_SIZE_OPTIONS = [10, 30, 50] as const;

function formatOrderDate(value?: string) {
  if (!value) return "Waktu tidak tersedia";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Waktu tidak tersedia";
  return `${new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(date)} WIB`;
}

function statusLabel(status: TenantOrder["status"]) {
  if (status === "menunggu") return "Menunggu verifikasi";
  if (status === "berhasil") return "Diterima & tercatat";
  return "Ditolak";
}

function statusStyle(status: TenantOrder["status"]) {
  if (status === "menunggu") return "border-amber-700/30 bg-amber-50 text-amber-900";
  if (status === "berhasil") return "border-royal-navy/25 bg-royal-navy/10 text-royal-navy";
  return "border-terracotta/30 bg-terracotta/10 text-terracotta";
}

export function TenantOrders() {
  const { data: tenantData, isLoaded: tenantLoaded, storageError: tenantError } = useTenantPreview();
  const [orders, setOrders] = useState<TenantOrder[]>([]);
  const [counts, setCounts] = useState({ semua: 0, menunggu: 0, berhasil: 0, ditolak: 0 });
  const [isLoaded, setIsLoaded] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const [filter, setFilter] = useState<OrderFilter>("semua");
  const [feedback, setFeedback] = useState<TenantFeedback | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<TenantOrder | null>(null);
  const [rejectingOrder, setRejectingOrder] = useState<TenantOrder | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  // Paginasi di server: limit + offset diteruskan ke API, default 10 baris
  // (pilihan 10/30/50) — filter status juga dihitung server supaya halaman
  // berisi tepat baris yang cocok dengan tab yang dipilih.
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [loadedRequestKey, setLoadedRequestKey] = useState<string | null>(null);
  const requestKey = `${filter}:${page}:${pageSize}:${refreshKey}`;
  const isLoadingPage = loadedRequestKey !== requestKey;
  const outcomeInFlight = useRef(false);
  const detailDialogRef = useRef<HTMLDialogElement>(null);
  const rejectDialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    async function fetchOrders() {
      try {
        const params = new URLSearchParams({
          limit: String(pageSize),
          offset: String((page - 1) * pageSize),
        });
        if (filter !== "semua") params.set("status", filter);
        const response = await fetch(`/api/tenant/orders?${params.toString()}`, {
          cache: "no-store",
          credentials: "same-origin",
        });
        if (!response.ok) throw new Error("Gagal memuat pesanan.");
        const body = (await response.json()) as {
          orders?: TenantOrder[];
          counts?: Record<string, number>;
          total?: number;
        };

        const rows = Array.isArray(body.orders) ? body.orders : [];
        const nextCounts = {
          semua: body.counts?.semua ?? rows.length,
          menunggu: body.counts?.menunggu ?? 0,
          berhasil: body.counts?.berhasil ?? 0,
          ditolak: body.counts?.ditolak ?? 0,
        };
        setOrders(rows);
        setCounts(nextCounts);
        setLoadedRequestKey(requestKey);
        // Baris terakhir di halaman bisa hilang (pesanan diterima/ditolak) —
        // jepit halaman ke rentang yang masih ada, bukan menampilkan kosong.
        const totalCount = filter === "semua" ? nextCounts.semua : nextCounts[filter];
        const maxPage = Math.max(1, Math.ceil(totalCount / pageSize));
        if (page > maxPage) setPage(maxPage);
        setIsLoaded(true);
        setStorageError(false);
      } catch {
        setStorageError(true);
        setLoadedRequestKey(requestKey);
        setIsLoaded(true);
      }
    }

    void fetchOrders();
    const timer = setInterval(() => void fetchOrders(), 10000);
    return () => clearInterval(timer);
  }, [refreshKey, page, pageSize, filter, requestKey]);

  useEffect(() => {
    const dialog = detailDialogRef.current;
    if (!dialog) return;
    if (selectedOrder && !dialog.open) showModalWithContainerFocus(dialog);
    if (!selectedOrder && dialog.open) dialog.close();
  }, [selectedOrder]);

  useEffect(() => {
    function selectOrder(orderId: string) {
      const order = orders.find((item) => item.id === orderId);
      if (order) setSelectedOrder(order);
    }

    function openOrderFromRequest() {
      const orderId = takeOrderToOpen();
      if (!orderId || !orders.some((order) => order.id === orderId)) return;
      selectOrder(orderId);
    }

    function openOrderFromEvent(event: Event) {
      const orderId = (event as CustomEvent<string>).detail;
      if (typeof orderId === "string") selectOrder(orderId);
    }

    if (isLoaded) {
      openOrderFromRequest();
      window.addEventListener("tenant:open-order", openOrderFromEvent);
    }
    return () => {
      window.removeEventListener("tenant:open-order", openOrderFromEvent);
    };
  }, [isLoaded, orders]);

  useEffect(() => {
    const dialog = rejectDialogRef.current;
    if (!dialog) return;
    if (rejectingOrder && !dialog.open) showModalWithContainerFocus(dialog);
    if (!rejectingOrder && dialog.open) dialog.close();
  }, [rejectingOrder]);

  // Kembali ke halaman 1 setiap kali tab filter/ukuran halaman berubah
  // (render-phase adjustment, sama seperti halaman Transaksi admin).
  const listKey = `${filter}:${pageSize}`;
  const [prevListKey, setPrevListKey] = useState(listKey);
  if (listKey !== prevListKey) {
    setPrevListKey(listKey);
    setPage(1);
  }

  // Baris yang tampil sudah difilter & dipaginasi server.
  const totalCount = filter === "semua" ? counts.semua : counts[filter];
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  async function runOutcome(
    order: TenantOrder,
    outcome: { status: "berhasil" } | { status: "ditolak"; rejectionReason: string },
    showProgressDialog = true,
  ) {
    if (outcomeInFlight.current) return;
    outcomeInFlight.current = true;
    if (showProgressDialog) {
      setFeedback({
        tone: "progress",
        title: outcome.status === "berhasil" ? "Mengonfirmasi pesanan…" : "Menyimpan penolakan…",
        message: outcome.status === "berhasil"
          ? "Pesanan sedang dikonfirmasi dan pemasukan sedang dicatat ke cashflow."
          : "Alasan penolakan sedang disimpan.",
      });
    }

    try {
      if (outcome.status === "berhasil") await acceptTenantOrder(order.id);
      else await rejectTenantOrder(order.id, outcome.rejectionReason);
      
      // Trigger refresh data lokal & global (summary)
      setRefreshKey((k) => k + 1);
    } catch (saveError) {
      setFeedback({
        tone: "error",
        title: "Perubahan belum tersimpan",
        message: saveError instanceof Error ? saveError.message : "Coba lagi.",
      });
      outcomeInFlight.current = false;
      return;
    }
    setFeedback({
      tone: "success",
      title: outcome.status === "berhasil" ? "Pesanan diterima" : "Pesanan ditolak",
      message: outcome.status === "berhasil"
        ? "Pesanan diterima dan pemasukan sudah dicatat ke cashflow."
        : "Pesanan ditolak dan alasannya tersimpan.",
    });
    outcomeInFlight.current = false;
  }

  function confirmSuccess(order: TenantOrder) {
    setFeedback({
      tone: "warning",
      title: `Terima pesanan ${order.orderNumber} & catat pemasukan?`,
      message: "Pastikan pembayaran sudah diterima. Tindakan ini akan menyelesaikan pesanan dan mencatat totalnya sebagai pemasukan di cashflow.",
      confirmLabel: "Terima pesanan & catat pemasukan",
      onConfirm: () => {
        setSelectedOrder(null);
        void runOutcome(order, { status: "berhasil" });
      },
    });
  }

  function openRejectForm(order: TenantOrder) {
    setRejectionReason("");
    setFormError("");
    setSelectedOrder(null);
    setRejectingOrder(order);
  }

  async function rejectOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reason = rejectionReason.trim();
    if (reason.length < 3) {
      setFormError("Alasan penolakan minimal 3 karakter.");
      return;
    }
    if (!rejectingOrder) return;
    setSaving(true);
    await runOutcome(rejectingOrder, { status: "ditolak", rejectionReason: reason }, false);
    setSaving(false);
    setRejectingOrder(null);
    setRejectionReason("");
  }

  if (!isLoaded || !tenantLoaded) {
    return (
      <div className="min-h-dvh bg-warm-cream text-charcoal lg:pl-64">
        <main className="mx-auto w-full max-w-7xl p-4 sm:p-6 lg:px-8 lg:py-6">
          <RoleLoadingSkeleton layout="table" label="Data pesanan" />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-warm-cream text-charcoal lg:pl-64">
      <a href="#orders-main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-royal-navy focus:px-4 focus:py-3 focus:text-sm focus:font-semibold focus:text-white">
        Langsung ke pesanan
      </a>
      <header className="border-b border-warm-border bg-soft-ivory">
        <div className="mx-auto flex min-h-[68px] max-w-7xl items-center justify-between gap-3 px-4 sm:px-5 lg:justify-end lg:px-8">
          <Link href="/tenant" aria-label="Growpath, beranda penjual" className="flex min-h-11 items-center gap-3 rounded-lg lg:hidden">
            <Image src="/logo/growpaths4.png" alt="Logo UTY Growpath" width={40} height={40} priority className="h-10 w-10 object-contain" />
            <span>
              <span className="block text-sm font-semibold leading-5 text-royal-navy">Growpath</span>
              <span className="block text-xs leading-4 text-descriptive">Cashflow Penjual</span>
            </span>
          </Link>
        </div>
      </header>

      <main id="orders-main" className="mx-auto w-full max-w-7xl space-y-5 px-4 pb-[calc(11rem+env(safe-area-inset-bottom))] pt-4 sm:px-5 sm:pt-6 md:px-6 lg:px-8 lg:pb-28">
        {(storageError || tenantError) && <p role="alert" className="rounded-xl border border-terracotta/40 bg-soft-ivory px-4 py-3 text-sm text-terracotta">{STORAGE_ERROR_COPY}</p>}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 id="orders-title" className="text-2xl font-semibold tracking-tight text-royal-navy">Pesanan</h1>
        </div>

        <section aria-labelledby="order-list-title" className="space-y-4">
          <h2 id="order-list-title" className="sr-only">Daftar pesanan</h2>

          <div role="group" aria-label="Filter status pesanan" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {FILTERS.map((item) => (
              <button key={item.value} type="button" aria-pressed={filter === item.value} onClick={() => setFilter(item.value)} className={`min-h-11 rounded-xl border px-3 text-sm font-medium transition-colors ${filter === item.value ? "border-royal-navy bg-royal-navy text-white" : "border-warm-border bg-soft-ivory text-descriptive hover:border-royal-navy hover:text-royal-navy"}`}>
                {item.label} <span className="tabular-nums">({counts[item.value as keyof typeof counts]})</span>
              </button>
            ))}
          </div>

          {counts.semua > 0 && (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <p className="text-xs text-descriptive">
                  Menampilkan {orders.length} dari {totalCount} pesanan
                </p>
                {isLoadingPage && (
                  <span role="status" aria-label="Memuat pesanan" className="inline-flex h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-warm-border border-t-royal-navy motion-reduce:animate-none" />
                )}
              </div>
              <div className="flex w-full flex-nowrap items-center justify-between gap-2 sm:w-auto sm:justify-end">
                {totalPages > 1 && (
                  <div className="flex items-center gap-1.5 sm:gap-2">
                    <button
                      type="button"
                      onClick={() => setPage((current) => Math.max(1, current - 1))}
                      disabled={page === 1}
                      aria-label="Sebelumnya"
                      className="inline-flex min-h-11 min-w-11 flex-none items-center justify-center rounded-lg border border-warm-border bg-white text-base font-medium text-charcoal transition-colors hover:bg-warm-cream disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {"<"}
                    </button>
                    <span className="min-w-9 text-center text-xs tabular-nums text-descriptive">
                      {page} / {totalPages}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                      disabled={page === totalPages}
                      aria-label="Berikutnya"
                      className="inline-flex min-h-11 min-w-11 flex-none items-center justify-center rounded-lg border border-warm-border bg-white text-base font-medium text-charcoal transition-colors hover:bg-warm-cream disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {">"}
                    </button>
                  </div>
                )}
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <label htmlFor="order-page-size" className="whitespace-nowrap text-[11px] text-descriptive sm:text-xs">
                    Baris/halaman
                  </label>
                  <select
                    id="order-page-size"
                    value={pageSize}
                    onChange={(event) => setPageSize(Number(event.target.value))}
                    className="min-h-11 cursor-pointer rounded-lg border border-warm-border bg-white px-2 text-xs text-charcoal"
                  >
                    {PAGE_SIZE_OPTIONS.map((size) => (
                      <option key={size} value={size}>{size}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {orders.length === 0 ? (
            <div className="rounded-2xl border border-warm-border bg-soft-ivory px-5 py-8 text-center">
              <h3 className="text-sm font-semibold text-royal-navy">{counts.semua === 0 ? "Belum ada pesanan" : `Tidak ada pesanan ${filter}`}</h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-descriptive">{counts.semua === 0 ? tenantData.summary.activeProducts === 0 ? "Tambahkan menu dan pesanan pembeli akan muncul di sini." : "Pesanan pembeli akan muncul di sini untuk diperiksa." : "Coba pilih status lain untuk melihat pesanan."}</p>
              {counts.semua === 0 && tenantData.summary.activeProducts === 0 && <Link href="/tenant/produk" className="mt-4 inline-flex min-h-11 items-center justify-center rounded-xl bg-terracotta px-4 text-sm font-semibold text-white hover:bg-terracotta-hover">Tambah menu</Link>}
              {counts.semua > 0 && filter !== "semua" && <button type="button" onClick={() => setFilter("semua")} className="mt-4 min-h-11 rounded-xl border border-warm-border px-4 text-sm font-semibold text-royal-navy hover:bg-warm-cream">Tampilkan semua pesanan</button>}
            </div>
          ) : (
            <ul className="space-y-3">
              {orders.map((order) => (
                <li key={order.id}>
                  <article id={`order-${order.id}`} aria-labelledby={`order-${order.id}-title`} className="rounded-2xl border border-warm-border bg-soft-ivory p-4 sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 id={`order-${order.id}-title`} className="break-words text-base font-semibold text-royal-navy">Pesanan #{order.orderNumber}</h3>
                        <p className="mt-1 text-xs text-descriptive">{formatOrderDate(order.createdAt)}</p>
                      </div>
                      <span className={`inline-flex min-h-8 items-center rounded-lg border px-2.5 text-xs font-semibold ${statusStyle(order.status)}`}>{statusLabel(order.status)}</span>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-warm-border pt-3">
                      <p className="text-sm font-semibold tabular-nums text-royal-navy">{formatIDR(order.total)}</p>
                      <button type="button" onClick={() => setSelectedOrder(order)} className="min-h-11 rounded-xl border border-warm-border px-4 text-sm font-semibold text-royal-navy hover:bg-warm-cream">Lihat rincian</button>
                    </div>
                  </article>
                </li>
              ))}
            </ul>
          )}

        </section>
      </main>

      <dialog ref={detailDialogRef} aria-labelledby="order-detail-title" onClose={() => setSelectedOrder(null)} onClick={(event) => { if (event.target === event.currentTarget) setSelectedOrder(null); }} className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-warm-border bg-soft-ivory p-0 text-charcoal shadow-xl backdrop:bg-charcoal/55">
        {selectedOrder && (
          <section className="p-5 sm:p-6">
            <div className="relative pr-12">
              <h2 id="order-detail-title" className="break-words text-lg font-semibold text-royal-navy">Pesanan #{selectedOrder.orderNumber}</h2>
              <p className="mt-1 text-xs text-descriptive">{formatOrderDate(selectedOrder.createdAt)}</p>
              <span className={`mt-3 inline-flex min-h-8 items-center rounded-lg border px-2.5 text-xs font-semibold ${statusStyle(selectedOrder.status)}`}>{statusLabel(selectedOrder.status)}</span>
              <button type="button" onClick={() => setSelectedOrder(null)} aria-label="Tutup rincian pesanan" className="absolute right-0 top-0 inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-warm-border text-lg text-descriptive hover:bg-warm-cream">
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="h-5 w-5"><path d="m6 6 12 12M18 6 6 18" /></svg>
              </button>
            </div>
            <div className="mt-5 border-t border-warm-border pt-4">
              <h3 className="text-sm font-semibold text-charcoal">Item pesanan</h3>
              {selectedOrder.items.length > 0 ? (
                <ul className="mt-3 space-y-3">
                  {selectedOrder.items.map((item, index) => (
                    <li key={`${item.productId ?? item.name}-${index}`} className="flex min-w-0 justify-between gap-3 text-sm">
                      <span className="min-w-0 break-words">{item.quantity} × {item.name}</span>
                      <span className="shrink-0 text-right tabular-nums text-descriptive">{formatIDR(item.quantity * item.unitPrice)}</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="mt-2 text-sm text-descriptive">Rincian item tidak tersedia.</p>}
            </div>
            <dl className="mt-4 space-y-3 border-t border-warm-border pt-4 text-sm">
              <div className="flex justify-between gap-3"><dt className="text-descriptive">Total</dt><dd className="text-right font-semibold tabular-nums text-royal-navy">{formatIDR(selectedOrder.total)}</dd></div>
              {selectedOrder.validatedAt && <div className="flex justify-between gap-3"><dt className="text-descriptive">Diproses</dt><dd className="text-right">{formatOrderDate(selectedOrder.validatedAt)}</dd></div>}
            </dl>
            {selectedOrder.status === "ditolak" && <p className="mt-4 break-words rounded-xl bg-warm-cream p-3 text-sm leading-5">Alasan: {selectedOrder.rejectionReason || "Tidak ada alasan tersimpan."}</p>}
            {selectedOrder.status === "berhasil" && <p className="mt-4 rounded-xl bg-warm-cream p-3 text-sm leading-5">Pemasukan sudah dicatat di cashflow.</p>}
            {selectedOrder.status === "menunggu" ? (
              <div className="mt-5 grid gap-2 sm:grid-cols-2">
                <button type="button" onClick={() => confirmSuccess(selectedOrder)} className="min-h-11 rounded-xl bg-royal-navy px-4 text-sm font-semibold text-white hover:bg-royal-navy-hover">Terima pesanan &amp; catat pemasukan</button>
                <button type="button" onClick={() => openRejectForm(selectedOrder)} className="min-h-11 rounded-xl border border-terracotta/50 px-4 text-sm font-semibold text-terracotta hover:bg-terracotta/10">Tolak pesanan</button>
              </div>
            ) : (
              <button type="button" onClick={() => setSelectedOrder(null)} className="mt-5 min-h-11 w-full rounded-xl border border-warm-border px-4 text-sm font-semibold text-royal-navy hover:bg-warm-cream">Tutup rincian</button>
            )}
          </section>
        )}
      </dialog>

      <dialog ref={rejectDialogRef} aria-labelledby="reject-order-title" aria-describedby="reject-order-help" onClose={() => setRejectingOrder(null)} onClick={(event) => { if (event.target === event.currentTarget) setRejectingOrder(null); }} className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-warm-border bg-soft-ivory p-0 text-charcoal shadow-xl backdrop:bg-charcoal/55">
        {rejectingOrder && (
          <form onSubmit={rejectOrder} className="space-y-4 p-5 sm:p-6">
            <div>
              <h2 id="reject-order-title" className="text-lg font-semibold text-terracotta">Tolak #{rejectingOrder.orderNumber}</h2>
              <p id="reject-order-help" className="mt-2 text-sm leading-6 text-descriptive">Pesanan yang ditolak tidak akan dicatat sebagai pemasukan. Tuliskan alasan agar keputusan ini jelas.</p>
            </div>
            <div>
              <label htmlFor="rejection-reason" className="block text-sm font-medium text-charcoal">Alasan penolakan</label>
              <textarea id="rejection-reason" value={rejectionReason} onChange={(event) => { setRejectionReason(event.target.value); setFormError(""); }} rows={4} maxLength={240} required minLength={3} aria-invalid={Boolean(formError)} aria-describedby={formError ? "rejection-error" : undefined} className="mt-2 w-full resize-y rounded-xl border border-warm-border bg-white px-3 py-2.5 text-sm text-charcoal placeholder:text-descriptive" placeholder="Contoh: menu tidak tersedia" />
              {formError && <p id="rejection-error" role="alert" className="mt-2 text-sm text-terracotta">{formError}</p>}
            </div>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" onClick={() => setRejectingOrder(null)} className="min-h-11 rounded-xl border border-warm-border px-4 text-sm font-medium text-charcoal hover:bg-warm-cream">Batal</button>
              <button type="submit" disabled={saving} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-terracotta px-4 text-sm font-semibold text-white hover:bg-terracotta-hover disabled:cursor-not-allowed disabled:opacity-70">
                {saving && <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white motion-reduce:animate-none" />}
                {saving ? "Menyimpan…" : "Konfirmasi penolakan"}
              </button>
            </div>
          </form>
        )}
      </dialog>

      <TenantFeedbackDialog feedback={feedback} onClose={() => setFeedback(null)} />
    </div>
  );
}
