export type EventDay = 1 | 2;

export interface UmkmRecap {
  id: string;
  eventDay: EventDay;
  tenantName: string;
  /** Integer IDR (>= 0) */
  income: number;
  /** Integer IDR (>= 0) */
  expense: number;
  /** Otomatis diisi dari sesi admin di sisi backend nantinya. */
  recordedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface UmkmRecapFormValues {
  eventDay: EventDay;
  tenantName: string;
  incomeRaw: string;
  expenseRaw: string;
}

export interface UmkmRecapFormErrors {
  tenantName?: string;
  incomeRaw?: string;
  expenseRaw?: string;
}

/** Body yang dikirim ke API rekap UMKM (POST / PATCH). */
export interface SaveUmkmRecapInput {
  eventDay: EventDay;
  tenantName: string;
  income: number;
  expense: number;
}

export interface UmkmRecapSummary {
  count: number;
  totalIncome: number;
  totalExpense: number;
  netBalance: number;
}

export const UMKM_MAX_AMOUNT = 1_000_000_000;

/**
 * Parses a non-negative integer Rupiah string (allows empty when allowEmpty=true -> 0).
 * Strips dots, spaces, and optional "Rp" prefix.
 */
export function parseNonNegativeAmount(
  raw: string,
  options?: { allowEmpty?: boolean }
): number | null {
  const cleaned = raw.replace(/[\s.]/g, "").replace(/^Rp/i, "").trim();
  if (!cleaned) {
    return options?.allowEmpty ? 0 : null;
  }
  if (!/^\d+$/.test(cleaned)) {
    return null;
  }
  const value = Number.parseInt(cleaned, 10);
  if (!Number.isSafeInteger(value) || value < 0) {
    return null;
  }
  return value;
}

export function validateUmkmRecapForm(
  values: UmkmRecapFormValues
): UmkmRecapFormErrors {
  const errors: UmkmRecapFormErrors = {};

  const name = values.tenantName.trim();
  if (name.length < 2) {
    errors.tenantName = "Isi nama tenant minimal 2 karakter.";
  } else if (name.length > 100) {
    errors.tenantName = "Nama tenant maksimal 100 karakter.";
  }

  const income = parseNonNegativeAmount(values.incomeRaw, { allowEmpty: false });
  if (income === null) {
    errors.incomeRaw =
      "Masukkan nominal pemasukan yang sesuai.";
  } else if (income > UMKM_MAX_AMOUNT) {
    errors.incomeRaw =
      "Nominal melebihi batas Rp 1.000.000.000. Periksa kembali jumlah digit.";
  }

  const expense = parseNonNegativeAmount(values.expenseRaw, { allowEmpty: true });
  if (expense === null) {
    errors.expenseRaw =
      "Masukkan nominal pengeluaran berupa angka bulat 0 atau lebih (contoh: 150000).";
  } else if (expense > UMKM_MAX_AMOUNT) {
    errors.expenseRaw =
      "Nominal melebihi batas Rp 1.000.000.000. Periksa kembali jumlah digit.";
  }

  return errors;
}

export function calculateUmkmSummary(recaps: UmkmRecap[]): UmkmRecapSummary {
  let totalIncome = 0;
  let totalExpense = 0;
  for (const recap of recaps) {
    totalIncome += recap.income;
    totalExpense += recap.expense;
  }
  return {
    count: recaps.length,
    totalIncome,
    totalExpense,
    netBalance: totalIncome - totalExpense,
  };
}

export function normalizeTenantNameKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

export function hasDuplicateUmkmRecap(
  recaps: UmkmRecap[],
  eventDay: EventDay,
  tenantName: string,
  excludeId?: string | null
): boolean {
  const targetKey = normalizeTenantNameKey(tenantName);
  if (targetKey.length < 2) return false;
  return recaps.some(
    (recap) =>
      recap.id !== excludeId &&
      recap.eventDay === eventDay &&
      normalizeTenantNameKey(recap.tenantName) === targetKey
  );
}
