"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo } from "react";
import { formatIDR } from "@/lib/cashflow";
import { formatTenantNumber } from "@/lib/tenant";
import {
  STORAGE_ERROR_COPY,
  useTenantPreview,
} from "@/lib/tenant-preview";
import { RoleLoadingSkeleton } from "@/app/components/RoleLoadingSkeleton";

const SUMMARY = [
  { label: "Pemasukan", tone: "navy", icon: "income" },
  { label: "Pengeluaran", tone: "terracotta", icon: "expense" },
  { label: "Produk aktif", tone: "neutral", icon: "product" },
  { label: "Transaksi", tone: "amber", icon: "orders" },
] as const;

const SUMMARY_STYLES = {
  terracotta: {
    card: "border-terracotta bg-terracotta text-white",
    icon: "bg-white/15 text-white",
    label: "text-white/90",
  },
  navy: {
    card: "border-royal-navy bg-royal-navy text-white",
    icon: "bg-white/15 text-white",
    label: "text-white/90",
  },
  neutral: {
    card: "border-warm-border bg-soft-ivory text-charcoal",
    icon: "bg-warm-cream text-royal-navy",
    label: "text-descriptive",
  },
  amber: {
    card: "border-amber-focus bg-amber-focus text-white",
    icon: "bg-white/15 text-white",
    label: "text-white/90",
  },
} as const;

function SummaryIcon({ name }: { name: (typeof SUMMARY)[number]["icon"] }) {
  if (name === "income") {
    return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5"><path d="M7 17 17 7M7 7h10v10" /></svg>;
  }
  if (name === "expense") {
    return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5"><path d="m7 7 10 10M17 7v10H7" /></svg>;
  }
  if (name === "product") {
    return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5"><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" /><path d="m4.5 7.8 7.5 4.4 7.5-4.4M12 12.2V21" /></svg>;
  }
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5"><path d="M4 6h16v14H4zM8 3v6m8-6v6M4 11h16" /></svg>;
}

