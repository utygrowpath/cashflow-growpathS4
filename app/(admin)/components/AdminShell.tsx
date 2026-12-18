"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useAdminStore } from "@/app/(admin)/lib/admin-store";

interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
}

const NAV_ITEMS: NavItem[] = [
  {
    href: "/dashboard",
    label: "Dashboard",
    icon: (
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5 shrink-0"
      >
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
      </svg>
    ),
  },
  {
    href: "/tenants",
    label: "Tenants",
    icon: (
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5 shrink-0"
      >
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    ),
  },
  {
    href: "/transactions",
    label: "Transactions",
    icon: (
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5 shrink-0"
      >
        <rect x="2" y="5" width="20" height="14" rx="2" />
        <line x1="2" y1="10" x2="22" y2="10" />
      </svg>
    ),
  },
  {
    href: "/analytics",
    label: "Analytics",
    icon: (
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5 shrink-0"
      >
        <line x1="18" y1="20" x2="18" y2="10" />
        <line x1="12" y1="20" x2="12" y2="4" />
        <line x1="6" y1="20" x2="6" y2="14" />
      </svg>
    ),
  },
  {
    href: "/visitors",
    label: "Visitors",
    icon: (
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5 shrink-0"
      >
        <rect x="3" y="3" width="6" height="6" rx="1" />
        <rect x="15" y="3" width="6" height="6" rx="1" />
        <rect x="3" y="15" width="6" height="6" rx="1" />
        <path d="M15 15h2v2h-2z" />
        <path d="M19 15h2v2h-2z" />
        <path d="M15 19h2v2h-2z" />
        <path d="M19 19h2v2h-2z" />
      </svg>
    ),
  },
  {
    href: "/qr-generator",
    label: "QR Generator",
    icon: (
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5 shrink-0"
      >
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <path d="M14 14h3v3h-3z" />
        <path d="M18 18h3v3h-3z" />
        <path d="M14 20h2" />
        <path d="M20 14v2" />
      </svg>
    ),
  },
  {
    href: "/settings",
    label: "Settings",
    icon: (
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5 shrink-0"
      >
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
      </svg>
    ),
  },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { settings } = useAdminStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileMenuOpen]);

  function renderNavLinks(onNavigate?: () => void) {
    return (
      <nav aria-label="Navigasi utama admin" className="space-y-1">
        {NAV_ITEMS.map((item) => {
          const isActive =
            item.href === "/dashboard"
              ? pathname === "/" || pathname === "/dashboard"
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              aria-current={isActive ? "page" : undefined}
              className={`flex min-h-12 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors ${
                isActive
                  ? "bg-royal-navy font-semibold text-white"
                  : "text-descriptive hover:bg-warm-cream hover:text-royal-navy active:bg-warm-cream"
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    );
  }

  return (
    <div className="min-h-dvh bg-warm-cream text-charcoal lg:pl-64">
      {/* Skip link */}
      <a
        href="#konten-utama"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-royal-navy focus:px-4 focus:py-3 focus:text-sm focus:font-semibold focus:text-white"
      >
        Langsung ke konten utama
      </a>

      {/* Desktop Fixed Left Sidebar (aligned with TenantNavigation) */}
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col border-r border-warm-border bg-soft-ivory px-4 lg:flex">
        <Link
          href="/dashboard"
          className="flex min-h-[68px] items-center gap-3 border-b border-warm-border px-2"
        >
          <Image
            src="/logo/gowpaths4.png"
            alt="Logo UTY Growpath"
            width={40}
            height={40}
            priority
            className="h-10 w-10 object-contain"
          />
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold leading-5 text-royal-navy">
              Growpath
            </span>
            <span className="block truncate text-xs leading-4 text-descriptive">
              Cashflow Admin
            </span>
          </span>
        </Link>

        <div className="mt-5 flex-1 overflow-y-auto pb-4">
          {renderNavLinks()}
        </div>

        <div className="border-t border-warm-border py-4 space-y-3">
          <div className="px-2 text-xs text-descriptive">
            <p className="truncate font-semibold text-charcoal">
              {settings.eventName}
            </p>
            <p className="mt-0.5">Zona Waktu: {settings.timezoneLabel}</p>
          </div>
          <Link
            href="/login"
            className="flex min-h-11 items-center gap-2.5 rounded-xl border border-warm-border bg-warm-cream px-3 text-xs font-semibold text-terracotta transition-colors hover:border-terracotta"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-4 w-4 shrink-0"
            >
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            <span>Ganti Area Masuk</span>
          </Link>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menu navigasi admin"
          className="fixed inset-0 z-50 flex lg:hidden"
        >
          <div
            aria-hidden="true"
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-charcoal/45"
          />
          <div className="relative flex w-72 max-w-[85vw] flex-col border-r border-warm-border bg-soft-ivory px-4 shadow-xl">
            <div className="flex min-h-[68px] items-center justify-between border-b border-warm-border">
              <Link
                href="/dashboard"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-3"
              >
                <Image
                  src="/logo/gowpaths4.png"
                  alt="Logo UTY Growpath"
                  width={36}
                  height={36}
                  className="h-9 w-9 object-contain"
                />
                <span>
                  <span className="block text-sm font-semibold leading-5 text-royal-navy">
                    Growpath
                  </span>
                  <span className="block text-xs leading-4 text-descriptive">
                    Cashflow Admin
                  </span>
                </span>
              </Link>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Tutup menu navigasi"
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-warm-border bg-warm-cream text-lg font-medium text-charcoal"
              >
                <span aria-hidden="true">×</span>
              </button>
            </div>

            <div className="mt-4 flex-1 overflow-y-auto pb-4">
              {renderNavLinks(() => setMobileMenuOpen(false))}
            </div>

            <div className="border-t border-warm-border py-4">
              <Link
                href="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-warm-border bg-warm-cream px-3 text-xs font-semibold text-terracotta"
              >
                Ganti Area Masuk
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Top Header Bar (aligned with TenantDashboard header) */}
      <header className="border-b border-warm-border bg-soft-ivory">
        <div className="mx-auto flex min-h-[68px] max-w-7xl items-center justify-between gap-3 px-4 sm:px-5 lg:justify-end lg:px-8">
          <Link
            href="/dashboard"
            aria-label="Growpath, beranda admin"
            className="flex min-h-11 items-center gap-3 rounded-lg lg:hidden"
          >
            <Image
              src="/logo/gowpaths4.png"
              alt="Logo UTY Growpath"
              width={40}
              height={40}
              priority
              className="h-10 w-10 object-contain"
            />
            <span className="min-w-0">
              <span className="block text-sm font-semibold leading-5 text-royal-navy">
                Growpath
              </span>
              <span className="block text-xs leading-4 text-descriptive">
                Cashflow Admin
              </span>
            </span>
          </Link>

          <div className="flex items-center gap-2.5">
            {/* Backend selalu terhubung (API + DB); "supabaseConnected" sudah
                dihapus dari tipe — sisa kondisinya tinggal mode pratinjau. */}
            {settings.previewHideData ? (
              <Link
                href="/settings"
                title="Mode pratinjau aktif — klik untuk pengaturan"
                className="inline-flex min-h-10 items-center gap-2 rounded-full border border-terracotta/30 bg-terracotta/10 px-3 text-xs font-semibold text-terracotta"
              >
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full bg-terracotta"
                />
                <span>Mode pratinjau</span>
              </Link>
            ) : (
              <span className="inline-flex min-h-10 items-center gap-2 rounded-full border border-royal-navy/30 bg-royal-navy/10 px-3 text-xs font-semibold text-royal-navy">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full bg-royal-navy"
                />
                <span>Supabase aktif</span>
              </span>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu navigasi"
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-warm-border bg-warm-cream px-3 text-xs font-semibold text-royal-navy lg:hidden"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                className="h-4 w-4"
              >
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
              <span>Menu</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main
        id="konten-utama"
        className="mx-auto w-full max-w-7xl px-4 pb-8 pt-4 sm:px-5 sm:pt-6 md:px-6 lg:px-8"
      >
        {children}
      </main>
    </div>
  );
}
