"use client";

import { useEffect, useRef, useState } from "react";
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  TransactionFormErrors,
  TransactionFormValues,
  TransactionType,
  formatIDR,
  parseAmountInput,
  toWibDateTimeLocalValue,
  validateTransactionForm,
} from "@/lib/cashflow";

interface TransactionFormModalProps {
  onClose: () => void;
  onSubmit: (values: TransactionFormValues) => Promise<void>;
}

function createInitialFormValues(): TransactionFormValues {
  return {
    type: "pemasukan",
    amountRaw: "",
    description: "",
    category: INCOME_CATEGORIES[0],
    occurredAtLocal: toWibDateTimeLocalValue(new Date()),
    officer: "",
    note: "",
  };
}

export function TransactionFormModal({
  onClose,
  onSubmit,
}: TransactionFormModalProps) {
  const [values, setValues] = useState<TransactionFormValues>(
    createInitialFormValues
  );
  const [errors, setErrors] = useState<TransactionFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const amountInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      amountInputRef.current?.focus();
    }, 30);
    return () => clearTimeout(timer);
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

  const categories =
    values.type === "pemasukan" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const parsedAmountPreview = parseAmountInput(values.amountRaw);

  function handleTypeChange(nextType: TransactionType) {
    const nextCategories =
      nextType === "pemasukan" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    setValues((prev) => ({
      ...prev,
      type: nextType,
      category: nextCategories[0],
    }));
    setErrors((prev) => ({ ...prev, type: undefined, category: undefined }));
  }

  async function handleFormSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;

    const validationErrors = validateTransactionForm(values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setSubmitError(
        "Periksa kembali kolom yang ditandai sebelum menyimpan transaksi."
      );
      return;
    }

    setErrors({});
    setSubmitError(null);
    setIsSubmitting(true);

    try {
      await onSubmit(values);
      // Inputs are reset on next open; modal closes only after save confirms success.
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Gagal menyimpan transaksi. Data pada formulir tetap dipertahankan agar Anda dapat mencoba lagi."
      );
      setIsSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="form-transaksi-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/45 p-4 overflow-y-auto"
    >
      <div className="my-auto w-full max-w-xl rounded-2xl border border-warm-border bg-soft-ivory shadow-lg">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-warm-border px-6 py-4">
          <div>
            <h2
              id="form-transaksi-title"
              className="text-lg font-semibold text-royal-navy"
            >
              Catat Transaksi Baru
            </h2>
            <p className="mt-0.5 text-xs text-descriptive">
              Kolom bertanda <span className="font-semibold text-charcoal">Wajib</span> harus diisi sebelum menyimpan.
            </p>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Tutup formulir transaksi"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-warm-border bg-warm-cream text-sm font-medium text-charcoal transition-colors hover:border-royal-navy disabled:opacity-50 cursor-pointer"
          >
            Tutup
          </button>
        </div>

        <form onSubmit={handleFormSubmit} noValidate className="space-y-6 p-6">
          {submitError && (
            <div
              role="alert"
              className="rounded-xl border border-terracotta/40 bg-terracotta/10 px-4 py-3 text-sm text-terracotta"
            >
              {submitError}
            </div>
          )}

          {/* Group 1: Jenis & Nominal */}
          <fieldset className="space-y-4">
            <legend className="text-xs font-semibold text-royal-navy">
              1. Jenis dan Nominal Transaksi
            </legend>

            <div>
              <span className="mb-1.5 block text-sm font-medium text-charcoal">
                Jenis Transaksi{" "}
                <span className="text-xs font-normal text-terracotta">
                  (Wajib)
                </span>
              </span>
              <div className="grid grid-cols-2 gap-3">
                <label
                  className={`flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition-colors ${
                    values.type === "pemasukan"
                      ? "border-royal-navy bg-royal-navy text-white"
                      : "border-warm-border bg-warm-cream text-charcoal hover:border-royal-navy/60"
                  }`}
                >
                  <input
                    type="radio"
                    name="transactionType"
                    value="pemasukan"
                    checked={values.type === "pemasukan"}
                    onChange={() => handleTypeChange("pemasukan")}
                    className="sr-only"
                  />
                  <span>+ Pemasukan</span>
                </label>

                <label
                  className={`flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition-colors ${
                    values.type === "pengeluaran"
                      ? "border-terracotta bg-terracotta text-white"
                      : "border-warm-border bg-warm-cream text-charcoal hover:border-terracotta/60"
                  }`}
                >
                  <input
                    type="radio"
                    name="transactionType"
                    value="pengeluaran"
                    checked={values.type === "pengeluaran"}
                    onChange={() => handleTypeChange("pengeluaran")}
                    className="sr-only"
                  />
                  <span>- Pengeluaran</span>
                </label>
              </div>
            </div>

            <div>
              <label
                htmlFor="tx-amount"
                className="mb-1.5 block text-sm font-medium text-charcoal"
              >
                Nominal (Rupiah){" "}
                <span className="text-xs font-normal text-terracotta">
                  (Wajib)
                </span>
              </label>
              <div className="relative">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-sm font-medium text-descriptive"
                >
                  Rp
                </span>
                <input
                  ref={amountInputRef}
                  id="tx-amount"
                  type="text"
                  inputMode="numeric"
                  required
                  value={values.amountRaw}
                  onChange={(e) => {
                    setValues((prev) => ({
                      ...prev,
                      amountRaw: e.target.value,
                    }));
                    setErrors((prev) => ({ ...prev, amountRaw: undefined }));
                  }}
                  aria-invalid={Boolean(errors.amountRaw)}
                  aria-describedby="tx-amount-hint tx-amount-error"
                  placeholder="Contoh: 150000"
                  className="min-h-11 w-full rounded-xl border border-warm-border bg-warm-cream py-2.5 pl-11 pr-4 font-mono text-base tabular-nums text-charcoal placeholder:font-sans placeholder:text-descriptive/70"
                />
              </div>
              <p
                id="tx-amount-hint"
                className="mt-1.5 text-xs text-descriptive"
              >
                Masukkan angka bulat dalam Rupiah tanpa desimal (maksimal Rp
                1.000.000.000).
                {parsedAmountPreview !== null && (
                  <>
                    {" "}
                    Terbaca:{" "}
                    <span className="font-mono font-semibold text-charcoal tabular-nums">
                      {formatIDR(parsedAmountPreview)}
                    </span>
                  </>
                )}
              </p>
              {errors.amountRaw && (
                <p
                  id="tx-amount-error"
                  role="alert"
                  className="mt-1 text-xs font-medium text-terracotta"
                >
                  {errors.amountRaw}
                </p>
              )}
            </div>
          </fieldset>

          {/* Group 2: Keterangan & Kategori */}
          <fieldset className="space-y-4 border-t border-warm-border pt-5">
            <legend className="text-xs font-semibold text-royal-navy">
              2. Detail Transaksi
            </legend>

            <div>
              <label
                htmlFor="tx-description"
                className="mb-1.5 block text-sm font-medium text-charcoal"
              >
                Keterangan Transaksi{" "}
                <span className="text-xs font-normal text-terracotta">
                  (Wajib)
                </span>
              </label>
              <input
                id="tx-description"
                type="text"
                required
                maxLength={160}
                value={values.description}
                onChange={(e) => {
                  setValues((prev) => ({
                    ...prev,
                    description: e.target.value,
                  }));
                  setErrors((prev) => ({ ...prev, description: undefined }));
                }}
                aria-invalid={Boolean(errors.description)}
                aria-describedby="tx-description-hint tx-description-error"
                placeholder="Contoh: Pembelian air mineral panitia 5 dus"
                className="min-h-11 w-full rounded-xl border border-warm-border bg-warm-cream px-3.5 py-2.5 text-sm text-charcoal placeholder:text-descriptive/70"
              />
              <p
                id="tx-description-hint"
                className="mt-1 text-xs text-descriptive"
              >
                Tuliskan keperluan dan jumlah singkat agar mudah diaudit (3–160
                karakter).
              </p>
              {errors.description && (
                <p
                  id="tx-description-error"
                  role="alert"
                  className="mt-1 text-xs font-medium text-terracotta"
                >
                  {errors.description}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="tx-category"
                className="mb-1.5 block text-sm font-medium text-charcoal"
              >
                Kategori{" "}
                <span className="text-xs font-normal text-terracotta">
                  (Wajib)
                </span>
              </label>
              <select
                id="tx-category"
                required
                value={values.category}
                onChange={(e) => {
                  setValues((prev) => ({ ...prev, category: e.target.value }));
                  setErrors((prev) => ({ ...prev, category: undefined }));
                }}
                aria-invalid={Boolean(errors.category)}
                aria-describedby={errors.category ? "tx-category-error" : undefined}
                className="min-h-11 w-full rounded-xl border border-warm-border bg-warm-cream px-3.5 py-2.5 text-sm text-charcoal"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              {errors.category && (
                <p
                  id="tx-category-error"
                  role="alert"
                  className="mt-1 text-xs font-medium text-terracotta"
                >
                  {errors.category}
                </p>
              )}
            </div>
          </fieldset>

          {/* Group 3: Waktu, Petugas & Catatan */}
          <fieldset className="space-y-4 border-t border-warm-border pt-5">
            <legend className="text-xs font-semibold text-royal-navy">
              3. Waktu dan Pertanggungjawaban
            </legend>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="tx-occurred-at"
                  className="mb-1.5 block text-sm font-medium text-charcoal"
                >
                  Waktu Transaksi (WIB){" "}
                  <span className="text-xs font-normal text-terracotta">
                    (Wajib)
                  </span>
                </label>
                <input
                  id="tx-occurred-at"
                  type="datetime-local"
                  required
                  value={values.occurredAtLocal}
                  onChange={(e) => {
                    setValues((prev) => ({
                      ...prev,
                      occurredAtLocal: e.target.value,
                    }));
                    setErrors((prev) => ({
                      ...prev,
                      occurredAtLocal: undefined,
                    }));
                  }}
                  aria-invalid={Boolean(errors.occurredAtLocal)}
                  aria-describedby={
                    errors.occurredAtLocal ? "tx-occurred-at-error" : undefined
                  }
                  className="min-h-11 w-full rounded-xl border border-warm-border bg-warm-cream px-3.5 py-2.5 font-mono text-sm text-charcoal"
                />
                {errors.occurredAtLocal && (
                  <p
                    id="tx-occurred-at-error"
                    role="alert"
                    className="mt-1 text-xs font-medium text-terracotta"
                  >
                    {errors.occurredAtLocal}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="tx-officer"
                  className="mb-1.5 block text-sm font-medium text-charcoal"
                >
                  Petugas Pencatat{" "}
                  <span className="text-xs font-normal text-terracotta">
                    (Wajib)
                  </span>
                </label>
                <input
                  id="tx-officer"
                  type="text"
                  required
                  value={values.officer}
                  onChange={(e) => {
                    setValues((prev) => ({ ...prev, officer: e.target.value }));
                    setErrors((prev) => ({ ...prev, officer: undefined }));
                  }}
                  aria-invalid={Boolean(errors.officer)}
                  aria-describedby={errors.officer ? "tx-officer-error" : undefined}
                  placeholder="Nama petugas"
                  className="min-h-11 w-full rounded-xl border border-warm-border bg-warm-cream px-3.5 py-2.5 text-sm text-charcoal placeholder:text-descriptive/70"
                />
                {errors.officer && (
                  <p
                    id="tx-officer-error"
                    role="alert"
                    className="mt-1 text-xs font-medium text-terracotta"
                  >
                    {errors.officer}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="tx-note"
                className="mb-1.5 block text-sm font-medium text-charcoal"
              >
                Catatan / Nomor Nota{" "}
                <span className="text-xs font-normal text-descriptive">
                  (Opsional)
                </span>
              </label>
              <textarea
                id="tx-note"
                rows={2}
                value={values.note}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, note: e.target.value }))
                }
                placeholder="Contoh: Nota fisik #012 disimpan di map bendahara"
                className="w-full rounded-xl border border-warm-border bg-warm-cream px-3.5 py-2.5 text-sm text-charcoal placeholder:text-descriptive/70"
              />
            </div>
          </fieldset>

          {/* Actions */}
          <div className="flex flex-col-reverse gap-3 border-t border-warm-border pt-5 sm:flex-row sm:items-center sm:justify-end">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-warm-border bg-warm-cream px-5 py-2.5 text-sm font-medium text-charcoal transition-colors hover:border-royal-navy disabled:opacity-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-royal-navy px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-royal-navy-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting && <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white motion-reduce:animate-none" />}
              {isSubmitting ? "Menyimpan transaksi…" : "Simpan Transaksi"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
