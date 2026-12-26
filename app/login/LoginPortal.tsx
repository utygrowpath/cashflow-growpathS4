"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

type LoginRole = "tenant" | "admin";

const DESTINATIONS: Record<LoginRole, string> = {
  tenant: "/tenant",
  admin: "/dashboard",
};

export function LoginPortal({ role }: { role: LoginRole }) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!username.trim() || !password || submitting) return;

    setLoginError("");
    setSubmitting(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim(), password, role }),
      });
      const result = (await response.json().catch(() => null)) as
        | { error?: string }
        | null;

      if (!response.ok) {
        setLoginError(result?.error ?? "Username atau password tidak sesuai.");
        return;
      }
      router.push(DESTINATIONS[role]);
    } catch {
      setLoginError("Tidak bisa terhubung ke server. Periksa koneksi lalu coba lagi.");
    } finally {
      setSubmitting(false);
    }
  }

  const credentialsFields = (
    <>
      <div>
        <label htmlFor="login-username" className="mb-1.5 block text-sm font-medium">Username</label>
        <input id="login-username" name="username" type="text" autoComplete="username" required value={username} onChange={(event) => setUsername(event.target.value)} className="min-h-12 w-full rounded-xl border border-warm-border bg-white px-4 text-base focus:border-royal-navy" />
      </div>
      <div>
        <label htmlFor="login-password" className="mb-1.5 block text-sm font-medium">Password</label>
        <div className="relative">
          <input id="login-password" name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} className="min-h-12 w-full rounded-xl border border-warm-border bg-white px-4 pr-14 text-base focus:border-royal-navy" />
          <button
            type="button"
            onClick={() => setShowPassword((visible) => !visible)}
            aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
            aria-pressed={showPassword}
            className="absolute right-1 top-1/2 flex min-h-11 min-w-11 -translate-y-1/2 items-center justify-center rounded-lg text-descriptive hover:bg-warm-cream hover:text-royal-navy active:bg-warm-border focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-amber-focus"
          >
            {showPassword ? (
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="m3 3 18 18" />
                <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
                <path d="M9.9 5.2A10.8 10.8 0 0 1 12 5c5.5 0 9 7 9 7a15.7 15.7 0 0 1-3.2 3.8" />
                <path d="M6.2 6.2A16.2 16.2 0 0 0 3 12s3.5 7 9 7a10 10 0 0 0 4-.8" />
              </svg>
            ) : (
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            )}
          </button>
        </div>
      </div>
      {loginError && <p role="alert" className="text-sm font-medium text-terracotta">{loginError}</p>}
      <button type="submit" disabled={submitting} className="flex min-h-12 w-full items-center justify-center rounded-xl bg-royal-navy px-4 py-3 text-sm font-semibold text-white hover:bg-royal-navy-hover active:bg-royal-navy-hover disabled:opacity-60">
        {submitting ? "Memeriksa…" : `Masuk sebagai ${role === "tenant" ? "Tenant" : "Admin"}`}
      </button>
    </>
  );

  return (
    <main className="flex min-h-dvh flex-col bg-warm-cream text-charcoal lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)_auto]">
      <header className="relative isolate flex min-h-[5.25rem] items-center overflow-hidden bg-royal-navy px-4 py-3 text-white sm:min-h-[5.75rem] sm:px-7 lg:row-span-2 lg:min-h-dvh lg:items-start lg:px-12 lg:py-9">
        <span className="absolute -right-8 -top-14 -z-10 h-36 w-36 rounded-full bg-terracotta sm:-right-10 sm:-top-20 sm:h-48 sm:w-48 lg:-right-20 lg:-top-20 lg:h-72 lg:w-72" aria-hidden="true" />
        <span className="absolute -bottom-24 -left-14 -z-10 hidden h-64 w-64 rounded-full border-[3rem] border-amber/80 lg:block" aria-hidden="true" />
        <div className="mx-auto flex w-full max-w-6xl items-center gap-3 lg:mx-0 lg:items-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-soft-ivory p-1.5 sm:h-12 sm:w-12">
            <Image src="/logo/growpaths4.png" alt="Growpath" width={44} height={44} priority className="h-full w-full object-contain" />
          </span>
          <p className="text-sm font-semibold sm:text-base">UTY Growpath Expo</p>
        </div>
        <div className="absolute inset-x-12 top-1/2 z-10 hidden max-w-xl -translate-y-1/2 lg:block">
          <p className="max-w-lg text-5xl font-semibold leading-tight">Kelola expo, mulai dari sini.</p>
          <p className="mt-4 text-base text-white/85">Pilih area kerja untuk melanjutkan.</p>
        </div>
        <Image src="/motif/motif3.png" alt="" aria-hidden="true" width={180} height={180} className="pointer-events-none absolute bottom-8 right-10 hidden h-36 w-36 object-contain opacity-80 lg:block" />
      </header>

      <section className="flex flex-1 items-center justify-center px-4 py-8 sm:px-7 sm:py-10 lg:col-start-2 lg:row-start-1 lg:px-12">
        <div className="w-full max-w-md">
          <h1 className="text-2xl font-semibold tracking-tight text-royal-navy sm:text-3xl">Masuk sebagai {role === "tenant" ? "Tenant" : "Admin"}</h1>
          <p className="mt-1 text-sm text-descriptive">Masukkan username dan password akun {role === "tenant" ? "Tenant" : "Admin"} Anda.</p>
          <form method="post" onSubmit={handleSubmit} className="mt-6 space-y-4 rounded-2xl border border-warm-border bg-soft-ivory p-5 sm:p-6">
            {credentialsFields}
          </form>
        </div>
      </section>

      {role === "tenant" && (
        <footer className="mt-auto border-t border-warm-border/80 bg-soft-ivory/70 px-4 py-4 text-center sm:py-5 lg:col-start-2 lg:row-start-2">
          <p className="text-sm text-descriptive">
            Belum punya akun Tenant? <Link href="/register" className="font-semibold text-terracotta underline decoration-terracotta/50 underline-offset-4 hover:text-terracotta-hover">Daftar</Link>
          </p>
        </footer>
      )}
    </main>
  );
}
