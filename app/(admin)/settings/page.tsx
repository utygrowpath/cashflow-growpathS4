"use client";

import { useState, type FormEvent } from "react";
import { updateAdminSettings, useAdminStore, type AdminSettings } from "@/app/(admin)/lib/admin-store";
import { formatEventDate } from "@/lib/event-time";
import { RoleLoadingSkeleton } from "@/app/components/RoleLoadingSkeleton";

export default function SettingsPage() {
  const { isLoaded, settings } = useAdminStore();

  if (!isLoaded) return <RoleLoadingSkeleton layout="form" label="Pengaturan acara" />;

  return (
    <EventDateSettings
      settings={settings}
    />
  );
}

function EventDateSettings({ settings }: { settings: AdminSettings }) {
  const [dayOne, setDayOne] = useState(settings.eventDayOneDate);
  const [dayTwo, setDayTwo] = useState(settings.eventDayTwoDate);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);
    if (!dayOne || !dayTwo || dayOne >= dayTwo) {
      setFeedback({ kind: "error", text: "Tanggal Hari 2 harus setelah tanggal Hari 1." });
      return;
    }

    setSaving(true);
    try {
      await updateAdminSettings({
        eventDayOneDate: dayOne,
        eventDayTwoDate: dayTwo,
        eventDateLabel: `${formatEventDate(dayOne)} – ${formatEventDate(dayTwo)}`,
      });
      setFeedback({ kind: "success", text: "Tanggal kegiatan berhasil disimpan." });
    } catch (error) {
      setFeedback({
        kind: "error",
        text: error instanceof Error ? error.message : "Tanggal kegiatan gagal disimpan.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4 sm:space-y-6">
      <header>
        <h1 className="text-xl font-semibold tracking-tight text-royal-navy sm:text-2xl">Pengaturan</h1>
        <p className="mt-1 text-sm text-descriptive">Atur tanggal kegiatan sebagai acuan Dashboard, Analytics, dan Visitors.</p>
      </header>

      <section className="rounded-2xl border border-warm-border bg-soft-ivory p-4 sm:p-6">
        <div className="mb-5">
          <h2 className="text-base font-semibold text-royal-navy">Tanggal kegiatan acara</h2>
          <p className="mt-1 text-sm text-descriptive">Data transaksi dan kunjungan akan dikelompokkan menurut tanggal WIB ini.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-medium text-charcoal">
              Tanggal Hari 1
              <input
                required
                type="date"
                value={dayOne}
                onChange={(event) => setDayOne(event.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-warm-border bg-white px-3 text-base text-charcoal focus:border-royal-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus sm:text-sm"
              />
            </label>
            <label className="block text-sm font-medium text-charcoal">
              Tanggal Hari 2
              <input
                required
                type="date"
                value={dayTwo}
                min={dayOne || undefined}
                onChange={(event) => setDayTwo(event.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-warm-border bg-white px-3 text-base text-charcoal focus:border-royal-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus sm:text-sm"
              />
            </label>
          </div>

          {feedback && (
            <p role={feedback.kind === "error" ? "alert" : "status"} className={`text-sm font-medium ${feedback.kind === "error" ? "text-terracotta" : "text-royal-navy"}`}>
              {feedback.text}
            </p>
          )}

          <div className="flex justify-end border-t border-warm-border pt-4">
            <button
              type="submit"
              disabled={saving}
              className="min-h-11 w-full cursor-pointer rounded-xl bg-royal-navy px-5 text-sm font-semibold text-white transition-colors hover:bg-royal-navy-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              {saving ? "Menyimpan..." : "Simpan tanggal"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
