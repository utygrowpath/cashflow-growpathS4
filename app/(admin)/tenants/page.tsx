"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Tenant,
  TenantStatus,
  addAdminTenant,
  deleteAdminTenant,
  updateAdminTenant,
  useAdminStore,
} from "@/app/(admin)/lib/admin-store";
import { errorMessage } from "@/lib/api";
import { formatPhoneDisplay } from "@/lib/cashflow";
import { showModalWithContainerFocus } from "@/lib/dialog-focus";
import { CLUSTER_OPTIONS, formatTenantNumber, TENANT_TYPE_LABELS, type TenantType } from "@/lib/tenant";
import { RoleLoadingSkeleton } from "@/app/components/RoleLoadingSkeleton";
import { TenantPasswordResetModal } from "@/app/(admin)/components/TenantPasswordResetModal";

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function statusLabel(status: TenantStatus): string {
  if (status === "aktif") return "Aktif";
  if (status === "menunggu") return "Menunggu";
  return "Nonaktif";
}

function statusBadgeClass(status: TenantStatus): string {
  if (status === "aktif") {
    return "bg-emerald-50 text-emerald-700 border-emerald-200";
  }
  if (status === "menunggu") {
    return "bg-amber-50 text-amber-700 border-amber-200";
  }
  return "bg-slate-100 text-slate-600 border-slate-200";
}

/** Nilai enum `cluster` di DB — satu sumber dari lib/tenant.ts. */
const CLUSTERS = CLUSTER_OPTIONS;

