"use client";

import { useState, type FormEvent } from "react";
import { EventDaySelect } from "@/app/(admin)/components/EventDaySelect";
import { updateAdminSettings, useAdminStore, type AdminSettings } from "@/app/(admin)/lib/admin-store";
import { formatEventDate } from "@/lib/event-time";
import { RoleLoadingSkeleton } from "@/app/components/RoleLoadingSkeleton";

type VenueMapDay = "1" | "2";

export default function SettingsPage() {
  const { isLoaded, settings } = useAdminStore();

  if (!isLoaded) return <RoleLoadingSkeleton layout="form" label="Pengaturan acara" />;

  return (
    <div className="mx-auto max-w-3xl space-y-4 sm:space-y-6">
      <header>
        <h1 className="text-xl font-semibold tracking-tight text-royal-navy sm:text-2xl">Pengaturan</h1>
        <p className="mt-1 text-sm text-descriptive">
          Atur tanggal kegiatan sebagai acuan Dashboard, Analytics, Visitors, serta layout Map Venue untuk web utama.
        </p>
      </header>

      <EventDateSettings settings={settings} />
      <VenueMapSettings settings={settings} />
    </div>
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
  );
}

function VenueMapSettings({ settings }: { settings: AdminSettings }) {
  // TODO(backend): ganti default "1" dengan nilai dari settings (mis. activeVenueMapDay).
  const [savedDay, setSavedDay] = useState<VenueMapDay>("1");
  const [selectedDay, setSelectedDay] = useState<VenueMapDay>("1");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const dayOptions = [
    { value: "1", label: `Day 1 (${formatEventDate(settings.eventDayOneDate)})` },
    { value: "2", label: `Day 2 (${formatEventDate(settings.eventDayTwoDate)})` },
  ];

  const hasChanges = selectedDay !== savedDay;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);
    setSaving(true);
    try {
      // TODO(backend): sambungkan ke updateAdminSettings({ activeVenueMapDay: Number(selectedDay) }).
      setSavedDay(selectedDay);
      setFeedback({
        kind: "success",
        text: `Pengaturan Map Venue Day ${selectedDay} berhasil disimpan.`,
      });
    } catch (error) {
      setFeedback({
        kind: "error",
        text: error instanceof Error ? error.message : "Pengaturan Map Venue gagal disimpan.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-warm-border bg-soft-ivory p-4 sm:p-6">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-royal-navy">Map Venue Website Utama</h2>
          <p className="mt-1 text-sm text-descriptive">
            Pilih layout denah venue yang ditampilkan di web utama pada hari H acara.
          </p>
        </div>
        <span className="inline-flex w-fit shrink-0 items-center rounded-lg border border-warm-border bg-warm-cream px-3 py-1.5 text-xs font-semibold text-royal-navy">
          Aktif | Day {savedDay}
        </span>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="venue-map-day-select" className="block text-sm font-medium text-charcoal">
            Layout map aktif
          </label>
          <div className="mt-1.5">
            <EventDaySelect
              id="venue-map-day-select"
              label="Pilih layout Map Venue Day 1 atau Day 2"
              options={dayOptions}
              value={selectedDay}
              onChange={(value) => {
                setSelectedDay(value === "2" ? "2" : "1");
                setFeedback(null);
              }}
              className="w-full sm:w-72"
            />
          </div>
        </div>

        {feedback && (
          <p role={feedback.kind === "error" ? "alert" : "status"} className={`text-sm font-medium ${feedback.kind === "error" ? "text-terracotta" : "text-royal-navy"}`}>
            {feedback.text}
          </p>
        )}

        <div className="flex justify-end border-t border-warm-border pt-4">
          <button
            type="submit"
            disabled={saving || !hasChanges}
            className="min-h-11 w-full cursor-pointer rounded-xl bg-royal-navy px-5 text-sm font-semibold text-white transition-colors hover:bg-royal-navy-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
          >
            {saving ? "Menyimpan..." : "Simpan pengaturan map"}
          </button>
        </div>
      </form>
    </section>
  );
}
