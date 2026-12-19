"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Tenant,
  TenantStatus,
  addAdminTenant,
  deleteAdminTenant,
  updateAdminTenant,
  useAdminStore,
} from "@/app/(admin)/lib/admin-store";
import { errorMessage } from "@/lib/api";
import { TENANT_TYPE_LABELS, type TenantType } from "@/lib/tenant";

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

/** Nilai enum `cluster` di DB — input kategori bebas harus cocok salah satu. */
const CLUSTERS = [
  "Kuliner",
  "Kriya & Kreatif",
  "Teknologi & Karier",
  "UMKM Binaan",
  "Sponsor & Mitra",
] as const;

export default function TenantsPage() {
  const { isLoaded, tenants, transactions, settings } = useAdminStore();
  const hideData = settings.previewHideData;
  const [today, setToday] = useState<string | null>(null);
  const visibleTenants = useMemo(
    () => (hideData ? [] : tenants),
    [hideData, tenants]
  );

  const [search, setSearch] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTenantId, setEditingTenantId] = useState<string | null>(null);
  const [detailTenant, setDetailTenant] = useState<Tenant | null>(null);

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
  const [tenantTypeOpen, setTenantTypeOpen] = useState(false);
  const [activeTenantTypeIndex, setActiveTenantTypeIndex] = useState(0);
  const [statusOpen, setStatusOpen] = useState(false);
  const [activeStatusIndex, setActiveStatusIndex] = useState(0);
  const [contact, setContact] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setToday(new Date().toISOString().slice(0, 10));
    }, 0);
    return () => window.clearTimeout(timeoutId);
  }, []);

  const filteredTenants = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return visibleTenants;
    return visibleTenants.filter((t) => {
      const hay = `${t.tenantType ?? ""} ${t.username ?? ""} ${t.npm ?? ""} ${t.picName} ${t.email ?? ""} ${t.prodi ?? ""} ${t.name} ${t.cluster} ${t.contact} ${t.status}`.toLowerCase();
      return hay.includes(q);
    });
  }, [visibleTenants, search]);

  const todayTransactingTenants = useMemo(() => {
    if (hideData || !today) return 0;
    const tenantNames = new Set(
      transactions
        .filter((tx) => tx.occurredAt.slice(0, 10) === today)
        .map((tx) => (tx.description ?? "").toLowerCase())
    );
    const activeMatched = visibleTenants.filter((t) =>
      Array.from(tenantNames).some((title) => title.includes(t.name.toLowerCase()))
    ).length;
    return activeMatched > 0
      ? activeMatched
      : visibleTenants.filter((t) => t.status === "aktif").length;
  }, [hideData, today, transactions, visibleTenants]);

  const unsetupCount = useMemo(
    () => visibleTenants.filter((t) => t.hasProducts === false).length,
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
    setStatus("aktif");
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
    setStatus(tenant.status);
    setContact(tenant.contact === "-" ? "" : tenant.contact);
    setFormError(null);
    setIsModalOpen(true);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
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

    try {
      if (editingTenantId) {
        await updateAdminTenant(editingTenantId, {
          tenantType,
          username: username.trim() || undefined,
          npm: tenantType === "kwu" ? npm.trim() : undefined,
          picName: picName.trim(),
          email: email.trim(),
          prodi: tenantType === "kwu" ? prodi.trim() : undefined,
          name: name.trim(),
          cluster: category.trim(),
          status,
          contact: contact.trim() || "-",
        });
        setFeedback(`Data tenant ${name.trim()} berhasil diperbarui.`);
      } else {
        const tenant = await addAdminTenant({
          boothCode: `T-${String(tenants.length + 1).padStart(2, "0")}`,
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
    } catch (error) {
      setFormError(errorMessage(error));
      return;
    }

    resetForm();
    setIsModalOpen(false);
  }

  async function handleDelete(tenant: Tenant) {
    try {
      await deleteAdminTenant(tenant.id);
    } catch (error) {
      setFeedback(errorMessage(error));
      return;
    }
    setFeedback(`Tenant ${tenant.name} berhasil dihapus.`);
  }

  if (!isLoaded) {
    return (
      <section className="rounded-2xl border border-warm-border bg-soft-ivory p-8 text-center">
        <p className="text-sm font-medium text-charcoal">Memuat data tenant...</p>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-royal-navy">
          Manajemen Tenant
        </h1>
        <p className="mt-1 text-sm text-descriptive">
          Kelola akun tenant untuk pencatatan cashflow
        </p>
      </div>

      {/* 3 Summary Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="flex items-center justify-between rounded-2xl bg-charcoal p-5 text-white">
          <div>
            <p className="text-xs font-medium text-white/80">Total Tenant</p>
            <p className="mt-1.5 text-2xl font-bold text-white">
              {visibleTenants.length}
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white">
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

        <div className="flex items-center justify-between rounded-2xl bg-royal-navy p-5 text-white">
          <div>
            <p className="text-xs font-medium text-white/80">
              Tenant Aktif
            </p>
            <p className="mt-1.5 text-2xl font-bold text-white">
              {todayTransactingTenants}
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white">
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

        <div className="flex items-center justify-between rounded-2xl bg-[#8E4B3E] p-5 text-white">
          <div>
            <p className="text-xs font-medium text-white/80">Tenant Non-Aktif</p>
            <p className="mt-1.5 text-2xl font-bold text-white">
              {unsetupCount}
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white">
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
          className="flex items-center justify-between rounded-xl border border-royal-navy/30 bg-soft-ivory px-4 py-3 text-sm text-charcoal"
        >
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-semibold text-royal-navy hover:underline"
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

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-descriptive"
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
                className="min-h-10 w-56 rounded-xl border border-warm-border bg-white pl-9 pr-3 text-sm text-charcoal placeholder:text-descriptive focus:border-royal-navy focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-royal-navy px-4 text-sm font-semibold text-white transition-colors hover:bg-royal-navy-hover cursor-pointer"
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

        <div className="overflow-x-auto rounded-2xl border border-warm-border bg-white">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-warm-border bg-soft-ivory/60 text-[11px] font-semibold uppercase tracking-wider text-descriptive">
                <th className="px-4 py-3.5">JENIS TENANT</th>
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
                    colSpan={7}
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
                    <td className="px-4 py-3.5 text-charcoal">
                      {tenant.tenantType
                        ? TENANT_TYPE_LABELS[tenant.tenantType]
                        : "Belum ditentukan"}
                    </td>
                    <td className="px-4 py-3.5 text-charcoal">
                      <p className="font-medium">{tenant.picName}</p>
                      {tenant.username && (
                        <p className="mt-0.5 text-xs text-descriptive">
                          @{tenant.username}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 font-medium text-charcoal">
                      {tenant.name}
                    </td>
                    <td className="px-4 py-3.5 text-descriptive">
                      {tenant.cluster || "-"}
                    </td>
                    <td className="px-4 py-3.5 text-descriptive">
                      {tenant.contact}
                    </td>
                    <td className="px-4 py-3.5">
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
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-warm-border text-descriptive transition-colors hover:bg-soft-ivory hover:text-royal-navy cursor-pointer"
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
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-warm-border text-descriptive transition-colors hover:bg-soft-ivory hover:text-royal-navy cursor-pointer"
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
                          onClick={() => handleDelete(tenant)}
                          aria-label={`Hapus ${tenant.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-warm-border text-red-500 transition-colors hover:bg-red-50 cursor-pointer"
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
          <div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-warm-border bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-warm-border pb-3">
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
                className="rounded-lg px-2 py-1 text-sm text-descriptive hover:bg-soft-ivory"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              {formError && (
                <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {formError}
                </p>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
                        setStatusOpen(false);
                      }}
                      className="flex h-10 w-full items-center justify-between rounded-xl border border-warm-border bg-soft-ivory pl-3 pr-0 text-left text-sm transition-colors hover:border-royal-navy cursor-pointer"
                    >
                      <span className={tenantType ? "text-charcoal" : "text-descriptive"}>
                        {tenantType === "kwu"
                          ? "Tenant KWU"
                          : tenantType === "umum"
                            ? "Tenant Umum"
                            : "Pilih jenis"}
                      </span>
                      <span aria-hidden="true" className="flex h-10 w-9 shrink-0 items-center justify-center rounded-r-[11px] border-l border-warm-border bg-warm-cream text-royal-navy">
                        <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                          <path d={tenantTypeOpen ? "m5 12.5 5-5 5 5" : "m5 7.5 5 5 5-5"} />
                        </svg>
                      </span>
                    </button>
                    {tenantTypeOpen && (
                      <div
                        role="listbox"
                        aria-labelledby="tenant-type"
                        className="absolute inset-x-0 top-full z-30 mt-1.5 space-y-1 rounded-xl border border-warm-border bg-soft-ivory p-1.5 shadow-lg"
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
                                if (option.value !== "kwu") {
                                  setNpm("");
                                  setProdi("");
                                }
                                setTenantTypeOpen(false);
                              }}
                              className={`flex min-h-9 cursor-pointer items-center justify-between rounded-lg px-3 text-sm transition-colors ${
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
                      className="w-full rounded-xl border border-warm-border px-3 py-2 text-sm text-charcoal focus:border-royal-navy focus:outline-none"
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
                    className="w-full rounded-xl border border-warm-border px-3 py-2 text-sm text-charcoal focus:border-royal-navy focus:outline-none"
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
                    className="w-full rounded-xl border border-warm-border px-3 py-2 text-sm text-charcoal focus:border-royal-navy focus:outline-none"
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
                      className="w-full rounded-xl border border-warm-border px-3 py-2 text-sm text-charcoal focus:border-royal-navy focus:outline-none"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="tenant-username" className="mb-1 block text-xs font-medium text-charcoal">Username</label>
                  <input
                    id="tenant-username"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Opsional untuk akun manual"
                    className="w-full rounded-xl border border-warm-border px-3 py-2 text-sm text-charcoal focus:border-royal-navy focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="tenant-business-name" className="mb-1 block text-xs font-medium text-charcoal">Nama Usaha</label>
                  <input
                    id="tenant-business-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Contoh: Kedai Padi"
                    className="w-full rounded-xl border border-warm-border px-3 py-2 text-sm text-charcoal focus:border-royal-navy focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="tenant-category" className="mb-1 block text-xs font-medium text-charcoal">Kategori Usaha</label>
                  <input
                    id="tenant-category"
                    type="text"
                    required
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder="Contoh: Kuliner"
                    list="tenant-cluster-options"
                    className="w-full rounded-xl border border-warm-border px-3 py-2 text-sm text-charcoal focus:border-royal-navy focus:outline-none"
                  />
                  <datalist id="tenant-cluster-options">
                    {CLUSTERS.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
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
                      }}
                      className="flex h-10 w-full items-center justify-between rounded-xl border border-warm-border bg-soft-ivory pl-3 pr-0 text-left text-sm transition-colors hover:border-royal-navy cursor-pointer"
                    >
                      <span className="text-charcoal">{statusLabel(status)}</span>
                      <span aria-hidden="true" className="flex h-10 w-9 shrink-0 items-center justify-center rounded-r-[11px] border-l border-warm-border bg-warm-cream text-royal-navy">
                        <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                          <path d={statusOpen ? "m5 12.5 5-5 5 5" : "m5 7.5 5 5 5-5"} />
                        </svg>
                      </span>
                    </button>
                    {statusOpen && (
                      <div
                        role="listbox"
                        aria-labelledby="tenant-status"
                        className="absolute inset-x-0 top-full z-30 mt-1.5 space-y-1 rounded-xl border border-warm-border bg-soft-ivory p-1.5 shadow-lg"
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
                              className={`flex min-h-9 cursor-pointer items-center justify-between rounded-lg px-3 text-sm transition-colors ${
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
                    className="w-full rounded-xl border border-warm-border px-3 py-2 text-sm text-charcoal focus:border-royal-navy focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    resetForm();
                    setIsModalOpen(false);
                  }}
                  className="rounded-xl border border-warm-border px-4 py-2 text-sm font-medium text-charcoal hover:bg-soft-ivory"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-royal-navy px-4 py-2 text-sm font-semibold text-white hover:bg-royal-navy-hover"
                >
                  {editingTenantId ? "Simpan Perubahan" : "Tambah Tenant"}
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="w-full max-w-lg rounded-2xl border border-warm-border bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-warm-border pb-3">
              <h2
                id="tenant-detail-title"
                className="text-lg font-semibold text-royal-navy"
              >
                Detail Informasi Tenant
              </h2>
              <button
                type="button"
                onClick={() => setDetailTenant(null)}
                className="rounded-lg px-2 py-1 text-sm text-descriptive hover:bg-soft-ivory cursor-pointer"
              >
                ✕
              </button>
            </div>

            <dl className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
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
                <dd className="mt-0.5 font-medium text-charcoal">
                  {detailTenant.picName}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-descriptive">Username</dt>
                <dd className="mt-0.5 text-charcoal">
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
                <dd className="mt-0.5 text-charcoal">
                  {detailTenant.prodi || "-"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-descriptive">Nama Usaha</dt>
                <dd className="mt-0.5 font-medium text-charcoal">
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
                <dd className="mt-0.5 text-charcoal">
                  {detailTenant.email || "-"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-descriptive">Telepon</dt>
                <dd className="mt-0.5 text-charcoal">
                  {detailTenant.contact || "-"}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-descriptive">Terdaftar Pada</dt>
                <dd className="mt-0.5 text-charcoal">
                  {formatShortDate(detailTenant.createdAt)}
                </dd>
              </div>
            </dl>

            <div className="mt-5 flex justify-end border-t border-warm-border pt-4">
              <button
                type="button"
                onClick={() => setDetailTenant(null)}
                className="rounded-xl bg-royal-navy px-4 py-2 text-sm font-semibold text-white hover:bg-royal-navy-hover cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
