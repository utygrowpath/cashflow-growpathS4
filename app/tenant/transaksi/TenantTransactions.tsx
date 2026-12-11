"use client";

import Image from "next/image";
import Link from "next/link";
import type { ChangeEvent, FormEvent } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { formatIDR } from "@/lib/cashflow";
import {
  createTenantRecordId,
  saveTenantPreview,
  useTenantPreview,
  type TenantTransaction,
} from "@/lib/tenant-preview";
import { TenantFeedbackDialog, type TenantFeedback } from "@/app/tenant/components/TenantFeedbackDialog";
import { TenantNavigation } from "@/app/tenant/components/TenantNavigation";

type TransactionFilter = "all" | "pemasukan" | "pengeluaran";

interface ReceiptFile {
  name: string;
  dataUrl: string;
}

const MAX_RECEIPT_BYTES = 1_000_000;

function formatGroupedDigits(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 16);
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

function formatTransactionDate(value?: string) {
  if (!value) return "Data contoh";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Waktu tidak tersedia";
  return `${new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(date)} WIB`;
}

function readFileAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Berkas tidak dapat dibaca."));
    reader.onerror = () => reject(new Error("Berkas tidak dapat dibaca."));
    reader.readAsDataURL(file);
  });
}

export function TenantTransactions() {
  const { data, storageError } = useTenantPreview();
  const [filter, setFilter] = useState<TransactionFilter>("all");
  const [formOpen, setFormOpen] = useState(false);
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [receipt, setReceipt] = useState<ReceiptFile | null>(null);
  const [receiptError, setReceiptError] = useState("");
  const [readingReceipt, setReadingReceipt] = useState(false);
  const [formError, setFormError] = useState("");
  const [feedback, setFeedback] = useState<TenantFeedback | null>(null);
  const [selectedTransaction, setSelectedTransaction] = useState<TenantTransaction | null>(null);
  const formDialogRef = useRef<HTMLDialogElement>(null);
  const detailDialogRef = useRef<HTMLDialogElement>(null);
  const receiptInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const dialog = formDialogRef.current;
    if (!dialog) return;
    if (formOpen && !dialog.open) dialog.showModal();
    if (!formOpen && dialog.open) dialog.close();
  }, [formOpen]);

  useEffect(() => {
    const dialog = detailDialogRef.current;
    if (!dialog) return;
    if (selectedTransaction && !dialog.open) dialog.showModal();
    if (!selectedTransaction && dialog.open) dialog.close();
  }, [selectedTransaction]);

  const totals = useMemo(() => {
    const incomeTransactions = data.transactions.filter((transaction) => transaction.type === "pemasukan").length;
    const expenseTransactions = data.transactions.filter((transaction) => transaction.type === "pengeluaran").length;
    const income = data.transactions
      .filter((transaction) => transaction.type === "pemasukan" && transaction.source === "pesanan" && transaction.status === "tercatat")
      .reduce((sum, transaction) => sum + transaction.amount, 0);
    const expense = data.transactions
      .filter((transaction) => transaction.type === "pengeluaran" && transaction.status === "tercatat")
      .reduce((sum, transaction) => sum + transaction.amount, 0);
    return { income, expense, balance: income - expense, incomeTransactions, expenseTransactions };
  }, [data.transactions]);

  const filteredTransactions = useMemo(() => data.transactions.filter((transaction) => (
    filter === "all" || transaction.type === filter
  )), [data.transactions, filter]);

  function openExpenseForm() {
    setDescription("");
    setAmount("");
    setNote("");
    setReceipt(null);
    setReceiptError("");
    setFormError("");
    if (receiptInputRef.current) receiptInputRef.current.value = "";
    setFormOpen(true);
  }

  async function selectReceipt(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setReceipt(null);
    setReceiptError("");
    if (!file.type.startsWith("image/") && file.type !== "application/pdf") {
      setReceiptError("Pilih berkas gambar atau PDF.");
      event.target.value = "";
      return;
    }
    if (file.size > MAX_RECEIPT_BYTES) {
      setReceiptError("Ukuran bukti maksimal 1 MB agar dapat disimpan di browser.");
      event.target.value = "";
      return;
    }

    setReadingReceipt(true);
    try {
      setReceipt({ name: file.name, dataUrl: await readFileAsDataUrl(file) });
    } catch {
      setReceiptError("Berkas tidak dapat dibaca. Coba pilih ulang.");
      event.target.value = "";
    } finally {
      setReadingReceipt(false);
    }
  }

  function saveExpense(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanDescription = description.trim();
    const numericAmount = Number(amount.replace(/\D/g, ""));

    if (cleanDescription.length < 3) {
      setFormError("Keterangan pengeluaran minimal 3 karakter.");
      return;
    }
    if (!amount.trim() || !Number.isSafeInteger(numericAmount) || numericAmount < 1) {
      setFormError("Masukkan nominal pengeluaran berupa angka bulat lebih dari Rp 0.");
      return;
    }
    if (readingReceipt) {
      setFormError("Tunggu sampai bukti selesai dimuat.");
      return;
    }

    const transaction: TenantTransaction = {
      id: createTenantRecordId("transaction"),
      description: cleanDescription,
      type: "pengeluaran",
      amount: numericAmount,
      source: "pengeluaran",
      status: "tercatat",
      ...(note.trim() ? { note: note.trim() } : {}),
      ...(receipt ? { receiptName: receipt.name, receiptDataUrl: receipt.dataUrl } : {}),
      createdAt: new Date().toISOString(),
    };
    const saved = saveTenantPreview({ ...data, transactions: [transaction, ...data.transactions] });
    setFormOpen(false);
    setFormError("");
    setFeedback(saved
      ? { tone: "success", title: "Pengeluaran dicatat", message: "Catatan pengeluaran berhasil disimpan." }
      : { tone: "error", title: "Perubahan belum tersimpan", message: "Pengeluaran hanya tampil sementara. Browser tidak dapat menyimpan perubahan ini." });
  }

  const counts = {
    all: data.transactions.length,
    pemasukan: data.transactions.filter((transaction) => transaction.type === "pemasukan").length,
    pengeluaran: data.transactions.filter((transaction) => transaction.type === "pengeluaran").length,
  };
  const selectedOrderItems = selectedTransaction?.items ?? [];
  const selectedOrderTotal = selectedOrderItems.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);

  return (
    <div className="min-h-dvh bg-warm-cream text-charcoal">
      <a href="#transactions-main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-royal-navy focus:px-4 focus:py-3 focus:text-sm focus:font-semibold focus:text-white">
        Langsung ke transaksi
      </a>

      <header className="border-b border-warm-border bg-soft-ivory">
        <div className="mx-auto flex min-h-[68px] max-w-lg items-center justify-between gap-3 px-4 sm:px-5">
          <Link href="/tenant#beranda" aria-label="Growpath, beranda penjual" className="flex min-h-11 items-center gap-3 rounded-lg">
            <Image src="/logo/gowpaths4.png" alt="Logo UTY Growpath" width={40} height={40} priority className="h-10 w-10 object-contain" />
            <span>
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

      <main id="transactions-main" className="mx-auto w-full max-w-lg space-y-5 px-4 pb-[calc(11rem+env(safe-area-inset-bottom))] pt-4 sm:px-5 sm:pt-6">
        <div role={storageError ? "alert" : "status"} className="flex items-start gap-3 rounded-xl border border-amber/60 bg-soft-ivory px-4 py-3">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="mt-0.5 h-5 w-5 shrink-0 text-terracotta"><circle cx="12" cy="12" r="9" /><path d="M12 8v4m0 4h.01" /></svg>
          <p className="text-sm leading-5 text-charcoal">Data pratinjau tersimpan di browser ini. Pemasukan berasal dari pesanan dibayar, pengeluaran dicatat oleh penjual.</p>
        </div>
        {storageError && <p role="alert" className="rounded-xl border border-terracotta/40 bg-soft-ivory px-4 py-3 text-sm text-terracotta">Browser tidak dapat mengakses local storage. Perubahan hanya tampil sementara.</p>}

        <section aria-labelledby="transactions-title" className="relative isolate overflow-hidden rounded-2xl bg-royal-navy p-5 text-white sm:p-6">
          <Image src="/motif/motif2.png" alt="" width={180} height={180} className="pointer-events-none absolute -right-8 -top-8 -z-10 h-32 w-32 object-contain opacity-15" />
          <p className="text-sm font-medium text-white/85">Ringkasan cashflow · {data.tenantName}</p>
          <h1 id="transactions-title" className="mt-1 text-2xl font-semibold tracking-tight">Transaksi</h1>
          <div className="mt-4 border-t border-white/20 pt-4">
            <p className="text-sm text-white/85">Saldo bersih</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{formatIDR(totals.balance)}</p>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-white/25 bg-white/10 p-3">
              <div className="flex items-center gap-2">
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 shrink-0 text-white/90"><path d="M7 17 17 7M7 7h10v10" /></svg>
                <p className="text-xs text-white/85">Pemasukan</p>
              </div>
              <p className="mt-1 text-sm font-semibold tabular-nums">{formatIDR(totals.income)}</p>
              <p className="mt-1 text-xs text-white/80">{totals.incomeTransactions} transaksi</p>
            </div>
            <div className="rounded-xl border border-white/25 bg-white/10 p-3">
              <div className="flex items-center gap-2">
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 shrink-0 text-white/90"><path d="m7 7 10 10m0-10v10H7" /></svg>
                <p className="text-xs text-white/85">Pengeluaran</p>
              </div>
              <p className="mt-1 text-sm font-semibold tabular-nums">{formatIDR(totals.expense)}</p>
              <p className="mt-1 text-xs text-white/80">{totals.expenseTransactions} transaksi</p>
            </div>
          </div>
        </section>

        <section aria-labelledby="history-title" className="space-y-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 id="history-title" className="text-base font-semibold text-royal-navy">Riwayat cashflow</h2>
              <p className="mt-0.5 text-xs text-descriptive">Pemasukan dicatat otomatis dari pesanan.</p>
            </div>
          </div>

          <div role="group" aria-label="Filter jenis transaksi" className="grid grid-cols-3 gap-2">
            {([
              { value: "all", label: "Semua", count: counts.all },
              { value: "pemasukan", label: "Pemasukan", count: counts.pemasukan },
              { value: "pengeluaran", label: "Pengeluaran", count: counts.pengeluaran },
            ] as const).map((item) => (
              <button key={item.value} type="button" aria-pressed={filter === item.value} onClick={() => setFilter(item.value)} className={`min-h-11 rounded-xl border px-2 text-xs font-medium transition-colors sm:text-sm ${filter === item.value ? "border-royal-navy bg-royal-navy text-white" : "border-warm-border bg-soft-ivory text-descriptive hover:border-royal-navy hover:text-royal-navy"}`}>
                {item.label} <span className="tabular-nums">({item.count})</span>
              </button>
            ))}
          </div>

          <ul className="divide-y divide-warm-border rounded-2xl border border-warm-border bg-soft-ivory px-4">
            {filteredTransactions.map((transaction) => (
              <li key={transaction.id} className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-3 py-4 first:pt-4 last:pb-4">
                <span aria-hidden="true" className={`row-span-2 mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${transaction.type === "pemasukan" ? "bg-royal-navy/10 text-royal-navy" : "bg-terracotta/10 text-terracotta"}`}>
                  {transaction.type === "pemasukan"
                    ? <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5"><path d="M7 17 17 7M7 7h10v10" /></svg>
                    : <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5"><path d="m7 7 10 10M17 7v10H7" /></svg>}
                </span>
                <div className="flex min-w-0 items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <p className={`break-words text-sm font-semibold ${transaction.status === "dibatalkan" ? "text-descriptive line-through" : "text-charcoal"}`}>{transaction.description}</p>
                      {transaction.status === "dibatalkan" && <span className="rounded-md bg-warm-cream px-2 py-0.5 text-[11px] font-medium text-descriptive">Dibatalkan</span>}
                    </div>
                    <p className="mt-1 text-xs text-descriptive">
                      {transaction.type === "pemasukan" ? "Pemasukan dari pesanan" : "Pengeluaran penjual"}
                      {transaction.status === "dibatalkan" ? " · Tidak dihitung dalam saldo" : ""}
                    </p>
                    <p className="mt-1 text-xs text-descriptive">{formatTransactionDate(transaction.createdAt)}</p>
                  </div>
                  <p className={`max-w-[48%] shrink-0 break-words text-right text-sm font-semibold tabular-nums ${transaction.status === "dibatalkan" ? "text-descriptive line-through" : transaction.type === "pemasukan" ? "text-royal-navy" : "text-terracotta"}`}>
                    {transaction.type === "pemasukan" ? "+" : "−"} {formatIDR(transaction.amount)}
                  </p>
                </div>
                <div className="min-w-0">
                  {transaction.note && <p className="mt-2 break-words text-sm leading-5 text-charcoal">Catatan: {transaction.note}</p>}
                  <button type="button" onClick={() => setSelectedTransaction(transaction)} className="mt-2 inline-flex min-h-11 w-full items-center justify-between rounded-xl border border-warm-border bg-warm-cream px-3 text-left text-xs font-semibold text-royal-navy transition-colors hover:border-royal-navy hover:bg-soft-ivory active:bg-soft-ivory">
                    <span className="inline-flex items-center gap-2">
                      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4"><path d="M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" /><path d="M14 3v5h5M9 13h6M9 17h6" /></svg>
                      Lihat detail transaksi
                    </span>
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4"><path d="m9 18 6-6-6-6" /></svg>
                  </button>
                </div>
              </li>
            ))}
            {filteredTransactions.length === 0 && (
              <li className="py-8 text-center">
                <p className="text-sm font-medium text-amber-focus">{filter === "all" ? "Belum ada transaksi" : `Belum ada ${filter}`}</p>
                <p className="mt-1 text-sm text-descriptive">{filter === "pemasukan" ? "Pemasukan akan muncul setelah ada pesanan yang dibayar." : filter === "pengeluaran" ? "Catat pengeluaran agar riwayat cashflow tenant tetap lengkap." : "Pemasukan akan muncul dari pesanan, atau catat pengeluaran penjual."}</p>
              </li>
            )}
          </ul>
        </section>
      </main>

      <div className="fixed inset-x-0 bottom-[calc(68px+env(safe-area-inset-bottom))] z-10 border-t border-warm-border bg-soft-ivory/95 px-4 py-2.5 backdrop-blur-sm">
        <div className="mx-auto max-w-lg">
          <button type="button" onClick={openExpenseForm} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-terracotta px-4 text-sm font-semibold text-white hover:bg-terracotta-hover active:bg-terracotta-hover">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-5 w-5"><path d="M12 5v14M5 12h14" /></svg>
            Catat pengeluaran
          </button>
        </div>
      </div>

      <dialog
        ref={formDialogRef}
        aria-labelledby="expense-form-title"
        onClose={() => setFormOpen(false)}
        onClick={(event) => { if (event.target === event.currentTarget) setFormOpen(false); }}
        className="fixed inset-0 m-0 h-full w-full max-h-none max-w-none overflow-visible border-0 bg-transparent p-0 text-charcoal backdrop:bg-charcoal/55"
      >
        <section className="fixed inset-x-0 bottom-0 mx-auto flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-warm-border bg-soft-ivory shadow-xl">
          <header className="flex min-h-14 shrink-0 items-center justify-between border-b border-warm-border px-4 sm:px-5">
            <div>
              <h2 id="expense-form-title" className="text-base font-semibold text-royal-navy">Catat pengeluaran</h2>
            </div>
            <button type="button" onClick={() => setFormOpen(false)} aria-label="Tutup form pengeluaran" className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-descriptive hover:bg-warm-cream">
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="h-5 w-5"><path d="m6 6 12 12M18 6 6 18" /></svg>
            </button>
          </header>

          <form noValidate onSubmit={saveExpense} className="flex min-h-0 flex-1 flex-col">
            <div className="space-y-4 overflow-y-auto px-4 py-4 sm:px-5">
              <div>
                <label htmlFor="expense-description" className="mb-1 block text-sm font-medium text-charcoal">Keterangan <span aria-hidden="true" className="text-terracotta">*</span></label>
                <input id="expense-description" value={description} onChange={(event) => { setDescription(event.target.value); setFormError(""); }} required maxLength={100} placeholder="Contoh: Belanja bahan baku" className="min-h-11 w-full rounded-xl border border-warm-border bg-white px-3 text-sm text-charcoal placeholder:text-descriptive/75" />
              </div>
              <div>
                <label htmlFor="expense-amount" className="mb-1 block text-sm font-medium text-charcoal">Nominal pengeluaran <span aria-hidden="true" className="text-terracotta">*</span></label>
                <div className="expense-amount-field flex min-h-11 items-center gap-2 rounded-xl border border-warm-border bg-white px-3">
                  <span aria-hidden="true" className="shrink-0 text-sm font-medium text-descriptive">Rp</span>
                  <input id="expense-amount" type="text" inputMode="numeric" pattern="[0-9.]*" maxLength={21} value={amount} onChange={(event) => { setAmount(formatGroupedDigits(event.target.value)); setFormError(""); }} required placeholder="0" className="min-h-11 min-w-0 flex-1 bg-transparent text-sm text-charcoal placeholder:text-descriptive/75" />
                </div>
              </div>
              <div>
                <label htmlFor="expense-note" className="mb-1 block text-sm font-medium text-charcoal">Catatan <span className="font-normal text-descriptive">(opsional)</span></label>
                <textarea id="expense-note" value={note} onChange={(event) => setNote(event.target.value)} rows={3} maxLength={300} placeholder="Tambahkan detail jika diperlukan" className="w-full resize-y rounded-xl border border-warm-border bg-white px-3 py-2.5 text-sm text-charcoal placeholder:text-descriptive/75" />
              </div>
              <div>
                <p className="mb-1 block text-sm font-medium text-charcoal">Nota atau bukti <span className="font-normal text-descriptive">(opsional)</span></p>
                <input ref={receiptInputRef} type="file" accept="image/*,application/pdf" onChange={selectReceipt} className="sr-only" tabIndex={-1} aria-label="Pilih file nota atau bukti pengeluaran" />
                <div className="flex min-h-14 items-center justify-between gap-3 rounded-xl border border-warm-border bg-white px-3 py-2 focus-within:border-royal-navy">
                  <p className="min-w-0 truncate text-sm text-descriptive">{readingReceipt ? "Membaca berkas…" : receipt?.name ?? "Gambar atau PDF, maks. 1 MB"}</p>
                  <div className="flex shrink-0 items-center gap-1">
                    {receipt && <button type="button" onClick={() => { setReceipt(null); if (receiptInputRef.current) receiptInputRef.current.value = ""; }} className="min-h-10 rounded-lg px-2 text-xs font-medium text-terracotta hover:bg-terracotta/10">Hapus</button>}
                    <button type="button" onClick={() => receiptInputRef.current?.click()} disabled={readingReceipt} className="min-h-10 rounded-lg bg-warm-cream px-3 text-xs font-semibold text-royal-navy hover:bg-warm-border disabled:cursor-not-allowed disabled:opacity-60">Pilih file</button>
                  </div>
                </div>
                <p className="mt-1 text-xs leading-4 text-descriptive">Bukti disimpan di browser ini bersama data pratinjau.</p>
                {receiptError && <p role="alert" className="mt-1 text-xs text-terracotta">{receiptError}</p>}
              </div>
              {formError && <p role="alert" className="rounded-lg bg-terracotta/10 px-3 py-2 text-sm text-terracotta">{formError}</p>}
            </div>
            <div className="flex shrink-0 gap-3 border-t border-warm-border bg-soft-ivory px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:px-5">
              <button type="button" onClick={() => setFormOpen(false)} className="min-h-12 flex-1 rounded-xl border border-warm-border bg-white px-4 text-sm font-medium text-charcoal hover:bg-warm-cream">Batal</button>
              <button type="submit" disabled={readingReceipt} className="min-h-12 flex-1 rounded-xl bg-terracotta px-4 text-sm font-semibold text-white hover:bg-terracotta-hover disabled:cursor-not-allowed disabled:opacity-60">Simpan pengeluaran</button>
            </div>
          </form>
        </section>
      </dialog>

      <dialog
        ref={detailDialogRef}
        aria-labelledby="transaction-detail-title"
        onClose={() => setSelectedTransaction(null)}
        onClick={(event) => { if (event.target === event.currentTarget) setSelectedTransaction(null); }}
        className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-md overflow-hidden rounded-2xl border border-warm-border bg-soft-ivory p-0 text-charcoal shadow-xl backdrop:bg-charcoal/55"
      >
        {selectedTransaction && (
          <section className="flex max-h-[90dvh] flex-col">
            <header className="flex min-h-14 shrink-0 items-center justify-between border-b border-warm-border px-4 sm:px-5">
              <h2 id="transaction-detail-title" className="text-base font-semibold text-royal-navy">Detail transaksi</h2>
              <button type="button" onClick={() => setSelectedTransaction(null)} aria-label="Tutup detail transaksi" className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-descriptive hover:bg-warm-cream">
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="h-5 w-5"><path d="m6 6 12 12M18 6 6 18" /></svg>
              </button>
            </header>
            <div className="min-h-0 space-y-4 overflow-y-auto px-4 py-4 sm:px-5">
              <div>
                <p className="text-xs font-medium text-descriptive">{selectedTransaction.type === "pemasukan" ? "Pemasukan dari pesanan" : "Pengeluaran penjual"}</p>
                <p className="mt-1 break-words text-lg font-semibold text-charcoal">{selectedTransaction.description}</p>
                {selectedTransaction.type === "pengeluaran" && (
                  <p className={`mt-1 text-xl font-semibold tabular-nums ${selectedTransaction.status === "dibatalkan" ? "text-descriptive line-through" : "text-terracotta"}`}>
                    − {formatIDR(selectedTransaction.amount)}
                  </p>
                )}
              </div>
              <dl className="grid grid-cols-2 gap-3 rounded-xl bg-warm-cream p-3 text-sm">
                <div>
                  <dt className="text-xs text-descriptive">Waktu</dt>
                  <dd className="mt-1 font-medium text-charcoal">{formatTransactionDate(selectedTransaction.createdAt)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-descriptive">Status</dt>
                  <dd className="mt-1 font-medium text-charcoal">{selectedTransaction.status === "dibatalkan" ? "Dibatalkan" : "Tercatat"}</dd>
                </div>
              </dl>
              {selectedTransaction.note && (
                <div>
                  <h3 className="text-sm font-semibold text-royal-navy">Catatan</h3>
                  <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-5 text-charcoal">{selectedTransaction.note}</p>
                </div>
              )}
              {selectedTransaction.type === "pemasukan" ? (
                <div>
                  <h3 className="text-sm font-semibold text-royal-navy">Menu dipesan</h3>
                  {selectedOrderItems.length > 0 ? (
                    <>
                      <ul className="mt-2 divide-y divide-warm-border rounded-xl border border-warm-border bg-white px-3">
                        {selectedOrderItems.map((item, index) => (
                          <li key={`${item.productId ?? item.name}-${index}`} className="flex items-start justify-between gap-3 py-3">
                            <div className="min-w-0">
                              <p className="break-words text-sm font-medium text-charcoal">{item.name}</p>
                              <p className="mt-0.5 text-xs text-descriptive">{item.quantity} × {formatIDR(item.unitPrice)}</p>
                            </div>
                            <p className="shrink-0 text-right text-sm font-semibold tabular-nums text-charcoal">{formatIDR(item.quantity * item.unitPrice)}</p>
                          </li>
                        ))}
                      </ul>
                      <div className="mt-3 flex items-center justify-between gap-3 border-t border-warm-border pt-3">
                        <p className="text-sm font-semibold text-charcoal">Total harga</p>
                        <p className="text-base font-semibold tabular-nums text-royal-navy">{formatIDR(selectedOrderTotal)}</p>
                      </div>
                    </>
                  ) : (
                    <p className="mt-1 text-sm text-descriptive">Rincian menu untuk pesanan ini belum tersedia.</p>
                  )}
                </div>
              ) : (
                <div>
                  <h3 className="text-sm font-semibold text-royal-navy">Nota atau bukti</h3>
                  {selectedTransaction.receiptDataUrl && selectedTransaction.receiptName ? (
                    <div className="mt-2 space-y-2">
                      <p className="break-all text-xs text-descriptive">{selectedTransaction.receiptName}</p>
                      {selectedTransaction.receiptDataUrl.startsWith("data:application/pdf") ? (
                        <iframe src={selectedTransaction.receiptDataUrl} title={`Bukti ${selectedTransaction.description}`} className="h-[55dvh] min-h-64 w-full rounded-xl border border-warm-border bg-white" />
                      ) : (
                        <Image src={selectedTransaction.receiptDataUrl} alt={`Bukti pengeluaran: ${selectedTransaction.receiptName}`} width={1200} height={900} unoptimized className="h-auto max-h-[55dvh] w-full rounded-xl border border-warm-border bg-white object-contain" />
                      )}
                    </div>
                  ) : (
                    <p className="mt-1 text-sm text-descriptive">Tidak ada bukti yang diunggah.</p>
                  )}
                </div>
              )}
            </div>
            <footer className="shrink-0 border-t border-warm-border bg-soft-ivory px-4 py-3 sm:px-5">
              <button type="button" onClick={() => setSelectedTransaction(null)} className="min-h-12 w-full rounded-xl bg-royal-navy px-4 text-sm font-semibold text-white hover:bg-royal-navy-hover">Tutup</button>
            </footer>
          </section>
        )}
      </dialog>

      <TenantFeedbackDialog feedback={feedback} onClose={() => setFeedback(null)} />
      <TenantNavigation />
    </div>
  );
}
