export type TenantType = "kwu" | "umum";

export const TENANT_TYPE_LABELS: Record<TenantType, string> = {
  kwu: "Tenant KWU",
  umum: "Tenant Umum",
};

export function formatTenantNumber(number: number | null | undefined): string {
  return number == null ? "Tenant belum ditentukan" : `Tenant ${number}`;
}
