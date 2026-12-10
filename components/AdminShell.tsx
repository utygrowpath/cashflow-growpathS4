"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useAdminStore } from "@/lib/admin-store";

interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
}

const NAV_ITEMS: NavItem[] = [
  {
    href: "/",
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
      <nav aria-label="Navigasi utama admin" className="space-y-1.5">
        {NAV_ITEMS.map((item) => {
          const isActive =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              aria-current={isActive ? "page" : undefined}
              className={`flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? "bg-royal-navy text-white"
                  : "text-charcoal hover:bg-warm-cream hover:text-royal-navy"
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

  if (pathname.startsWith("/tenant")) {
    return <>{children}</>;
  }

  return (
    <div className="flex min-h-screen bg-warm-cream text-charcoal">
      {/* Skip link */}
      <a
        href="#konten-utama"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-royal-navy focus:px-4 focus:py-2.5 focus:text-sm focus:font-medium focus:text-white"
      >
        Langsung ke konten utama
      </a>

      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-warm-border lg:bg-soft-ivory">
        <div className="flex items-center gap-3 px-5 py-6">
          <div
            aria-hidden="true"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-royal-navy font-mono text-sm font-semibold text-white"
          >
            GP
          </div>
          <div className="min-w-0">
            <p className="truncate text-base font-semibold tracking-tight text-royal-navy">
              Growpath
            </p>
            <p className="truncate text-xs text-descriptive">
              Admin Cashflow Expo
            </p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3 pb-6">
          {renderNavLinks()}
        </div>

        <div className="border-t border-warm-border px-4 py-4 text-xs text-descriptive">
          <p className="font-medium text-charcoal">{settings.eventName}</p>
          <p className="mt-0.5">Zona Waktu: {settings.timezoneLabel}</p>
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
          <div className="relative flex w-72 max-w-[85vw] flex-col border-r border-warm-border bg-soft-ivory shadow-lg">
            <div className="flex items-center justify-between border-b border-warm-border px-4 py-4">
              <div className="flex items-center gap-2.5">
                <div
                  aria-hidden="true"
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-royal-navy font-mono text-xs font-semibold text-white"
                >
                  GP
                </div>
                <div>
                  <p className="text-sm font-semibold text-royal-navy">
                    Growpath
                  </p>
                  <p className="text-xs text-descriptive">Admin Expo</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Tutup menu navigasi"
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-warm-border bg-warm-cream px-3 text-xs font-medium text-charcoal cursor-pointer"
              >
                Tutup
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3">
              {renderNavLinks(() => setMobileMenuOpen(false))}
            </div>
          </div>
        </div>
      )}

      {/* Right Column: Mobile Topbar + Status Banner + Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Header */}
        <header className="flex items-center justify-between border-b border-warm-border bg-soft-ivory px-4 py-3 lg:hidden">
          <div className="flex items-center gap-2.5">
            <div
              aria-hidden="true"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-royal-navy font-mono text-xs font-semibold text-white"
            >
              GP
            </div>
            <div>
              <p className="text-sm font-semibold text-royal-navy">Growpath</p>
              <p className="text-xs text-descriptive">Admin Cashflow Expo</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Buka menu navigasi"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-warm-border bg-warm-cream px-3.5 py-2 text-xs font-medium text-charcoal cursor-pointer"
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
        </header>

        {/* Main Workspace */}
        <main
          id="konten-utama"
          className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-7"
        >
          {/* Connection Status Banner (mirrors previous admin banner cleanly per DESIGN.md) */}
          {!settings.supabaseConnected && (
            <div
              role="status"
              className="flex flex-col gap-2 rounded-xl border border-amber/60 bg-soft-ivory px-4 py-3 text-sm text-charcoal sm:flex-row sm:items-center sm:justify-between"
            >
              <p>
                <span className="font-semibold text-charcoal">
                  Mode pratinjau lokal:
                </span>{" "}
                Supabase belum terhubung.{" "}
                {settings.previewHideData
                  ? "Data disembunyikan hingga backend tersambung."
                  : "Data operasional sementara disimpan di peramban ini."}
              </p>
              <Link
                href="/settings"
                className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl border border-warm-border bg-warm-cream px-3.5 py-1.5 text-xs font-medium text-royal-navy transition-colors hover:border-royal-navy"
              >
                Atur Koneksi
              </Link>
            </div>
          )}

          {children}
        </main>
      </div>
    </div>
  );
}
