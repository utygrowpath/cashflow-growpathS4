"use client";

import { useMemo, useState } from "react";
import { errorMessage } from "@/lib/api";
import { addAdminVisitor, useAdminStore } from "@/app/(admin)/lib/admin-store";
import { formatDateTimeWIB } from "@/lib/cashflow";

const SESSIONS = [
  "Sesi Pagi (08:00–12:00)",
  "Sesi Siang (12:00–16:00)",
  "Sesi Sore (16:00–19:00)",
];

export default function VisitorsPage() {
  const { isLoaded, visitors, settings } = useAdminStore();
  const hideData = settings.previewHideData;
  const visibleVisitors = useMemo(
    () => (hideData ? [] : visitors),
    [hideData, visitors]
  );

  const [search, setSearch] = useState("");
  const [name, setName] = useState("");
  const [affiliation, setAffiliation] = useState("");
  const [session, setSession] = useState(SESSIONS[0]);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const filteredVisitors = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...visibleVisitors]
      .sort(
        (a, b) =>
          new Date(b.checkedInAt).getTime() - new Date(a.checkedInAt).getTime()
      )
      .filter((v) => {
        if (!q) return true;
        return `${v.id} ${v.name} ${v.affiliation} ${v.session}`
          .toLowerCase()
          .includes(q);
      });
  }, [visibleVisitors, search]);

  const qrCount = visibleVisitors.filter(
    (v) => v.method === "QR Check-in"
  ).length;
  const manualCount = visibleVisitors.length - qrCount;

  async function handleAddVisitor(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (name.trim().length < 2) {
      setError("Masukkan nama pengunjung minimal 2 karakter.");
      return;
    }
    try {
      const visitor = await addAdminVisitor({
        name: name.trim(),
        affiliation: affiliation.trim() || "Umum",
        session,
        method: "Manual",
      });
      setFeedback(`Check-in pengunjung ${visitor.name} (${visitor.id}) berhasil dicatat.`);
    } catch (err) {
      setError(errorMessage(err));
      return;
    }
    setName("");
    setAffiliation("");
    setError(null);
  }

  if (!isLoaded) {
    return (
      <section className="rounded-2xl border border-warm-border bg-soft-ivory p-8 text-center">
        <p className="text-sm font-medium text-charcoal">
          Memuat data pengunjung...
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-royal-navy">
          Visitors
        </h1>
        <p className="mt-1 text-sm text-descriptive">
          Rekap check-in pengunjung expo melalui QR maupun pencatatan manual di
          meja registrasi.
        </p>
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

      {/* Summary (aligned with Tenant toned metric cards) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <article className="rounded-2xl border border-charcoal bg-charcoal p-4 text-white">
          <div className="flex items-center gap-2.5">
            <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
                <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
              </svg>
            </span>
            <h2 className="text-xs font-medium text-white/90">Total pengunjung</h2>
          </div>
          <p className="mt-3 text-2xl font-semibold tabular-nums text-white">
            {visibleVisitors.length}
          </p>
        </article>

        <article className="rounded-2xl border border-royal-navy bg-royal-navy p-4 text-white">
          <div className="flex items-center gap-2.5">
            <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
                <rect x="3" y="3" width="6" height="6" rx="1" />
                <rect x="15" y="3" width="6" height="6" rx="1" />
                <rect x="3" y="15" width="6" height="6" rx="1" />
                <path d="M15 15h6v6h-6z" />
              </svg>
            </span>
            <h2 className="text-xs font-medium text-white/90">Via QR check-in</h2>
          </div>
          <p className="mt-3 text-2xl font-semibold tabular-nums text-white">
            {qrCount}
          </p>
        </article>

        <article className="rounded-2xl border border-warm-border bg-soft-ivory p-4 text-charcoal">
          <div className="flex items-center gap-2.5">
            <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-warm-cream text-royal-navy">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
                <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
              </svg>
            </span>
            <h2 className="text-xs font-medium text-descriptive">Via input manual</h2>
          </div>
          <p className="mt-3 text-2xl font-semibold tabular-nums text-charcoal">
            {manualCount}
          </p>
        </article>
      </div>

      {/* Quick Manual Check-in Form */}
      <form
        onSubmit={handleAddVisitor}
        className="space-y-4 rounded-2xl border border-warm-border bg-soft-ivory p-5"
      >
        <h2 className="text-base font-semibold text-royal-navy">
          Catat Check-in Manual
        </h2>

        {error && (
          <p
            role="alert"
            className="rounded-xl border border-terracotta/40 bg-terracotta/10 px-3.5 py-2 text-xs font-medium text-terracotta"
          >
            {error}
          </p>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="v-name" className="mb-1.5 block text-xs font-medium text-charcoal">
              Nama Pengunjung <span className="text-terracotta">(Wajib)</span>
            </label>
            <input
              id="v-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nama lengkap"
              className="min-h-11 w-full rounded-xl border border-warm-border bg-warm-cream px-3.5 py-2 text-sm text-charcoal"
            />
          </div>

          <div>
            <label htmlFor="v-aff" className="mb-1.5 block text-xs font-medium text-charcoal">
              Instansi / Prodi
            </label>
            <input
              id="v-aff"
              type="text"
              value={affiliation}
              onChange={(e) => setAffiliation(e.target.value)}
              placeholder="Contoh: Informatika UTY / Umum"
              className="min-h-11 w-full rounded-xl border border-warm-border bg-warm-cream px-3.5 py-2 text-sm text-charcoal"
            />
          </div>

          <div>
            <label htmlFor="v-session" className="mb-1.5 block text-xs font-medium text-charcoal">
              Sesi Kunjungan
            </label>
            <select
              id="v-session"
              value={session}
              onChange={(e) => setSession(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-warm-border bg-warm-cream px-3.5 py-2 text-sm text-charcoal"
            >
              {SESSIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="min-h-11 rounded-xl bg-royal-navy px-5 py-2 text-sm font-medium text-white hover:bg-royal-navy-hover cursor-pointer"
          >
            Simpan Check-in
          </button>
        </div>
      </form>

      {/* Visitors Table & Mobile Cards */}
      <section className="rounded-2xl border border-warm-border bg-soft-ivory">
        <div className="space-y-3 border-b border-warm-border p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex-1">
              <label htmlFor="cari-visitor" className="mb-1.5 block text-xs font-medium text-descriptive">
                Cari nama, kode, instansi, atau sesi
              </label>
              <input
                id="cari-visitor"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Contoh: Aulia, Informatika, Sesi Pagi"
                className="min-h-11 w-full max-w-md rounded-xl border border-warm-border bg-warm-cream px-3.5 py-2 text-sm text-charcoal"
              />
            </div>

            {search.trim() !== "" && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-warm-border bg-warm-cream px-4 py-2 text-xs font-medium text-terracotta hover:border-terracotta cursor-pointer"
              >
                Hapus Pencarian
              </button>
            )}
          </div>

          <div
            aria-live="polite"
            className="rounded-xl border border-warm-border bg-warm-cream/70 px-3.5 py-2 text-xs text-descriptive"
          >
            Menampilkan{" "}
            <span className="font-semibold text-charcoal">
              {filteredVisitors.length}
            </span>{" "}
            dari{" "}
            <span className="font-semibold text-charcoal">
              {visibleVisitors.length}
            </span>{" "}
            pengunjung
            {search.trim() !== "" ? ` (kata kunci "${search.trim()}")` : ""}.
          </div>
        </div>

        {filteredVisitors.length === 0 ? (
          <div className="p-10 text-center text-sm text-descriptive">
            Belum ada data pengunjung yang ditampilkan.
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-warm-border bg-warm-cream/60 text-xs font-semibold text-descriptive">
                    <th className="px-5 py-3.5">Waktu Check-in (WIB)</th>
                    <th className="px-4 py-3.5">Pengunjung</th>
                    <th className="px-4 py-3.5">Instansi / Prodi</th>
                    <th className="px-4 py-3.5">Sesi</th>
                    <th className="px-5 py-3.5">Metode</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-warm-border">
                  {filteredVisitors.map((v) => (
                    <tr key={v.id}>
                      <td className="whitespace-nowrap px-5 py-3.5 font-mono text-xs tabular-nums text-charcoal">
                        {formatDateTimeWIB(v.checkedInAt)}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-charcoal">{v.name}</p>
                      </td>
                      <td className="px-4 py-3.5 text-charcoal">{v.affiliation}</td>
                      <td className="px-4 py-3.5 text-xs text-descriptive">
                        {v.session}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            v.method === "QR Check-in"
                              ? "bg-royal-navy/10 text-royal-navy"
                              : "border border-warm-border bg-warm-cream text-charcoal"
                          }`}
                        >
                          {v.method}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked Cards */}
            <ul
              aria-label="Daftar pengunjung"
              className="divide-y divide-warm-border md:hidden"
            >
              {filteredVisitors.map((v) => (
                <li key={v.id} className="space-y-2 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        v.method === "QR Check-in"
                          ? "bg-royal-navy/10 text-royal-navy"
                          : "border border-warm-border bg-warm-cream text-charcoal"
                      }`}
                    >
                      {v.method}
                    </span>
                    <span className="font-mono text-xs tabular-nums text-descriptive">
                      {formatDateTimeWIB(v.checkedInAt)}
                    </span>
                  </div>

                  <div>
                    <p className="text-sm font-semibold text-charcoal">
                      {v.name}
                    </p>
                    <p className="mt-0.5 text-xs text-descriptive">
                      <span className="font-mono">{v.id}</span> · {v.affiliation}
                    </p>
                    <p className="mt-0.5 text-xs text-descriptive">{v.session}</p>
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