export function TenantDashboard() {
  // Mobile-first seller dashboard, in the calm UTY direction: ENERGY 1 / RHYTHM 1 / MOTION 1.
  const snapshot = useTenantPreview();
  const { data, isLoaded, storageError } = snapshot;
  const latestTransactions = useMemo(() => data.transactions
    .filter((transaction) => transaction.status === "tercatat")
    .sort((left, right) => new Date(right.createdAt ?? 0).getTime() - new Date(left.createdAt ?? 0).getTime())
    .slice(0, 3), [data.transactions]);

  const totals = useMemo(() => {
    const income = data.transactions
      .filter((transaction) => transaction.type === "pemasukan" && transaction.status === "tercatat")
      .reduce((sum, transaction) => sum + transaction.amount, 0);
    const expense = data.transactions
      .filter((transaction) => transaction.type === "pengeluaran" && transaction.status === "tercatat")
      .reduce((sum, transaction) => sum + transaction.amount, 0);

    return {
      income,
      expense,
      balance: income - expense,
      activeProducts: data.products.filter((product) => product.active && product.stock > 0).length,
      activeTransactions: data.transactions.filter((transaction) => transaction.status === "tercatat").length,
    };
  }, [data]);

  const summaryValues = [
    formatIDR(totals.income),
    formatIDR(totals.expense),
    String(totals.activeProducts),
    String(totals.activeTransactions),
  ];

  if (!isLoaded) {
    return (
      <div className="min-h-dvh bg-warm-cream text-charcoal lg:pl-64">
        <main className="mx-auto w-full max-w-7xl p-4 sm:p-6 lg:px-8 lg:py-6">
          <RoleLoadingSkeleton role="tenant" layout="overview" label="Data dashboard tenant" />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-warm-cream text-charcoal lg:pl-64">
      <a href="#seller-main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-royal-navy focus:px-4 focus:py-3 focus:text-sm focus:font-semibold focus:text-white">
        Langsung ke konten utama
      </a>

      <header className="border-b border-warm-border bg-soft-ivory">
        <div className="mx-auto flex min-h-[68px] max-w-7xl items-center justify-between gap-3 px-4 sm:px-5 lg:justify-end lg:px-8">
          <Link href="/tenant" aria-label="Growpath, beranda penjual" className="flex min-h-11 items-center gap-3 rounded-lg lg:hidden">
            <Image src="/logo/growpaths4.png" alt="Logo UTY Growpath" width={40} height={40} priority className="h-10 w-10 object-contain" />
            <span className="min-w-0">
              <span className="block text-sm font-semibold leading-5 text-royal-navy">Growpath</span>
              <span className="block text-xs leading-4 text-descriptive">Cashflow Penjual</span>
            </span>
          </Link>
        </div>
      </header>

      <main id="seller-main" className="mx-auto w-full max-w-7xl px-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] pt-4 sm:px-5 sm:pt-6 md:px-6 lg:px-8 lg:pb-8">
        {data.status === "menunggu" && (
          <section
            role="status"
            aria-labelledby="tenant-status-title"
            aria-describedby="tenant-status-description"
            className="mb-5 grid grid-cols-[2.5rem_minmax(0,1fr)] items-center gap-x-3.5 gap-y-0.5 rounded-2xl border border-amber-focus/50 bg-soft-ivory p-4 sm:gap-x-4 sm:p-5"
          >
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-focus text-white sm:row-span-2"
              aria-hidden="true"
            >
              <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v5l3 2" />
              </svg>
            </span>
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-amber-focus/15 px-2.5 py-0.5 text-[11px] font-semibold text-charcoal">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-focus" aria-hidden="true" />
                Menunggu
              </span>
              <h2 id="tenant-status-title" className="mt-1 text-sm font-semibold text-royal-navy sm:text-base">
                Akun Menunggu Persetujuan Admin
              </h2>
            </div>
            <p id="tenant-status-description" className="col-span-2 text-sm leading-5 text-descriptive sm:col-span-1 sm:col-start-2">
              Anda tetap dapat menambah serta menyiapkan produk. Menu publik &amp; pemesanan akan aktif setelah akun disetujui oleh admin.
            </p>
          </section>
        )}
        <div className="space-y-5 md:grid md:grid-cols-2 md:items-start md:gap-5 md:space-y-0">
          {storageError && (
            <p role="alert" className="rounded-xl border border-terracotta/40 bg-soft-ivory px-4 py-3 text-sm text-terracotta">
              {STORAGE_ERROR_COPY}
            </p>
          )}

          <section aria-labelledby="welcome-title" className="relative isolate flex h-[224px] flex-col overflow-hidden rounded-2xl bg-terracotta p-5 text-soft-ivory sm:p-6">
            <Image src="/motif/motif2.png" alt="" width={200} height={200} className="pointer-events-none absolute -right-8 -top-8 -z-10 h-36 w-36 object-contain opacity-20" />
            <div className="relative">
              <div className="flex flex-wrap items-center gap-2 text-sm font-medium">
                <p className="text-white/90">Selamat datang</p>
                <span aria-hidden="true" className="text-white/70">|</span>
                <p className="text-white">{formatTenantNumber(data.tenantNumber)}</p>
              </div>
              <h1 id="welcome-title" className="mt-1 text-2xl font-semibold tracking-tight text-white">{data.tenantName}</h1>
              <p className="mt-1 text-sm text-white/90">{data.sellerName}</p>
            </div>
            <div className="relative mt-5 border-t border-white/25 pt-4">
              <p className="text-sm text-white/90">Saldo bersih</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-white">{formatIDR(totals.balance)}</p>
            </div>
          </section>

          <section aria-labelledby="summary-title" className="md:row-span-2 md:self-stretch md:flex md:flex-col">
            <div className="mb-3">
              <h2 id="summary-title" className="text-base font-semibold text-royal-navy">Ringkasan cashflow</h2>
            </div>
            <div className="grid grid-cols-2 gap-3 md:flex-1 md:auto-rows-fr">
              {SUMMARY.map((item, index) => (
                <article key={item.label} className={`min-h-[112px] rounded-2xl border p-4 ${SUMMARY_STYLES[item.tone].card}`}>
                  <div className="flex items-center gap-2.5">
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${SUMMARY_STYLES[item.tone].icon}`}><SummaryIcon name={item.icon} /></span>
                    <h3 className={`text-xs font-medium leading-4 ${SUMMARY_STYLES[item.tone].label}`}>{item.label}</h3>
                  </div>
                  <p className="mt-3 text-lg font-semibold tabular-nums">{summaryValues[index]}</p>
                </article>
              ))}
            </div>
          </section>

          <section aria-labelledby="actions-title" className="rounded-2xl border border-warm-border bg-soft-ivory p-4">
            <h2 id="actions-title" className="text-base font-semibold text-royal-navy">Akses cepat</h2>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <Link href="/tenant/transaksi?aksi=catat-pengeluaran" className="inline-flex min-h-12 items-center justify-center gap-1 whitespace-nowrap rounded-xl bg-terracotta px-2 text-center text-xs font-medium text-white transition-colors hover:bg-terracotta-hover active:bg-terracotta-hover sm:px-3 sm:text-sm">
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-4 w-4 shrink-0"><path d="M12 5v14M5 12h14" /></svg>
                Catat pengeluaran
              </Link>
              <Link href="/tenant/produk" className="inline-flex min-h-12 items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-warm-border bg-warm-cream px-2 text-center text-xs font-medium text-royal-navy transition-colors hover:border-royal-navy active:bg-soft-ivory sm:gap-2 sm:px-3 sm:text-sm">
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4"><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" /><path d="m4.5 7.8 7.5 4.4 7.5-4.4M12 12.2V21" /></svg>
                Kelola produk
              </Link>
            </div>
          </section>

          <section id="transaksi" aria-labelledby="transactions-title" className="scroll-mt-4 rounded-2xl border border-warm-border bg-soft-ivory p-4 sm:p-5 md:col-span-2">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 id="transactions-title" className="text-base font-semibold text-royal-navy">Transaksi terbaru</h2>
              </div>
              <Link href="/tenant/transaksi" className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl border border-warm-border bg-warm-cream px-3 text-sm font-medium text-royal-navy hover:border-royal-navy">Lihat semua</Link>
            </div>

            <ul className="mt-3 divide-y divide-warm-border">
              {latestTransactions.map((transaction) => (
                <li key={transaction.id} className="flex items-center gap-3 py-3 first:pt-1 last:pb-1">
                  <span aria-hidden="true" className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${transaction.type === "pemasukan" ? "bg-royal-navy/10 text-royal-navy" : "bg-terracotta/10 text-terracotta"}`}>
                    <SummaryIcon name={transaction.type === "pemasukan" ? "income" : "expense"} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className={`truncate text-sm font-semibold ${transaction.status === "dibatalkan" ? "text-descriptive line-through" : "text-charcoal"}`}>{transaction.description}</p>
                    <p className="mt-0.5 text-xs text-descriptive">
                      {transaction.type === "pemasukan" ? "Pemasukan dari pesanan dibayar, otomatis" : "Pengeluaran manual"}
                      {transaction.status === "dibatalkan" ? ` · Dibatalkan${transaction.cancelledAt ? ` ${new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).format(new Date(transaction.cancelledAt))} WIB` : ""}` : ""}
                      {transaction.createdAt ? ` · ${new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).format(new Date(transaction.createdAt))} WIB` : ""}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className={`text-sm font-semibold tabular-nums ${transaction.status === "dibatalkan" ? "text-descriptive line-through" : transaction.type === "pemasukan" ? "text-royal-navy" : "text-terracotta"}`}>{transaction.type === "pemasukan" ? "+" : "−"} {formatIDR(transaction.amount)}</p>
                  </div>
                </li>
              ))}
              {latestTransactions.length === 0 && (
                <li className="py-5 text-center">
                  <p className="text-sm font-semibold text-royal-navy">Belum ada transaksi</p>
                  <p className="mx-auto mt-1 max-w-md text-sm leading-5 text-descriptive">{totals.activeProducts === 0 ? "Tambahkan produk agar pembeli dapat mulai memesan." : "Pengeluaran yang dicatat dan pemasukan dari pesanan dibayar akan muncul di sini."}</p>
                  {totals.activeProducts === 0 ? (
                    <Link href="/tenant/produk" className="mt-3 inline-flex min-h-11 items-center justify-center rounded-xl bg-terracotta px-4 text-sm font-semibold text-white hover:bg-terracotta-hover">Tambah produk</Link>
                  ) : (
                    <Link href="/tenant/transaksi?aksi=catat-pengeluaran" className="mt-3 inline-flex min-h-11 items-center justify-center rounded-xl border border-warm-border px-4 text-sm font-semibold text-royal-navy hover:bg-warm-cream">Catat pengeluaran</Link>
                  )}
                </li>
              )}
            </ul>
          </section>
        </div>
      </main>

    </div>
  );
}
