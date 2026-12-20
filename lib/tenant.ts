export type TenantType = "kwu" | "umum";

export const TENANT_TYPE_LABELS: Record<TenantType, string> = {
  kwu: "Tenant KWU",
  umum: "Tenant Umum",
};

export const BUSINESS_CATEGORIES = [
  { value: "kuliner", label: "Kuliner" },
  { value: "kerajinan", label: "Kerajinan" },
  { value: "industri-digital", label: "Industri Digital" },
  { value: "jasa", label: "Jasa" },
  { value: "bisnis-digital", label: "Bisnis Digital" },
] as const;

export type BusinessCategory = (typeof BUSINESS_CATEGORIES)[number]["value"];
export type BusinessCategoryLabel = (typeof BUSINESS_CATEGORIES)[number]["label"];

export const BUSINESS_CATEGORY_LABELS: Record<BusinessCategory, BusinessCategoryLabel> = {
  kuliner: "Kuliner",
  kerajinan: "Kerajinan",
  "industri-digital": "Industri Digital",
  jasa: "Jasa",
  "bisnis-digital": "Bisnis Digital",
};

export const CLUSTER_OPTIONS = BUSINESS_CATEGORIES.map((category) => category.label);

export const LABEL_TO_BUSINESS_CATEGORY: Record<BusinessCategoryLabel, BusinessCategory> = {
  Kuliner: "kuliner",
  Kerajinan: "kerajinan",
  "Industri Digital": "industri-digital",
  Jasa: "jasa",
  "Bisnis Digital": "bisnis-digital",
};

export function formatBusinessCategory(value: string | null | undefined): string {
  if (!value) return "-";
  return BUSINESS_CATEGORY_LABELS[value as BusinessCategory] ?? value;
}

export function formatTenantNumber(number: number | null | undefined): string {
  return number == null ? "Tenant belum ditentukan" : `Tenant ${number}`;
}
