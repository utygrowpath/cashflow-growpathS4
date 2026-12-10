"use client";

import Image from "next/image";
import Link from "next/link";
import type { FormEvent } from "react";
import { useMemo, useState } from "react";
import { formatIDR } from "@/lib/cashflow";
import {
  createTenantRecordId,
  saveTenantPreview,
  useTenantPreview,
  type TenantPreviewData,
  type TenantTransaction,
} from "@/lib/tenant-preview";
import { TenantNavigation } from "@/app/tenant/components/TenantNavigation";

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
    card: "border-amber bg-amber text-charcoal",
    icon: "bg-charcoal/10 text-charcoal",
    label: "text-charcoal",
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
  const { data, storageError } = snapshot;
  const [notice, setNotice] = useState("");
  const [transactionFormOpen, setTransactionFormOpen] = useState(false);
  const [transactionDescription, setTransactionDescription] = useState("");
  const [transactionAmount, setTransactionAmount] = useState("");
  const [transactionError, setTransactionError] = useState("");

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

  function commit(next: TenantPreviewData, successMessage: string) {
    const saved = saveTenantPreview(next);
    setNotice(saved ? successMessage : "Perubahan tampil sementara, tetapi tidak dapat disimpan di browser ini.");
  }

  function saveTransaction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const description = transactionDescription.trim();
    const amount = Number(transactionAmount);
    if (description.length < 3) {
      setTransactionError("Keterangan minimal 3 karakter.");
      return;
    }
    if (!Number.isSafeInteger(amount) || amount < 1) {
      setTransactionError("Masukkan nominal bulat lebih dari Rp 0.");
      return;
    }

    const transaction: TenantTransaction = {
      id: createTenantRecordId("transaction"),
      description,
      type: "pengeluaran",
      amount,
      source: "pengeluaran",
      status: "tercatat",
      createdAt: new Date().toISOString(),
    };
    commit({ ...data, transactions: [transaction, ...data.transactions] }, "Pengeluaran contoh berhasil dicatat.");
    setTransactionFormOpen(false);
    setTransactionDescription("");
    setTransactionAmount("");
    setTransactionError("");
  }

  function cancelExpense(transaction: TenantTransaction) {
    if (transaction.source !== "pengeluaran" || transaction.status === "dibatalkan") return;
    if (!window.confirm(`Batalkan catatan pengeluaran “${transaction.description}” sebesar ${formatIDR(transaction.amount)}? Catatan tetap disimpan dalam riwayat.`)) return;
    const transactions = data.transactions.map((item) => item.id === transaction.id
      ? { ...item, status: "dibatalkan" as const, cancelledAt: new Date().toISOString() }
      : item);
    commit({ ...data, transactions }, "Catatan pengeluaran dibatalkan dan tetap tersimpan di riwayat.");
  }

  const summaryValues = [
    formatIDR(totals.income),
    formatIDR(totals.expense),
    String(totals.activeProducts),
    String(totals.activeTransactions),
  ];

  return (
    <div className="min-h-dvh bg-warm-cream text-charcoal">
      <a href="#seller-main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-royal-navy focus:px-4 focus:py-3 focus:text-sm focus:font-semibold focus:text-white">
        Langsung ke konten utama
      </a>

      <header className="border-b border-warm-border bg-soft-ivory">
        <div className="mx-auto flex min-h-[68px] max-w-lg items-center justify-between gap-3 px-4 sm:px-5">
          <Link href="#beranda" aria-label="Growpath, beranda penjual" className="flex min-h-11 items-center gap-3 rounded-lg">
            <Image src="/logo/gowpaths4.png" alt="Logo UTY Growpath" width={40} height={40} priority className="h-10 w-10 object-contain" />
            <span className="min-w-0">
              <span className="block text-sm font-semibold leading-5 text-royal-navy">Growpath</span>
              <span className="block text-xs leading-4 text-descriptive">Cashflow Penjual</span>
            </span>
          </Link>
          <span className="inline-flex min-h-10 items-center gap-2 rounded-full border border-terracotta/30 bg-terracotta/10 px-3 text-xs font-semibold text-terracotta">
            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-terracotta" />
            Pratinjau<span className="hidden sm:inline"> · data dummy</span>
          </span>
        </div>
      </header>

      <main id="seller-main" className="mx-auto w-full max-w-lg px-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] pt-4 sm:px-5 sm:pt-6">
        <div id="beranda" className="space-y-5">
          <div role={storageError ? "alert" : "status"} className="flex items-start gap-3 rounded-xl border border-amber/60 bg-soft-ivory px-4 py-3">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="mt-0.5 h-5 w-5 shrink-0 text-terracotta">
              <circle cx="12" cy="12" r="9" /><path d="M12 8v4m0 4h.01" />
            </svg>
            <div>
              <p className="text-sm font-semibold text-charcoal">Belum tersambung ke database</p>
              <p className="mt-0.5 text-xs leading-5 text-descriptive">
                Perubahan hanya disimpan di local storage browser ini. Data contoh tidak dikirim ke Supabase.
              </p>
            </div>
          </div>

          {storageError && (
            <p role="alert" className="rounded-xl border border-terracotta/40 bg-soft-ivory px-4 py-3 text-sm text-terracotta">
              Browser tidak dapat mengakses local storage. Perubahan terbaru hanya tampil sementara.
            </p>
          )}

          {notice && (
            <div role="status" aria-live="polite" className="flex items-center justify-between gap-3 rounded-xl border border-royal-navy/25 bg-soft-ivory px-4 py-3">
              <p className="text-sm text-royal-navy">{notice}</p>
              <button type="button" onClick={() => setNotice("")} aria-label="Tutup pemberitahuan" className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-sm font-semibold text-royal-navy hover:bg-warm-cream">Tutup</button>
            </div>
          )}

          <section aria-labelledby="welcome-title" className="relative isolate overflow-hidden rounded-2xl bg-terracotta p-5 text-soft-ivory sm:p-6">
            <Image src="/motif/motif2.png" alt="" width={200} height={200} className="pointer-events-none absolute -right-8 -top-8 -z-10 h-36 w-36 object-contain opacity-20" />
            <p className="text-sm font-medium text-white/90">Selamat datang kembali</p>
            <h1 id="welcome-title" className="mt-1 text-2xl font-semibold tracking-tight text-white">{data.tenantName}</h1>
            <p className="mt-1 text-sm text-white/90">{data.sellerName} <span className="px-1">·</span> Booth {data.booth}</p>
            <div className="my-5 h-px bg-white/25" />
            <p className="text-sm text-white/90">Saldo bersih</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-white">{formatIDR(totals.balance)}</p>
            <p className="mt-2 text-xs text-white/90">Nilai dihitung dari transaksi contoh di perangkat ini.</p>
          </section>

          <section aria-labelledby="summary-title">
            <div className="mb-3">
              <h2 id="summary-title" className="text-base font-semibold text-royal-navy">Ringkasan cashflow</h2>
              <p className="mt-0.5 text-xs text-descriptive">Pratinjau data tenant</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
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
              <button type="button" onClick={() => { setTransactionFormOpen(true); setTransactionError(""); }} className="inline-flex min-h-12 items-center justify-center gap-1 whitespace-nowrap rounded-xl bg-terracotta px-2 text-center text-xs font-medium text-white transition-colors hover:bg-terracotta-hover active:bg-terracotta-hover sm:px-3 sm:text-sm">
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-4 w-4 shrink-0"><path d="M12 5v14M5 12h14" /></svg>
                Catat pengeluaran
              </button>
              <a href="#transaksi" className="inline-flex min-h-12 items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-warm-border bg-warm-cream px-2 text-center text-xs font-medium text-royal-navy transition-colors hover:border-royal-navy active:bg-soft-ivory sm:gap-2 sm:px-3 sm:text-sm">
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4"><path d="M6 3h9l4 4v14H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" /><path d="M14 3v5h5M8 12h7M8 16h7" /></svg>
                Lihat transaksi
              </a>
            </div>
          </section>

          <section id="transaksi" aria-labelledby="transactions-title" className="scroll-mt-4 rounded-2xl border border-warm-border bg-soft-ivory p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 id="transactions-title" className="text-base font-semibold text-royal-navy">Transaksi terbaru</h2>
                <p className="mt-0.5 text-xs text-descriptive">Data contoh tersimpan di perangkat ini</p>
              </div>
              <button type="button" onClick={() => { setTransactionFormOpen((open) => !open); setTransactionError(""); }} className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl border border-warm-border bg-warm-cream px-3 text-sm font-medium text-royal-navy hover:border-royal-navy">{transactionFormOpen ? "Tutup form" : "Tambah"}</button>
            </div>

            {transactionFormOpen && (
              <form onSubmit={saveTransaction} className="mt-4 space-y-3 rounded-xl border border-warm-border bg-warm-cream p-4">
                <h3 className="text-sm font-semibold text-royal-navy">Catat pengeluaran contoh</h3>
                <p className="text-xs leading-5 text-descriptive">Pemasukan tidak dapat dicatat manual. Sistem akan mengambilnya dari pesanan yang sudah dibayar dan tervalidasi.</p>
                <div>
                  <label htmlFor="transaction-description" className="mb-1 block text-sm font-medium text-charcoal">Keterangan</label>
                  <input id="transaction-description" value={transactionDescription} onChange={(event) => setTransactionDescription(event.target.value)} required minLength={3} autoComplete="off" className="min-h-11 w-full rounded-xl border border-warm-border bg-soft-ivory px-3 text-sm text-charcoal" />
                </div>
                <div>
                  <label htmlFor="transaction-amount" className="mb-1 block text-sm font-medium text-charcoal">Nominal (Rp)</label>
                  <input id="transaction-amount" type="number" inputMode="numeric" min="1" step="1" value={transactionAmount} onChange={(event) => setTransactionAmount(event.target.value)} required className="min-h-11 w-full rounded-xl border border-warm-border bg-soft-ivory px-3 text-sm text-charcoal" />
                </div>
                {transactionError && <p role="alert" className="text-sm text-terracotta">{transactionError}</p>}
                <div className="flex gap-2">
                  <button type="submit" className="min-h-11 flex-1 rounded-xl bg-royal-navy px-4 text-sm font-medium text-white hover:bg-royal-navy-hover">Simpan pengeluaran</button>
                  <button type="button" onClick={() => setTransactionFormOpen(false)} className="min-h-11 rounded-xl border border-warm-border bg-soft-ivory px-4 text-sm font-medium text-charcoal">Batal</button>
                </div>
              </form>
            )}

            <ul className="mt-3 divide-y divide-warm-border">
              {data.transactions.map((transaction) => (
                <li key={transaction.id} className="flex items-center gap-3 py-3 first:pt-1 last:pb-1">
                  <span aria-hidden="true" className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${transaction.type === "pemasukan" ? "bg-royal-navy/10 text-royal-navy" : "bg-terracotta/10 text-terracotta"}`}>
                    <SummaryIcon name={transaction.type === "pemasukan" ? "income" : "expense"} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className={`truncate text-sm font-semibold ${transaction.status === "dibatalkan" ? "text-descriptive line-through" : "text-charcoal"}`}>{transaction.description}</p>
                    <p className="mt-0.5 text-xs text-descriptive">
                      {transaction.type === "pemasukan" ? "Pemasukan dari pesanan dibayar, otomatis" : "Pengeluaran manual"}
                      {transaction.status === "dibatalkan" ? ` · Dibatalkan${transaction.cancelledAt ? ` ${new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).format(new Date(transaction.cancelledAt))} WIB` : ""}` : ""}
                      {transaction.createdAt ? ` · ${new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).format(new Date(transaction.createdAt))} WIB` : " · Data dummy"}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className={`text-sm font-semibold tabular-nums ${transaction.status === "dibatalkan" ? "text-descriptive line-through" : transaction.type === "pemasukan" ? "text-royal-navy" : "text-terracotta"}`}>{transaction.type === "pemasukan" ? "+" : "−"} {formatIDR(transaction.amount)}</p>
                    {transaction.source === "pengeluaran" && transaction.status === "tercatat" && (
                      <button type="button" onClick={() => cancelExpense(transaction)} aria-label={`Batalkan pengeluaran ${transaction.description}`} className="mt-1 inline-flex min-h-11 items-center rounded-md px-2 text-xs font-medium text-terracotta hover:bg-terracotta/10">Batalkan</button>
                    )}
                  </div>
                </li>
              ))}
              {data.transactions.length === 0 && <li className="py-5 text-center text-sm text-descriptive">Belum ada transaksi contoh. Catat pengeluaran atau tunggu pemasukan dari pesanan yang dibayar.</li>}
            </ul>
          </section>
        </div>
      </main>

      <TenantNavigation />
    </div>
  );
}
