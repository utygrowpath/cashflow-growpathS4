"use client";

import { useMemo, useState } from "react";
import {
  TenantStatus,
  addAdminTenant,
  updateTenantStatus,
  useAdminStore,
} from "@/app/(admin)/lib/admin-store";
import { formatIDR, parseAmountInput } from "@/lib/cashflow";

const CLUSTERS = [
  "Kuliner",
  "Kriya & Kreatif",
  "Teknologi & Karier",
  "UMKM Binaan",
  "Sponsor & Mitra",
];

export default function TenantsPage() {
  const { isLoaded, tenants, settings } = useAdminStore();
  const hideData = settings.previewHideData && !settings.supabaseConnected;
  const visibleTenants = useMemo(
    () => (hideData ? [] : tenants),
    [hideData, tenants]
  );

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"semua" | TenantStatus>(
    "semua"
  );
  const [showAddForm, setShowAddForm] = useState(false);

  // Add tenant form state
  const [boothCode, setBoothCode] = useState("");
  const [name, setName] = useState("");
  const [cluster, setCluster] = useState(CLUSTERS[0]);
  const [picName, setPicName] = useState("");
  const [contact, setContact] = useState("");
  const [feeRaw, setFeeRaw] = useState("500000");
  const [paid, setPaid] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const filteredTenants = useMemo(() => {
    const q = search.trim().toLowerCase();
    return visibleTenants.filter((t) => {
      if (statusFilter !== "semua" && t.status !== statusFilter) return false;
      if (q) {
        const hay =
          `${t.id} ${t.boothCode} ${t.name} ${t.cluster} ${t.picName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [visibleTenants, search, statusFilter]);

  const activeCount = visibleTenants.filter((t) => t.status === "aktif").length;
  const unpaidCount = visibleTenants.filter((t) => !t.paid).length;

  function handleAddSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (boothCode.trim().length < 2 || name.trim().length < 2 || picName.trim().length < 2) {
      setFormError("Lengkapi Kode Booth, Nama Tenant, dan Nama PIC (minimal 2 karakter).");
      return;
    }
    const fee = feeRaw.trim() === "0" ? 0 : parseAmountInput(feeRaw);
    if (fee === null) {
      setFormError("Nominal kontribusi harus berupa angka bulat 0 atau lebih.");
      return;
    }

    const { tenant } = addAdminTenant({
      boothCode: boothCode.trim().toUpperCase(),
      name: name.trim(),
      cluster,
      picName: picName.trim(),
      contact: contact.trim() || "-",
      feeAmount: fee,
      paid,
      status: paid ? "aktif" : "menunggu",
    });

    setBoothCode("");
    setName("");
    setPicName("");
    setContact("");
    setFeeRaw("500000");
    setPaid(true);
    setFormError(null);
    setShowAddForm(false);
    setFeedback(`Tenant ${tenant.name} (Booth ${tenant.boothCode}) berhasil ditambahkan.`);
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
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-royal-navy">
            Tenants
          </h1>
          <p className="mt-1 text-sm text-descriptive">
            Daftar booth tenant expo, status keaktifan, dan status kontribusi
            operasional.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="inline-flex min-h-11 items-center justify-center rounded-xl bg-royal-navy px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-royal-navy-hover cursor-pointer"
        >
          {showAddForm ? "Tutup Formulir" : "+ Tambah Tenant"}
        </button>
      </div>

      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-3 rounded-2xl border border-royal-navy/30 bg-soft-ivory p-4 text-sm text-royal-navy"
        >
          <span className="font-medium">{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="min-h-11 rounded-xl border border-warm-border bg-warm-cream px-3.5 text-xs font-medium text-charcoal cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Summary strip (aligned with Tenant toned metric cards) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <article className="rounded-2xl border border-warm-border bg-soft-ivory p-4 text-charcoal">
          <div className="flex items-center gap-2.5">
            <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-warm-cream text-royal-navy">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
                <path d="M3 21h18M5 21V7l7-4 7 4v14" />
              </svg>
            </span>
            <h2 className="text-xs font-medium text-descriptive">Total terdaftar</h2>
          </div>
          <p className="mt-3 text-2xl font-semibold tabular-nums text-charcoal">
            {visibleTenants.length}
          </p>
        </article>

        <article className="rounded-2xl border border-royal-navy bg-royal-navy p-4 text-white">
          <div className="flex items-center gap-2.5">
            <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
              </svg>
            </span>
            <h2 className="text-xs font-medium text-white/90">Tenant aktif</h2>
          </div>
          <p className="mt-3 text-2xl font-semibold tabular-nums text-white">
            {activeCount}
          </p>
        </article>

        <article className="rounded-2xl border border-terracotta bg-terracotta p-4 text-white">
          <div className="flex items-center gap-2.5">
            <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 8v4m0 4h.01" />
              </svg>
            </span>
            <h2 className="text-xs font-medium text-white/90">Belum lunas</h2>
          </div>
          <p className="mt-3 text-2xl font-semibold tabular-nums text-white">
            {unpaidCount}
          </p>
        </article>
      </div>

      {/* Add tenant inline panel */}
      {showAddForm && (
        <form
          onSubmit={handleAddSubmit}
          className="space-y-4 rounded-2xl border border-warm-border bg-soft-ivory p-5"
        >
          <h2 className="text-base font-semibold text-royal-navy">
            Tambah Tenant Baru
          </h2>

          {formError && (
            <p
              role="alert"
              className="rounded-xl border border-terracotta/40 bg-terracotta/10 px-3.5 py-2.5 text-xs font-medium text-terracotta"
            >
              {formError}
            </p>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label htmlFor="t-booth" className="mb-1.5 block text-xs font-medium text-charcoal">
                Kode Booth <span className="text-terracotta">(Wajib)</span>
              </label>
              <input
                id="t-booth"
                type="text"
                required
                value={boothCode}
                onChange={(e) => setBoothCode(e.target.value)}
                placeholder="Contoh: B-07"
                className="min-h-11 w-full rounded-xl border border-warm-border bg-warm-cream px-3.5 py-2 text-sm text-charcoal"
              />
            </div>

            <div>
              <label htmlFor="t-name" className="mb-1.5 block text-xs font-medium text-charcoal">
                Nama Tenant <span className="text-terracotta">(Wajib)</span>
              </label>
              <input
                id="t-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nama usaha / booth"
                className="min-h-11 w-full rounded-xl border border-warm-border bg-warm-cream px-3.5 py-2 text-sm text-charcoal"
              />
            </div>

            <div>
              <label htmlFor="t-cluster" className="mb-1.5 block text-xs font-medium text-charcoal">
                Klaster
              </label>
              <select
                id="t-cluster"
                value={cluster}
                onChange={(e) => setCluster(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-warm-border bg-warm-cream px-3.5 py-2 text-sm text-charcoal"
              >
                {CLUSTERS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="t-pic" className="mb-1.5 block text-xs font-medium text-charcoal">
                Nama PIC <span className="text-terracotta">(Wajib)</span>
              </label>
              <input
                id="t-pic"
                type="text"
                required
                value={picName}
                onChange={(e) => setPicName(e.target.value)}
                placeholder="Penanggung jawab booth"
                className="min-h-11 w-full rounded-xl border border-warm-border bg-warm-cream px-3.5 py-2 text-sm text-charcoal"
              />
            </div>

            <div>
              <label htmlFor="t-contact" className="mb-1.5 block text-xs font-medium text-charcoal">
                Kontak (HP/WA)
              </label>
              <input
                id="t-contact"
                type="text"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="08xx-xxxx-xxxx"
                className="min-h-11 w-full rounded-xl border border-warm-border bg-warm-cream px-3.5 py-2 text-sm text-charcoal"
              />
            </div>

            <div>
              <label htmlFor="t-fee" className="mb-1.5 block text-xs font-medium text-charcoal">
                Kontribusi Booth (Rp)
              </label>
              <input
                id="t-fee"
                type="text"
                inputMode="numeric"
                value={feeRaw}
                onChange={(e) => setFeeRaw(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-warm-border bg-warm-cream px-3.5 py-2 font-mono text-sm tabular-nums text-charcoal"
              />
            </div>
          </div>

          <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
            <label className="inline-flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-charcoal">
              <input
                type="checkbox"
                checked={paid}
                onChange={(e) => setPaid(e.target.checked)}
                className="h-4 w-4 accent-royal-navy"
              />
              <span>Kontribusi sudah lunas (otomatis berstatus Aktif)</span>
            </label>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="min-h-11 rounded-xl border border-warm-border bg-warm-cream px-4 py-2 text-sm font-medium text-charcoal cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="min-h-11 rounded-xl bg-royal-navy px-5 py-2 text-sm font-medium text-white hover:bg-royal-navy-hover cursor-pointer"
              >
                Simpan Tenant
              </button>
            </div>
          </div>
        </form>
      )}

      {/* List */}
      <section className="rounded-2xl border border-warm-border bg-soft-ivory">
        <div className="space-y-3 border-b border-warm-border p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex-1">
              <label htmlFor="cari-tenant" className="mb-1.5 block text-xs font-medium text-descriptive">
                Cari booth, nama tenant, klaster, atau PIC
              </label>
              <input
                id="cari-tenant"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Contoh: B-04, Kopi, Kuliner"
                className="min-h-11 w-full rounded-xl border border-warm-border bg-warm-cream px-3.5 py-2 text-sm text-charcoal"
              />
            </div>

            <div className="sm:w-48">
              <label htmlFor="filter-tenant-status" className="mb-1.5 block text-xs font-medium text-descriptive">
                Status Tenant
              </label>
              <select
                id="filter-tenant-status"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as "semua" | TenantStatus)
                }
                className="min-h-11 w-full rounded-xl border border-warm-border bg-warm-cream px-3.5 py-2 text-sm text-charcoal"
              >
                <option value="semua">Semua Status</option>
                <option value="aktif">Aktif</option>
                <option value="menunggu">Menunggu</option>
                <option value="nonaktif">Nonaktif</option>
              </select>
            </div>

            {(search.trim() !== "" || statusFilter !== "semua") && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setStatusFilter("semua");
                }}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-warm-border bg-warm-cream px-4 py-2 text-xs font-medium text-terracotta hover:border-terracotta cursor-pointer"
              >
                Hapus Filter
              </button>
            )}
          </div>

          <div
            aria-live="polite"
            className="rounded-xl border border-warm-border bg-warm-cream/70 px-3.5 py-2 text-xs text-descriptive"
          >
            Menampilkan{" "}
            <span className="font-semibold text-charcoal">
              {filteredTenants.length}
            </span>{" "}
            dari{" "}
            <span className="font-semibold text-charcoal">
              {visibleTenants.length}
            </span>{" "}
            tenant
            {statusFilter !== "semua" ? ` (status ${statusFilter})` : ""}
            {search.trim() !== "" ? ` · kata kunci "${search.trim()}"` : ""}.
          </div>
        </div>

        {filteredTenants.length === 0 ? (
          <div className="p-10 text-center text-sm text-descriptive">
            Tidak ada data tenant yang sesuai filter.
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-warm-border bg-warm-cream/60 text-xs font-semibold text-descriptive">
                    <th className="px-5 py-3.5">Booth</th>
                    <th className="px-4 py-3.5">Tenant &amp; Klaster</th>
                    <th className="px-4 py-3.5">PIC &amp; Kontak</th>
                    <th className="px-4 py-3.5 text-right">Kontribusi</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-warm-border">
                  {filteredTenants.map((t) => (
                    <tr key={t.id}>
                      <td className="whitespace-nowrap px-5 py-4 font-mono text-sm font-semibold text-royal-navy">
                        {t.boothCode}
                      </td>
                      <td className="px-4 py-4">
                        <p className="font-medium text-charcoal">{t.name}</p>
                        <p className="text-xs text-descriptive">{t.cluster}</p>
                      </td>
                      <td className="px-4 py-4">
                        <p className="text-charcoal">{t.picName}</p>
                        <p className="font-mono text-xs text-descriptive">
                          {t.contact}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 text-right font-mono tabular-nums">
                        <p className="font-medium text-charcoal">
                          {formatIDR(t.feeAmount)}
                        </p>
                        <p
                          className={`text-xs ${
                            t.paid ? "text-royal-navy" : "text-terracotta"
                          }`}
                        >
                          {t.paid ? "Lunas" : "Belum Lunas"}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${
                            t.status === "aktif"
                              ? "bg-royal-navy/10 text-royal-navy"
                              : t.status === "menunggu"
                              ? "bg-terracotta/12 text-terracotta"
                              : "border border-warm-border bg-warm-cream text-descriptive"
                          }`}
                        >
                          {t.status === "aktif"
                            ? "Aktif"
                            : t.status === "menunggu"
                            ? "Menunggu"
                            : "Nonaktif"}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right">
                        {t.status !== "aktif" ? (
                          <button
                            type="button"
                            onClick={() => {
                              updateTenantStatus(t.id, "aktif", true);
                              setFeedback(
                                `Tenant ${t.name} ditandai Lunas dan Aktif.`
                              );
                            }}
                            className="min-h-11 rounded-xl border border-warm-border bg-warm-cream px-3.5 py-2 text-xs font-medium text-royal-navy hover:border-royal-navy cursor-pointer"
                          >
                            Aktifkan &amp; Lunas
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              updateTenantStatus(t.id, "nonaktif");
                              setFeedback(`Tenant ${t.name} dinonaktifkan.`);
                            }}
                            className="min-h-11 rounded-xl border border-warm-border bg-warm-cream px-3.5 py-2 text-xs font-medium text-terracotta hover:border-terracotta cursor-pointer"
                          >
                            Nonaktifkan
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked Cards */}
            <ul
              aria-label="Daftar tenant"
              className="divide-y divide-warm-border md:hidden"
            >
              {filteredTenants.map((t) => (
                <li key={t.id} className="space-y-3 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-lg border border-warm-border bg-warm-cream px-2 py-0.5 font-mono text-xs font-semibold text-royal-navy">
                        {t.boothCode}
                      </span>
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          t.status === "aktif"
                            ? "bg-royal-navy/10 text-royal-navy"
                            : t.status === "menunggu"
                            ? "bg-terracotta/12 text-terracotta"
                            : "border border-warm-border bg-warm-cream text-descriptive"
                        }`}
                      >
                        {t.status === "aktif"
                          ? "Aktif"
                          : t.status === "menunggu"
                          ? "Menunggu"
                          : "Nonaktif"}
                      </span>
                    </div>
                    <span
                      className={`text-xs font-medium ${
                        t.paid ? "text-royal-navy" : "text-terracotta"
                      }`}
                    >
                      {t.paid ? "Lunas" : "Belum Lunas"}
                    </span>
                  </div>

                  <div>
                    <p className="text-sm font-semibold text-charcoal">
                      {t.name}
                    </p>
                    <p className="mt-0.5 text-xs text-descriptive">
                      {t.cluster} · PIC: {t.picName} ({t.contact})
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-1">
                    <p className="font-mono text-sm font-semibold tabular-nums text-charcoal">
                      {formatIDR(t.feeAmount)}
                    </p>
                    {t.status !== "aktif" ? (
                      <button
                        type="button"
                        onClick={() => {
                          updateTenantStatus(t.id, "aktif", true);
                          setFeedback(
                            `Tenant ${t.name} ditandai Lunas dan Aktif.`
                          );
                        }}
                        className="min-h-11 rounded-xl border border-warm-border bg-warm-cream px-3.5 py-2 text-xs font-medium text-royal-navy hover:border-royal-navy cursor-pointer"
                      >
                        Aktifkan &amp; Lunas
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          updateTenantStatus(t.id, "nonaktif");
                          setFeedback(`Tenant ${t.name} dinonaktifkan.`);
                        }}
                        className="min-h-11 rounded-xl border border-warm-border bg-warm-cream px-3.5 py-2 text-xs font-medium text-terracotta hover:border-terracotta cursor-pointer"
                      >
                        Nonaktifkan
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
