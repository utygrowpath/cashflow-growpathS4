export type TransactionType = "pemasukan" | "pengeluaran";

export type TransactionStatus = "tercatat" | "dibatalkan";

export interface Transaction {
  id: string;
  occurredAt: string; // ISO 8601 timestamp
  description: string;
  category: string;
  type: TransactionType;
  amount: number; // Integer IDR (> 0)
  status: TransactionStatus;
  officer: string;
  note?: string;
  cancelledAt?: string;
  cancelReason?: string;
}

export interface TransactionFormValues {
  type: TransactionType;
  amountRaw: string;
  description: string;
  category: string;
  occurredAtLocal: string; // YYYY-MM-DDTHH:mm (WIB)
  officer: string;
  note: string;
}

export interface TransactionFormErrors {
  type?: string;
  amountRaw?: string;
  description?: string;
  category?: string;
  occurredAtLocal?: string;
  officer?: string;
}

export interface CashflowSummary {
  currentBalance: number;
  totalIncome: number;
  totalExpense: number;
  recordedCount: number;
  cancelledCount: number;
  incomeCount: number;
  expenseCount: number;
}

export const INCOME_CATEGORIES = [
  "Tiket & Registrasi",
  "Tenant & Booth",
  "Sponsor & Mitra",
  "Dana Operasional Awal",
  "Pemasukan Lainnya",
] as const;

export const EXPENSE_CATEGORIES = [
  "Konsumsi Panitia & Tamu",
  "Perlengkapan & Logistik",
  "Operasional Booth & Panggung",
  "Transportasi & Kurir",
  "Dokumentasi & Cetak",
  "Pengeluaran Lainnya",
] as const;

export const ALL_CATEGORIES = [
  ...INCOME_CATEGORIES,
  ...EXPENSE_CATEGORIES,
] as const;

const idrFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const dateTimeWibFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "Asia/Jakarta",
});

const timeWibFormatter = new Intl.DateTimeFormat("id-ID", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "Asia/Jakarta",
});

const dateWibFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Jakarta",
});

/**
 * Formats an integer amount into Indonesian Rupiah consistently (e.g. "Rp 1.250.000").
 * Never silently rounds non-zero decimals away if unexpected, though amounts are stored as integer IDR.
 */
export function formatIDR(amount: number): string {
  const formatted = idrFormatter.format(Math.abs(amount));
  if (amount < 0) {
    return `-${formatted}`;
  }
  return formatted;
}

/**
 * Formats signed transaction amount with explicit prefix (+ / -).
 */
export function formatSignedIDR(amount: number, type: TransactionType): string {
  const prefix = type === "pemasukan" ? "+" : "-";
  return `${prefix} ${formatIDR(amount)}`;
}

/**
 * Formats an ISO timestamp into consistent Indonesian local format with explicit WIB timezone.
 */
export function formatDateTimeWIB(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return "Waktu tidak valid";
  }
  return `${dateTimeWibFormatter.format(date)} WIB`;
}

export function formatDateWIB(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return "-";
  }
  return dateWibFormatter.format(date);
}

export function formatTimeWIB(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return "-";
  }
  return `${timeWibFormatter.format(date)} WIB`;
}

/**
 * Converts a Date object to "YYYY-MM-DDTHH:mm" in Asia/Jakarta (WIB, UTC+7) for datetime-local input.
 */
export function toWibDateTimeLocalValue(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Jakarta",
  }).formatToParts(date);

  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const hour = map.hour === "24" ? "00" : map.hour;
  return `${map.year}-${map.month}-${map.day}T${hour}:${map.minute}`;
}

/**
 * Converts a "YYYY-MM-DDTHH:mm" WIB string into an ISO 8601 string with +07:00 offset.
 */
export function fromWibDateTimeLocalValue(localValue: string): string {
  if (!localValue) {
    return new Date().toISOString();
  }
  const withOffset = `${localValue}:00+07:00`;
  const parsed = new Date(withOffset);
  if (Number.isNaN(parsed.getTime())) {
    return new Date().toISOString();
  }
  return parsed.toISOString();
}

/**
 * Parses a raw Rupiah numeric string (strips dots/spaces) into an integer, or null if invalid.
 */
export function parseAmountInput(raw: string): number | null {
  const cleaned = raw.replace(/[\s.]/g, "").replace(/^Rp/i, "").trim();
  if (!cleaned || !/^\d+$/.test(cleaned)) {
    return null;
  }
  const value = Number.parseInt(cleaned, 10);
  if (!Number.isSafeInteger(value) || value <= 0) {
    return null;
  }
  return value;
}

/**
 * Calculates dashboard summary strictly from application transaction data.
 * Only transactions with status "tercatat" are included in totals and balance.
 */
