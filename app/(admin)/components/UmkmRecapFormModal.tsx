"use client";

import { useEffect, useRef, useState } from "react";
import { formatIDR } from "@/lib/cashflow";
import { formatEventDate } from "@/lib/event-time";
import {
  hasDuplicateUmkmRecap,
  parseNonNegativeAmount,
  validateUmkmRecapForm,
  type EventDay,
  type SaveUmkmRecapInput,
  type UmkmRecap,
  type UmkmRecapFormErrors,
  type UmkmRecapFormValues,
} from "@/lib/umkm-recap";

interface UmkmRecapFormModalProps {
  mode: "create" | "edit";
  initialRecap?: UmkmRecap | null;
  defaultEventDay: EventDay;
  dayOneDate: string;
  dayTwoDate: string;
  existingRecaps: UmkmRecap[];
  onClose: () => void;
  onSubmit: (input: SaveUmkmRecapInput) => Promise<void>;
}

function formatAmountDisplay(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  return new Intl.NumberFormat("id-ID").format(Number(digits));
}

export function UmkmRecapFormModal({
  mode,
  initialRecap,
  defaultEventDay,
  dayOneDate,
  dayTwoDate,
  existingRecaps,
  onClose,
  onSubmit,
}: UmkmRecapFormModalProps) {
  const [values, setValues] = useState<UmkmRecapFormValues>(() =>
    mode === "edit" && initialRecap
      ? {
          eventDay: initialRecap.eventDay,
          tenantName: initialRecap.tenantName,
          incomeRaw: String(initialRecap.income),
          expenseRaw: String(initialRecap.expense),
        }
      : {
          eventDay: defaultEventDay,
          tenantName: "",
          incomeRaw: "",
          expenseRaw: "",
        }
  );
  const [errors, setErrors] = useState<UmkmRecapFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const tenantInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      tenantInputRef.current?.focus();
    }, 30);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !isSubmitting) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isSubmitting, onClose]);

  const parsedIncome = parseNonNegativeAmount(values.incomeRaw, {
    allowEmpty: false,
  });
  const parsedExpense = parseNonNegativeAmount(values.expenseRaw, {
    allowEmpty: true,
  });
  const netPreview =
    parsedIncome !== null && parsedExpense !== null
      ? parsedIncome - parsedExpense
      : null;

  const isNegativeNet = netPreview !== null && netPreview < 0;
  const isDuplicate = hasDuplicateUmkmRecap(
    existingRecaps,
    values.eventDay,
    values.tenantName,
    mode === "edit" ? initialRecap?.id : null
  );

  async function handleFormSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;

    const validationErrors = validateUmkmRecapForm(values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setSubmitError(
        "Periksa kembali kolom yang belum diisi."
      );
      return;
    }

    const income = parseNonNegativeAmount(values.incomeRaw, {
      allowEmpty: false,
    })!;
    const expense = parseNonNegativeAmount(values.expenseRaw, {
      allowEmpty: true,
    })!;

    setErrors({});
    setSubmitError(null);
    setIsSubmitting(true);

    try {
      await onSubmit({
        eventDay: values.eventDay,
        tenantName: values.tenantName.trim(),
        income,
        expense,
      });
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Gagal menyimpan rekap. Data pada formulir tetap dipertahankan agar Anda dapat mencoba lagi."
      );
      setIsSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="umkm-recap-form-title"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-charcoal/45 p-3 sm:p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) {
          onClose();
        }
      }}
    >
      <div className="my-auto w-full max-w-lg rounded-2xl border border-warm-border bg-soft-ivory shadow-lg">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-warm-border px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="min-w-0">
            <h2
              id="umkm-recap-form-title"
              className="text-base font-semibold text-royal-navy sm:text-lg"
            >
              {mode === "edit"
                ? "Edit Rekap Manual UMKM"
                : "Input Rekap Manual UMKM"}
            </h2>
            <p className="mt-0.5 text-xs text-descriptive">
              Data yang masuk akan digabung dengan Tenant KWU/Mahasiswa.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Tutup formulir"
            className="inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-warm-border bg-white text-charcoal transition-colors hover:bg-warm-cream active:bg-warm-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus disabled:cursor-not-allowed disabled:opacity-50"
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

        {/* Form */}
        <form onSubmit={handleFormSubmit} noValidate className="space-y-4 p-4 sm:p-6">
          {submitError && (
            <div
              role="alert"
              className="rounded-xl border border-terracotta/40 bg-terracotta/8 px-4 py-3 text-xs font-medium text-terracotta"
            >
              {submitError}
            </div>
          )}

          {/* 1. Hari Event */}
          <fieldset className="space-y-1.5">
            <legend className="text-xs font-semibold text-charcoal">
              Hari Event <span className="text-terracotta">*</span>
            </legend>
            <div className="grid grid-cols-2 gap-2.5">
              {(
                [
                  { day: 1 as const, label: "Hari 1", date: dayOneDate },
                  { day: 2 as const, label: "Hari 2", date: dayTwoDate },
                ] as const
              ).map((option) => {
                const selected = values.eventDay === option.day;
                return (
                  <button
                    key={option.day}
                    type="button"
                    aria-pressed={selected}
                    disabled={isSubmitting}
                    onClick={() =>
                      setValues((prev) => ({ ...prev, eventDay: option.day }))
                    }
                    className={`flex min-h-12 cursor-pointer flex-col items-start justify-center rounded-xl border px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus disabled:cursor-not-allowed disabled:opacity-60 sm:px-3.5 ${
                      selected
                        ? "border-royal-navy bg-royal-navy text-white active:bg-royal-navy/90"
                        : "border-warm-border bg-white text-charcoal hover:border-royal-navy active:bg-warm-cream"
                    }`}
                  >
                    <span className="text-sm font-semibold">{option.label}</span>
                    <span
                      className={`text-[11px] ${
                        selected ? "text-white/80" : "text-descriptive"
                      }`}
                    >
                      {formatEventDate(option.date)}
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          {/* 2. Nama Tenant */}
          <div>
            <label
              htmlFor="umkm-tenant-name"
              className="mb-1.5 block text-xs font-semibold text-charcoal"
            >
              Nama Tenant <span className="text-terracotta">*</span>
            </label>
            <input
              ref={tenantInputRef}
              id="umkm-tenant-name"
              type="text"
              value={values.tenantName}
              disabled={isSubmitting}
              onChange={(event) => {
                setValues((prev) => ({
                  ...prev,
                  tenantName: event.target.value,
                }));
                if (errors.tenantName) {
                  setErrors((prev) => ({ ...prev, tenantName: undefined }));
                }
              }}
              placeholder="Contoh: Warung Bu Siti"
              aria-invalid={Boolean(errors.tenantName)}
              aria-describedby={
                errors.tenantName
                  ? "umkm-tenant-name-error"
                  : isDuplicate
                    ? "umkm-tenant-name-duplicate"
                    : undefined
              }
              className={`min-h-11 w-full rounded-xl border bg-white px-3.5 text-base text-charcoal placeholder:text-descriptive focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus disabled:opacity-60 sm:text-sm ${
                errors.tenantName
                  ? "border-terracotta focus:border-terracotta"
                  : "border-warm-border focus:border-royal-navy"
              }`}
            />
            {errors.tenantName && (
              <p
                id="umkm-tenant-name-error"
                className="mt-1.5 text-xs font-medium text-terracotta"
              >
                {errors.tenantName}
              </p>
            )}
            {!errors.tenantName && isDuplicate && (
              <p
                id="umkm-tenant-name-duplicate"
                role="status"
                className="mt-1.5 rounded-lg border border-amber-focus/40 bg-amber-focus/10 px-3 py-2 text-xs text-charcoal"
              >
                Peringatan: nama tenant ini sudah pernah diinput pada{" "}
                <span className="font-semibold">Hari {values.eventDay}</span>.
                Pastikan tidak terjadi input ganda.
              </p>
            )}
          </div>

          {/* 3. Pemasukan & 4. Pengeluaran */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="umkm-income"
                className="mb-1.5 block text-xs font-semibold text-charcoal"
              >
                Pemasukan <span className="text-terracotta">*</span>
              </label>
              <div className="relative">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-medium text-descriptive"
                >
                  Rp
                </span>
                <input
                  id="umkm-income"
                  type="text"
                  inputMode="numeric"
                  value={formatAmountDisplay(values.incomeRaw)}
                  disabled={isSubmitting}
                  onChange={(event) => {
                    const digitsOnly = event.target.value.replace(/\D/g, "");
                    setValues((prev) => ({
                      ...prev,
                      incomeRaw: digitsOnly,
                    }));
                    if (errors.incomeRaw) {
                      setErrors((prev) => ({ ...prev, incomeRaw: undefined }));
                    }
                  }}
                  placeholder="0"
                  aria-invalid={Boolean(errors.incomeRaw)}
                  aria-describedby={
                    errors.incomeRaw ? "umkm-income-error" : undefined
                  }
                  className={`min-h-11 w-full rounded-xl border bg-white pl-10 pr-3.5 text-base font-medium tabular-nums text-charcoal placeholder:text-descriptive focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus disabled:opacity-60 sm:text-sm ${
                    errors.incomeRaw
                      ? "border-terracotta focus:border-terracotta"
                      : "border-warm-border focus:border-royal-navy"
                  }`}
                />
              </div>
              {errors.incomeRaw && (
                <p
                  id="umkm-income-error"
                  className="mt-1.5 text-xs font-medium text-terracotta"
                >
                  {errors.incomeRaw}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="umkm-expense"
                className="mb-1.5 block text-xs font-semibold text-charcoal"
              >
                Pengeluaran
              </label>
              <div className="relative">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-medium text-descriptive"
                >
                  Rp
                </span>
                <input
                  id="umkm-expense"
                  type="text"
                  inputMode="numeric"
                  value={formatAmountDisplay(values.expenseRaw)}
                  disabled={isSubmitting}
                  onChange={(event) => {
                    const digitsOnly = event.target.value.replace(/\D/g, "");
                    setValues((prev) => ({
                      ...prev,
                      expenseRaw: digitsOnly,
                    }));
                    if (errors.expenseRaw) {
                      setErrors((prev) => ({ ...prev, expenseRaw: undefined }));
                    }
                  }}
                  placeholder="0"
                  aria-invalid={Boolean(errors.expenseRaw)}
                  aria-describedby={
                    errors.expenseRaw ? "umkm-expense-error" : undefined
                  }
                  className={`min-h-11 w-full rounded-xl border bg-white pl-10 pr-3.5 text-base font-medium tabular-nums text-charcoal placeholder:text-descriptive focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus disabled:opacity-60 sm:text-sm ${
                    errors.expenseRaw
                      ? "border-terracotta focus:border-terracotta"
                      : "border-warm-border focus:border-royal-navy"
                  }`}
                />
              </div>
              {errors.expenseRaw && (
                <p
                  id="umkm-expense-error"
                  className="mt-1.5 text-xs font-medium text-terracotta"
                >
                  {errors.expenseRaw}
                </p>
              )}
            </div>
          </div>

          {/* Auto-calculated Net Balance */}
          <div
            className={`rounded-xl border px-4 py-3 ${
              isNegativeNet
                ? "border-amber-focus/50 bg-amber-focus/10"
                : "border-warm-border bg-warm-cream/70"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-descriptive">
                Pendapatan Bersih
              </span>
              <span
                className={`text-base font-bold tabular-nums ${
                  isNegativeNet
                    ? "text-terracotta"
                    : netPreview === null
                      ? "text-descriptive"
                      : "text-royal-navy"
                }`}
              >
                {netPreview !== null ? formatIDR(netPreview) : "-"}
              </span>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-col-reverse gap-2.5 border-t border-warm-border pt-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-warm-border bg-white px-4 py-2 text-sm font-medium text-charcoal transition-colors hover:bg-warm-cream active:bg-warm-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus disabled:cursor-not-allowed disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-royal-navy px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-royal-navy/90 active:bg-royal-navy/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-focus disabled:cursor-not-allowed disabled:opacity-65"
            >
              {isSubmitting && (
                <span
                  aria-hidden="true"
                  className="h-4 w-4 animate-spin rounded-full border-2 border-white/35 border-t-white motion-reduce:animate-none"
                />
              )}
              <span>
                {isSubmitting
                  ? "Menyimpan..."
                  : mode === "edit"
                    ? "Simpan Perubahan"
                    : "Simpan Rekap"}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
