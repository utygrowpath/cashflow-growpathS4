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
    () => (hideData ? [] : tenants),
    [hideData, tenants]
  );

  const [selectedTenantId, setSelectedTenantId] = useState<string>("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [origin, setOrigin] = useState("https://growpath.uty.ac.id");
  const [copied, setCopied] = useState(false);
  const [downloadStatus, setDownloadStatus] = useState<string | null>(null);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      setOrigin(window.location.origin);
    });
    return () => window.cancelAnimationFrame(id);
  }, []);

  const selectedTenant = useMemo(() => {
    if (visibleTenants.length === 0) return null;
    return (
      visibleTenants.find((t) => t.id === selectedTenantId) ?? visibleTenants[0]
    );
  }, [selectedTenantId, visibleTenants]);

  const tenantSlug = selectedTenant?.slug || "tenant-expo";

  const menuPath = `/public/${tenantSlug}`;
  const menuUrl = `${origin}${menuPath}`;

  const qrMatrix = useMemo(() => createScannableQrMatrix(menuUrl), [menuUrl]);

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
    try {
      const qrDataUrl = await QRCode.toDataURL(menuUrl, {
        width: 560,
        margin: 1,
        color: {
          dark: "#1B365D",
          light: "#FFFFFF",
        },
      });

      const qrImage = new window.Image();
      qrImage.src = qrDataUrl;
      await new Promise<void>((resolve, reject) => {
        qrImage.onload = () => resolve();
        qrImage.onerror = () => reject(new Error("Failed to load QR image"));
      });

      const canvas = document.createElement("canvas");
      canvas.width = 720;
      canvas.height = 820;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas context unavailable");

      // Background
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Header: SCAN UNTUK PESAN
      ctx.textAlign = "center";
      ctx.fillStyle = "#A44A3F";
      ctx.font = "bold 24px sans-serif";
      ctx.fillText("SCAN UNTUK PESAN", canvas.width / 2, 72);

      // Tenant Name
      ctx.fillStyle = "#1B365D";
      ctx.font = "bold 36px sans-serif";
      ctx.fillText(selectedTenant?.name ?? "Tenant Expo", canvas.width / 2, 122);

      // QR Code
      const qrSize = 560;
      const qrX = (canvas.width - qrSize) / 2;
      const qrY = 165;
      ctx.drawImage(qrImage, qrX, qrY, qrSize, qrSize);

      const link = document.createElement("a");
      link.href = canvas.toDataURL("image/png");
      link.download = `qr-menu-${tenantSlug}.png`;
      link.click();
      setDownloadStatus(`QR Menu ${selectedTenant?.name ?? tenantSlug} berhasil diunduh.`);
    } catch {
      setDownloadStatus("Gagal mengunduh QR code.");
    }
  }

  // Tunggu juga daftar tenant (bukan saat mode sembunyikan data).
  if (!isLoaded || (!hideData && !tenantsLoaded)) {
    return <RoleLoadingSkeleton layout="form" label="Data tenant untuk QR" />;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-royal-navy">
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
            Generate & Cetak QR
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
            Scan QR & Order Produk
          </p>
          <p className="mt-0.5 text-xs text-descriptive">
            Pembeli scan QR di booth untuk membuka menu dan membuat pesanan.
          </p>
        </div>

        <div className="rounded-2xl border border-warm-border bg-soft-ivory p-4">
          <span className="inline-flex rounded-full bg-charcoal px-2.5 py-0.5 text-[11px] font-semibold text-white">
            3. Tenant & Cashflow
          </span>
          <p className="mt-2 text-sm font-semibold text-charcoal">
            ACC Pesanan → Tercatat
          </p>
          <p className="mt-0.5 text-xs text-descriptive">
            Tenant memvalidasi pembayaran, lalu pemasukan otomatis masuk ke sistem cashflow.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        {/* Konfigurasi Tenant */}
        <section className="space-y-4 rounded-2xl border border-warm-border bg-soft-ivory p-5 lg:col-span-3">
          <div>
            <h2 className="text-base font-semibold text-royal-navy">
              Pilih Tenant
            </h2>
            <p className="text-xs text-descriptive">
              Setiap tenant memiliki slug dan tautan menu publik yang berbeda.
            </p>
          </div>

          {visibleTenants.length === 0 ? (
            <div className="rounded-xl border border-warm-border bg-white p-6 text-center text-sm text-descriptive">
              Belum ada tenant terdaftar. Tambahkan tenant terlebih dahulu di menu Tenants.
            </div>
          ) : (
            <div className="space-y-4">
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
                  className="flex min-h-11 w-full items-center justify-between rounded-xl border border-warm-border bg-white pl-3.5 pr-0 text-left text-sm transition-colors hover:border-royal-navy cursor-pointer"
                >
                  <span className="font-medium text-charcoal">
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
                    {visibleTenants.map((tenant) => {
                      const isSelected = selectedTenant?.id === tenant.id;
                      return (
                        <button
                          key={tenant.id}
                          type="button"
                          onClick={() => {
                            setSelectedTenantId(tenant.id);
                            setDropdownOpen(false);
                          }}
                          className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors cursor-pointer ${
                            isSelected
                              ? "bg-royal-navy text-white"
                              : "text-charcoal hover:bg-royal-navy hover:text-white"
                          }`}
                        >
                          <span>
                            {tenant.name}{" "}
                            <span className="opacity-75">({tenant.picName})</span>
                          </span>
                          {isSelected && <span className="font-semibold">✓</span>}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Info Slug & URL */}
              <div className="space-y-3 rounded-xl border border-warm-border bg-white p-4 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-descriptive">Tenant Slug</span>
                  <code className="rounded-lg bg-warm-cream px-2.5 py-1 font-mono text-xs font-semibold text-royal-navy">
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
                      className="min-h-9 w-full rounded-lg border border-warm-border bg-soft-ivory px-3 font-mono text-xs text-charcoal focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleCopyUrl}
                      className="min-h-9 shrink-0 rounded-lg border border-warm-border bg-white px-3 text-xs font-semibold text-royal-navy transition-colors hover:bg-warm-cream cursor-pointer"
                    >
                      {copied ? "Tersalin!" : "Salin"}
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={handleDownloadPng}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-royal-navy px-4 text-sm font-semibold text-white transition-colors hover:bg-royal-navy-hover cursor-pointer"
                >
                  Unduh QR (PNG)
                </button>
                <Link
                  href={menuPath}
                  target="_blank"
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-warm-border bg-white px-4 text-sm font-semibold text-charcoal transition-colors hover:bg-warm-cream"
                >
                  Buka Menu Pembeli
                </Link>
              </div>

              {downloadStatus && (
                <p className="text-xs font-medium text-royal-navy">
                  {downloadStatus}
                </p>
              )}
            </div>
          )}
        </section>

        {/* Preview QR Card */}
        <section className="flex flex-col items-center justify-center rounded-2xl border border-warm-border bg-soft-ivory p-6 text-center lg:col-span-2">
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

            <p className="mt-3 font-mono text-[11px] text-descriptive">
              {menuPath}
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