export function calculateSummary(transactions: Transaction[]): CashflowSummary {
  let totalIncome = 0;
  let totalExpense = 0;
  let recordedCount = 0;
  let cancelledCount = 0;
  let incomeCount = 0;
  let expenseCount = 0;

  for (const tx of transactions) {
    if (tx.status === "dibatalkan") {
      cancelledCount += 1;
      continue;
    }
    recordedCount += 1;
    if (tx.type === "pemasukan") {
      totalIncome += tx.amount;
      incomeCount += 1;
    } else {
      totalExpense += tx.amount;
      expenseCount += 1;
    }
  }

  return {
    currentBalance: totalIncome - totalExpense,
    totalIncome,
    totalExpense,
    recordedCount,
    cancelledCount,
    incomeCount,
    expenseCount,
  };
}

export function validateTransactionForm(
  values: TransactionFormValues
): TransactionFormErrors {
  const errors: TransactionFormErrors = {};

  const parsedAmount = parseAmountInput(values.amountRaw);
  if (parsedAmount === null) {
    errors.amountRaw =
      "Masukkan nominal dalam angka bulat lebih dari Rp 0 (contoh: 150000).";
  } else if (parsedAmount > 1_000_000_000) {
    errors.amountRaw =
      "Nominal melebihi batas pencatatan tunggal Rp 1.000.000.000. Periksa kembali jumlah digit.";
  }

  const desc = values.description.trim();
  if (desc.length < 3) {
    errors.description =
      "Isi keterangan minimal 3 karakter agar transaksi mudah ditelusuri.";
  } else if (desc.length > 160) {
    errors.description = "Keterangan maksimal 160 karakter.";
  }

  if (!values.category.trim()) {
    errors.category = "Pilih kategori yang sesuai dengan transaksi.";
  }

  if (!values.occurredAtLocal) {
    errors.occurredAtLocal = "Tentukan tanggal dan waktu transaksi (WIB).";
  } else {
    const parsedDate = new Date(`${values.occurredAtLocal}:00+07:00`);
    if (Number.isNaN(parsedDate.getTime())) {
      errors.occurredAtLocal = "Format tanggal atau waktu tidak valid.";
    }
  }

  const officer = values.officer.trim();
  if (officer.length < 2) {
    errors.officer = "Isi nama petugas pencatat (minimal 2 karakter).";
  }

  return errors;
}

export function generateTransactionId(existingCount: number): string {
  const seq = String(existingCount + 1).padStart(4, "0");
  return `GPE-${seq}`;
}

export const INITIAL_TRANSACTIONS: Transaction[] = [
  {
    id: "GPE-0001",
    occurredAt: "2026-12-07T01:00:00.000Z", // 08:00 WIB
    description: "Kas awal operasional hari pelaksanaan dari bendahara expo",
    category: "Dana Operasional Awal",
    type: "pemasukan",
    amount: 2500000,
    status: "tercatat",
    officer: "Rina Wulandari",
    note: "Diserahkan tunai di meja sekretariat utama.",
  },
  {
    id: "GPE-0002",
    occurredAt: "2026-12-07T01:45:00.000Z", // 08:45 WIB
    description: "Pembelian konsumsi pagi panitia dan petugas registrasi (45 kotak)",
    category: "Konsumsi Panitia & Tamu",
    type: "pengeluaran",
    amount: 675000,
    status: "tercatat",
    officer: "Bagas Pratama",
    note: "Nota fisik #KT-104 sudah disimpan di map pengeluaran.",
  },
  {
    id: "GPE-0003",
    occurredAt: "2026-12-07T02:30:00.000Z", // 09:30 WIB
    description: "Pelunasan kontribusi booth tenant klaster kuliner (3 tenant)",
    category: "Tenant & Booth",
    type: "pemasukan",
    amount: 1500000,
    status: "tercatat",
    officer: "Rina Wulandari",
    note: "Tenant B-04, B-05, dan B-06 masing-masing Rp 500.000.",
  },
  {
    id: "GPE-0004",
    occurredAt: "2026-12-07T03:15:00.000Z", // 10:15 WIB
    description: "Sewa kabel rol tambahan dan lakban panggung aula",
    category: "Operasional Booth & Panggung",
    type: "pengeluaran",
    amount: 185000,
    status: "tercatat",
    officer: "Dimas Saputra",
  },
  {
    id: "GPE-0005",
    occurredAt: "2026-12-07T04:10:00.000Z", // 11:10 WIB
    description: "Pendaftaran tiket seminar sesi pagi (on the spot, 18 peserta)",
    category: "Tiket & Registrasi",
    type: "pemasukan",
    amount: 540000,
    status: "tercatat",
    officer: "Nadia Putri",
    note: "Tarif Rp 30.000 per peserta, rekap sesuai lembar absensi meja A.",
  },
];
