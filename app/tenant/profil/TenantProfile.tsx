"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { formatIDR, formatPhoneDisplay } from "@/lib/cashflow";
import { showModalWithContainerFocus } from "@/lib/dialog-focus";
import { formatBusinessCategory, formatTenantNumber } from "@/lib/tenant";
import {
  changeTenantPassword,
  STORAGE_ERROR_COPY,
  updateTenantProfile,
  useTenantPreview,
} from "@/lib/tenant-preview";
import { TenantFeedbackDialog, type TenantFeedback } from "@/app/tenant/components/TenantFeedbackDialog";
import { RoleLoadingSkeleton } from "@/app/components/RoleLoadingSkeleton";

function ProfileIcon({ name }: { name: "business" | "income" | "expense" | "products" | "transactions" | "account" | "email" | "phone" | "date" | "key" }) {
  if (name === "business") return <><path d="M3 21h18M5 21V7l7-4 7 4v14" /><path d="M9 9h.01M15 9h.01M9 13h.01M15 13h.01M10 21v-4h4v4" /></>;
  if (name === "income") return <path d="M7 17 17 7M7 7h10v10" />;
  if (name === "expense") return <path d="m7 7 10 10M17 7v10H7" />;
  if (name === "products") return <><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" /><path d="m4.5 7.8 7.5 4.4 7.5-4.4M12 12.2V21" /></>;
  if (name === "transactions") return <><path d="M4 5h16M4 12h16M4 19h16" /><circle cx="8" cy="5" r="1" /><circle cx="15" cy="12" r="1" /><circle cx="10" cy="19" r="1" /></>;
  if (name === "account") return <><circle cx="12" cy="8" r="3.5" /><path d="M5 21a7 7 0 0 1 14 0" /></>;
  if (name === "email") return <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>;
  if (name === "phone") return <><path d="M7 3h10v18H7z" /><path d="M10 6h4M11 18h2" /></>;
  if (name === "date") return <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>;
  return <><circle cx="8" cy="15" r="4" /><path d="m11 12 8-8 2 2-2 2 2 2-3 3-2-2-3 3" /></>;
}

function Icon({ name, className = "h-4 w-4" }: { name: Parameters<typeof ProfileIcon>[0]["name"]; className?: string }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}><ProfileIcon name={name} /></svg>;
}

