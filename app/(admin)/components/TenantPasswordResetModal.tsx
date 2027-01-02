"use client";

import { useEffect, useRef, useState } from "react";
import {
  resetAdminTenantPassword,
  type Tenant,
} from "@/app/(admin)/lib/admin-store";

interface TenantPasswordResetModalProps {
  tenant: Tenant;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

const SAFE_CHARS = "abcdefghjkmnpqrstuvwxyz23456789";

function generateReadablePassword(): string {
  const randomValues = new Uint32Array(5);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(randomValues);
  } else {
    for (let i = 0; i < randomValues.length; i++) {
      randomValues[i] = Math.floor(Math.random() * SAFE_CHARS.length);
    }
  }
  let suffix = "";
  for (const val of randomValues) {
    suffix += SAFE_CHARS[val % SAFE_CHARS.length];
  }
  return `gp27-${suffix}`;
}

export function TenantPasswordResetModal({
  tenant,
  onClose,
  onSuccess,
}: TenantPasswordResetModalProps) {
  const hasLoginAccount = Boolean(tenant.username?.trim());

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [copiedUsername, setCopiedUsername] = useState(false);
  const [fieldError, setFieldError] = useState<{
    newPassword?: string;
    confirmPassword?: string;
  }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const passwordInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!hasLoginAccount) return;
    const timer = window.setTimeout(() => {
      passwordInputRef.current?.focus();
    }, 30);
    return () => window.clearTimeout(timer);
  }, [hasLoginAccount]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !isSubmitting) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isSubmitting, onClose]);

  async function handleCopyUsername() {
    if (!tenant.username) return;
    try {
      await navigator.clipboard.writeText(tenant.username);
      setCopiedUsername(true);
      window.setTimeout(() => setCopiedUsername(false), 2000);
    } catch {
      setCopiedUsername(false);
    }
  }

  function handleGeneratePassword() {
    const generated = generateReadablePassword();
    setNewPassword(generated);
    setConfirmPassword(generated);
    setShowNewPassword(true);
    setShowConfirmPassword(true);
    setFieldError({});
    setSubmitError(null);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting || !hasLoginAccount) return;

    const nextFieldErrors: {
      newPassword?: string;
      confirmPassword?: string;
    } = {};

    if (newPassword.length < 8) {
      nextFieldErrors.newPassword = "Password baru minimal 8 karakter.";
    }
    if (!confirmPassword) {
      nextFieldErrors.confirmPassword = "Ulangi password baru untuk konfirmasi.";
    } else if (newPassword !== confirmPassword) {
      nextFieldErrors.confirmPassword = "Konfirmasi password belum sama.";
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldError(nextFieldErrors);
      setSubmitError(null);
      return;
    }

    setFieldError({});
    setSubmitError(null);
    setIsSubmitting(true);

    try {
      await resetAdminTenantPassword(tenant.id, newPassword);
      onSuccess(
        `Password untuk ${tenant.name} berhasil direset.`
      );
      onClose();
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : "Gagal mereset password tenant. Coba lagi."
      );
      setIsSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tenant-reset-pw-title"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-charcoal/45 p-3 sm:p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) {
          onClose();
        }
      }}
    >
      <div className="my-auto flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-warm-border bg-soft-ivory shadow-xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-warm-border px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="min-w-0">
            <h2
              id="tenant-reset-pw-title"
              className="text-base font-semibold text-royal-navy sm:text-lg"
            >
              Reset Password Tenant
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Tutup dialog reset password"
            className="inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-warm-border bg-white text-charcoal transition-colors hover:bg-warm-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus disabled:cursor-not-allowed disabled:opacity-50"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="h-4 w-4"
            >
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        {!hasLoginAccount ? (
          <div className="space-y-4 p-4 sm:p-6">
            <div className="rounded-xl border border-amber-focus/40 bg-amber-focus/10 p-4 text-sm text-charcoal">
              <p className="font-semibold text-charcoal">
                Tenant belum memiliki akun login
              </p>
              <p className="mt-1 text-xs leading-relaxed text-descriptive">
                Data tenant ini dibuat secara manual tanpa akun pengguna
                terhubung, sehingga belum ada username maupun password yang
                dapat direset.
              </p>
            </div>
            <div className="flex justify-end border-t border-warm-border pt-4">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center rounded-xl bg-royal-navy px-5 text-sm font-semibold text-white transition-colors hover:bg-royal-navy-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus sm:w-auto"
              >
                Tutup
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            noValidate
            className="flex min-h-0 flex-1 flex-col"
          >
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4 sm:p-6">
              {submitError && (
                <div
                  role="alert"
                  className="rounded-xl border border-terracotta/40 bg-terracotta/8 px-3.5 py-3 text-xs font-medium text-terracotta"
                >
                  {submitError}
                </div>
              )}

              {/* Password Baru */}
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="admin-reset-new-password"
                    className="text-xs font-semibold text-charcoal"
                  >
                    Password Baru <span className="text-terracotta">*</span>
                  </label>
                </div>
                <div className="relative">
                  <input
                    ref={passwordInputRef}
                    id="admin-reset-new-password"
                    type={showNewPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={newPassword}
                    disabled={isSubmitting}
                    onChange={(event) => {
                      setNewPassword(event.target.value);
                      if (fieldError.newPassword) {
                        setFieldError((prev) => ({
                          ...prev,
                          newPassword: undefined,
                        }));
                      }
                    }}
                    placeholder="Minimal 8 karakter"
                    aria-invalid={Boolean(fieldError.newPassword)}
                    aria-describedby={
                      fieldError.newPassword
                        ? "admin-reset-new-password-error"
                        : undefined
                    }
                    className={`min-h-11 w-full rounded-xl border bg-white pl-3.5 pr-12 text-base text-charcoal placeholder:text-descriptive focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus disabled:opacity-60 sm:text-sm ${
                      fieldError.newPassword
                        ? "border-terracotta focus:border-terracotta"
                        : "border-warm-border focus:border-royal-navy"
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    disabled={isSubmitting}
                    aria-label={
                      showNewPassword
                        ? "Sembunyikan password baru"
                        : "Tampilkan password baru"
                    }
                    className="absolute right-0 top-1/2 inline-flex min-h-11 min-w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-r-xl text-descriptive hover:bg-warm-cream hover:text-charcoal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
                  >
                    {showNewPassword ? (
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        className="h-4 w-4"
                      >
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                        <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                        <line x1="1" y1="1" x2="23" y2="23" />
                      </svg>
                    ) : (
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        className="h-4 w-4"
                      >
                        <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    )}
                  </button>
                </div>
                {fieldError.newPassword && (
                  <p
                    id="admin-reset-new-password-error"
                    className="mt-1.5 text-xs font-medium text-terracotta"
                  >
                    {fieldError.newPassword}
                  </p>
                )}
              </div>

              {/* Konfirmasi Password Baru */}
              <div>
                <label
                  htmlFor="admin-reset-confirm-password"
                  className="mb-1.5 block text-xs font-semibold text-charcoal"
                >
                  Konfirmasi Password Baru{" "}
                  <span className="text-terracotta">*</span>
                </label>
                <div className="relative">
                  <input
                    id="admin-reset-confirm-password"
                    type={showConfirmPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={confirmPassword}
                    disabled={isSubmitting}
                    onChange={(event) => {
                      setConfirmPassword(event.target.value);
                      if (fieldError.confirmPassword) {
                        setFieldError((prev) => ({
                          ...prev,
                          confirmPassword: undefined,
                        }));
                      }
                    }}
                    placeholder="Ketik ulang password baru"
                    aria-invalid={Boolean(fieldError.confirmPassword)}
                    aria-describedby={
                      fieldError.confirmPassword
                        ? "admin-reset-confirm-password-error"
                        : undefined
                    }
                    className={`min-h-11 w-full rounded-xl border bg-white pl-3.5 pr-12 text-base text-charcoal placeholder:text-descriptive focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus disabled:opacity-60 sm:text-sm ${
                      fieldError.confirmPassword
                        ? "border-terracotta focus:border-terracotta"
                        : "border-warm-border focus:border-royal-navy"
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    disabled={isSubmitting}
                    aria-label={
                      showConfirmPassword
                        ? "Sembunyikan konfirmasi password"
                        : "Tampilkan konfirmasi password"
                    }
                    className="absolute right-0 top-1/2 inline-flex min-h-11 min-w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-r-xl text-descriptive hover:bg-warm-cream hover:text-charcoal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus"
                  >
                    {showConfirmPassword ? (
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        className="h-4 w-4"
                      >
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                        <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                        <line x1="1" y1="1" x2="23" y2="23" />
                      </svg>
                    ) : (
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        className="h-4 w-4"
                      >
                        <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    )}
                  </button>
                </div>
                {fieldError.confirmPassword && (
                  <p
                    id="admin-reset-confirm-password-error"
                    className="mt-1.5 text-xs font-medium text-terracotta"
                  >
                    {fieldError.confirmPassword}
                  </p>
                )}
              </div>
            </div>

            {/* Footer Actions */}
            <div className="flex shrink-0 flex-col-reverse gap-2.5 border-t border-warm-border bg-white px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:flex-row sm:justify-end sm:px-6">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-warm-border bg-white px-4 py-2 text-sm font-medium text-charcoal transition-colors hover:bg-warm-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus disabled:cursor-not-allowed disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-royal-navy px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-royal-navy-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus disabled:cursor-not-allowed disabled:opacity-65"
              >
                {isSubmitting && (
                  <span
                    aria-hidden="true"
                    className="h-4 w-4 animate-spin rounded-full border-2 border-white/35 border-t-white motion-reduce:animate-none"
                  />
                )}
                <span>{isSubmitting ? "Menyimpan..." : "Simpan Password Baru"}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
