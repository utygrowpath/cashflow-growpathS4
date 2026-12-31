"use client";

import { useEffect, useMemo, useState } from "react";
import { useAdminStore, type VisitorLog } from "@/app/(admin)/lib/admin-store";
import { formatDateTimeWIB } from "@/lib/cashflow";
import { formatEventDate } from "@/lib/event-time";
import { RoleLoadingSkeleton } from "@/app/components/RoleLoadingSkeleton";
import { EventDaySelect } from "@/app/(admin)/components/EventDaySelect";

const HOURS = [
  "08:00",
  "09:00",
  "10:00",
  "11:00",
  "12:00",
  "13:00",
  "14:00",
  "15:00",
  "16:00",
  "17:00",
] as const;

/** Opsi jumlah baris per halaman daftar pengunjung. */
const PAGE_SIZE_OPTIONS = [10, 30, 50] as const;

function capitalize(value: string): string {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : "-";
}

export default function VisitorsPage() {
  const { isLoaded, settings, metrics } = useAdminStore();
  const hideData = settings.previewHideData;

  const [selectedEventDay, setSelectedEventDay] = useState<1 | 2>(1);
  const [startHour, setStartHour] = useState("08:00");
  const [endHour, setEndHour] = useState("17:00");
  const [startHourOpen, setStartHourOpen] = useState(false);
  const [endHourOpen, setEndHourOpen] = useState(false);
  const [hoveredHour, setHoveredHour] = useState<string | null>(null);
  const [visitorSearch, setVisitorSearch] = useState("");
  const [mounted, setMounted] = useState(false);

  // Paginasi di server: limit + offset diteruskan ke API :3001, jadi yang
  // sampai ke browser hanya satu halaman (10/30/50 baris sesuai pilihan).
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [visitors, setVisitors] = useState<VisitorLog[]>([]);
  const [visitorsTotal, setVisitorsTotal] = useState(0);
  const [visitorsTotalAll, setVisitorsTotalAll] = useState(0);
  const [hourlyByDate, setHourlyByDate] = useState<Record<string, Record<string, number>>>({});
  const [visitorsLoaded, setVisitorsLoaded] = useState(false);
  const [loadedRequestKey, setLoadedRequestKey] = useState<string | null>(null);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => setMounted(true));
    return () => window.cancelAnimationFrame(id);
  }, []);

  // Kembali ke halaman 1 setiap kali pencarian/ukuran halaman berubah
  // (render-phase adjustment, sama seperti halaman Transaksi).
  const listKey = `${visitorSearch}:${pageSize}:${hideData}`;
  const [prevListKey, setPrevListKey] = useState(listKey);
  if (listKey !== prevListKey) {
    setPrevListKey(listKey);
    setPage(1);
  }

  const requestKey = `${visitorSearch}:${page}:${pageSize}`;
  const isLoadingRows = !hideData && loadedRequestKey !== requestKey;
  const totalPages = Math.max(1, Math.ceil(visitorsTotal / pageSize));

  // Tarik satu halaman dari server (debounce 300ms supaya mengetik tidak
  // membanjiri API :3001).
  useEffect(() => {
    if (!isLoaded || hideData) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams({
        limit: String(pageSize),
        offset: String((page - 1) * pageSize),
      });
      if (visitorSearch.trim()) params.set("q", visitorSearch.trim());
      fetch(`/api/admin/visitors?${params.toString()}`, {
        cache: "no-store",
        credentials: "same-origin",
      })
        .then(async (response) => {
          if (!response.ok) throw new Error("Gagal memuat data pengunjung.");
          return (await response.json()) as {
            visitors?: VisitorLog[];
            total?: number;
            totalAll?: number;
            hourly?: Record<string, Record<string, number>>;
          };
        })
        .then((data) => {
          if (cancelled) return;
          setVisitors(Array.isArray(data.visitors) ? data.visitors : []);
          setVisitorsTotal(Number(data.total ?? 0));
          setVisitorsTotalAll(Number(data.totalAll ?? 0));
          setHourlyByDate(
            data.hourly && typeof data.hourly === "object" ? data.hourly : {}
          );
          setVisitorsLoaded(true);
          setLoadedRequestKey(requestKey);
        })
        .catch(() => {
          if (!cancelled) {
            setVisitors([]);
            setVisitorsTotal(0);
            setVisitorsTotalAll(0);
            setHourlyByDate({});
            setVisitorsLoaded(true);
            setLoadedRequestKey(requestKey);
          }
        });
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isLoaded, hideData, page, pageSize, visitorSearch, requestKey]);

  // Kartu & grafik 2 hari dari angka backend (metrics) — tidak terpengaruh
  // paginasi tabel.
  const dayOneCount = hideData ? 0 : (metrics.visitorCounts[settings.eventDayOneDate] ?? 0);
  const dayTwoCount = hideData ? 0 : (metrics.visitorCounts[settings.eventDayTwoDate] ?? 0);
  const twoDayData = useMemo(
    () =>
      [settings.eventDayOneDate, settings.eventDayTwoDate].map((date, index) => ({
        date,
        label: formatEventDate(date, { weekday: "short", day: "numeric", month: "short" }),
        count: index === 0 ? dayOneCount : dayTwoCount,
      })),
    [dayOneCount, dayTwoCount, settings.eventDayOneDate, settings.eventDayTwoDate]
  );

  const totalScans = twoDayData[0].count + twoDayData[1].count;
  const dayTwoScans = twoDayData[1].count;
  const growthPercent =
    twoDayData[0].count > 0
      ? Math.round(((dayTwoScans - twoDayData[0].count) / twoDayData[0].count) * 100)
      : dayTwoScans > 0
        ? 100
        : 0;

  const selectedDate = selectedEventDay === 1 ? settings.eventDayOneDate : settings.eventDayTwoDate;

  const maxTwoDay = Math.max(1, ...twoDayData.map((d) => d.count));

  // Trafik per jam dari agregat server (dihitung untuk kedua tanggal acara)
  // — di sini hanya irisan jam yang dipilih yang ditampilkan.
  const hourlyData = useMemo(() => {
    const counts = (hideData ? undefined : hourlyByDate[selectedDate]) ?? {};

    const startIdx = HOURS.indexOf(startHour as (typeof HOURS)[number]);
    const endIdx = HOURS.indexOf(endHour as (typeof HOURS)[number]);
    const from = startIdx === -1 ? 0 : startIdx;
    const to = endIdx === -1 ? HOURS.length - 1 : Math.max(from, endIdx);

    return HOURS.slice(from, to + 1).map((hour) => ({
      hour,
      count: counts[hour] ?? 0,
    }));
  }, [endHour, hideData, hourlyByDate, selectedDate, startHour]);

  const maxHourly = Math.max(12, ...hourlyData.map((h) => h.count));
  const yTicks = [
    maxHourly,
    Math.round(maxHourly * 0.75),
    Math.round(maxHourly * 0.5),
    Math.round(maxHourly * 0.25),
    0,
  ];

  // Tunggu juga daftar pengunjung (bukan saat mode sembunyikan data).
  if (!isLoaded || (!hideData && !visitorsLoaded)) {
    return <RoleLoadingSkeleton layout="chart" label="Data pengunjung" />;
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-royal-navy sm:text-2xl">
          Visitor Analytics
        </h1>
        <p className="mt-1 text-sm text-descriptive">
          Statistik pengunjung yang melakukan scan QR code
        </p>
      </div>

      {/* 2 Summary Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
        <div className="flex items-center justify-between rounded-2xl border border-charcoal bg-charcoal p-4 text-white sm:p-5">
          <div>
            <p className="text-xs font-medium text-white/80">
              Total Visitor Scan
            </p>
            <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-white">
              {totalScans}
            </p>
          </div>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-2xl border border-royal-navy bg-royal-navy p-4 text-white sm:p-5">
          <div>
            <p className="text-xs font-medium text-white/80">
              Pengunjung Hari 2
            </p>
            <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-white">
              {dayTwoScans}
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center rounded-full border border-white/25 bg-white/15 px-3 py-1 text-xs font-semibold text-white">
            {growthPercent >= 0 ? `+${growthPercent}%` : `${growthPercent}%`} vs Hari 1
          </span>
        </div>
      </div>

      {/* Charts Grid: 1 col di HP & iPad agar grafik penuh, 1/3 + 2/3 di Desktop (xl) */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {/* Perbandingan 2 Hari */}
        <section className="rounded-2xl border border-warm-border bg-soft-ivory p-4 sm:p-5">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-warm-cream text-royal-navy">
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4">
                <path d="M3 3v18h18" />
                <path d="M8 17v-5" />
                <path d="M13 17V9" />
                <path d="M18 17V5" />
              </svg>
            </span>
            <h2 className="text-base font-semibold text-royal-navy">
              Perbandingan 2 Hari
            </h2>
          </div>

          <div className="relative mt-6 flex h-64 items-end justify-around gap-5 rounded-xl border border-warm-border bg-white px-4 pb-4 pt-8 sm:h-72 sm:gap-6 sm:px-6">
            {/* Subtle background gridlines */}
            <div className="pointer-events-none absolute inset-x-6 top-8 bottom-12 flex flex-col justify-between">
              <div className="border-b border-dashed border-warm-border/70" />
              <div className="border-b border-dashed border-warm-border/70" />
              <div className="border-b border-dashed border-warm-border/70" />
            </div>

            {twoDayData.map((day, idx) => {
              const heightPct = Math.max(8, Math.round((day.count / maxTwoDay) * 100));
              return (
                <div
                  key={`${day.label}-${idx}`}
                  className="group relative z-10 flex h-full flex-1 flex-col items-center justify-end gap-2"
                >
                  <span className="rounded-full border border-warm-border bg-soft-ivory px-3 py-1 font-mono text-xs font-semibold text-charcoal shadow-2xs transition-transform group-hover:-translate-y-0.5">
                    {day.count}
                  </span>
                  <div className="flex w-full max-w-16 flex-1 items-end">
                    <div
                      className={`w-full rounded-t-xl transition-all duration-700 ease-out group-hover:opacity-90 ${
                        idx === 0 ? "bg-terracotta" : "bg-royal-navy"
                      }`}
                      style={{ height: mounted ? `${heightPct}%` : "0%" }}
                    />
                  </div>
                  <span className="text-xs font-medium text-descriptive">
                    {day.label}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Trafik Per Jam */}
        <section className="rounded-2xl border border-warm-border bg-soft-ivory p-4 sm:p-5 xl:col-span-2">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-warm-cream text-royal-navy">
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7v5l3 2" />
                </svg>
              </span>
              <h2 className="text-base font-semibold text-royal-navy">
                Trafik Per Jam
              </h2>
            </div>

            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
              <EventDaySelect
                id="visitors-event-day"
                label="Pilih tanggal trafik"
                value={String(selectedEventDay)}
                onChange={(value) => setSelectedEventDay(Number(value) as 1 | 2)}
                options={[
                  { value: "1", label: `Hari 1` },
                  { value: "2", label: `Hari 2` },
                ]}
              />
              <div className="flex items-center gap-1.5">
                {/* Custom Start Hour */}
                <div className="relative">
                  <button
                    type="button"
                    aria-haspopup="listbox"
                    aria-expanded={startHourOpen}
                    onClick={() => {
                      setStartHourOpen((prev) => !prev);
                      setEndHourOpen(false);
                    }}
                    className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-warm-border bg-white pl-3 pr-2 text-xs font-medium text-charcoal transition-colors hover:border-royal-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
                  >
                    <span>{startHour}</span>
                    <svg viewBox="0 0 20 20" fill="none" className="h-3.5 w-3.5 text-royal-navy" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d={startHourOpen ? "m5 12.5 5-5 5 5" : "m5 7.5 5 5 5-5"} />
                    </svg>
                  </button>
                  {startHourOpen && (
                    <div
                      role="listbox"
                      aria-label="Jam mulai"
                      className="absolute left-0 top-full z-30 mt-1.5 max-h-48 w-24 space-y-1 overflow-y-auto rounded-xl border border-warm-border bg-soft-ivory p-1 shadow-lg sm:left-auto sm:right-0"
                    >
                      {HOURS.map((h) => (
                        <button
                          key={h}
                          type="button"
                          onClick={() => {
                            setStartHour(h);
                            setStartHourOpen(false);
                          }}
                          className={`flex min-h-11 w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition-colors ${
                            startHour === h
                              ? "bg-royal-navy text-white"
                              : "text-charcoal hover:bg-royal-navy hover:text-white"
                          }`}
                        >
                          <span>{h}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <span className="text-xs text-descriptive">-</span>

                {/* Custom End Hour */}
                <div className="relative">
                  <button
                    type="button"
                    aria-haspopup="listbox"
                    aria-expanded={endHourOpen}
                    onClick={() => {
                      setEndHourOpen((prev) => !prev);
                      setStartHourOpen(false);
                    }}
                    className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-warm-border bg-white pl-3 pr-2 text-xs font-medium text-charcoal transition-colors hover:border-royal-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
                  >
                    <span>{endHour}</span>
                    <svg viewBox="0 0 20 20" fill="none" className="h-3.5 w-3.5 text-royal-navy" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d={endHourOpen ? "m5 12.5 5-5 5 5" : "m5 7.5 5 5 5-5"} />
                    </svg>
                  </button>
                  {endHourOpen && (
                    <div
                      role="listbox"
                      aria-label="Jam selesai"
                      className="absolute left-0 top-full z-30 mt-1.5 max-h-48 w-24 space-y-1 overflow-y-auto rounded-xl border border-warm-border bg-soft-ivory p-1 shadow-lg sm:left-auto sm:right-0"
                    >
                      {HOURS.map((h) => (
                        <button
                          key={h}
                          type="button"
                          onClick={() => {
                            setEndHour(h);
                            setEndHourOpen(false);
                          }}
                          className={`flex min-h-11 w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition-colors ${
                            endHour === h
                              ? "bg-royal-navy text-white"
                              : "text-charcoal hover:bg-royal-navy hover:text-white"
                          }`}
                        >
                          <span>{h}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div
            role="region"
            aria-label="Grafik trafik per jam. Geser secara horizontal atau ketuk batang untuk melihat jumlah pengunjung."
            tabIndex={0}
            className="relative mt-6 overflow-x-auto rounded-xl border border-warm-border bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
          >
            <div className="min-w-[560px] px-4 pb-4 pt-12">
              <div className="flex h-52 gap-3 sm:h-60">
                {/* Y-Axis Labels (0, 3, 6, 9, 12) */}
                <div className="relative h-full w-6 shrink-0 text-right text-[11px] font-medium text-descriptive">
                  {yTicks.map((tick) => (
                    <span
                      key={tick}
                      className="absolute right-0 -translate-y-1/2"
                      style={{ bottom: `${(tick / maxHourly) * 100}%` }}
                    >
                      {tick}
                    </span>
                  ))}
                </div>

                {/* Chart Area with Horizontal Gridlines */}
                <div className="relative flex flex-1 items-end gap-2">
                  {/* 5 Horizontal Gridlines aligned to 0, 3, 6, 9, 12 */}
                  <div className="pointer-events-none absolute inset-0">
                    {yTicks.map((tick) => (
                      <div
                        key={tick}
                        className="absolute inset-x-0 border-b border-dashed border-warm-border/80"
                        style={{ bottom: `${(tick / maxHourly) * 100}%` }}
                      />
                    ))}
                  </div>

                  {hourlyData.map((item, index) => {
                    const heightPct = Math.max(4, Math.round((item.count / maxHourly) * 100));
                    const isHovered = hoveredHour === item.hour;
                    const tooltipPosition =
                      index === 0
                        ? "left-0"
                        : index === hourlyData.length - 1
                          ? "right-0"
                          : "left-1/2 -translate-x-1/2";
                    return (
                      <button
                        key={item.hour}
                        type="button"
                        aria-label={`Pukul ${item.hour} WIB: ${item.count} pengunjung`}
                        aria-pressed={isHovered}
                        onMouseEnter={() => setHoveredHour(item.hour)}
                        onMouseLeave={() => setHoveredHour(null)}
                        onFocus={() => setHoveredHour(item.hour)}
                        onBlur={() => setHoveredHour((prev) => (prev === item.hour ? null : prev))}
                        onClick={() =>
                          setHoveredHour((prev) => (prev === item.hour ? null : item.hour))
                        }
                        className="relative z-10 flex h-full flex-1 cursor-pointer items-end justify-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
                      >
                        {isHovered && (
                          <div
                            className={`pointer-events-none absolute z-40 whitespace-nowrap rounded-xl border border-white/10 bg-charcoal px-3 py-1.5 text-center text-[11px] text-white shadow-lg ${tooltipPosition}`}
                            style={{ bottom: `calc(${heightPct}% + 10px)` }}
                          >
                            <p className="font-mono text-[10px] text-white/75">
                              Pukul {item.hour} WIB
                            </p>
                            <p className="font-semibold text-white">
                              {item.count} Pengunjung
                            </p>
                          </div>
                        )}
                        <div
                          className="w-full max-w-9 rounded-t-lg bg-royal-navy transition-all duration-700 ease-out hover:bg-royal-navy-hover"
                          style={{ height: mounted ? `${heightPct}%` : "0%" }}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* X-Axis Labels */}
              <div className="mt-2.5 flex gap-3">
                <div className="w-6 shrink-0" />
                <div className="flex flex-1 gap-2">
                  {hourlyData.map((item) => (
                    <span
                      key={item.hour}
                      className="flex-1 text-center text-[11px] font-medium text-descriptive"
                    >
                      {item.hour.slice(0, 5)}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Daftar Pengunjung / Peserta */}
      <section className="space-y-4 rounded-2xl border border-warm-border bg-soft-ivory p-3.5 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-royal-navy">
              Daftar Pengunjung Check-In
            </h2>
            <p className="text-xs text-descriptive">
              Data peserta yang mengisi formulir registrasi
            </p>
          </div>

          <div className="relative w-full sm:w-auto">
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
              value={visitorSearch}
              onChange={(e) => setVisitorSearch(e.target.value)}
              placeholder="Cari nama pengunjung..."
              aria-label="Cari nama pengunjung"
              className="min-h-11 w-full rounded-xl border border-warm-border bg-white pl-9 pr-3 text-base text-charcoal placeholder:text-descriptive focus:border-royal-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus sm:w-60 sm:text-sm"
            />
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <p className="text-xs text-descriptive">
              {hideData
                ? "Mode pratinjau aktif, data disembunyikan."
                : `Menampilkan ${visitors.length} dari ${visitorsTotalAll} pengunjung`}
            </p>
            {isLoadingRows && (
              <span role="status" aria-label="Memuat pengunjung" className="inline-flex h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-warm-border border-t-royal-navy motion-reduce:animate-none" />
            )}
          </div>
          <div className="flex w-full flex-nowrap items-center justify-between gap-2 sm:w-auto sm:justify-end">
            {totalPages > 1 && (
              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  disabled={page <= 1}
                  aria-label="Sebelumnya"
                  className="inline-flex min-h-11 min-w-11 flex-none cursor-pointer items-center justify-center rounded-lg border border-warm-border bg-white text-base font-medium text-charcoal transition-colors hover:bg-warm-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {"<"}
                </button>
                <span className="min-w-9 text-center text-xs tabular-nums text-descriptive">
                  {page} / {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                  disabled={page >= totalPages}
                  aria-label="Berikutnya"
                  className="inline-flex min-h-11 min-w-11 flex-none cursor-pointer items-center justify-center rounded-lg border border-warm-border bg-white text-base font-medium text-charcoal transition-colors hover:bg-warm-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {">"}
                </button>
              </div>
            )}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <label htmlFor="visitor-page-size" className="whitespace-nowrap text-[11px] text-descriptive sm:text-xs">
                Baris/halaman
              </label>
              <select
                id="visitor-page-size"
                value={pageSize}
                onChange={(event) => setPageSize(Number(event.target.value))}
                className="min-h-11 cursor-pointer rounded-lg border border-warm-border bg-white px-2.5 py-1.5 text-xs font-medium text-charcoal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
              >
                {PAGE_SIZE_OPTIONS.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div aria-busy={isLoadingRows} className="hidden overflow-x-auto rounded-xl border border-warm-border bg-white md:block">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-warm-border bg-warm-cream/60 text-[11px] font-semibold uppercase tracking-wider text-descriptive">
                <th className="px-4 py-3.5">WAKTU CHECK-IN</th>
                <th className="px-4 py-3.5">NAMA</th>
                <th className="px-4 py-3.5">JENIS KELAMIN</th>
                <th className="px-4 py-3.5">STATUS KEHADIRAN</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-warm-border/70">
              {visitors.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-10 text-center text-sm text-descriptive">
                    {hideData
                      ? "Mode pratinjau aktif, data disembunyikan."
                      : isLoadingRows
                        ? "Memuat data pengunjung..."
                        : visitorSearch.trim()
                          ? "Pengunjung tidak ditemukan."
                          : "Belum ada pengunjung yang tercatat."}
                  </td>
                </tr>
              ) : (
                visitors.map((visitor) => (
                  <tr
                    key={visitor.id}
                    className="transition-colors hover:bg-warm-cream/40"
                  >
                    <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs text-descriptive">
                      {formatDateTimeWIB(visitor.checkedInAt)}
                    </td>
                    <td className="px-4 py-3.5 font-medium text-charcoal">
                      {visitor.name}
                    </td>
                    <td className="px-4 py-3.5 text-charcoal">
                      {capitalize(visitor.gender ?? "")}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          visitor.affiliation.toLowerCase() === "mahasiswa"
                            ? "bg-royal-navy/10 text-royal-navy"
                            : "bg-terracotta/10 text-terracotta"
                        }`}
                      >
                        {capitalize(visitor.affiliation)}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <ul aria-busy={isLoadingRows} className="divide-y divide-warm-border rounded-xl border border-warm-border bg-white md:hidden">
          {visitors.length === 0 ? (
            <li className="px-4 py-10 text-center text-sm text-descriptive">
              {hideData
                ? "Mode pratinjau aktif, data disembunyikan."
                : isLoadingRows
                  ? "Memuat data pengunjung..."
                  : visitorSearch.trim()
                    ? "Pengunjung tidak ditemukan."
                    : "Belum ada pengunjung yang tercatat."}
            </li>
          ) : (
            visitors.map((visitor) => (
              <li key={visitor.id} className="space-y-2 px-4 py-3.5 last:rounded-b-xl">
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 break-words text-sm font-semibold text-charcoal">{visitor.name}</p>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${
                      visitor.affiliation.toLowerCase() === "mahasiswa"
                        ? "bg-royal-navy/10 text-royal-navy"
                        : "bg-terracotta/10 text-terracotta"
                    }`}
                  >
                    {capitalize(visitor.affiliation)}
                  </span>
                </div>
                <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                  <div>
                    <dt className="text-descriptive">Waktu check-in</dt>
                    <dd className="mt-0.5 font-medium text-charcoal">{formatDateTimeWIB(visitor.checkedInAt)}</dd>
                  </div>
                  <div className="text-right">
                    <dt className="text-descriptive">Jenis kelamin</dt>
                    <dd className="mt-0.5 font-medium text-charcoal">{capitalize(visitor.gender ?? "")}</dd>
                  </div>
                </dl>
              </li>
            ))
          )}
        </ul>
      </section>
    </div>
  );
}
