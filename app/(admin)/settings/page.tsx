"use client";

import { useState } from "react";
import {
  resetAdminDemoData,
  updateAdminSettings,
  useAdminStore,
} from "@/app/(admin)/lib/admin-store";

export default function SettingsPage() {
  const { isLoaded, settings } = useAdminStore();

  const [eventName, setEventName] = useState(settings.eventName);
  const [eventDateLabel, setEventDateLabel] = useState(settings.eventDateLabel);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  if (!isLoaded) {
    return (
      <section className="rounded-2xl border border-warm-border bg-soft-ivory p-8 text-center">
        <p className="text-sm font-medium text-charcoal">Memuat pengaturan...</p>
      </section>
    );
  }

  function handleSaveGeneral(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    updateAdminSettings({
      eventName: eventName.trim() || "UTY Growpath Expo 2026",
      eventDateLabel: eventDateLabel.trim() || "7 Desember 2026",
    });
    setFeedback("Pengaturan informasi acara berhasil disimpan.");
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-royal-navy">
          Settings
        </h1>
        <p className="mt-1 text-sm text-descriptive">
          Pengaturan operasional expo, mode pratinjau tanpa backend, dan status
          koneksi Supabase.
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

      {/* Event Metadata */}
      <form
        onSubmit={handleSaveGeneral}
        className="space-y-4 rounded-2xl border border-warm-border bg-soft-ivory p-5"
      >
        <h2 className="text-base font-semibold text-royal-navy">
          Informasi Acara
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="s-event" className="mb-1.5 block text-xs font-medium text-charcoal">
              Nama Acara
            </label>
            <input
              id="s-event"
              type="text"
              value={eventName}
              onChange={(e) => setEventName(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-warm-border bg-warm-cream px-3.5 py-2 text-sm text-charcoal"
            />
          </div>

          <div>
            <label htmlFor="s-date" className="mb-1.5 block text-xs font-medium text-charcoal">
              Tanggal Pelaksanaan
            </label>
            <input
              id="s-date"
              type="text"
              value={eventDateLabel}
              onChange={(e) => setEventDateLabel(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-warm-border bg-warm-cream px-3.5 py-2 text-sm text-charcoal"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="min-h-11 rounded-xl bg-royal-navy px-5 py-2 text-sm font-medium text-white hover:bg-royal-navy-hover cursor-pointer"
          >
            Simpan Perubahan
          </button>
        </div>
      </form>

      {/* Backend / Preview Mode */}
      <section className="space-y-4 rounded-2xl border border-warm-border bg-soft-ivory p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-royal-navy">
              Status Koneksi Backend (Supabase)
            </h2>
            <p className="mt-0.5 text-xs text-descriptive">
              Aplikasi saat ini berjalan dalam mode pratinjau lokal hingga
              variabel lingkungan Supabase dikonfigurasi.
            </p>
          </div>
          <span className="inline-flex rounded-full bg-terracotta/12 px-3 py-1 text-xs font-medium text-terracotta">
            Belum Terhubung
          </span>
        </div>

        <div className="rounded-xl border border-warm-border bg-warm-cream p-4">
          <label className="flex min-h-11 cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              checked={settings.previewHideData}
              onChange={(e) => {
                updateAdminSettings({ previewHideData: e.target.checked });
                setFeedback(
                  e.target.checked
                    ? "Mode sembunyikan data pratinjau diaktifkan (angka tampil Rp 0 saat Supabase belum terhubung)."
                    : "Data lokal sementara kembali ditampilkan."
                );
              }}
              className="mt-1 h-4 w-4 accent-royal-navy"
            />
            <span className="text-sm text-charcoal">
              <span className="font-medium">
                Sembunyikan data lokal saat Supabase tidak terhubung
              </span>
              <span className="mt-0.5 block text-xs text-descriptive">
                Jika dicentang, Dashboard menampilkan Rp 0 dan aktivitas
                disembunyikan (seperti mode pratinjau UI murni).
              </span>
            </span>
          </label>
        </div>
      </section>

      {/* Reset Local Data */}
      <section className="space-y-3 rounded-2xl border border-terracotta/35 bg-soft-ivory p-5">
        <h2 className="text-base font-semibold text-terracotta">
          Atur Ulang Data Lokal
        </h2>
        <p className="text-sm text-descriptive">
          Mengembalikan catatan transaksi, tenant, dan pengunjung di peramban
          ini ke data awal contoh. Tindakan ini akan menimpa perubahan lokal
          yang belum diekspor.
        </p>

        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="min-h-11 rounded-xl border border-terracotta/50 bg-warm-cream px-4 py-2 text-sm font-medium text-terracotta hover:bg-terracotta/10 cursor-pointer"
          >
            Atur Ulang ke Data Awal
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="min-h-11 rounded-xl border border-warm-border bg-warm-cream px-4 py-2 text-sm font-medium text-charcoal cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={() => {
                resetAdminDemoData();
                setConfirmReset(false);
                setFeedback("Data lokal berhasil dikembalikan ke kondisi awal.");
              }}
              className="min-h-11 rounded-xl bg-terracotta px-4 py-2 text-sm font-medium text-white hover:bg-terracotta-hover cursor-pointer"
            >
              Ya, Atur Ulang Sekarang
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
