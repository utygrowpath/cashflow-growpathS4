"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
}

const SETTINGS_ICON = (
  <svg
    aria-hidden="true"
    viewBox="0 0 544 544"
    fill="none"
    stroke="currentColor"
    strokeWidth="38"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="h-5 w-5 shrink-0"
  >
    <path d="M487.4 315.7l-42.6-24.6c2.8-18.7 2.8-38.4 0-57.1l42.6-24.6c4.9-2.8 6.9-8.8 4.7-14.1l-45.2-78.3c-2.4-5.2-8.4-7.5-13.9-5.7l-47.4 15.2c-14.9-12.4-31.8-22.1-50.1-28.5L328.4 48c-.7-5.8-5.7-10-11.5-10h-90.4c-5.8 0-10.8 4.2-11.5 10l-7.1 50c-18.3 6.4-35.2 16.1-50.1 28.5l-47.4-15.2c-5.5-1.8-11.5.5-13.9 5.7l-45.2 78.3c-2.2 5.3-.2 11.3 4.7 14.1l42.6 24.6c-2.8 18.7-2.8 38.4 0 57.1l-42.6 24.6c-4.9 2.8-6.9 8.8-4.7 14.1l45.2 78.3c2.4 5.2 8.4 7.5 13.9 5.7l47.4-15.2c14.9 12.4 31.8 22.1 50.1 28.5l7.1 50c.7 5.8 5.7 10 11.5 10h90.4c5.8 0 10.8-4.2 11.5-10l7.1-50c18.3-6.4 35.2-16.1 50.1-28.5l47.4 15.2c5.5 1.8 11.5-.5 13.9-5.7l45.2-78.3c2.2-5.3.2-11.3-4.7-14.1zM271.7 328c-39.8 0-72-32.2-72-72s32.2-72 72-72 72 32.2 72 72-32.2 72-72 72z" />
  </svg>
);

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
    label: "Pengaturan",
    icon: SETTINGS_ICON,
  },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  async function handleLogout() {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
      });
    } catch {
      // Tetap arahkan ke login supaya state browser dibersihkan.
    }
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- sengaja hard reload buang cache sesi
    window.location.assign("/login");
  }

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
            src="/logo/growpaths4.png"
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

        <div className="border-t border-warm-border py-4">
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="flex min-h-11 w-full items-center gap-2.5 rounded-xl border border-warm-border bg-warm-cream px-3 text-xs font-semibold text-terracotta transition-colors hover:border-terracotta cursor-pointer"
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
            <span>Keluar</span>
          </button>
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
                  src="/logo/growpaths4.png"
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
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  void handleLogout();
                }}
                className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-warm-border bg-warm-cream px-3 text-xs font-semibold text-terracotta cursor-pointer"
              >
                Keluar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Workspace */}
      <main
        id="konten-utama"
        className="mx-auto w-full max-w-7xl px-4 pb-8 pt-4 sm:px-5 sm:pt-6 md:px-6 lg:px-8"
      >
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="Buka menu navigasi"
          className="mb-4 inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-warm-border bg-soft-ivory px-3 text-xs font-semibold text-royal-navy lg:hidden"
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
        {children}
      </main>
    </div>
  );
}
