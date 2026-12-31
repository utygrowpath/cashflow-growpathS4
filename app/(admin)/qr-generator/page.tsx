"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import { useAdminStore, type Tenant } from "@/app/(admin)/lib/admin-store";
import { RoleLoadingSkeleton } from "@/app/components/RoleLoadingSkeleton";

interface QrMatrix {
  size: number;
  cells: { r: number; c: number }[];
}

type DayFilter = "all" | "1" | "2" | "unassigned";

const A4_WIDTH_PX = 2480;
const A4_HEIGHT_PX = 3508;
const PRINT_DPI = 300;

function tenantNumberLabel(tenant: Tenant | null | undefined): string {
  const numberText =
    tenant?.tenantNumber == null
      ? "No. Tenant Belum Ditentukan"
      : `No. Tenant ${tenant.tenantNumber}`;

  if (tenant?.eventDay === 1 || tenant?.eventDay === 2) {
    return `${numberText} | Hari ${tenant.eventDay}`;
  }
  return numberText;
}

function eventDayLabel(eventDay: number | null | undefined): string {
  if (eventDay === 1) return "Hari 1";
  if (eventDay === 2) return "Hari 2";
  return "Belum ditentukan";
}

function tenantFilePrefix(tenant: Tenant): string {
  if (tenant.tenantNumber == null) return "";
  return `T${String(tenant.tenantNumber).padStart(2, "0")}-`;
}

function tenantFolderName(eventDay: number | null | undefined): string {
  if (eventDay === 1) return "Hari-1";
  if (eventDay === 2) return "Hari-2";
  return "Belum-Ditentukan";
}

function sortTenantsForQr(list: Tenant[]): Tenant[] {
  return [...list].sort((left, right) => {
    const leftDay = left.eventDay ?? 99;
    const rightDay = right.eventDay ?? 99;
    if (leftDay !== rightDay) return leftDay - rightDay;
    if (left.tenantNumber == null) {
      return right.tenantNumber == null
        ? left.name.localeCompare(right.name)
        : 1;
    }
    if (right.tenantNumber == null) return -1;
    return left.tenantNumber - right.tenantNumber || left.name.localeCompare(right.name);
  });
}

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function readUint32(bytes: Uint8Array, offset: number): number {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(offset);
}

function writeUint16(view: DataView, offset: number, value: number) {
  view.setUint16(offset, value, true);
}

function writeUint32(view: DataView, offset: number, value: number) {
  view.setUint32(offset, value, true);
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return buffer;
}

async function canvasToA4Png(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("PNG tidak berhasil dibuat.");

  const png = new Uint8Array(await blob.arrayBuffer());
  const headerChunkLength = readUint32(png, 8);
  if (headerChunkLength !== 13 || String.fromCharCode(...png.subarray(12, 16)) !== "IHDR") {
    throw new Error("Format PNG tidak valid.");
  }

  const pixelsPerMeter = Math.round(PRINT_DPI / 0.0254);
  const physicalData = new Uint8Array(9);
  const physicalView = new DataView(physicalData.buffer);
  physicalView.setUint32(0, pixelsPerMeter);
  physicalView.setUint32(4, pixelsPerMeter);
  physicalData[8] = 1;

  const chunk = new Uint8Array(21);
  const chunkView = new DataView(chunk.buffer);
  chunkView.setUint32(0, physicalData.length);
  chunk.set([0x70, 0x48, 0x59, 0x73], 4);
  chunk.set(physicalData, 8);
  chunkView.setUint32(17, crc32(chunk.subarray(4, 17)));

  const insertAt = 8 + 12 + headerChunkLength;
  const result = new Uint8Array(png.length + chunk.length);
  result.set(png.subarray(0, insertAt));
  result.set(chunk, insertAt);
  result.set(png.subarray(insertAt), insertAt + chunk.length);
  return result;
}