export default function TenantsPage() {
  const { isLoaded, settings } = useAdminStore();
  const hideData = settings.previewHideData;

  // Daftar tenant diambil sendiri saat halaman dibuka (bukan lewat bootstrap)
  // supaya dashboard tidak ikut memuatnya.
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [tenantsLoaded, setTenantsLoaded] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    // Tunggu bootstrap: selain settings (mode sembunyikan data) sudah final,
    // Strict Mode melakukan mount dua kali di dev — jadi fetch jalan tepat
    // satu kali setelah isLoaded berubah, bukan dua.
    if (!isLoaded || hideData) return;
    let cancelled = false;
    fetch("/api/admin/tenants", { cache: "no-store", credentials: "same-origin" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Gagal memuat data tenant.");
        return (await response.json()) as { tenants?: Tenant[] };
      })
      .then((data) => {
        if (cancelled) return;
        setTenants(Array.isArray(data.tenants) ? data.tenants : []);
        setTenantsLoaded(true);
      })
      .catch(() => {
        // Tampilkan keadaan kosong daripada daftar usang diam-diam.
        if (!cancelled) {
          setTenants([]);
          setTenantsLoaded(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isLoaded, hideData, reloadKey]);

  const visibleTenants = useMemo(
    () => (hideData ? [] : [...tenants].sort((left, right) => {
      if (left.tenantNumber == null) return right.tenantNumber == null ? left.name.localeCompare(right.name) : 1;
      if (right.tenantNumber == null) return -1;
      return left.tenantNumber - right.tenantNumber || left.name.localeCompare(right.name);
    })),
    [hideData, tenants]
  );

  const [search, setSearch] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTenantId, setEditingTenantId] = useState<string | null>(null);
  const [detailTenant, setDetailTenant] = useState<Tenant | null>(null);
  const [resetPasswordTenant, setResetPasswordTenant] = useState<Tenant | null>(null);
  const [tenantToDelete, setTenantToDelete] = useState<Tenant | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Form state matching table columns
  const [tenantType, setTenantType] = useState<TenantType | "">("");
  const [npm, setNpm] = useState("");
  const [picName, setPicName] = useState("");
  const [email, setEmail] = useState("");
  const [prodi, setProdi] = useState("");
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState<TenantStatus>("aktif");
  const [tenantNumber, setTenantNumber] = useState("");
  const [eventDay, setEventDay] = useState<"" | "1" | "2">("");
  const [eventDayOpen, setEventDayOpen] = useState(false);
  const [activeEventDayIndex, setActiveEventDayIndex] = useState(0);
  const [tenantTypeOpen, setTenantTypeOpen] = useState(false);
  const [activeTenantTypeIndex, setActiveTenantTypeIndex] = useState(0);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [activeCategoryIndex, setActiveCategoryIndex] = useState(0);
  const [statusOpen, setStatusOpen] = useState(false);
  const [activeStatusIndex, setActiveStatusIndex] = useState(0);
  const categoryButtonRef = useRef<HTMLButtonElement>(null);
  const categoryOptionRefs = useRef<Array<HTMLDivElement | null>>([]);
  const deleteDialogRef = useRef<HTMLDialogElement>(null);
  const [contact, setContact] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (categoryOpen) categoryOptionRefs.current[activeCategoryIndex]?.focus();
  }, [categoryOpen, activeCategoryIndex]);

  useEffect(() => {
    if (!detailTenant) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setDetailTenant(null);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [detailTenant]);

  useEffect(() => {
    const dialog = deleteDialogRef.current;
    if (!dialog) return;
    if (tenantToDelete && !dialog.open) showModalWithContainerFocus(dialog);
    if (!tenantToDelete && dialog.open) dialog.close();
  }, [tenantToDelete]);

  const filteredTenants = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return visibleTenants;
    return visibleTenants.filter((t) => {
      const hay = `${t.tenantType ?? ""} ${t.tenantNumber ?? ""} ${t.username ?? ""} ${t.npm ?? ""} ${t.picName} ${t.email ?? ""} ${t.prodi ?? ""} ${t.name} ${t.cluster} ${t.contact} ${t.status}`.toLowerCase();
      return hay.includes(q);
    });
  }, [visibleTenants, search]);

  const activeTenantCount = useMemo(
    () => visibleTenants.filter((t) => t.status === "aktif").length,
    [visibleTenants]
  );

  const inactiveTenantCount = useMemo(
    () => visibleTenants.filter((t) => t.status !== "aktif").length,
    [visibleTenants]
  );

  function resetForm() {
    setEditingTenantId(null);
    setTenantType("");
    setNpm("");
    setPicName("");
    setEmail("");
    setProdi("");
    setName("");
    setUsername("");
    setCategory("");
    setCategoryOpen(false);
    setStatus("aktif");
    setTenantNumber("");
    setEventDay("");
    setContact("");
    setFormError(null);
  }

  function openAddModal() {
    resetForm();
    setIsModalOpen(true);
  }

  function openEditModal(tenant: Tenant) {
    setEditingTenantId(tenant.id);
    setTenantType(tenant.tenantType ?? "");
    setNpm(tenant.npm ?? "");
    setPicName(tenant.picName);
    setEmail(tenant.email ?? "");
    setProdi(tenant.prodi ?? "");
    setName(tenant.name);
    setUsername(tenant.username ?? "");
    setCategory(tenant.cluster);
    setCategoryOpen(false);
    setActiveCategoryIndex(Math.max(0, CLUSTERS.indexOf(tenant.cluster as (typeof CLUSTERS)[number])));
    setStatus(tenant.status);
    setTenantNumber(tenant.tenantNumber == null ? "" : String(tenant.tenantNumber));
    setEventDay(tenant.eventDay === 1 ? "1" : tenant.eventDay === 2 ? "2" : "");
    setContact(tenant.contact === "-" ? "" : tenant.contact);
    setFormError(null);
    setIsModalOpen(true);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving) return;
    if (!tenantType) {
      setFormError("Pilih jenis tenant.");
      return;
    }
    if (
      (tenantType === "kwu" && npm.trim().length < 2) ||
      picName.trim().length < 2 ||
      email.trim().length < 3 ||
      (tenantType === "kwu" && prodi.trim().length < 2) ||
      name.trim().length < 2 ||
      category.trim().length < 2
    ) {
      setFormError(
        tenantType === "kwu"
          ? "Lengkapi NPM, nama, email, prodi, nama usaha, dan kategori dengan benar."
          : "Lengkapi nama, email, nama usaha, dan kategori dengan benar."
      );
      return;
    }
    if (!(CLUSTERS as readonly string[]).includes(category.trim())) {
      setFormError(`Klaster tidak dikenal. Gunakan salah satu: ${CLUSTERS.join(", ")}.`);
      return;
    }
    const parsedTenantNumber = tenantNumber.trim() ? Number(tenantNumber) : null;
    const parsedEventDay = eventDay === "1" ? 1 : eventDay === "2" ? 2 : null;
    if (parsedTenantNumber !== null && (!Number.isSafeInteger(parsedTenantNumber) || parsedTenantNumber < 1)) {
      setFormError("Nomor tenant harus berupa bilangan bulat positif.");
      return;
    }
    if (
      parsedTenantNumber !== null &&
      tenants.some(
        (tenant) =>
          (tenant.eventDay ?? null) === parsedEventDay &&
          tenant.tenantNumber === parsedTenantNumber &&
          tenant.id !== editingTenantId
      )
    ) {
      setFormError(
        parsedEventDay
          ? `Nomor tenant ${parsedTenantNumber} sudah dipakai di Day ${parsedEventDay}.`
          : "Nomor tenant sudah dipakai tenant lain."
      );
      return;
    }

    setIsSaving(true);
    try {
      if (editingTenantId) {
        await updateAdminTenant(editingTenantId, {
          tenantType,
          npm: tenantType === "kwu" ? npm.trim() : undefined,
          picName: picName.trim(),
          email: email.trim(),
          prodi: tenantType === "kwu" ? prodi.trim() : undefined,
          name: name.trim(),
          cluster: category.trim(),
          tenantNumber: parsedTenantNumber,
          eventDay: parsedEventDay,
          status,
          contact: contact.trim() || "-",
        });
        setFeedback(`Data tenant ${name.trim()} berhasil diperbarui.`);
      } else {
        const tenant = await addAdminTenant({
          boothCode: "",
          tenantNumber: parsedTenantNumber,
          eventDay: parsedEventDay,
          tenantType,
          username: username.trim() || undefined,
          npm: tenantType === "kwu" ? npm.trim() : undefined,
          picName: picName.trim(),
          email: email.trim(),
          prodi: tenantType === "kwu" ? prodi.trim() : undefined,
          name: name.trim(),
          cluster: category.trim(),
          contact: contact.trim() || "-",
          feeAmount: 0,
          paid: status === "aktif",
          status,
          hasProducts: true,
        });
        setFeedback(`Tenant ${tenant.name} berhasil ditambahkan.`);
      }
      // Muat ulang daftar dari server supaya isyarat (mis. ada produk) ikut segar.
      setReloadKey((key) => key + 1);
    } catch (error) {
      setFormError(errorMessage(error));
      setIsSaving(false);
      return;
    }

    setIsSaving(false);
    resetForm();
    setIsModalOpen(false);
  }

  async function confirmDelete() {
    if (!tenantToDelete || isDeleting) return;
    setIsDeleting(true);
    try {
      await deleteAdminTenant(tenantToDelete.id);
    } catch (error) {
      setDeleteError(errorMessage(error));
      return;
    } finally {
      setIsDeleting(false);
    }
    setTenantToDelete(null);
    setFeedback(`Tenant ${tenantToDelete.name} berhasil dihapus.`);
    setReloadKey((key) => key + 1);
  }

  // Tunggu juga daftar tenant (bukan saat mode sembunyikan data) supaya
  // tabel tidak berkedip dari kosong ke terisi.
  if (!isLoaded || (!hideData && !tenantsLoaded)) {
    return <RoleLoadingSkeleton layout="table" label="Data tenant" />;
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-royal-navy sm:text-2xl">
          Manajemen Tenant
        </h1>
        <p className="mt-1 text-sm text-descriptive">
          Kelola akun tenant untuk pencatatan cashflow
        </p>
      </div>

      {/* 3 Summary Cards (1 col HP -> 2 col iPad -> 3 col Desktop) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
        <div className="flex items-center justify-between rounded-2xl bg-charcoal p-4 text-white sm:p-5">
          <div>
            <p className="text-xs font-medium text-white/80">Total Tenant</p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-white">
              {visibleTenants.length}
            </p>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              className="h-5 w-5"
            >
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl bg-royal-navy p-4 text-white sm:p-5">
          <div>
            <p className="text-xs font-medium text-white/80">
              Tenant Aktif
            </p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-white">
              {activeTenantCount}
            </p>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              className="h-5 w-5"
            >
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl bg-[#8E4B3E] p-4 text-white sm:col-span-2 sm:p-5 xl:col-span-1">
          <div>
            <p className="text-xs font-medium text-white/80">Tenant Menunggu/Non-Aktif</p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-white">
              {inactiveTenantCount}
            </p>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              className="h-5 w-5"
            >
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
          </div>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-col gap-2.5 rounded-xl border border-royal-navy/30 bg-soft-ivory px-4 py-3 text-sm text-charcoal sm:flex-row sm:items-center sm:justify-between"
        >
          <span className="break-words">{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-warm-border bg-warm-cream px-3.5 text-xs font-semibold text-royal-navy transition-colors hover:bg-warm-border/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Daftar Tenant Toolbar & Table */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-charcoal">
              Daftar Tenant
            </h2>
            <p className="text-xs text-descriptive">
              Total {visibleTenants.length} tenant terdaftar
            </p>
          </div>

          <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:items-center">
            <div className="relative w-full sm:w-60">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-descriptive"
              >
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari tenant..."
                aria-label="Cari tenant"
                className="min-h-11 w-full rounded-xl border border-warm-border bg-white pl-10 pr-3.5 text-base text-charcoal placeholder:text-descriptive focus:border-royal-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus sm:text-sm"
              />
            </div>

            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-royal-navy px-4 text-sm font-semibold text-white transition-colors hover:bg-royal-navy-hover active:bg-royal-navy/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="h-4 w-4"
              >
                <path d="M12 5v14M5 12h14" />
              </svg>
              <span>Tambah Tenant</span>
            </button>
          </div>
        </div>

        {/* Mobile Card View (< 768px) */}
        <div className="space-y-3 md:hidden">
          {filteredTenants.length === 0 ? (
            <div className="rounded-2xl border border-warm-border bg-white px-4 py-10 text-center text-sm text-descriptive">
              Belum ada data tenant yang sesuai.
            </div>
          ) : (
            filteredTenants.map((tenant) => (
              <article
                key={tenant.id}
                className="space-y-3 rounded-2xl border border-warm-border bg-white p-4"
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="min-w-0">
                    <h3 className="break-words text-base font-semibold text-charcoal">
                      {tenant.name}
                    </h3>
                    <p className="mt-0.5 break-words text-xs text-descriptive">
                      {tenant.picName} ·{" "}
                      {tenant.tenantType
                        ? TENANT_TYPE_LABELS[tenant.tenantType]
                        : "Jenis belum ditentukan"}
                    </p>
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusBadgeClass(tenant.status)}`}
                  >
                    {statusLabel(tenant.status)}
                  </span>
                </div>

                <dl className="grid grid-cols-2 gap-2 rounded-xl border border-warm-border bg-soft-ivory p-3 text-xs">
                  <div>
                    <dt className="text-descriptive">No. Tenant</dt>
                    <dd className="mt-0.5 flex flex-wrap items-center gap-1.5 font-medium text-charcoal">
                      <span>
                        {tenant.tenantNumber == null
                          ? "Belum ditentukan"
                          : formatTenantNumber(tenant.tenantNumber)}
                      </span>
                      {tenant.eventDay ? (
                        <span className="inline-flex items-center rounded-full border border-royal-navy/20 bg-royal-navy/10 px-2 py-0.5 text-[11px] font-medium text-royal-navy">
                          Day {tenant.eventDay}
                        </span>
                      ) : null}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-descriptive">Kategori</dt>
                    <dd className="mt-0.5 break-words font-medium text-charcoal">
                      {tenant.cluster || "-"}
                    </dd>
                  </div>
                  <div className="col-span-2 border-t border-warm-border/60 pt-2">
                    <dt className="text-descriptive">Telepon</dt>
                    <dd className="mt-0.5 font-mono text-charcoal">
                      {formatPhoneDisplay(tenant.contact)}
                    </dd>
                  </div>
                </dl>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDetailTenant(tenant)}
                    className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-warm-border bg-white px-2.5 text-xs font-semibold text-charcoal transition-colors hover:bg-soft-ivory active:bg-warm-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
                  >
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      className="h-4 w-4 shrink-0 text-royal-navy"
                    >
                      <circle cx="12" cy="12" r="10" />
                      <path d="M12 16v-4" />
                      <path d="M12 8h.01" />
                    </svg>
                    <span>Detail</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(tenant)}
                    className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-warm-border bg-white px-2.5 text-xs font-semibold text-charcoal transition-colors hover:bg-soft-ivory active:bg-warm-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
                  >
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      className="h-4 w-4 shrink-0 text-royal-navy"
                    >
                      <path d="M12 20h9" />
                      <path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4Z" />
                    </svg>
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setResetPasswordTenant(tenant)}
                    className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-warm-border bg-white px-2.5 text-xs font-semibold text-charcoal transition-colors hover:bg-soft-ivory active:bg-warm-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
                  >
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      className="h-4 w-4 shrink-0 text-royal-navy"
                    >
                      <circle cx="7.5" cy="15.5" r="4.5" />
                      <path d="m21 2-9.6 9.6" />
                      <path d="m15.5 7.5 3 3L22 7l-3-3" />
                    </svg>
                    <span>Reset Sandi</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteError(null);
                      setTenantToDelete(tenant);
                    }}
                    className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-white px-2.5 text-xs font-semibold text-red-600 transition-colors hover:bg-red-50 active:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
                  >
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      className="h-4 w-4 shrink-0"
                    >
                      <path d="M3 6h18" />
                      <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                      <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                    </svg>
                    <span>Hapus</span>
                  </button>
                </div>
              </article>
            ))
          )}
        </div>

        {/* Tablet (iPad) & Desktop Table (>= 768px) */}
        <div className="hidden overflow-x-auto rounded-2xl border border-warm-border bg-white md:block">
          <table className="w-full min-w-[820px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-warm-border bg-soft-ivory/60 text-[11px] font-semibold uppercase tracking-wider text-descriptive">
                <th className="px-4 py-3.5">JENIS TENANT</th>
                <th className="px-4 py-3.5">NO. TENANT</th>
                <th className="px-4 py-3.5">NAMA PEMILIK</th>
                <th className="px-4 py-3.5">NAMA USAHA</th>
                <th className="px-4 py-3.5">KATEGORI</th>
                <th className="px-4 py-3.5">TELEPON</th>
                <th className="px-4 py-3.5">STATUS</th>
                <th className="px-4 py-3.5 text-right">AKSI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-warm-border/70">
              {filteredTenants.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-10 text-center text-sm text-descriptive"
                  >
                    Belum ada data tenant yang sesuai.
                  </td>
                </tr>
              ) : (
                filteredTenants.map((tenant) => (
                  <tr
                    key={tenant.id}
                    className="transition-colors hover:bg-soft-ivory/40"
                  >
                    <td className="whitespace-nowrap px-4 py-3.5 text-charcoal">
                      {tenant.tenantType
                        ? TENANT_TYPE_LABELS[tenant.tenantType]
                        : "Belum ditentukan"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 font-medium text-charcoal">
                      <p>
                        {tenant.tenantNumber == null
                          ? "Belum ditentukan"
                          : formatTenantNumber(tenant.tenantNumber)}
                      </p>
                      {tenant.eventDay ? (
                        <span className="mt-1 inline-flex items-center rounded-full border border-royal-navy/20 bg-royal-navy/10 px-2 py-0.5 text-[11px] font-medium text-royal-navy">
                          Day {tenant.eventDay}
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3.5 text-charcoal">
                      <p className="font-medium">{tenant.picName}</p>
                    </td>
                    <td className="px-4 py-3.5 font-medium text-charcoal">
                      {tenant.name}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-descriptive">
                      {tenant.cluster || "-"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-descriptive">
                      {formatPhoneDisplay(tenant.contact)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusBadgeClass(tenant.status)}`}
                      >
                        {statusLabel(tenant.status)}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setDetailTenant(tenant)}
                          aria-label={`Info ${tenant.name}`}
                          title="Lihat detail tenant"
                          className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-xl border border-warm-border text-descriptive transition-colors hover:bg-soft-ivory hover:text-royal-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
                        >
                          <svg
                            aria-hidden="true"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            className="h-4 w-4"
                          >
                            <circle cx="12" cy="12" r="10" />
                            <path d="M12 16v-4" />
                            <path d="M12 8h.01" />
                          </svg>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(tenant)}
                          aria-label={`Edit ${tenant.name}`}
                          title="Edit tenant"
                          className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-xl border border-warm-border text-descriptive transition-colors hover:bg-soft-ivory hover:text-royal-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
                        >
                          <svg
                            aria-hidden="true"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            className="h-4 w-4"
                          >
                            <path d="M12 20h9" />
                            <path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4Z" />
                          </svg>
                        </button>
                        <button
                          type="button"
                          onClick={() => setResetPasswordTenant(tenant)}
                          aria-label={`Reset password ${tenant.name}`}
                          title="Reset password tenant"
                          className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-xl border border-warm-border text-descriptive transition-colors hover:bg-soft-ivory hover:text-royal-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
                        >
                          <svg
                            aria-hidden="true"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            className="h-4 w-4"
                          >
                            <circle cx="7.5" cy="15.5" r="4.5" />
                            <path d="m21 2-9.6 9.6" />
                            <path d="m15.5 7.5 3 3L22 7l-3-3" />
                          </svg>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteError(null);
                            setTenantToDelete(tenant);
                          }}
                          aria-label={`Hapus ${tenant.name}`}
                          className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-xl border border-warm-border text-red-500 transition-colors hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
                        >
                          <svg
                            aria-hidden="true"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            className="h-4 w-4"
                          >
                            <path d="M3 6h18" />
                            <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                            <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                          </svg>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal Tambah / Edit Tenant */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="tenant-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-warm-border bg-white shadow-xl">
            <div className="flex shrink-0 items-center justify-between border-b border-warm-border px-4 py-3 sm:px-6">
              <h2
                id="tenant-modal-title"
                className="text-lg font-semibold text-royal-navy"
              >
                {editingTenantId ? "Edit Tenant" : "Tambah Tenant"}
              </h2>
              <button
                type="button"
                onClick={() => {
                  resetForm();
                  setIsModalOpen(false);
                }}
                aria-label="Tutup form tenant"
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-sm text-descriptive hover:bg-soft-ivory"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
              <div className="mobile-scroll-region min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6">
              {formError && (
                <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {formError}
                </p>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="tenant-number" className="mb-1 block text-xs font-medium text-charcoal">No. Tenant</label>
                  <input
                    id="tenant-number"
                    type="number"
                    min={1}
                    step={1}
                    inputMode="numeric"
                    value={tenantNumber}
                    onChange={(event) => setTenantNumber(event.target.value)}
                    placeholder="Belum ditentukan"
                    className="min-h-11 w-full rounded-xl border border-warm-border px-3 text-base text-charcoal focus:border-royal-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus sm:text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="tenant-event-day" className="mb-1 block text-xs font-medium text-charcoal">Hari Pelaksanaan</label>
                  <div className="relative">
                    <button
                      id="tenant-event-day"
                      type="button"
                      aria-haspopup="listbox"
                      aria-expanded={eventDayOpen}
                      onClick={() => {
                        const idx = ["", "1", "2"].indexOf(eventDay);
                        setActiveEventDayIndex(Math.max(0, idx));
                        setEventDayOpen((prev) => !prev);
                        setTenantTypeOpen(false);
                        setCategoryOpen(false);
                        setStatusOpen(false);
                      }}
                      className="flex h-11 w-full cursor-pointer items-center justify-between rounded-xl border border-warm-border bg-soft-ivory pl-3 pr-0 text-left text-sm transition-colors hover:border-royal-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
                    >
                      <span className={eventDay ? "text-charcoal" : "text-descriptive"}>
                        {eventDay === "1"
                          ? "Day 1"
                          : eventDay === "2"
                            ? "Day 2"
                            : "Belum dijadwalkan"}
                      </span>
                      <span aria-hidden="true" className="flex h-11 w-10 shrink-0 items-center justify-center rounded-r-[11px] border-l border-warm-border bg-warm-cream text-royal-navy">
                        <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                          <path d={eventDayOpen ? "m5 12.5 5-5 5 5" : "m5 7.5 5 5 5-5"} />
                        </svg>
                      </span>
                    </button>
                    {eventDayOpen && (
                      <div
                        role="listbox"
                        aria-labelledby="tenant-event-day"
                        className="absolute inset-x-0 top-full z-30 mt-1.5 space-y-1 rounded-xl border border-warm-border bg-soft-ivory p-1.5 shadow-lg"
                      >
                        {(
                          [
                            { value: "", label: "Belum dijadwalkan" },
                            { value: "1", label: "Day 1" },
                            { value: "2", label: "Day 2" },
                          ] as const
                        ).map((option, index) => {
                          const selected = eventDay === option.value;
                          const isActive = activeEventDayIndex === index;
                          return (
                            <div
                              key={option.value || "none"}
                              role="option"
                              aria-selected={selected}
                              onMouseEnter={() => setActiveEventDayIndex(index)}
                              onClick={() => {
                                setEventDay(option.value);
                                setEventDayOpen(false);
                              }}
                              className={`flex min-h-11 cursor-pointer items-center justify-between rounded-lg px-3 text-sm transition-colors ${
                                isActive
                                  ? "bg-royal-navy text-white"
                                  : "text-charcoal hover:bg-warm-cream"
                              }`}
                            >
                              <span>{option.label}</span>
                              {selected && <span aria-hidden="true" className="font-semibold">✓</span>}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
                <div>
                  <label htmlFor="tenant-type" className="mb-1 block text-xs font-medium text-charcoal">Jenis Tenant</label>
                  <div className="relative">
                    <button
                      id="tenant-type"
                      type="button"
                      aria-haspopup="listbox"
                      aria-expanded={tenantTypeOpen}
                      onClick={() => {
                        setActiveTenantTypeIndex(tenantType === "umum" ? 1 : 0);
                        setTenantTypeOpen((prev) => !prev);
                        setCategoryOpen(false);
                        setStatusOpen(false);
                      }}
                      className="flex h-11 w-full cursor-pointer items-center justify-between rounded-xl border border-warm-border bg-soft-ivory pl-3 pr-0 text-left text-sm transition-colors hover:border-royal-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
                    >
                      <span className={tenantType ? "text-charcoal" : "text-descriptive"}>
                        {tenantType === "kwu"
                          ? "Tenant KWU"
                          : tenantType === "umum"
                            ? "Tenant Umum"
                            : "Pilih jenis"}
                      </span>
                      <span aria-hidden="true" className="flex h-11 w-10 shrink-0 items-center justify-center rounded-r-[11px] border-l border-warm-border bg-warm-cream text-royal-navy">
                        <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                          <path d={tenantTypeOpen ? "m5 12.5 5-5 5 5" : "m5 7.5 5 5 5-5"} />
                        </svg>
                      </span>
                    </button>
                    {tenantTypeOpen && (
                      <div
                        role="listbox"
                        aria-labelledby="tenant-type"
                        className="mt-1.5 space-y-1 rounded-xl border border-warm-border bg-soft-ivory p-1.5"
                      >
                        {[
                          { value: "kwu" as const, label: "Tenant KWU" },
                          { value: "umum" as const, label: "Tenant Umum" },
                        ].map((option, index) => {
                          const selected = tenantType === option.value;
                          const isActive = activeTenantTypeIndex === index;
                          return (
                            <div
                              key={option.value}
                              role="option"
                              aria-selected={selected}
                              onMouseEnter={() => setActiveTenantTypeIndex(index)}
                              onClick={() => {
                                setTenantType(option.value);
                                setTenantTypeOpen(false);
                              }}
                              className={`flex min-h-11 cursor-pointer items-center justify-between rounded-lg px-3 text-sm transition-colors ${
                                isActive
                                  ? "bg-royal-navy text-white"
                                  : "text-charcoal hover:bg-warm-cream"
                              }`}
                            >
                              <span>{option.label}</span>
                              {selected && <span aria-hidden="true" className="font-semibold">✓</span>}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {tenantType === "kwu" && (
                  <div>
                    <label htmlFor="tenant-npm" className="mb-1 block text-xs font-medium text-charcoal">NPM</label>
                    <input
                      id="tenant-npm"
                      type="text"
                      inputMode="numeric"
                      required
                      value={npm}
                      onChange={(e) => setNpm(e.target.value)}
                      placeholder="Contoh: 20230001"
                      className="min-h-11 w-full rounded-xl border border-warm-border px-3 text-base text-charcoal focus:border-royal-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus sm:text-sm"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="tenant-owner-name" className="mb-1 block text-xs font-medium text-charcoal">Nama Pemilik</label>
                  <input
                    id="tenant-owner-name"
                    type="text"
                    required
                    value={picName}
                    onChange={(e) => setPicName(e.target.value)}
                    placeholder="Contoh: Ayu Pratama"
                    className="min-h-11 w-full rounded-xl border border-warm-border px-3 text-base text-charcoal focus:border-royal-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus sm:text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="tenant-email" className="mb-1 block text-xs font-medium text-charcoal">Email</label>
                  <input
                    id="tenant-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="tenant@growpath.test"
                    className="min-h-11 w-full rounded-xl border border-warm-border px-3 text-base text-charcoal focus:border-royal-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus sm:text-sm"
                  />
                </div>

                {tenantType === "kwu" && (
                  <div>
                    <label htmlFor="tenant-prodi" className="mb-1 block text-xs font-medium text-charcoal">Program Studi</label>
                    <input
                      id="tenant-prodi"
                      type="text"
                      required
                      value={prodi}
                      onChange={(e) => setProdi(e.target.value)}
                      placeholder="Contoh: Manajemen"
                      className="min-h-11 w-full rounded-xl border border-warm-border px-3 text-base text-charcoal focus:border-royal-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus sm:text-sm"
                    />
                  </div>
                )}

                {editingTenantId ? (
                  <div>
                    <span className="mb-1 block text-xs font-medium text-charcoal">Username</span>
                    <p className="flex min-h-11 items-center rounded-xl border border-warm-border bg-warm-cream px-3 text-sm text-charcoal">
                      {username ? `@${username}` : "Belum ada username"}
                    </p>
                  </div>
                ) : (
                  <div>
                    <label htmlFor="tenant-username" className="mb-1 block text-xs font-medium text-charcoal">Username</label>
                    <input
                      id="tenant-username"
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Opsional untuk akun manual"
                      className="min-h-11 w-full rounded-xl border border-warm-border px-3 text-base text-charcoal focus:border-royal-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus sm:text-sm"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="tenant-business-name" className="mb-1 block text-xs font-medium text-charcoal">Nama Usaha</label>
                  <input
                    id="tenant-business-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Contoh: Kedai Padi"
                    className="min-h-11 w-full rounded-xl border border-warm-border px-3 text-base text-charcoal focus:border-royal-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus sm:text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="tenant-category" className="mb-1 block text-xs font-medium text-charcoal">Kategori Usaha</label>
                  <div className="relative">
                    <button
                      ref={categoryButtonRef}
                      id="tenant-category"
                      type="button"
                      aria-haspopup="listbox"
                      aria-expanded={categoryOpen}
                      onClick={() => {
                        setActiveCategoryIndex(Math.max(0, CLUSTERS.indexOf(category as (typeof CLUSTERS)[number])));
                        setCategoryOpen((previous) => !previous);
                        setTenantTypeOpen(false);
                        setStatusOpen(false);
                      }}
                      onKeyDown={(event) => {
                        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                          event.preventDefault();
                          setActiveCategoryIndex(Math.max(0, CLUSTERS.indexOf(category as (typeof CLUSTERS)[number])));
                          setCategoryOpen(true);
                        }
                      }}
                      className="flex h-11 w-full cursor-pointer items-center justify-between rounded-xl border border-warm-border bg-soft-ivory pl-3 pr-0 text-left text-sm transition-colors hover:border-royal-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
                    >
                      <span className={category ? "text-charcoal" : "text-descriptive"}>
                        {category || "Pilih kategori usaha"}
                      </span>
                      <span aria-hidden="true" className="flex h-11 w-10 shrink-0 items-center justify-center rounded-r-[11px] border-l border-warm-border bg-warm-cream text-royal-navy">
                        <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                          <path d={categoryOpen ? "m5 12.5 5-5 5 5" : "m5 7.5 5 5 5-5"} />
                        </svg>
                      </span>
                    </button>
                    {categoryOpen && (
                      <div
                        role="listbox"
                        aria-labelledby="tenant-category"
                        className="mt-1.5 space-y-1 rounded-xl border border-warm-border bg-soft-ivory p-1.5"
                      >
                        {CLUSTERS.map((option, index) => {
                          const selected = category === option;
                          const active = activeCategoryIndex === index;
                          return (
                            <div
                              key={option}
                              ref={(element) => { categoryOptionRefs.current[index] = element; }}
                              role="option"
                              aria-selected={selected}
                              tabIndex={active ? 0 : -1}
                              onFocus={() => setActiveCategoryIndex(index)}
                              onMouseEnter={() => setActiveCategoryIndex(index)}
                              onClick={() => {
                                setCategory(option);
                                setCategoryOpen(false);
                                categoryButtonRef.current?.focus();
                              }}
                              onKeyDown={(event) => {
                                if (event.key === "Enter" || event.key === " ") {
                                  event.preventDefault();
                                  setCategory(option);
                                  setCategoryOpen(false);
                                  categoryButtonRef.current?.focus();
                                } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                                  event.preventDefault();
                                  const direction = event.key === "ArrowDown" ? 1 : -1;
                                  const nextIndex = (index + direction + CLUSTERS.length) % CLUSTERS.length;
                                  setActiveCategoryIndex(nextIndex);
                                  categoryOptionRefs.current[nextIndex]?.focus();
                                } else if (event.key === "Escape") {
                                  setCategoryOpen(false);
                                  categoryButtonRef.current?.focus();
                                }
                              }}
                              className={`flex min-h-11 cursor-pointer items-center justify-between rounded-lg px-3 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-amber-focus ${
                                active ? "bg-royal-navy text-white" : "text-charcoal hover:bg-warm-cream"
                              }`}
                            >
                              <span>{option}</span>
                              {selected && <span aria-hidden="true" className="font-semibold">✓</span>}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                <div>
                  <label htmlFor="tenant-status" className="mb-1 block text-xs font-medium text-charcoal">Status</label>
                  <div className="relative">
                    <button
                      id="tenant-status"
                      type="button"
                      aria-haspopup="listbox"
                      aria-expanded={statusOpen}
                      onClick={() => {
                        const idx = ["aktif", "menunggu", "nonaktif"].indexOf(status);
                        setActiveStatusIndex(Math.max(0, idx));
                        setStatusOpen((prev) => !prev);
                        setTenantTypeOpen(false);
                        setCategoryOpen(false);
                      }}
                      className="flex h-11 w-full cursor-pointer items-center justify-between rounded-xl border border-warm-border bg-soft-ivory pl-3 pr-0 text-left text-sm transition-colors hover:border-royal-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
                    >
                      <span className="text-charcoal">{statusLabel(status)}</span>
                      <span aria-hidden="true" className="flex h-11 w-10 shrink-0 items-center justify-center rounded-r-[11px] border-l border-warm-border bg-warm-cream text-royal-navy">
                        <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                          <path d={statusOpen ? "m5 12.5 5-5 5 5" : "m5 7.5 5 5 5-5"} />
                        </svg>
                      </span>
                    </button>
                    {statusOpen && (
                      <div
                        role="listbox"
                        aria-labelledby="tenant-status"
                        className="mt-1.5 space-y-1 rounded-xl border border-warm-border bg-soft-ivory p-1.5"
                      >
                        {(
                          [
                            { value: "aktif", label: "Aktif" },
                            { value: "menunggu", label: "Menunggu" },
                            { value: "nonaktif", label: "Nonaktif" },
                          ] as const
                        ).map((option, index) => {
                          const selected = status === option.value;
                          const isActive = activeStatusIndex === index;
                          return (
                            <div
                              key={option.value}
                              role="option"
                              aria-selected={selected}
                              onMouseEnter={() => setActiveStatusIndex(index)}
                              onClick={() => {
                                setStatus(option.value);
                                setStatusOpen(false);
                              }}
                              className={`flex min-h-11 cursor-pointer items-center justify-between rounded-lg px-3 text-sm transition-colors ${
                                isActive
                                  ? "bg-royal-navy text-white"
                                  : "text-charcoal hover:bg-warm-cream"
                              }`}
                            >
                              <span>{option.label}</span>
                              {selected && <span aria-hidden="true" className="font-semibold">✓</span>}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="tenant-phone" className="mb-1 block text-xs font-medium text-charcoal">Telepon</label>
                  <input
                    id="tenant-phone"
                    type="text"
                    required
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                    placeholder="Contoh: 081234567890"
                    className="min-h-11 w-full rounded-xl border border-warm-border px-3 text-base text-charcoal focus:border-royal-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus sm:text-sm"
                  />
                </div>
              </div>

              </div>

              <div className="flex shrink-0 flex-col-reverse gap-2.5 border-t border-warm-border bg-white px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:flex-row sm:justify-end sm:px-6">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => {
                    resetForm();
                    setIsModalOpen(false);
                  }}
                  className="min-h-11 cursor-pointer rounded-xl border border-warm-border px-4 py-2 text-sm font-medium text-charcoal hover:bg-soft-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-royal-navy px-4 py-2 text-sm font-semibold text-white hover:bg-royal-navy-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {isSaving && <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white motion-reduce:animate-none" />}
                  {isSaving ? "Menyimpan..." : editingTenantId ? "Simpan Perubahan" : "Tambah Tenant"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Modal Detail Tenant */}
      {detailTenant && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="tenant-detail-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-3 sm:p-4"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setDetailTenant(null);
            }
          }}
        >
          <div className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-warm-border bg-white shadow-xl">
            <div className="flex shrink-0 items-center justify-between border-b border-warm-border px-4 py-3 sm:px-6">
              <h2
                id="tenant-detail-title"
                className="text-base font-semibold text-royal-navy sm:text-lg"
              >
                Detail Informasi Tenant
              </h2>
              <button
                type="button"
                onClick={() => setDetailTenant(null)}
                aria-label="Tutup detail tenant"
                className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-xl text-sm text-descriptive hover:bg-soft-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
              >
                ✕
              </button>
            </div>

            <dl className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-y-auto overscroll-contain px-4 py-4 text-sm sm:grid-cols-2 sm:px-6">
              <div>
                <dt className="text-xs text-descriptive">No. Tenant</dt>
                <dd className="mt-0.5 font-medium text-charcoal">
                  {formatTenantNumber(detailTenant.tenantNumber)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-descriptive">Hari Pelaksanaan</dt>
                <dd className="mt-0.5 font-medium text-charcoal">
                  {detailTenant.eventDay ? `Day ${detailTenant.eventDay}` : "Belum Dijadwalkan"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-descriptive">Jenis Tenant</dt>
                <dd className="mt-0.5 font-medium text-charcoal">
                  {detailTenant.tenantType
                    ? TENANT_TYPE_LABELS[detailTenant.tenantType]
                    : "Belum ditentukan"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-descriptive">Status</dt>
                <dd className="mt-0.5">
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusBadgeClass(detailTenant.status)}`}
                  >
                    {statusLabel(detailTenant.status)}
                  </span>
                </dd>
              </div>
              <div>
                <dt className="text-xs text-descriptive">Nama Pemilik</dt>
                <dd className="mt-0.5 break-words font-medium text-charcoal">
                  {detailTenant.picName}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-descriptive">Username</dt>
                <dd className="mt-0.5 break-words text-charcoal">
                  {detailTenant.username ? `@${detailTenant.username}` : "-"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-descriptive">NPM</dt>
                <dd className="mt-0.5 text-charcoal">
                  {detailTenant.npm || "-"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-descriptive">Program Studi</dt>
                <dd className="mt-0.5 break-words text-charcoal">
                  {detailTenant.prodi || "-"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-descriptive">Nama Usaha</dt>
                <dd className="mt-0.5 break-words font-medium text-charcoal">
                  {detailTenant.name}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-descriptive">Kategori Usaha</dt>
                <dd className="mt-0.5 text-charcoal">
                  {detailTenant.cluster || "-"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-descriptive">Email</dt>
                <dd className="mt-0.5 break-all text-charcoal">
                  {detailTenant.email || "-"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-descriptive">Telepon</dt>
                <dd className="mt-0.5 text-charcoal">
                  {formatPhoneDisplay(detailTenant.contact || "-")}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-descriptive">Terdaftar Pada</dt>
                <dd className="mt-0.5 text-charcoal">
                  {formatShortDate(detailTenant.createdAt)}
                </dd>
              </div>
            </dl>

            <div className="flex shrink-0 flex-col-reverse gap-2.5 border-t border-warm-border bg-white px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:flex-row sm:justify-between sm:px-6">
              <button
                type="button"
                onClick={() => {
                  const target = detailTenant;
                  setDetailTenant(null);
                  setResetPasswordTenant(target);
                }}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-warm-border bg-soft-ivory px-4 py-2 text-sm font-semibold text-royal-navy transition-colors hover:bg-warm-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  className="h-4 w-4 shrink-0"
                >
                  <circle cx="7.5" cy="15.5" r="4.5" />
                  <path d="m21 2-9.6 9.6" />
                  <path d="m15.5 7.5 3 3L22 7l-3-3" />
                </svg>
                <span>Reset Password</span>
              </button>
              <button
                type="button"
                onClick={() => setDetailTenant(null)}
                className="min-h-11 w-full cursor-pointer rounded-xl bg-royal-navy px-5 py-2 text-sm font-semibold text-white hover:bg-royal-navy-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus sm:w-auto"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {resetPasswordTenant && (
        <TenantPasswordResetModal
          key={resetPasswordTenant.id}
          tenant={resetPasswordTenant}
          onClose={() => setResetPasswordTenant(null)}
          onSuccess={(msg) => setFeedback(msg)}
        />
      )}

      <dialog
        ref={deleteDialogRef}
        aria-labelledby="tenant-delete-title"
        aria-describedby="tenant-delete-description"
        aria-busy={isDeleting}
        onCancel={(event) => {
          if (isDeleting) event.preventDefault();
        }}
        onClose={() => setTenantToDelete(null)}
        onClick={(event) => {
          if (event.target === event.currentTarget && !isDeleting) {
            setTenantToDelete(null);
          }
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-warm-border bg-soft-ivory p-0 text-charcoal shadow-xl backdrop:bg-charcoal/55"
      >
        {tenantToDelete && (
          <section className="p-5 sm:p-6">
            <span aria-hidden="true" className="flex h-11 w-11 items-center justify-center rounded-full bg-terracotta/10 text-terracotta">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6">
                <path d="M12 8v4m0 4h.01" />
                <path d="M10.3 3.9 2.6 17.2A2 2 0 0 0 4.3 20h15.4a2 2 0 0 0 1.7-2.8L13.7 3.9a2 2 0 0 0-3.4 0Z" />
              </svg>
            </span>
            <h2 id="tenant-delete-title" className="mt-4 text-lg font-semibold text-charcoal">Hapus tenant?</h2>
            <p id="tenant-delete-description" className="mt-2 text-sm leading-6 text-descriptive">
              Anda akan menghapus <span className="font-semibold text-charcoal">{tenantToDelete.name}</span>. Produk, pesanan, dan transaksi terkait juga akan terhapus. Tindakan ini tidak dapat dibatalkan.
            </p>
            {deleteError && <p role="alert" className="mt-3 rounded-xl border border-terracotta/40 bg-white px-3 py-2 text-sm text-terracotta">{deleteError}</p>}
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                autoFocus
                onClick={() => setTenantToDelete(null)}
                disabled={isDeleting}
                className="min-h-11 rounded-xl border border-warm-border bg-white px-4 text-sm font-medium text-charcoal hover:bg-warm-cream disabled:cursor-not-allowed disabled:opacity-60"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => void confirmDelete()}
                disabled={isDeleting}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-terracotta px-4 text-sm font-semibold text-white hover:bg-terracotta-hover disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isDeleting && <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white motion-reduce:animate-none" />}
                {isDeleting ? "Menghapus…" : "Ya, hapus tenant"}
              </button>
            </div>
          </section>
        )}
      </dialog>
    </div>
  );
}
