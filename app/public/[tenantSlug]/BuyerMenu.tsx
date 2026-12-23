"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { formatIDR } from "@/lib/cashflow";
import { showModalWithContainerFocus } from "@/lib/dialog-focus";
import { formatTenantNumber } from "@/lib/tenant";
import { placePublicOrder, type TenantProduct } from "@/lib/tenant-preview";
import { RoleLoadingSkeleton } from "@/app/components/RoleLoadingSkeleton";
import { TenantFeedbackDialog, type TenantFeedback } from "@/app/tenant/components/TenantFeedbackDialog";

interface MenuPayload {
  tenantName: string;
  tenantNumber: number | null;
  products: TenantProduct[];
}

function CartIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 4h2l2.2 11.1a2 2 0 0 0 2 1.6h7.9a2 2 0 0 0 1.9-1.4L21 9H6" />
      <circle cx="10" cy="20" r="1" />
      <circle cx="18" cy="20" r="1" />
    </svg>
  );
}

export function BuyerMenu({ tenantSlug }: { tenantSlug: string }) {
  const [menu, setMenu] = useState<MenuPayload | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [unavailableMessage, setUnavailableMessage] = useState("");
  const [cart, setCart] = useState<Record<string, number>>({});
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<TenantFeedback | null>(null);
  const [placedOrder, setPlacedOrder] = useState<{ orderNumber: string; total: number } | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [successOpen, setSuccessOpen] = useState(false);
  const cartDialogRef = useRef<HTMLDialogElement>(null);
  const successDialogRef = useRef<HTMLDialogElement>(null);

  const loadMenu = useCallback(async () => {
    try {
      const response = await fetch(`/api/public/${encodeURIComponent(tenantSlug)}`, { cache: "no-store" });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: unknown } | null;
        setMenu(null);
        setUnavailableMessage(
          typeof body?.error === "string"
            ? body.error
            : "Menu tenant tidak ditemukan.",
        );
        setLoadError(false);
        return;
      }
      setMenu((await response.json()) as MenuPayload);
      setUnavailableMessage("");
      setLoadError(false);
    } catch {
      setLoadError(true);
    } finally {
      setIsLoaded(true);
    }
  }, [tenantSlug]);

  useEffect(() => {
    // Ditunda satu tick: memuat data di awal adalah kerja asinkron, bukan
    // perubahan state sinkron di dalam efek.
    const timer = window.setTimeout(() => void loadMenu(), 0);
    return () => window.clearTimeout(timer);
  }, [loadMenu]);

  useEffect(() => {
    const dialog = cartDialogRef.current;
    if (!dialog) return;
    if (cartOpen && !dialog.open) showModalWithContainerFocus(dialog);
    if (!cartOpen && dialog.open) dialog.close();
  }, [cartOpen]);

  useEffect(() => {
    const dialog = successDialogRef.current;
    if (!dialog) return;
    if (successOpen && !dialog.open) showModalWithContainerFocus(dialog);
    if (!successOpen && dialog.open) dialog.close();
  }, [successOpen]);

  const products = useMemo(
    () => (menu ? menu.products.filter((product) => product.active && product.stock > 0) : []),
    [menu],
  );
  const cartItems = useMemo(
    () => products.flatMap((product) => {
      const quantity = cart[product.id] ?? 0;
      return quantity > 0 ? [{ product, quantity }] : [];
    }),
    [cart, products],
  );
  const itemCount = cartItems.length;
  const total = cartItems.reduce((sum, item) => sum + item.product.price * item.quantity, 0);

  function changeQuantity(productId: string, change: number) {
    const product = products.find((item) => item.id === productId);
    if (!product) return;

    setCart((current) => {
      const nextQuantity = (current[productId] ?? 0) + change;
      if (nextQuantity < 1) {
        const next = { ...current };
        delete next[productId];
        return next;
      }
      return { ...current, [productId]: Math.min(nextQuantity, product.stock) };
    });
    setSubmitError("");
    setPlacedOrder(null);
  }

  async function submitOrder() {
    if (cartItems.length === 0) {
      setSubmitError("Pilih menu terlebih dahulu sebelum mengirim pesanan.");
      return;
    }
    if (submitting) return;

    for (const { product, quantity } of cartItems) {
      const currentProduct = menu?.products.find((item) => item.id === product.id);
      if (!currentProduct || !currentProduct.active || quantity > currentProduct.stock) {
        setSubmitError(`${product.name} sudah tidak tersedia dalam jumlah tersebut. Periksa kembali keranjang Anda.`);
        void loadMenu();
        return;
      }
    }

    setSubmitting(true);
    setFeedback({
      tone: "progress",
      title: "Mengirim pesanan…",
      message: "Pesanan sedang dikirim ke tenant. Mohon tunggu sebentar.",
    });
    try {
      const created = await placePublicOrder(
        tenantSlug,
        cartItems.map(({ product, quantity }) => ({ productId: product.id, quantity })),
      );
      setPlacedOrder(created);
      setCart({});
      setSubmitError("");
      setCartOpen(false);
      setFeedback(null);
      setSuccessOpen(true);
      // Stok sudah berkurang di server — segarkan daftar menu.
      void loadMenu();
    } catch (error) {
      setFeedback(null);
      setSubmitError(error instanceof Error ? error.message : "Pesanan gagal dikirim. Coba lagi.");
      void loadMenu();
    } finally {
      setSubmitting(false);
    }
  }

  if (isLoaded && !menu) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-xl items-center px-5 py-12">
        <section className="w-full rounded-2xl border border-warm-border bg-soft-ivory p-6 text-center sm:p-8">
          <h1 className="text-xl font-semibold text-royal-navy">{loadError ? "Menu gagal dimuat" : "Menu belum tersedia"}</h1>
          <p className="mt-2 text-sm leading-6 text-descriptive">
            {loadError
              ? "Tidak dapat terhubung ke server. Periksa koneksi Anda lalu coba lagi."
              : unavailableMessage || "QR code ini belum terhubung dengan menu tenant yang tersedia."}
          </p>
          {loadError && (
            <button type="button" onClick={() => { setIsLoaded(false); void loadMenu(); }} className="mt-5 min-h-12 w-full rounded-xl bg-royal-navy px-4 py-2 text-sm font-semibold text-white hover:bg-royal-navy-hover">
              Coba lagi
            </button>
          )}
        </section>
      </main>
    );
  }

  return (
    <div className="min-h-dvh bg-warm-cream text-charcoal">
      <header className="border-b border-warm-border bg-soft-ivory">
        <div className="mx-auto flex min-h-16 max-w-6xl items-center px-4 sm:px-6 lg:px-8">
          <Image src="/logo/growpaths4.png" alt="Growpath" width={180} height={58} priority className="h-10 w-auto object-contain" />
          <span className="ml-3 h-7 w-px bg-warm-border" aria-hidden="true" />
          <p className="ml-3 text-sm font-medium text-royal-navy">Menu tenant</p>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 pb-40 pt-5 sm:px-6 sm:pt-8 lg:px-8">

        {loadError && menu && (
          <p role="alert" className="mb-5 rounded-xl border border-terracotta/40 bg-soft-ivory px-4 py-3 text-sm text-terracotta">
            Gagal memuat ulang menu dari server. Data di bawah mungkin sudah usang.
          </p>
        )}

        <div className="relative mb-7 overflow-hidden rounded-2xl border border-warm-border bg-soft-ivory px-5 py-6 sm:px-7 sm:py-8">
          <div className="relative z-[1] max-w-xl">
            <h1 className="mt-1 text-3xl font-semibold tracking-tight text-royal-navy sm:text-4xl">{menu?.tenantName ?? ""}</h1>
            {menu && <p className="mt-2 text-sm text-descriptive">{formatTenantNumber(menu.tenantNumber)}</p>}
          </div>
          <Image src="/motif/motif3.png" alt="" aria-hidden="true" width={150} height={150} className="pointer-events-none absolute -right-2 -top-5 h-32 w-32 object-contain opacity-20 sm:right-5 sm:top-1 sm:h-36 sm:w-36" />
        </div>

        {!isLoaded && (
          <RoleLoadingSkeleton layout="menu" label="Menu tenant" />
        )}

        {isLoaded && submitError && <p role="alert" className="mb-5 rounded-xl border border-terracotta/40 bg-soft-ivory px-4 py-3 text-sm text-terracotta">{submitError}</p>}

        {isLoaded && products.length === 0 ? (
          <section className="rounded-2xl border border-warm-border bg-soft-ivory px-5 py-10 text-center sm:py-12">
            <span aria-hidden="true" className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-terracotta/10 text-terracotta">
              <svg viewBox="0 0 24 24" fill="none" className="h-6 w-6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 11h16l-1 8H5l-1-8Z" />
                <path d="M3 11c0-3 1.8-5 4-5s3 2 5 2 3-2 5-2 4 2 4 5" />
              </svg>
            </span>
            <h2 className="mt-4 text-base font-semibold text-royal-navy">{(menu?.products.length ?? 0) === 0 ? "Menu belum tersedia" : "Menu sedang tidak tersedia"}</h2>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-descriptive">{(menu?.products.length ?? 0) === 0 ? "Tenant belum menambahkan menu. Silakan kembali lagi nanti." : "Belum ada produk aktif dengan stok yang tersedia."}</p>
          </section>
        ) : isLoaded ? (
          <section aria-labelledby="menu-title">
            <div className="mb-3 flex items-end justify-between gap-3">
              <div>
                <h2 id="menu-title" className="text-xl font-semibold text-royal-navy">Pilih menu</h2>
                <p className="mt-1 text-sm text-descriptive">Cek pesanan sebelum dikirim.</p>
              </div>
              <span className="hidden rounded-lg bg-terracotta/10 px-3 py-2 text-xs font-semibold text-terracotta sm:inline-block">{products.length} menu tersedia</span>
            </div>
            <ul className="space-y-3">
              {products.map((product) => {
                const quantity = cart[product.id] ?? 0;
                return (
                  <li key={product.id}>
                    <article className="flex min-w-0 flex-col gap-3 rounded-2xl border border-warm-border bg-soft-ivory p-4 transition-colors hover:border-terracotta/50 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                      <div className="min-w-0">
                        <h3 className="break-words text-lg font-semibold text-royal-navy">{product.name}</h3>
                        {product.description && <p className="mt-1 text-sm leading-5 text-descriptive">{product.description}</p>}
                        <p className="mt-2 font-semibold tabular-nums text-royal-navy">{formatIDR(product.price)}</p>
                      </div>
                      {quantity === 0 ? (
                        <button type="button" onClick={() => changeQuantity(product.id, 1)} className="min-h-11 w-full shrink-0 rounded-xl border border-royal-navy px-4 text-sm font-semibold text-royal-navy hover:bg-royal-navy/5 sm:w-auto">Tambah</button>
                      ) : (
                        <div className="flex min-h-11 w-full items-center justify-between gap-2 sm:w-auto sm:justify-end">
                          <button type="button" onClick={() => changeQuantity(product.id, -quantity)} className="min-h-11 rounded-xl border border-terracotta/50 bg-warm-cream px-3 text-sm font-medium text-terracotta hover:bg-terracotta/10">Batalkan</button>
                          <div className="flex items-center gap-2">
                            <button type="button" onClick={() => changeQuantity(product.id, -1)} aria-label={`Kurangi ${product.name}`} className="min-h-11 min-w-11 rounded-xl border border-warm-border bg-warm-cream text-lg font-medium text-charcoal hover:border-royal-navy">−</button>
                            <span aria-live="polite" className="min-w-8 text-center text-sm font-semibold tabular-nums">{quantity}</span>
                            <button type="button" onClick={() => changeQuantity(product.id, 1)} aria-label={`Tambah ${product.name}`} disabled={quantity >= product.stock} className="min-h-11 min-w-11 rounded-xl border border-warm-border bg-warm-cream text-lg font-medium text-charcoal hover:border-royal-navy disabled:opacity-50">+</button>
                          </div>
                        </div>
                      )}
                    </article>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}
      </main>

      {isLoaded && products.length > 0 && (
        <>
          <button type="button" onClick={() => setCartOpen(true)} aria-label={`Buka keranjang, ${itemCount} jenis menu`} className="fixed bottom-[calc(4.25rem+env(safe-area-inset-bottom))] right-4 z-20 flex min-h-12 min-w-12 items-center justify-center rounded-full border border-terracotta bg-terracotta text-white shadow-md hover:bg-terracotta-hover active:scale-95 sm:right-6 lg:right-[max(2rem,calc((100vw-72rem)/2))]">
            <CartIcon />
            {itemCount > 0 && <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full border border-terracotta bg-soft-ivory px-1 text-[10px] font-bold text-terracotta">{itemCount}</span>}
          </button>
          <div className="fixed inset-x-0 bottom-0 z-10 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 sm:px-6 lg:px-8">
            <div className="mx-auto flex max-w-xl justify-center">
              <button type="button" onClick={() => itemCount > 0 ? void submitOrder() : setSubmitError("Pilih menu terlebih dahulu sebelum mengirim pesanan.")} disabled={itemCount === 0 || submitting} className="min-h-12 w-full rounded-xl bg-royal-navy px-4 py-2 text-sm font-semibold text-white hover:bg-royal-navy-hover active:bg-royal-navy-hover disabled:cursor-not-allowed disabled:opacity-50">
                {submitting ? "Mengirim pesanan…" : `Kirim pesanan${itemCount > 0 ? ` · ${formatIDR(total)}` : ""}`}
              </button>
            </div>
          </div>
        </>
      )}

      <dialog
        ref={cartDialogRef}
        aria-labelledby="cart-title"
        onClose={() => setCartOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) setCartOpen(false);
        }}
        className="m-auto max-h-[min(85dvh,44rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl border border-warm-border bg-soft-ivory p-0 text-charcoal shadow-xl backdrop:bg-charcoal/45"
      >
        <div className="flex items-start justify-between gap-4 border-b border-warm-border px-5 py-4 sm:px-6">
          <div>
            <p className="text-sm font-medium text-terracotta">Ringkasan</p>
            <h2 id="cart-title" className="text-xl font-semibold text-royal-navy">Keranjang pesanan</h2>
          </div>
          <button type="button" onClick={() => setCartOpen(false)} aria-label="Tutup keranjang" className="flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-warm-border text-xl text-charcoal hover:border-royal-navy">
            <span aria-hidden="true">×</span>
          </button>
        </div>
        <div className="px-5 py-4 sm:px-6">
          {submitError && <p role="alert" className="mb-4 rounded-xl border border-terracotta/40 bg-warm-cream px-4 py-3 text-sm text-terracotta">{submitError}</p>}
          {cartItems.length === 0 ? (
            <p className="rounded-xl bg-warm-cream p-4 text-sm text-descriptive">Keranjang masih kosong.</p>
          ) : (
            <ul className="divide-y divide-warm-border">
              {cartItems.map(({ product, quantity }) => (
                <li key={product.id} className="flex items-center justify-between gap-3 py-3 first:pt-0">
                  <div className="min-w-0">
                    <p className="break-words text-sm font-medium">{product.name}</p>
                    <p className="mt-1 text-xs text-descriptive">{quantity} × {formatIDR(product.price)}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button type="button" onClick={() => changeQuantity(product.id, -1)} aria-label={`Kurangi ${product.name}`} className="flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-warm-border text-lg hover:border-royal-navy">−</button>
                    <span className="min-w-5 text-center text-sm font-semibold tabular-nums">{quantity}</span>
                    <button type="button" onClick={() => changeQuantity(product.id, 1)} aria-label={`Tambah ${product.name}`} disabled={quantity >= product.stock} className="flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-warm-border text-lg hover:border-royal-navy disabled:cursor-not-allowed disabled:opacity-50">+</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-2 flex justify-between gap-3 border-t border-warm-border pt-4">
            <span className="text-sm font-medium">Total</span>
            <span className="font-semibold tabular-nums text-royal-navy">{formatIDR(total)}</span>
          </div>
          <button type="button" onClick={() => void submitOrder()} disabled={itemCount === 0 || submitting} className="mt-4 min-h-12 w-full rounded-xl bg-royal-navy px-4 py-2 text-sm font-semibold text-white hover:bg-royal-navy-hover disabled:cursor-not-allowed disabled:opacity-50">{submitting ? "Mengirim pesanan…" : "Kirim pesanan"}</button>
        </div>
      </dialog>

      <dialog
        ref={successDialogRef}
        aria-labelledby="order-success-title"
        onClose={() => setSuccessOpen(false)}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-warm-border bg-soft-ivory p-6 text-center text-charcoal shadow-xl backdrop:bg-charcoal/45 sm:p-8"
      >
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border-2 border-terracotta/30 bg-terracotta/10">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-8 w-8">
            <path className="success-check-path" d="m5 12.5 4.5 4.5L19 7" stroke="var(--terracotta)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <h2 id="order-success-title" className="mt-4 text-xl font-semibold text-royal-navy">Pesanan terkirim</h2>
        {placedOrder && (
          <>
            <p className="mt-1 text-sm text-descriptive">Nomor pesanan <span className="font-semibold text-charcoal">{placedOrder.orderNumber}</span></p>
            <div className="mt-5 rounded-xl border border-warm-border bg-warm-cream px-4 py-5 text-center">
              <p className="text-sm font-medium text-descriptive">Total yang perlu dibayar</p>
              <p className="mt-2 text-3xl font-semibold tabular-nums leading-tight text-royal-navy">{formatIDR(placedOrder.total)}</p>
            </div>
          </>
        )}
        <button type="button" onClick={() => setSuccessOpen(false)} className="mt-5 min-h-12 w-full rounded-xl bg-royal-navy px-4 py-2 text-sm font-semibold text-white hover:bg-royal-navy-hover">Mengerti</button>
      </dialog>
      <TenantFeedbackDialog feedback={feedback} onClose={() => setFeedback(null)} />
    </div>
  );
}
