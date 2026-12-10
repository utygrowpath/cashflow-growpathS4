"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { label: "Beranda", href: "/tenant#beranda", path: "/tenant", icon: "home" },
  { label: "Produk", href: "/tenant/produk", path: "/tenant/produk", icon: "product" },
  { label: "Transaksi", href: "/tenant#transaksi", path: "/tenant#transaksi", icon: "transactions" },
] as const;

function NavigationIcon({ name }: { name: (typeof ITEMS)[number]["icon"] }) {
  if (name === "home") {
    return <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1V10Z" />;
  }

  if (name === "product") {
    return <><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" /><path d="m4.5 7.8 7.5 4.4 7.5-4.4M12 12.2V21" /></>;
  }

  return <><path d="M6 3h9l4 4v14H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" /><path d="M14 3v5h5M8 12h7M8 16h7" /></>;
}

export function TenantNavigation() {
  const pathname = usePathname();

  return (
    <nav aria-label="Navigasi penjual" className="fixed inset-x-0 bottom-0 z-20 border-t border-warm-border bg-soft-ivory pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto grid min-h-[68px] max-w-lg grid-cols-3 px-2">
        {ITEMS.map((item) => {
          const isCurrent = pathname === item.path;
          return (
            <li key={item.label} className="min-w-0">
              <Link
                href={item.href}
                aria-current={isCurrent ? "page" : undefined}
                className={`flex min-h-[68px] flex-col items-center justify-center gap-1 rounded-lg px-1 text-xs font-medium transition-colors active:bg-warm-cream ${isCurrent ? "text-terracotta" : "text-descriptive hover:text-royal-navy"}`}
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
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
