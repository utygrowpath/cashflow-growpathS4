"use client";

import { useMemo, useState } from "react";
import QRCode from "qrcode";
import { useAdminStore } from "@/app/(admin)/lib/admin-store";

type QrPurpose = "booth-tenant" | "pos-registrasi";

/**
 * QR booth harus berisi URL absolut agar bisa dipindai perangkat lain.
 * `NEXT_PUBLIC_*` di-inline saat build — jangan ganti dengan
 * `window.location.origin` karena nilainya beda saat SSR.
 */
const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "";

interface QrMatrix {
  size: number;
  cells: { r: number; c: number }[];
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
  const { tenants, settings, isLoaded } = useAdminStore();

  const [purpose, setPurpose] = useState<QrPurpose>("booth-tenant");
  // Kunci pilihan ke `t.id`: tenant yang baru mendaftar belum punya boothCode,
  // jadi boothCode ganda akan membuat pilihan select saling menimpa.
  const [selectedTenantId, setSelectedTenantId] = useState<string | null>(null);
  const [customLabel, setCustomLabel] = useState("Pos Registrasi Utama — Meja A");
  const [copied, setCopied] = useState(false);
  const [downloadStatus, setDownloadStatus] = useState<string | null>(null);

  const selectedTenant =
    tenants.find((t) => t.id === selectedTenantId) ?? tenants[0] ?? null;

  const payload = useMemo(() => {
    if (purpose === "booth-tenant") {
      // Payload berupa URL menu publik supaya pemindai langsung membuka menu.
      return selectedTenant ? `${APP_URL}/public/${selectedTenant.slug}` : "-";
    }
    return `UTY-GROWPATH-EXPO|CHECKIN|${customLabel.trim() || "POS-UTAMA"}`;
  }, [purpose, selectedTenant, customLabel]);

  const titleText =
    purpose === "booth-tenant"
      ? `${selectedTenant?.boothCode ? `Booth ${selectedTenant.boothCode} — ` : ""}${
          selectedTenant?.name ?? "Tenant Expo"
        }`
      : customLabel.trim() || "Pos Registrasi Utama";

  const fileBaseName =
    purpose === "booth-tenant"
      ? `qr-booth-${selectedTenant?.slug ?? "tenant"}`
      : `qr-checkin-${(customLabel.trim() || "pos-utama")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "")}`;

  const qrMatrix = useMemo(() => createScannableQrMatrix(payload), [payload]);
  const quietZone = 2;
  const viewBoxSize = qrMatrix.size + quietZone * 2;

  if (!isLoaded) {
    return (
      <section className="rounded-2xl border border-warm-border bg-soft-ivory p-8 text-center">
        <p className="text-sm font-medium text-charcoal">Memuat data tenant...</p>
      </section>
    );
  }

