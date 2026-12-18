"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { TENANT_NOTIFIED_ORDERS_KEY, TENANT_ORDER_TO_OPEN_KEY, reloadTenantPreview, useTenantPreview, type TenantOrder } from "@/lib/tenant-preview";

const ITEMS = [
  { label: "Beranda", href: "/tenant", path: "/tenant", icon: "home" },
  { label: "Pesanan", href: "/tenant/pesanan", path: "/tenant/pesanan", icon: "orders" },
  { label: "Produk", href: "/tenant/produk", path: "/tenant/produk", icon: "product" },
  { label: "Transaksi", href: "/tenant/transaksi", path: "/tenant/transaksi", icon: "transactions" },
  { label: "Profil", href: "/tenant/profil", path: "/tenant/profil", icon: "profile" },
] as const;

function NavigationIcon({ name }: { name: (typeof ITEMS)[number]["icon"] }) {
  if (name === "home") {
    return <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1V10Z" />;
  }

  if (name === "product") {
    return <><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" /><path d="m4.5 7.8 7.5 4.4 7.5-4.4M12 12.2V21" /></>;
  }

  if (name === "profile") {
    return <><circle cx="12" cy="8" r="3.5" /><path d="M5 21a7 7 0 0 1 14 0" /></>;
  }

  if (name === "orders") {
    return <><path d="M4 9h16l-1.3 11H5.3L4 9Z" /><path d="m8 9 4-6 4 6M9 14h6" /></>;
  }

  return <><path d="M6 3h9l4 4v14H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" /><path d="M14 3v5h5M8 12h7M8 16h7" /></>;
}