function createZip(files: { name: string; data: Uint8Array }[]): Blob {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let localOffset = 0;

  for (const file of files) {
    const name = encoder.encode(file.name);
    const checksum = crc32(file.data);
    const local = new Uint8Array(30 + name.length);
    const localView = new DataView(local.buffer);
    writeUint32(localView, 0, 0x04034b50);
    writeUint16(localView, 4, 20);
    writeUint16(localView, 6, 0x0800);
    writeUint16(localView, 8, 0);
    writeUint32(localView, 14, checksum);
    writeUint32(localView, 18, file.data.length);
    writeUint32(localView, 22, file.data.length);
    writeUint16(localView, 26, name.length);
    local.set(name, 30);
    localParts.push(local, file.data);

    const central = new Uint8Array(46 + name.length);
    const centralView = new DataView(central.buffer);
    writeUint32(centralView, 0, 0x02014b50);
    writeUint16(centralView, 4, 20);
    writeUint16(centralView, 6, 20);
    writeUint16(centralView, 8, 0x0800);
    writeUint16(centralView, 10, 0);
    writeUint32(centralView, 16, checksum);
    writeUint32(centralView, 20, file.data.length);
    writeUint32(centralView, 24, file.data.length);
    writeUint16(centralView, 28, name.length);
    writeUint32(centralView, 42, localOffset);
    central.set(name, 46);
    centralParts.push(central);
    localOffset += local.length + file.data.length;
  }

  const centralSize = centralParts.reduce((total, part) => total + part.length, 0);
  const end = new Uint8Array(22);
  const endView = new DataView(end.buffer);
  writeUint32(endView, 0, 0x06054b50);
  writeUint16(endView, 8, files.length);
  writeUint16(endView, 10, files.length);
  writeUint32(endView, 12, centralSize);
  writeUint32(endView, 16, localOffset);

  return new Blob(
    [...localParts, ...centralParts, end].map(toArrayBuffer),
    { type: "application/zip" },
  );
}

async function createTenantA4Png(tenant: Tenant, origin: string): Promise<Uint8Array> {
  const canvas = document.createElement("canvas");
  canvas.width = A4_WIDTH_PX;
  canvas.height = A4_HEIGHT_PX;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas tidak tersedia.");

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, A4_WIDTH_PX, A4_HEIGHT_PX);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  ctx.fillStyle = "#8D493A";
  ctx.font = "600 76px Arial, sans-serif";
  ctx.fillText("SCAN UNTUK PESAN", A4_WIDTH_PX / 2, 350);

  ctx.fillStyle = "#2B4869";
  let tenantFontSize = 100;
  ctx.font = `700 ${tenantFontSize}px Arial, sans-serif`;
  while (ctx.measureText(tenant.name).width > A4_WIDTH_PX - 240 && tenantFontSize > 48) {
    tenantFontSize -= 4;
    ctx.font = `700 ${tenantFontSize}px Arial, sans-serif`;
  }
  ctx.fillText(tenant.name, A4_WIDTH_PX / 2, 520, A4_WIDTH_PX - 240);

  ctx.fillStyle = "#625B54";
  ctx.font = "500 52px Arial, sans-serif";
  ctx.fillText(tenant.cluster || "", A4_WIDTH_PX / 2, 650, A4_WIDTH_PX - 240);

  const url = `${origin}/public/${tenant.slug}`;
  const qrCanvas = document.createElement("canvas");
  await QRCode.toCanvas(qrCanvas, url, {
    width: 1800,
    margin: 4,
    errorCorrectionLevel: "M",
    color: { dark: "#1B365D", light: "#FFFFFF" },
  });
  ctx.drawImage(qrCanvas, (A4_WIDTH_PX - 1800) / 2, 800, 1800, 1800);

  ctx.fillStyle = "#2B4869";
  ctx.font = "700 64px Arial, sans-serif";
  ctx.fillText(tenantNumberLabel(tenant), A4_WIDTH_PX / 2, 2730, A4_WIDTH_PX - 200);

  return canvasToA4Png(canvas);
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function safeFilename(value: string): string {
  return value.normalize("NFKD").replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-|-$/g, "") || "tenant";
}

function createScannableQrMatrix(payload: string): QrMatrix {
  const qr = QRCode.create(payload, { errorCorrectionLevel: "M" });
  const size = qr.modules.size;
  const cells: { r: number; c: number }[] = [];

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (qr.modules.get(r, c)) {
        cells.push({ r, c });
      }
    }
  }

  return { size, cells };
}