  function handleCopyPayload() {
    navigator.clipboard?.writeText(payload).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  async function handleDownloadSvg() {
    try {
      const svgString = await QRCode.toString(payload, {
        type: "svg",
        errorCorrectionLevel: "M",
        margin: 2,
        width: 512,
        color: {
          dark: "#30302f",
          light: "#fffdf8",
        },
      });
      const blob = new Blob([svgString], {
        type: "image/svg+xml;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${fileBaseName}.svg`;
      link.click();
      URL.revokeObjectURL(url);
      setDownloadStatus(`Berkas ${fileBaseName}.svg berhasil diunduh.`);
    } catch {
      setDownloadStatus("Gagal membuat berkas SVG. Coba lagi.");
    }
  }

  async function handleDownloadPng() {
    try {
      const dataUrl = await QRCode.toDataURL(payload, {
        errorCorrectionLevel: "M",
        margin: 2,
        width: 768,
        color: {
          dark: "#30302f",
          light: "#fffdf8",
        },
      });
      const link = document.createElement("a");
      link.href = dataUrl;
      link.download = `${fileBaseName}.png`;
      link.click();
      setDownloadStatus(`Berkas ${fileBaseName}.png berhasil diunduh.`);
    } catch {
      setDownloadStatus("Gagal membuat berkas PNG. Coba lagi.");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-royal-navy">
          QR Generator
        </h1>
        <p className="mt-1 text-sm text-descriptive">
          Buat kode QR standar (ISO/IEC 18004, dapat dipindai kamera ponsel)
          untuk booth tenant atau pos check-in {settings.eventName}.
        </p>
      </div>

      {downloadStatus && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-3 rounded-2xl border border-royal-navy/30 bg-soft-ivory p-4 text-sm text-royal-navy"
        >
          <span className="font-medium">{downloadStatus}</span>
          <button
            type="button"
            onClick={() => setDownloadStatus(null)}
            className="min-h-11 rounded-xl border border-warm-border bg-warm-cream px-3.5 text-xs font-medium text-charcoal cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Config Form */}
        <section className="space-y-5 rounded-2xl border border-warm-border bg-soft-ivory p-5 lg:col-span-7">
          <h2 className="text-base font-semibold text-royal-navy">
            Konfigurasi QR
          </h2>

          <div>
            <span className="mb-1.5 block text-sm font-medium text-charcoal">
              Jenis QR
            </span>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                aria-pressed={purpose === "booth-tenant"}
                onClick={() => setPurpose("booth-tenant")}
                className={`min-h-11 rounded-xl border px-4 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                  purpose === "booth-tenant"
                    ? "border-royal-navy bg-royal-navy text-white"
                    : "border-warm-border bg-warm-cream text-charcoal hover:border-royal-navy"
                }`}
              >
                Booth Tenant
              </button>
              <button
                type="button"
                aria-pressed={purpose === "pos-registrasi"}
                onClick={() => setPurpose("pos-registrasi")}
                className={`min-h-11 rounded-xl border px-4 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                  purpose === "pos-registrasi"
                    ? "border-royal-navy bg-royal-navy text-white"
                    : "border-warm-border bg-warm-cream text-charcoal hover:border-royal-navy"
                }`}
              >
                Pos Registrasi Pengunjung
              </button>
            </div>
          </div>

          {purpose === "booth-tenant" ? (
            <div>
              <label
                htmlFor="qr-tenant-select"
                className="mb-1.5 block text-sm font-medium text-charcoal"
              >
                Pilih Tenant / Booth
              </label>
              <select
                id="qr-tenant-select"
                value={selectedTenant?.id ?? ""}
                onChange={(e) => setSelectedTenantId(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-warm-border bg-warm-cream px-3.5 py-2.5 text-sm text-charcoal"
              >
                {tenants.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.boothCode ? `${t.boothCode} — ` : ""}
                    {t.name}
                    {t.cluster ? ` (${t.cluster})` : ""}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div>
              <label
                htmlFor="qr-pos-label"
                className="mb-1.5 block text-sm font-medium text-charcoal"
              >
                Label Pos Registrasi
              </label>
              <input
                id="qr-pos-label"
                type="text"
                value={customLabel}
                onChange={(e) => setCustomLabel(e.target.value)}
                placeholder="Contoh: Pintu Masuk Utama"
                className="min-h-11 w-full rounded-xl border border-warm-border bg-warm-cream px-3.5 py-2.5 text-sm text-charcoal"
              />
            </div>
          )}

          <div>
            <p className="mb-1.5 text-xs font-medium text-descriptive">
              Payload Kode QR
            </p>
            <div className="rounded-xl border border-warm-border bg-warm-cream p-3 font-mono text-xs break-all text-charcoal">
              {payload}
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="button"
              onClick={handleDownloadPng}
              className="min-h-11 rounded-xl bg-royal-navy px-5 py-2.5 text-sm font-medium text-white hover:bg-royal-navy-hover cursor-pointer"
            >
              Unduh PNG (Siap Cetak)
            </button>
            <button
              type="button"
              onClick={handleDownloadSvg}
              className="min-h-11 rounded-xl border border-warm-border bg-warm-cream px-4 py-2.5 text-sm font-medium text-royal-navy hover:border-royal-navy cursor-pointer"
            >
              Unduh SVG
            </button>
            <button
              type="button"
              onClick={handleCopyPayload}
              className="min-h-11 rounded-xl border border-warm-border bg-warm-cream px-4 py-2.5 text-sm font-medium text-charcoal hover:border-royal-navy cursor-pointer"
            >
              {copied ? "Payload Disalin" : "Salin Payload"}
            </button>
          </div>
        </section>

        {/* Preview Card */}
        <section className="flex flex-col items-center justify-center rounded-2xl border border-warm-border bg-soft-ivory p-6 text-center lg:col-span-5">
          <span className="inline-flex rounded-full bg-royal-navy/10 px-2.5 py-0.5 text-xs font-medium text-royal-navy">
            Siap Dipindai (ECC-M)
          </span>
          <p className="mt-2 text-base font-semibold text-royal-navy">
            {titleText}
          </p>

          <div className="mt-4 rounded-2xl border border-warm-border bg-warm-cream p-4">
            <svg
              role="img"
              aria-label={`Kode QR siap pindai untuk ${titleText}`}
              viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
              shapeRendering="crispEdges"
              className="h-52 w-52"
            >
              <rect width={viewBoxSize} height={viewBoxSize} fill="#fffdf8" />
              {qrMatrix.cells.map((cell) => (
                <rect
                  key={`${cell.r}-${cell.c}`}
                  x={cell.c + quietZone}
                  y={cell.r + quietZone}
                  width="1"
                  height="1"
                  fill="#30302f"
                />
              ))}
            </svg>
          </div>

          <p className="mt-4 max-w-xs text-xs text-descriptive">
            Gunakan kamera ponsel atau pemindai QR untuk menguji pembacaan
            payload secara langsung sebelum dicetak.
          </p>
        </section>
      </div>
    </div>
  );
}