function ProfileMetric({
  label,
  value,
  icon,
  tone,
}: {
  label: string;
  value: string;
  icon: "income" | "expense" | "products" | "transactions";
  tone: "navy" | "terracotta" | "amber" | "neutral";
}) {
  const toneClass = tone === "navy"
    ? "border-royal-navy bg-royal-navy text-white"
    : tone === "terracotta"
      ? "border-terracotta bg-terracotta text-white"
      : tone === "amber"
        ? "border-amber-focus bg-amber-focus text-white"
        : "border-warm-border bg-soft-ivory text-charcoal";

  return (
    <article className={`min-h-[112px] rounded-2xl border p-4 ${toneClass}`}>
      <div className="flex items-center gap-2.5">
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${tone === "neutral" ? "bg-warm-cream text-royal-navy" : "bg-white/15 text-white"}`}>
          <Icon name={icon} className="h-5 w-5" />
        </span>
        <h3 className={`text-xs font-medium leading-4 ${tone === "neutral" ? "text-descriptive" : "text-white/90"}`}>{label}</h3>
      </div>
      <p className="mt-3 break-words text-lg font-semibold tabular-nums">{value}</p>
    </article>
  );
}

function ProfileRow({
  icon,
  label,
  value,
}: {
  icon: Parameters<typeof ProfileIcon>[0]["name"];
  label: string;
  value: string;
}) {
  return (
    <div className="flex gap-3">
      <Icon name={icon} className="mt-0.5 h-4 w-4 shrink-0 text-descriptive" />
      <div className="min-w-0">
        <dt className="text-xs text-descriptive">{label}</dt>
        <dd className="break-words text-sm font-medium text-charcoal">{value}</dd>
      </div>
    </div>
  );
}

const INPUT_CLASS =
  "min-h-11 w-full rounded-xl border border-warm-border bg-white px-3.5 py-2.5 text-sm text-charcoal focus:border-royal-navy focus:outline-none";

function formatJoinedAt(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric" }).format(date);
}

export function TenantProfile() {
  const { data, isLoaded, storageError } = useTenantPreview();
  const [feedback, setFeedback] = useState<TenantFeedback | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editError, setEditError] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const editDialogRef = useRef<HTMLDialogElement>(null);
  const passwordDialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = editDialogRef.current;
    if (!dialog) return;
    if (editOpen && !dialog.open) showModalWithContainerFocus(dialog);
    if (!editOpen && dialog.open) dialog.close();
  }, [editOpen]);

  useEffect(() => {
    const dialog = passwordDialogRef.current;
    if (!dialog) return;
    if (passwordOpen && !dialog.open) showModalWithContainerFocus(dialog);
    if (!passwordOpen && dialog.open) dialog.close();
  }, [passwordOpen]);

  const totals = useMemo(() => {
    const income = data.transactions
      .filter((transaction) => transaction.type === "pemasukan" && transaction.source === "pesanan" && transaction.status === "tercatat")
      .reduce((sum, transaction) => sum + transaction.amount, 0);
    const expense = data.transactions
      .filter((transaction) => transaction.type === "pengeluaran" && transaction.status === "tercatat")
      .reduce((sum, transaction) => sum + transaction.amount, 0);
    return { income, expense, net: income - expense, products: data.products.length, transactions: data.transactions.length };
  }, [data]);

  const joinedLabel = formatJoinedAt(data.joinedAt);
  const displayName = data.sellerName || data.tenantName || "-";
  const initials = displayName.split(/\s+/).slice(0, 2).map((part) => part[0] ?? "").join("");

  function openEditForm() {
    setEditName(data.sellerName);
    setEditPhone(data.phone);
    setEditError("");
    setEditOpen(true);
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (editName.trim().length < 2) {
      setEditError("Nama penjual minimal 2 karakter.");
      return;
    }
    setSavingEdit(true);
    setFeedback({ tone: "progress", title: "Memperbarui profil…", message: "Informasi usaha sedang disimpan." });
    try {
      await updateTenantProfile({ name: editName.trim(), phone: editPhone.trim() });
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : "Perubahan gagal disimpan.";
      setEditError(message);
      setFeedback({ tone: "error", title: "Profil gagal diperbarui", message });
      setSavingEdit(false);
      return;
    }
    setSavingEdit(false);
    setEditOpen(false);
    setFeedback({ tone: "success", title: "Profil diperbarui", message: "Informasi usaha berhasil disimpan." });
  }

  async function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (newPassword.length < 8) {
      setPasswordError("Password baru minimal 8 karakter.");
      return;
    }
    if (newPassword !== confirmation) {
      setPasswordError("Konfirmasi password baru tidak sama.");
      return;
    }
    setSavingPassword(true);
    setFeedback({ tone: "progress", title: "Mengubah password…", message: "Password baru sedang disimpan." });
    try {
      await changeTenantPassword({ currentPassword, newPassword, confirmation });
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : "Password gagal diubah.";
      setPasswordError(message);
      setFeedback({ tone: "error", title: "Password gagal diubah", message });
      setSavingPassword(false);
      return;
    }
    setSavingPassword(false);
    setPasswordOpen(false);
    setCurrentPassword("");
    setNewPassword("");
    setConfirmation("");
    setFeedback({ tone: "success", title: "Password diubah", message: "Gunakan password baru Anda pada login berikutnya." });
  }

  async function logout() {
    try {
      await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
    } catch {
      // Cookie tetap dihapus oleh server kalau respons sempat diterima; kalau
      // gagal total, halaman login tetap bisa dibuka manual.
    }
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- sengaja hard reload buang cache sesi
    window.location.assign("/login");
  }

  if (!isLoaded) {
    return (
      <div className="min-h-dvh bg-warm-cream text-charcoal lg:pl-64">
        <main className="mx-auto w-full max-w-7xl p-4 sm:p-6 lg:px-8 lg:py-6">
          <RoleLoadingSkeleton layout="profile" label="Profil tenant" />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-warm-cream text-charcoal lg:pl-64">
      <a href="#profile-main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-royal-navy focus:px-4 focus:py-3 focus:text-sm focus:font-semibold focus:text-white">
        Langsung ke profil
      </a>

      <header className="border-b border-warm-border bg-soft-ivory">
        <div className="mx-auto flex min-h-[68px] max-w-7xl items-center justify-between gap-3 px-4 sm:px-5 lg:justify-end lg:px-8">
          <Link href="/tenant" aria-label="Growpath, beranda penjual" className="flex min-h-11 items-center gap-3 rounded-lg lg:hidden">
            <Image src="/logo/growpaths4.png" alt="Logo UTY Growpath" width={40} height={40} priority className="h-10 w-10 object-contain" />
            <span>
              <span className="block text-sm font-semibold leading-5 text-royal-navy">Growpath</span>
              <span className="block text-xs leading-4 text-descriptive">Cashflow Penjual</span>
            </span>
          </Link>
        </div>
      </header>

      <main id="profile-main" className="mx-auto w-full max-w-7xl space-y-4 px-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] pt-4 sm:px-5 sm:pt-6 md:grid md:grid-cols-2 md:gap-5 md:space-y-0 md:px-6 lg:px-8 lg:pb-8">
        {storageError && (
          <p role="alert" className="rounded-xl border border-terracotta/40 bg-soft-ivory px-4 py-3 text-sm text-terracotta md:col-span-2">
            {STORAGE_ERROR_COPY}
          </p>
        )}

        <section aria-labelledby="profile-title" className="relative isolate flex h-[224px] flex-col overflow-hidden rounded-2xl bg-charcoal p-5 text-white sm:p-6 md:col-span-2">
          <Image src="/motif/motif2.png" alt="" width={220} height={220} className="pointer-events-none absolute -right-10 -top-10 -z-10 h-40 w-40 object-contain opacity-15" />
          <div className="relative flex items-center gap-4">
            <span aria-hidden="true" className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border border-white/30 bg-white/15 text-xl font-semibold text-white">{initials}</span>
            <div className="min-w-0">
              <h1 id="profile-title" className="break-words text-xl font-semibold">{displayName}</h1>
              <p className="break-all text-base text-white/90">{data.email}</p>
            </div>
          </div>
          <div className="relative mt-5 border-t border-white/25 pt-7">
            <p className="text-sm text-white/85">Saldo Bersih</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{formatIDR(totals.net)}</p>
          </div>
        </section>

        <section aria-labelledby="business-title" className="rounded-2xl border border-warm-border bg-soft-ivory p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 id="business-title" className="flex items-center gap-2 text-base font-semibold text-royal-navy">
              <Icon name="business" className="h-5 w-5 text-terracotta" />
              Informasi Usaha
            </h2>
            <button type="button" onClick={openEditForm} className="min-h-11 rounded-lg border border-warm-border bg-white px-3 text-sm font-medium text-royal-navy hover:border-royal-navy hover:bg-warm-cream">Ubah</button>
          </div>
          <dl className="mt-3 space-y-3">
            <ProfileRow icon="business" label="Nama Usaha" value={data.tenantName || "-"} />
            <ProfileRow icon="business" label="No. Tenant" value={formatTenantNumber(data.tenantNumber)} />
            <ProfileRow icon="phone" label="Telepon" value={formatPhoneDisplay(data.phone)} />
            <ProfileRow icon="business" label="Kategori Usaha" value={formatBusinessCategory(data.businessCategory)} />
            <ProfileRow icon="date" label="Bergabung Sejak" value={joinedLabel} />
          </dl>
        </section>

        <section aria-labelledby="stats-title" className="rounded-2xl border border-warm-border bg-soft-ivory p-4">
          <h2 id="stats-title" className="flex items-center gap-2 text-base font-semibold text-royal-navy">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 text-terracotta"><path d="M4 19V5M4 19h16M7 15l4-4 3 2 6-7" /></svg>
            Ringkasan Statistik
          </h2>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <ProfileMetric label="Pemasukan" value={formatIDR(totals.income)} icon="income" tone="navy" />
            <ProfileMetric label="Pengeluaran" value={formatIDR(totals.expense)} icon="expense" tone="terracotta" />
            <ProfileMetric label="Total Produk" value={String(totals.products)} icon="products" tone="neutral" />
            <ProfileMetric label="Transaksi" value={String(totals.transactions)} icon="transactions" tone="amber" />
          </div>
        </section>

        <section aria-labelledby="account-title" className="rounded-2xl border border-warm-border bg-soft-ivory p-4 md:col-span-2">
          <h2 id="account-title" className="flex items-center gap-2 text-base font-semibold text-royal-navy">
            <Icon name="email" className="h-5 w-5 text-terracotta" />
            Informasi Akun
          </h2>
          <dl className="mt-3 space-y-3 md:grid md:grid-cols-3 md:gap-4 md:space-y-0">
            <ProfileRow icon="email" label="Email" value={data.email || "-"} />
            <ProfileRow icon="account" label="Role" value="Tenant" />
            <ProfileRow icon="date" label="Terdaftar Sejak" value={joinedLabel} />
          </dl>
        </section>

        <section aria-labelledby="password-title" className="rounded-2xl border border-warm-border bg-soft-ivory p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 id="password-title" className="flex items-center gap-2 text-sm font-semibold text-royal-navy">
              <Icon name="key" className="h-5 w-5 text-terracotta" />
              Ubah Password
            </h2>
            <button
              type="button"
              onClick={() => { setCurrentPassword(""); setNewPassword(""); setConfirmation(""); setPasswordError(""); setPasswordOpen(true); }}
              className="min-h-11 rounded-lg border border-warm-border bg-white px-3 text-sm font-medium text-royal-navy hover:border-royal-navy hover:bg-warm-cream"
            >
              Ubah
            </button>
          </div>
          <p className="mt-1 text-xs leading-5 text-descriptive">Untuk keamanan akun, disarankan mengubah password secara berkala.</p>
        </section>

        <section aria-label="Keluar dari akun" className="rounded-2xl border border-warm-border bg-soft-ivory p-3">
          <button type="button" onClick={() => setFeedback({
            tone: "warning",
            title: "Keluar dari akun?",
            message: "Sesi Anda akan diakhiri dan Anda akan kembali ke halaman login.",
            confirmLabel: "Keluar",
            onConfirm: () => { setFeedback(null); void logout(); },
          })} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-terracotta px-4 text-sm font-semibold text-white hover:bg-terracotta-hover">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4"><path d="M10 17l5-5-5-5M15 12H3" /><path d="M12 3h6a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3h-6" /></svg>
            Keluar
          </button>
        </section>
      </main>

      <dialog
        ref={editDialogRef}
        aria-labelledby="edit-profile-title"
        onClose={() => setEditOpen(false)}
        onClick={(event) => { if (event.target === event.currentTarget) setEditOpen(false); }}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-warm-border bg-soft-ivory p-0 text-charcoal shadow-xl backdrop:bg-charcoal/55"
      >
        <form onSubmit={(event) => void saveProfile(event)} className="p-5 sm:p-6">
          <h2 id="edit-profile-title" className="text-lg font-semibold text-royal-navy">Ubah Informasi Usaha</h2>
          <div className="mt-4 space-y-3">
            <label className="block">
              <span className="text-xs font-medium text-descriptive">Nama penjual</span>
              <input value={editName} onChange={(event) => setEditName(event.target.value)} className={`mt-1 ${INPUT_CLASS}`} maxLength={80} required />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-descriptive">Nomor telepon</span>
              <input value={editPhone} onChange={(event) => setEditPhone(event.target.value)} className={`mt-1 ${INPUT_CLASS}`} maxLength={30} inputMode="tel" />
            </label>
            {editError && <p role="alert" className="rounded-lg bg-terracotta/10 px-3 py-2 text-sm text-terracotta">{editError}</p>}
          </div>
          <div className="mt-5 flex gap-3">
            <button type="button" onClick={() => setEditOpen(false)} className="min-h-12 flex-1 rounded-xl border border-warm-border bg-white px-4 text-sm font-medium text-charcoal hover:bg-warm-cream">Batal</button>
            <button type="submit" disabled={savingEdit} className="min-h-12 flex-1 rounded-xl bg-royal-navy px-4 text-sm font-semibold text-white hover:bg-royal-navy-hover disabled:cursor-not-allowed disabled:opacity-60">{savingEdit ? "Menyimpan…" : "Simpan"}</button>
          </div>
        </form>
      </dialog>

      <dialog
        ref={passwordDialogRef}
        aria-labelledby="change-password-title"
        onClose={() => setPasswordOpen(false)}
        onClick={(event) => { if (event.target === event.currentTarget) setPasswordOpen(false); }}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-warm-border bg-soft-ivory p-0 text-charcoal shadow-xl backdrop:bg-charcoal/55"
      >
        <form onSubmit={(event) => void savePassword(event)} className="p-5 sm:p-6">
          <h2 id="change-password-title" className="text-lg font-semibold text-royal-navy">Ubah Password</h2>
          <div className="mt-4 space-y-3">
            <label className="block">
              <span className="text-xs font-medium text-descriptive">Password saat ini</span>
              <input type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} className={`mt-1 ${INPUT_CLASS}`} required />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-descriptive">Password baru</span>
              <input type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} className={`mt-1 ${INPUT_CLASS}`} required />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-descriptive">Ulangi password baru</span>
              <input type="password" autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} className={`mt-1 ${INPUT_CLASS}`} required />
            </label>
            {passwordError && <p role="alert" className="rounded-lg bg-terracotta/10 px-3 py-2 text-sm text-terracotta">{passwordError}</p>}
          </div>
          <div className="mt-5 flex gap-3">
            <button type="button" onClick={() => setPasswordOpen(false)} className="min-h-12 flex-1 rounded-xl border border-warm-border bg-white px-4 text-sm font-medium text-charcoal hover:bg-warm-cream">Batal</button>
            <button type="submit" disabled={savingPassword} className="min-h-12 flex-1 rounded-xl bg-royal-navy px-4 text-sm font-semibold text-white hover:bg-royal-navy-hover disabled:cursor-not-allowed disabled:opacity-60">{savingPassword ? "Menyimpan…" : "Simpan"}</button>
          </div>
        </form>
      </dialog>

      <TenantFeedbackDialog feedback={feedback} onClose={() => setFeedback(null)} />
    </div>
  );
}