export default function QrGeneratorPage() {
  const { isLoaded, settings } = useAdminStore();
  const hideData = settings.previewHideData;

  // Daftar tenant diambil sendiri saat halaman dibuka (bukan lewat bootstrap).
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [tenantsLoaded, setTenantsLoaded] = useState(false);

  useEffect(() => {
    // Tunggu bootstrap supaya fetch jalan sekali setelah settings final
    // (mount efek dua kali di dev Strict Mode tidak lagi memicu request).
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
        if (!cancelled) {
          setTenants([]);
          setTenantsLoaded(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isLoaded, hideData]);

  const visibleTenants = useMemo(
    () => (hideData ? [] : sortTenantsForQr(tenants)),
    [hideData, tenants]
  );

  const [dayFilter, setDayFilter] = useState<DayFilter>("all");
  const [selectedTenantId, setSelectedTenantId] = useState<string>("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [origin, setOrigin] = useState("https://cashflow.utygrowpath.my.id");
  const [copied, setCopied] = useState(false);
  const [downloadStatus, setDownloadStatus] = useState<string | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);

  const dayCounts = useMemo(() => {
    let day1 = 0;
    let day2 = 0;
    let unassigned = 0;
    for (const tenant of visibleTenants) {
      if (tenant.eventDay === 1) day1 += 1;
      else if (tenant.eventDay === 2) day2 += 1;
      else unassigned += 1;
    }
    return {
      all: visibleTenants.length,
      day1,
      day2,
      unassigned,
    };
  }, [visibleTenants]);

  const filteredTenants = useMemo(() => {
    if (dayFilter === "1") {
      return visibleTenants.filter((tenant) => tenant.eventDay === 1);
    }
    if (dayFilter === "2") {
      return visibleTenants.filter((tenant) => tenant.eventDay === 2);
    }
    if (dayFilter === "unassigned") {
      return visibleTenants.filter(
        (tenant) => tenant.eventDay !== 1 && tenant.eventDay !== 2
      );
    }
    return visibleTenants;
  }, [dayFilter, visibleTenants]);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      setOrigin(window.location.origin);
    });
    return () => window.cancelAnimationFrame(id);
  }, []);

  const selectedTenant = useMemo(() => {
    if (filteredTenants.length === 0) return null;
    return (
      filteredTenants.find((t) => t.id === selectedTenantId) ?? filteredTenants[0]
    );
  }, [selectedTenantId, filteredTenants]);

  const tenantSlug = selectedTenant?.slug || "tenant-expo";

  const menuPath = `/public/${tenantSlug}`;
  const menuUrl = `${origin}${menuPath}`;

  const qrMatrix = useMemo(() => createScannableQrMatrix(menuUrl), [menuUrl]);

  const zipDownloadLabel =
    dayFilter === "1"
      ? `Unduh Semua QR Hari 1 (ZIP)`
      : dayFilter === "2"
        ? `Unduh Semua QR Hari 2 (ZIP)`
        : dayFilter === "unassigned"
          ? `Unduh QR Belum Ditentukan (${filteredTenants.length} ZIP)`
          : `Unduh Semua QR (ZIP)`;

  async function handleCopyUrl() {
    try {
      await navigator.clipboard.writeText(menuUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  async function handleDownloadPng() {
    if (!selectedTenant || isDownloading) return;
    setIsDownloading(true);
    try {
      const png = await createTenantA4Png(selectedTenant, origin);
      const daySuffix =
        selectedTenant.eventDay === 1 || selectedTenant.eventDay === 2
          ? `-hari-${selectedTenant.eventDay}`
          : "";
      downloadBlob(
        new Blob([toArrayBuffer(png)], { type: "image/png" }),
        `${tenantFilePrefix(selectedTenant)}qr-menu-${safeFilename(selectedTenant.slug)}${daySuffix}-A4.png`
      );
      setDownloadStatus(`QR Menu ${selectedTenant.name} berhasil diunduh.`);
    } catch {
      setDownloadStatus("Gagal mengunduh QR code.");
    } finally {
      setIsDownloading(false);
    }
  }

  async function handleDownloadFilteredZip() {
    if (filteredTenants.length === 0 || isDownloading) return;
    setIsDownloading(true);
    const files: { name: string; data: Uint8Array }[] = [];
    const includeDaySubfolders = dayFilter === "all";
    const zipFilename =
      dayFilter === "1"
        ? "qr-menu-hari-1-A4.zip"
        : dayFilter === "2"
          ? "qr-menu-hari-2-A4.zip"
          : dayFilter === "unassigned"
            ? "qr-menu-belum-ditentukan-A4.zip"
            : "semua-qr-menu-A4.zip";

    try {
      for (const [index, tenant] of filteredTenants.entries()) {
        setDownloadStatus(
          `Membuat QR ${index + 1} dari ${filteredTenants.length}: ${tenant.name}`
        );
        const filename = `${tenantFilePrefix(tenant)}qr-menu-${safeFilename(tenant.slug)}-A4.png`;
        const entryName = includeDaySubfolders
          ? `${tenantFolderName(tenant.eventDay)}/${filename}`
          : filename;
        files.push({
          name: entryName,
          data: await createTenantA4Png(tenant, origin),
        });
      }
      downloadBlob(createZip(files), zipFilename);
      setDownloadStatus(
        includeDaySubfolders
          ? `${files.length} QR berhasil diunduh dalam ZIP (terpisah per folder Hari).`
          : `${files.length} QR (${dayFilter === "unassigned" ? "Belum Ditentukan" : `Hari ${dayFilter}`}) berhasil diunduh dalam ZIP.`
      );
    } catch {
      setDownloadStatus("Gagal membuat file ZIP QR. Coba unduh kembali.");
    } finally {
      setIsDownloading(false);
    }
  }

  // Tunggu juga daftar tenant (bukan saat mode sembunyikan data).
  if (!isLoaded || (!hideData && !tenantsLoaded)) {
    return <RoleLoadingSkeleton layout="form" label="Data tenant untuk QR" />;
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-royal-navy sm:text-2xl">
          QR Generator Menu Tenant
        </h1>
        <p className="mt-1 text-sm text-descriptive">
          Buat QR code unik per tenant agar pembeli dapat langsung memesan produk melalui menu publik.
        </p>
      </div>

      {/* Flow 3 Langkah */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="rounded-2xl border border-warm-border bg-soft-ivory p-4">
          <span className="inline-flex rounded-full bg-royal-navy px-2.5 py-0.5 text-[11px] font-semibold text-white">
            1. Admin
          </span>
          <p className="mt-2 text-sm font-semibold text-charcoal">
            Generate &amp; Cetak QR
          </p>
          <p className="mt-0.5 text-xs text-descriptive">
            Pilih tenant lalu unduh QR yang mengarah ke URL menu masing-masing.
          </p>
        </div>

        <div className="rounded-2xl border border-warm-border bg-soft-ivory p-4">
          <span className="inline-flex rounded-full bg-terracotta px-2.5 py-0.5 text-[11px] font-semibold text-white">
            2. Pembeli
          </span>
          <p className="mt-2 text-sm font-semibold text-charcoal">
            Scan QR &amp; Order Produk
          </p>
          <p className="mt-0.5 text-xs text-descriptive">
            Pembeli scan QR di booth untuk membuka menu dan membuat pesanan.
          </p>
        </div>

        <div className="rounded-2xl border border-warm-border bg-soft-ivory p-4">
          <span className="inline-flex rounded-full bg-charcoal px-2.5 py-0.5 text-[11px] font-semibold text-white">
            3. Tenant &amp; Cashflow
          </span>
          <p className="mt-2 text-sm font-semibold text-charcoal">
            ACC Pesanan → Tercatat
          </p>
          <p className="mt-0.5 text-xs text-descriptive">
            Tenant memvalidasi pembayaran, lalu pemasukan otomatis masuk ke sistem cashflow.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
        {/* Konfigurasi Tenant */}
        <section className="space-y-4 rounded-2xl border border-warm-border bg-soft-ivory p-4 sm:p-5 xl:col-span-3">
          <div>
            <h2 className="text-base font-semibold text-royal-navy">
              Pilih Tenant
            </h2>
            <p className="text-xs text-descriptive">
              Saring berdasarkan hari acara untuk memilih tenant atau mengunduh QR menu.
            </p>
          </div>

          {visibleTenants.length === 0 ? (
            <div className="rounded-xl border border-warm-border bg-white p-6 text-center text-sm text-descriptive">
              Belum ada tenant terdaftar. Tambahkan tenant terlebih dahulu di menu Tenants.
            </div>
          ) : (
            <div className="space-y-4">
              {/* Filter Hari Acara */}
              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-charcoal">
                  Filter Hari Acara
                </span>
                <div
                  role="group"
                  aria-label="Filter hari acara tenant untuk QR"
                  className="grid grid-cols-2 gap-1.5 rounded-xl border border-warm-border bg-white p-1 sm:inline-flex sm:flex-wrap"
                >
                  {(
                    [
                      { value: "all" as const, label: `Semua` },
                      { value: "1" as const, label: `Hari 1` },
                      { value: "2" as const, label: `Hari 2` },
                    ] as const
                  ).map((option) => {
                    const active = dayFilter === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          setDayFilter(option.value);
                          setDropdownOpen(false);
                        }}
                        className={`min-h-11 cursor-pointer rounded-lg px-3 text-center text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus ${
                          active
                            ? "bg-royal-navy text-white active:bg-royal-navy/90"
                            : "text-charcoal hover:bg-warm-cream active:bg-warm-cream"
                        }`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {dayCounts.unassigned > 0 && (
                <div className="flex flex-col gap-2 rounded-xl border border-amber-focus/40 bg-amber-focus/10 px-3.5 py-2.5 text-xs text-charcoal sm:flex-row sm:items-center sm:justify-between">
                  <span>
                    Ada <span className="font-semibold">{dayCounts.unassigned} tenant</span> yang belum ditentukan harinya.
                  </span>
                  <Link
                    href="/tenants"
                    className="font-semibold text-royal-navy hover:text-royal-navy/80"
                  >
                  </Link>
                </div>
              )}

              {filteredTenants.length === 0 ? (
                <div className="rounded-xl border border-warm-border bg-white p-6 text-center text-sm text-descriptive">
                  Belum ada tenant pada pilihan hari ini.
                </div>
              ) : (
                <>
                  {/* Custom Dropdown Tenant */}
                  <div className="relative">
                    <label className="mb-1.5 block text-xs font-medium text-charcoal">
                      Nama Tenant
                    </label>
                    <button
                      type="button"
                      aria-haspopup="listbox"
                      aria-expanded={dropdownOpen}
                      onClick={() => setDropdownOpen((prev) => !prev)}
                      className="flex min-h-11 w-full cursor-pointer items-center justify-between rounded-xl border border-warm-border bg-white pl-3.5 pr-0 text-left text-sm transition-colors hover:border-royal-navy active:bg-warm-cream/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
                    >
                      <span className="min-w-0 truncate pr-2 font-medium text-charcoal">
                        {selectedTenant?.tenantNumber != null
                          ? `No. ${selectedTenant.tenantNumber} | `
                          : ""}
                        {selectedTenant?.name} ({selectedTenant?.picName})
                      </span>
                      <span aria-hidden="true" className="flex h-11 w-10 shrink-0 items-center justify-center rounded-r-[11px] border-l border-warm-border bg-warm-cream text-royal-navy">
                        <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                          <path d={dropdownOpen ? "m5 12.5 5-5 5 5" : "m5 7.5 5 5 5-5"} />
                        </svg>
                      </span>
                    </button>

                    {dropdownOpen && (
                      <div
                        role="listbox"
                        className="absolute inset-x-0 top-full z-30 mt-1.5 max-h-60 space-y-1 overflow-y-auto rounded-xl border border-warm-border bg-soft-ivory p-1.5 shadow-lg"
                      >
                        {filteredTenants.map((tenant) => {
                          const isSelected = selectedTenant?.id === tenant.id;
                          return (
                            <button
                              key={tenant.id}
                              type="button"
                              onClick={() => {
                                setSelectedTenantId(tenant.id);
                                setDropdownOpen(false);
                              }}
                              className={`flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                                isSelected
                                  ? "bg-royal-navy text-white"
                                  : "text-charcoal hover:bg-royal-navy hover:text-white"
                              }`}
                            >
                              <span className="min-w-0 truncate">
                                {tenant.tenantNumber != null
                                  ? `No. ${tenant.tenantNumber} | `
                                  : ""}
                                {tenant.name}{" "}
                                <span className="opacity-75">({tenant.picName})</span>
                              </span>
                              <span className="flex shrink-0 items-center gap-2 text-xs">
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                    isSelected
                                      ? "bg-white/20 text-white"
                                      : "bg-warm-cream text-royal-navy"
                                  }`}
                                >
                                  {eventDayLabel(tenant.eventDay)}
                                </span>
                                {isSelected && <span className="font-semibold">✓</span>}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Info Slug & URL */}
                  <div className="space-y-3 rounded-xl border border-warm-border bg-white p-4 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-descriptive">Hari Acara</span>
                      <span className="rounded-full bg-warm-cream px-2.5 py-0.5 text-xs font-semibold text-royal-navy">
                        {eventDayLabel(selectedTenant?.eventDay)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-descriptive">Tenant Slug</span>
                      <code className="truncate rounded-lg bg-warm-cream px-2.5 py-1 font-mono text-xs font-semibold text-royal-navy">
                        {tenantSlug}
                      </code>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-descriptive">Kategori</span>
                      <span className="text-xs font-medium text-charcoal">
                        {selectedTenant?.cluster || "-"}
                      </span>
                    </div>
                    <div className="border-t border-warm-border pt-3">
                      <p className="text-xs text-descriptive">URL Menu Pembeli</p>
                      <div className="mt-1.5 flex items-center gap-2">
                        <input
                          type="text"
                          readOnly
                          value={menuUrl}
                          aria-label="URL Menu Pembeli"
                          className="min-h-11 w-full rounded-lg border border-warm-border bg-soft-ivory px-3 font-mono text-xs text-charcoal focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
                        />
                        <button
                          type="button"
                          onClick={handleCopyUrl}
                          className="min-h-11 shrink-0 cursor-pointer rounded-lg border border-warm-border bg-white px-3.5 text-xs font-semibold text-royal-navy transition-colors hover:bg-warm-cream active:bg-warm-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
                        >
                          {copied ? "Tersalin!" : "Salin"}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
                    <button
                      type="button"
                      onClick={handleDownloadPng}
                      disabled={isDownloading}
                      className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-royal-navy px-4 text-sm font-semibold text-white transition-colors hover:bg-royal-navy-hover active:bg-royal-navy/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isDownloading ? "Menyiapkan PNG..." : "Unduh QR (PNG)"}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadFilteredZip}
                      disabled={isDownloading || filteredTenants.length === 0}
                      className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-royal-navy bg-white px-4 text-sm font-semibold text-royal-navy transition-colors hover:bg-warm-cream active:bg-warm-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isDownloading ? "Memproses ZIP QR..." : zipDownloadLabel}
                    </button>
                    <Link
                      href={menuPath}
                      target="_blank"
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-warm-border bg-white px-4 text-sm font-semibold text-charcoal transition-colors hover:bg-warm-cream active:bg-warm-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
                    >
                      Buka Menu Pembeli
                    </Link>
                  </div>

                  {downloadStatus && (
                    <p role="status" aria-live="polite" className="text-xs font-medium text-royal-navy">
                      {downloadStatus}
                    </p>
                  )}
                </>
              )}
            </div>
          )}
        </section>

        {/* Preview QR Card */}
        <section className="flex flex-col items-center justify-center rounded-2xl border border-warm-border bg-soft-ivory p-5 text-center sm:p-6 xl:col-span-2">
          <div className="w-full max-w-xs rounded-2xl border border-warm-border bg-white p-6 shadow-xs">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-terracotta">
              Scan untuk Pesan
            </p>
            <h3 className="mt-1 text-lg font-bold text-royal-navy">
              {selectedTenant?.name ?? "Nama Tenant"}
            </h3>
            <p className="text-xs text-descriptive">
              {selectedTenant?.cluster ?? "Kategori Usaha"}
            </p>

            <div className="mx-auto mt-4 aspect-square w-48 rounded-xl border border-warm-border bg-white p-3">
              <svg
                viewBox={`0 0 ${qrMatrix.size} ${qrMatrix.size}`}
                className="h-full w-full"
                role="img"
                aria-label={`QR Code menu ${selectedTenant?.name ?? "tenant"}`}
              >
                <rect width={qrMatrix.size} height={qrMatrix.size} fill="#FFFFFF" />
                {qrMatrix.cells.map((cell) => (
                  <rect
                    key={`${cell.r}-${cell.c}`}
                    x={cell.c}
                    y={cell.r}
                    width={1}
                    height={1}
                    fill="#1B365D"
                  />
                ))}
              </svg>
            </div>

            <p className="mt-3 text-sm font-bold text-royal-navy">
              {tenantNumberLabel(selectedTenant)}
            </p>

            <p className="mt-2 break-all font-mono text-[11px] text-descriptive">
              {menuPath}
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
