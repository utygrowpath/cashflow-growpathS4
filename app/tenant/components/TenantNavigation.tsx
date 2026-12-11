"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";

const ITEMS = [
  { label: "Beranda", href: "/tenant", path: "/tenant", icon: "home" },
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

  return <><path d="M6 3h9l4 4v14H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" /><path d="M14 3v5h5M8 12h7M8 16h7" /></>;
}

export function TenantNavigation() {
  const pathname = usePathname();

  return (
    <nav aria-label="Navigasi penjual" className="fixed inset-x-0 bottom-0 z-20 border-t border-warm-border bg-soft-ivory pb-[env(safe-area-inset-bottom)] lg:inset-y-0 lg:right-auto lg:w-64 lg:border-r lg:border-t-0 lg:px-4 lg:pb-0">
      <Link href="/tenant" className="hidden min-h-[68px] items-center gap-3 border-b border-warm-border px-2 lg:flex">
        <Image src="/logo/gowpaths4.png" alt="" width={40} height={40} className="h-10 w-10 object-contain" />
        <span>
          <span className="block text-sm font-semibold leading-5 text-royal-navy">Growpath</span>
          <span className="block text-xs leading-4 text-descriptive">Cashflow Penjual</span>
        </span>
      </Link>
      <ul className="mx-auto grid min-h-[68px] max-w-lg grid-cols-4 px-2 lg:mt-5 lg:max-w-none lg:grid-cols-1 lg:gap-1 lg:px-0">
        {ITEMS.map((item) => {
          const isCurrent = pathname === item.path;
          return (
            <li key={item.label} className="min-w-0">
              <Link
                href={item.href}
                aria-current={isCurrent ? "page" : undefined}
                className={`flex min-h-[68px] flex-col items-center justify-center gap-1 rounded-lg px-1 text-xs font-medium transition-colors active:bg-warm-cream lg:min-h-12 lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-sm ${isCurrent ? "bg-terracotta/10 text-terracotta lg:font-semibold" : "text-descriptive hover:bg-warm-cream hover:text-royal-navy"}`}
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 shrink-0">
                  <NavigationIcon name={item.icon} />
                </svg>
                <span>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
