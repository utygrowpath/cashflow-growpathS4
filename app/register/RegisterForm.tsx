"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { InvalidEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { BUSINESS_CATEGORIES } from "@/lib/tenant";

function setIndonesianValidationMessage(event: InvalidEvent<HTMLInputElement>) {
  const input = event.currentTarget;
  const label = input.labels?.[0]?.textContent?.trim().replace(/\s+/g, " ") || "Isian ini";

  if (input.validity.valueMissing) {
    input.setCustomValidity(`${label} wajib diisi.`);
  } else if (input.validity.typeMismatch && input.type === "email") {
    input.setCustomValidity("Masukkan alamat email dengan format yang benar.");
  } else if (input.validity.tooShort) {
    input.setCustomValidity(`${label} minimal ${input.minLength} karakter.`);
  } else if (input.validity.patternMismatch) {
    input.setCustomValidity(input.title || `Format ${label.toLowerCase()} belum sesuai.`);
  } else {
    input.setCustomValidity(`Periksa kembali ${label.toLowerCase()}.`);
  }
}

function clearValidationMessage(event: React.FormEvent<HTMLInputElement>) {
  event.currentTarget.setCustomValidity("");
}

export function RegisterForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [phone, setPhone] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [tenantType, setTenantType] = useState<"kwu" | "umum" | "">("");
  const [tenantTypeOpen, setTenantTypeOpen] = useState(false);
  const [activeTenantTypeIndex, setActiveTenantTypeIndex] = useState(0);
  const tenantTypeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        tenantTypeRef.current &&
        !tenantTypeRef.current.contains(event.target as Node)
      ) {
        setTenantTypeOpen(false);
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setTenantTypeOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);
  const [npm, setNpm] = useState("");
  const [prodi, setProdi] = useState("");
  const [category, setCategory] = useState("");
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [activeCategoryIndex, setActiveCategoryIndex] = useState(0);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const categoryButtonRef = useRef<HTMLButtonElement>(null);
  const categoryListRef = useRef<HTMLDivElement>(null);
  const categoryWrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (categoryOpen) categoryListRef.current?.focus();
  }, [categoryOpen]);

  useEffect(() => {
    if (!categoryOpen) return;

    function handleOutsidePointer(event: PointerEvent) {
      if (!categoryWrapperRef.current?.contains(event.target as Node)) setCategoryOpen(false);
    }

    document.addEventListener("pointerdown", handleOutsidePointer);
    return () => document.removeEventListener("pointerdown", handleOutsidePointer);
  }, [categoryOpen]);

  function selectCategory(value: string) {
    setCategory(value);
    setCategoryOpen(false);
    setError("");
    categoryButtonRef.current?.focus();
  }

  function handleCategoryKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveCategoryIndex((index) => Math.min(index + 1, BUSINESS_CATEGORIES.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveCategoryIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === "Home") {
      event.preventDefault();
      setActiveCategoryIndex(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setActiveCategoryIndex(BUSINESS_CATEGORIES.length - 1);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      selectCategory(BUSINESS_CATEGORIES[activeCategoryIndex].value);
    } else if (event.key === "Escape") {
      event.preventDefault();
      setCategoryOpen(false);
      categoryButtonRef.current?.focus();
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    const formData = new FormData(event.currentTarget);

    if (!tenantType) {
      setError("Pilih jenis tenant terlebih dahulu.");
      return;
    }

    if (tenantType === "kwu" && (!npm.trim() || !prodi.trim())) {
      setError("NPM dan program studi wajib diisi untuk tenant KWU.");
      return;
    }

    if (!category) {
      setError("Pilih kategori usaha terlebih dahulu.");
      categoryButtonRef.current?.focus();
      return;
    }

    if (password !== confirmation) {
      setError("Konfirmasi password belum sama.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenantType,
          npm: tenantType === "kwu" ? npm.trim() : "",
          prodi: tenantType === "kwu" ? prodi.trim() : "",
          name: String(formData.get("name") ?? "").trim(),
          businessName: String(formData.get("businessName") ?? "").trim(),
          phone: phone.trim(),
          category,
          email: String(formData.get("email") ?? "").trim(),
          username: String(formData.get("username") ?? "").trim(),
          password,
          confirmation,
        }),
      });
      const result = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        setError(result?.error ?? "Pendaftaran gagal. Coba lagi.");
        return;
      }
      router.push("/tenant");
    } catch {
      setError("Tidak bisa terhubung ke server. Periksa koneksi lalu coba lagi.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-dvh bg-warm-cream px-4 py-5 text-charcoal sm:px-6 sm:py-8">
      <div className="mx-auto w-full max-w-xl">
        <header className="mb-5 flex items-center justify-between gap-2 sm:mb-7">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-soft-ivory p-1.5">
              <Image src="/logo/growpaths4.png" alt="Growpath" width={44} height={44} priority className="h-full w-full object-contain" />
            </span>
            <p className="truncate text-sm font-semibold text-royal-navy"><span className="sm:hidden">Growpath</span><span className="hidden sm:inline">UTY Growpath Expo</span></p>
          </div>
          <Link href="/login" className="flex min-h-11 shrink-0 items-center gap-2 rounded-xl border border-warm-border bg-soft-ivory px-3 text-sm font-semibold text-royal-navy hover:border-royal-navy">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="m15 18-6-6 6-6" />
            </svg>
            Kembali
          </Link>
        </header>

        <section className="overflow-hidden rounded-2xl border border-warm-border bg-soft-ivory">
          <div className="border-b border-warm-border bg-royal-navy px-5 py-5 text-white sm:px-7 sm:py-6">
            <h1 className="mt-1 text-2xl font-semibold sm:text-3xl">Daftar akun</h1>
            <p className="mt-1 text-sm text-white/85">Isi data untuk menyiapkan akun tenant.</p>
          </div>

          <form method="post" onSubmit={handleSubmit} className="space-y-4 px-5 py-5 sm:px-7 sm:py-6">
            <div ref={tenantTypeRef} className="relative">
              <label htmlFor="register-tenant-type" className="mb-1.5 block text-sm font-medium">Jenis tenant</label>
              <button
                id="register-tenant-type"
                type="button"
                aria-haspopup="listbox"
                aria-expanded={tenantTypeOpen}
                onClick={() => {
                  setActiveTenantTypeIndex(tenantType === "umum" ? 1 : 0);
                  setTenantTypeOpen((prev) => !prev);
                }}
                className="flex min-h-12 w-full items-center justify-between rounded-xl border border-warm-border bg-soft-ivory pl-4 pr-0 text-left text-base transition-colors hover:border-royal-navy cursor-pointer"
              >
                <span className={tenantType ? "text-charcoal" : "text-descriptive"}>
                  {tenantType === "kwu"
                    ? "Tenant KWU (Mahasiswa UTY)"
                    : tenantType === "umum"
                      ? "Tenant Umum (Eksternal)"
                      : "Pilih jenis tenant"}
                </span>
                <span aria-hidden="true" className="flex h-12 w-11 shrink-0 items-center justify-center rounded-r-[11px] border-l border-warm-border bg-warm-cream text-royal-navy">
                  <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d={tenantTypeOpen ? "m5 12.5 5-5 5 5" : "m5 7.5 5 5 5-5"} />
                  </svg>
                </span>
              </button>

              {tenantTypeOpen && (
                <div
                  role="listbox"
                  aria-labelledby="register-tenant-type"
                  className="absolute inset-x-0 top-full z-20 mt-2 max-h-60 space-y-1 overflow-y-auto rounded-xl border border-warm-border bg-soft-ivory p-1.5 shadow-lg outline-none"
                >
                  {[
                    { value: "kwu" as const, label: "Tenant KWU (Mahasiswa UTY)" },
                    { value: "umum" as const, label: "Tenant Umum (Eksternal)" },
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
                        className={`flex min-h-11 cursor-pointer items-center justify-between rounded-lg px-3 text-sm transition-colors ${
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
            {tenantType === "kwu" && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="register-npm" className="mb-1.5 block text-sm font-medium">NPM</label>
                  <input
                    id="register-npm"
                    name="npm"
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    minLength={2}
                    required
                    value={npm}
                    onInvalid={setIndonesianValidationMessage}
                    onInput={clearValidationMessage}
                    onChange={(event) => setNpm(event.target.value.replace(/\D/g, ""))}
                    className="min-h-12 w-full rounded-xl border border-warm-border bg-white px-4 text-base focus:border-royal-navy"
                  />
                </div>
                <div>
                  <label htmlFor="register-prodi" className="mb-1.5 block text-sm font-medium">Program studi</label>
                  <input
                    id="register-prodi"
                    name="prodi"
                    type="text"
                    autoComplete="organization-title"
                    minLength={2}
                    required
                    value={prodi}
                    onInvalid={setIndonesianValidationMessage}
                    onInput={clearValidationMessage}
                    onChange={(event) => setProdi(event.target.value)}
                    className="min-h-12 w-full rounded-xl border border-warm-border bg-white px-4 text-base focus:border-royal-navy"
                  />
                </div>
              </div>
            )}
            <div>
              <label htmlFor="register-name" className="mb-1.5 block text-sm font-medium">Nama pemilik</label>
              <input id="register-name" name="name" type="text" autoComplete="name" minLength={2} required onInvalid={setIndonesianValidationMessage} onInput={clearValidationMessage} className="min-h-12 w-full rounded-xl border border-warm-border bg-white px-4 text-base focus:border-royal-navy" />
            </div>
            <div>
              <label htmlFor="register-business" className="mb-1.5 block text-sm font-medium">Nama usaha</label>
              <input id="register-business" name="businessName" type="text" autoComplete="organization" minLength={2} required onInvalid={setIndonesianValidationMessage} onInput={clearValidationMessage} className="min-h-12 w-full rounded-xl border border-warm-border bg-white px-4 text-base focus:border-royal-navy" />
            </div>
            <div>
              <label htmlFor="register-phone" className="mb-1.5 block text-sm font-medium">No. telepon</label>
              <input
                id="register-phone"
                name="phone"
                type="tel"
                inputMode="numeric"
                pattern="[0-9]+"
                autoComplete="tel"
                required
                value={phone}
                onInvalid={setIndonesianValidationMessage}
                onInput={clearValidationMessage}
                onChange={(event) => setPhone(event.target.value.replace(/\D/g, ""))}
                className="min-h-12 w-full rounded-xl border border-warm-border bg-white px-4 text-base focus:border-royal-navy"
              />
            </div>
            <div>
              <span id="register-category-label" className="mb-1.5 block text-sm font-medium">Kategori usaha</span>
              <div ref={categoryWrapperRef} className="relative">
                <input type="hidden" name="category" value={category} />
                <button
                  ref={categoryButtonRef}
                  id="register-category"
                  type="button"
                  aria-labelledby="register-category-label register-category-value"
                  aria-haspopup="listbox"
                  aria-expanded={categoryOpen}
                  aria-controls="register-category-options"
                  onClick={() => {
                    setActiveCategoryIndex(Math.max(0, BUSINESS_CATEGORIES.findIndex((option) => option.value === category)));
                    setCategoryOpen((open) => !open);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                      event.preventDefault();
                      const selectedIndex = BUSINESS_CATEGORIES.findIndex((option) => option.value === category);
                      setActiveCategoryIndex(event.key === "ArrowUp" && selectedIndex < 0 ? BUSINESS_CATEGORIES.length - 1 : Math.max(0, selectedIndex));
                      setCategoryOpen(true);
                    }
                  }}
                  className="flex min-h-12 w-full items-center justify-between rounded-xl border border-warm-border bg-soft-ivory pl-4 pr-0 text-left text-base transition-colors hover:border-royal-navy"
                >
                  <span id="register-category-value" className={category ? "text-charcoal" : "text-descriptive"}>
                    {BUSINESS_CATEGORIES.find((option) => option.value === category)?.label ?? "Pilih kategori usaha"}
                  </span>
                  <span aria-hidden="true" className="flex h-12 w-11 shrink-0 items-center justify-center rounded-r-[11px] border-l border-warm-border bg-warm-cream text-royal-navy">
                  <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d={categoryOpen ? "m5 12.5 5-5 5 5" : "m5 7.5 5 5 5-5"} />
                  </svg>
                  </span>
                </button>
                {categoryOpen && (
                  <div
                    ref={categoryListRef}
                    id="register-category-options"
                    role="listbox"
                    aria-labelledby="register-category-label"
                    aria-activedescendant={`register-category-option-${activeCategoryIndex}`}
                    tabIndex={0}
                    onKeyDown={handleCategoryKeyDown}
                    className="absolute inset-x-0 top-full z-20 mt-2 max-h-60 overflow-y-auto rounded-xl border border-warm-border bg-soft-ivory p-1.5 shadow-lg outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
                  >
                    {BUSINESS_CATEGORIES.map((option, index) => (
                      <div
                        id={`register-category-option-${index}`}
                        key={option.value}
                        role="option"
                        aria-selected={category === option.value}
                        onMouseEnter={() => setActiveCategoryIndex(index)}
                        onClick={() => selectCategory(option.value)}
                        className={`flex min-h-11 cursor-pointer items-center justify-between rounded-lg px-3 text-sm transition-colors ${activeCategoryIndex === index ? "bg-royal-navy text-white" : "text-charcoal hover:bg-warm-cream"}`}
                      >
                        <span>{option.label}</span>
                        {category === option.value && <span aria-hidden="true" className="font-semibold">✓</span>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div>
              <label htmlFor="register-email" className="mb-1.5 block text-sm font-medium">Email</label>
              <input id="register-email" name="email" type="email" inputMode="email" autoCapitalize="none" spellCheck={false} autoComplete="email" required onInvalid={setIndonesianValidationMessage} onInput={clearValidationMessage} className="min-h-12 w-full rounded-xl border border-warm-border bg-white px-4 text-base focus:border-royal-navy" />
            </div>
            <div>
              <label htmlFor="register-username" className="mb-1.5 block text-sm font-medium">Username</label>
              <input id="register-username" name="username" type="text" autoCapitalize="none" spellCheck={false} autoComplete="username" minLength={3} pattern="[a-zA-Z0-9._-]+" title="Gunakan huruf, angka, titik, garis bawah, atau tanda hubung tanpa spasi." required onInvalid={setIndonesianValidationMessage} onInput={clearValidationMessage} className="min-h-12 w-full rounded-xl border border-warm-border bg-white px-4 text-base focus:border-royal-navy" />
            </div>
            <div>
              <label htmlFor="register-password" className="mb-1.5 block text-sm font-medium">Password</label>
              <div className="relative">
                <input id="register-password" name="password" type={showPassword ? "text" : "password"} autoComplete="new-password" minLength={8} required value={password} onInvalid={setIndonesianValidationMessage} onInput={clearValidationMessage} onChange={(event) => setPassword(event.target.value)} className="min-h-12 w-full rounded-xl border border-warm-border bg-white px-4 pr-14 text-base focus:border-royal-navy" />
                <button type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"} aria-pressed={showPassword} className="absolute right-1 top-1/2 flex min-h-11 min-w-11 -translate-y-1/2 items-center justify-center rounded-lg text-descriptive hover:bg-warm-cream hover:text-royal-navy active:bg-warm-border">
                  <EyeIcon visible={showPassword} />
                </button>
              </div>
              <p className="mt-1 text-xs text-descriptive">Minimal 8 karakter.</p>
            </div>
            <div>
              <label htmlFor="register-confirmation" className="mb-1.5 block text-sm font-medium">Ulangi password</label>
              <div className="relative">
                <input id="register-confirmation" name="confirmation" type={showConfirmation ? "text" : "password"} autoComplete="new-password" minLength={8} required onInvalid={setIndonesianValidationMessage} onInput={clearValidationMessage} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} className="min-h-12 w-full rounded-xl border border-warm-border bg-white px-4 pr-14 text-base focus:border-royal-navy" />
                <button type="button" onClick={() => setShowConfirmation((visible) => !visible)} aria-label={showConfirmation ? "Sembunyikan ulangi password" : "Tampilkan ulangi password"} aria-pressed={showConfirmation} className="absolute right-1 top-1/2 flex min-h-11 min-w-11 -translate-y-1/2 items-center justify-center rounded-lg text-descriptive hover:bg-warm-cream hover:text-royal-navy active:bg-warm-border">
                  <EyeIcon visible={showConfirmation} />
                </button>
              </div>
            </div>

            {error && <p role="alert" className="text-sm font-medium text-terracotta">{error}</p>}
            {message && <p role="status" className="text-sm font-medium text-royal-navy">{message}</p>}

            <button type="submit" disabled={submitting} className="flex min-h-12 w-full items-center justify-center rounded-xl bg-royal-navy px-4 py-3 text-sm font-semibold text-white hover:bg-royal-navy-hover active:bg-royal-navy-hover disabled:opacity-60">{submitting ? "Mendaftar…" : "Daftar"}</button>
            <p className="text-center text-sm text-descriptive">Sudah punya akun? <Link href="/login" className="font-semibold text-terracotta underline decoration-terracotta/50 underline-offset-4 hover:text-terracotta-hover">Masuk</Link></p>
          </form>
        </section>
      </div>
    </main>
  );
}

function EyeIcon({ visible }: { visible: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z" />
      <circle cx="12" cy="12" r="2.5" />
      {visible && <path d="M4 20 20 4" />}
    </svg>
  );
}