export function TenantNavigation() {
  const pathname = usePathname();
  const { data, storageError } = useTenantPreview();
  // Ref supaya efek polling (deps kosong) selalu melihat nilai terbaru.
  const storageErrorRef = useRef(storageError);
  useEffect(() => {
    storageErrorRef.current = storageError;
  }, [storageError]);
  const pendingOrders = data.orders.filter((order) => order.status === "menunggu").length;
  const [newOrderNotice, setNewOrderNotice] = useState<TenantOrder | null>(null);
  const knownPendingOrders = useRef(new Set<string>());
  const notifiedOrderIds = useRef<Set<string> | null>(null);
  const hasInitializedOrders = useRef(false);

  useEffect(() => {
    const pending = data.orders.filter((order) => order.status === "menunggu");
    if (!notifiedOrderIds.current) {
      try {
        const storedIds = JSON.parse(window.localStorage.getItem(TENANT_NOTIFIED_ORDERS_KEY) ?? "[]") as unknown;
        notifiedOrderIds.current = new Set(Array.isArray(storedIds) ? storedIds.filter((id): id is string => typeof id === "string") : []);
      } catch {
        notifiedOrderIds.current = new Set();
      }
    }

    if (!hasInitializedOrders.current) {
      knownPendingOrders.current = new Set(pending.map((order) => order.id));
      hasInitializedOrders.current = true;
      return;
    }

    const incomingOrder = pending.find((order) => (
      !knownPendingOrders.current.has(order.id) && !notifiedOrderIds.current?.has(order.id)
    ));
    if (incomingOrder) {
      const notifiedIds = notifiedOrderIds.current ?? new Set<string>();
      notifiedIds.add(incomingOrder.id);
      notifiedOrderIds.current = notifiedIds;
      try {
        window.localStorage.setItem(TENANT_NOTIFIED_ORDERS_KEY, JSON.stringify([...notifiedIds].slice(-500)));
      } catch {
        // Keep the notification marked for this session if browser storage is unavailable.
      }
      setNewOrderNotice(incomingOrder);
    }
    knownPendingOrders.current = new Set(pending.map((order) => order.id));
  }, [data.orders]);

  // shortcut: polling tiap 5 detik saat tab terlihat, ganti SSE/WebSocket kalau
  // perlu notifikasi instan tanpa jeda.
  useEffect(() => {
    async function pollPendingOrders() {
      if (document.visibilityState !== "visible" || !hasInitializedOrders.current) return;
      // Sedang gagal memuat: biarkan retry bawaan dari store yang bekerja.
      if (storageErrorRef.current) return;
      try {
        const response = await fetch("/api/tenant/orders?status=menunggu", {
          cache: "no-store",
          credentials: "same-origin",
        });
        if (response.status === 401) {
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- sengaja hard reload buang cache sesi
          window.location.assign("/login");
          return;
        }
        if (!response.ok) return;
        const body = (await response.json()) as { orders?: Array<{ id?: unknown }> };
        const ids = (Array.isArray(body.orders) ? body.orders : [])
          .flatMap((order) => (typeof order?.id === "string" ? [order.id] : []));
        const known = knownPendingOrders.current;
        const changed = ids.length !== known.size || ids.some((id) => !known.has(id));
        if (changed) void reloadTenantPreview();
      } catch {
        // Jaringan padat saat event: lewati satu putaran, polling berikutnya mencoba lagi.
      }
    }

    const timer = setInterval(() => void pollPendingOrders(), 5000);
    return () => clearInterval(timer);
  }, []);

  return (
    <>
      <nav aria-label="Navigasi penjual" className="fixed inset-x-0 bottom-0 z-20 border-t border-warm-border bg-soft-ivory pb-[env(safe-area-inset-bottom)] lg:inset-y-0 lg:right-auto lg:w-64 lg:border-r lg:border-t-0 lg:px-4 lg:pb-0">
        <Link href="/tenant" className="hidden min-h-[68px] items-center gap-3 border-b border-warm-border px-2 lg:flex">
          <Image src="/logo/gowpaths4.png" alt="" width={40} height={40} className="h-10 w-10 object-contain" />
          <span>
            <span className="block text-sm font-semibold leading-5 text-royal-navy">Growpath</span>
            <span className="block text-xs leading-4 text-descriptive">Cashflow Penjual</span>
          </span>
        </Link>
        <ul className="mx-auto grid min-h-[68px] max-w-lg grid-cols-5 px-1 sm:px-2 lg:mt-5 lg:max-w-none lg:grid-cols-1 lg:gap-1 lg:px-0">
          {ITEMS.map((item) => {
            const isCurrent = pathname === item.path;
            const showPendingCount = item.icon === "orders" && pendingOrders > 0;
            return (
              <li key={item.label} className="min-w-0">
                <Link
                  href={item.href}
                  aria-current={isCurrent ? "page" : undefined}
                  aria-label={showPendingCount ? `Pesanan, ${pendingOrders} menunggu` : undefined}
                  className={`relative flex min-h-[68px] flex-col items-center justify-center gap-1 rounded-lg px-1 text-xs font-medium transition-colors lg:min-h-12 lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-sm ${isCurrent ? "font-semibold text-terracotta" : "text-descriptive hover:bg-warm-cream hover:text-royal-navy active:bg-warm-cream"}`}
                >
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 shrink-0">
                    <NavigationIcon name={item.icon} />
                  </svg>
                  <span>{item.label}</span>
                  {showPendingCount && <span aria-hidden="true" className="absolute right-1 top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-terracotta px-1 text-[10px] font-semibold leading-none text-white lg:static lg:ml-auto">{pendingOrders}</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      {newOrderNotice && (
        <aside role="status" aria-live="polite" aria-atomic="true" className="fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 flex items-center justify-between gap-3 rounded-xl border border-warm-border bg-soft-ivory p-3 shadow-lg sm:inset-x-auto sm:right-5 sm:top-5 sm:bottom-auto sm:w-80">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-royal-navy">Pesanan baru masuk</p>
            <p className="mt-0.5 truncate text-xs text-descriptive">Pesanan #{newOrderNotice.orderNumber}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/tenant/pesanan"
              onClick={(event) => {
                setNewOrderNotice(null);
                if (pathname === "/tenant/pesanan") {
                  event.preventDefault();
                  window.dispatchEvent(new CustomEvent("tenant:open-order", { detail: newOrderNotice.id }));
                } else {
                  try {
                    window.sessionStorage.setItem(TENANT_ORDER_TO_OPEN_KEY, newOrderNotice.id);
                  } catch {
                    // Navigation still opens the order list when session storage is unavailable.
                  }
                }
              }}
              className="inline-flex min-h-11 items-center rounded-lg bg-royal-navy px-3 text-xs font-semibold text-white hover:bg-royal-navy-hover"
            >
              Lihat
            </Link>
            <button type="button" onClick={() => setNewOrderNotice(null)} aria-label="Tutup notifikasi pesanan baru" className="min-h-11 min-w-11 rounded-lg text-sm font-semibold text-descriptive hover:bg-warm-cream">×</button>
          </div>
        </aside>
      )}
    </>
  );
}
