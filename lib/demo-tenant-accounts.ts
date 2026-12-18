import type { TenantType } from "@/lib/tenant";

export const DEMO_TENANT_ACCOUNTS_KEY = "uty_growpath_demo_tenant_accounts_v1";
export const PENDING_TENANT_LOGIN_KEY = "uty_growpath_pending_tenant_login";

export interface DemoTenantAccount {
  tenantType?: TenantType;
  npm?: string;
  prodi?: string;
  name: string;
  businessName: string;
  phone: string;
  category: string;
  email: string;
  username: string;
  password: string;
  createdAt: string;
}

export function readDemoTenantAccounts(): DemoTenantAccount[] {
  try {
    const raw = window.localStorage.getItem(DEMO_TENANT_ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((account): account is DemoTenantAccount =>
      typeof account === "object" && account !== null &&
      typeof account.username === "string" && typeof account.password === "string" &&
      typeof account.email === "string",
    );
  } catch {
    return [];
  }
}

export function saveDemoTenantAccount(account: DemoTenantAccount): "saved" | "duplicate-username" | "duplicate-email" | "storage-error" {
  try {
    const accounts = readDemoTenantAccounts();
    const username = account.username.trim().toLocaleLowerCase("id-ID");
    const email = account.email.trim().toLocaleLowerCase("id-ID");

    if (accounts.some((saved) => saved.username.trim().toLocaleLowerCase("id-ID") === username)) {
      return "duplicate-username";
    }
    if (accounts.some((saved) => saved.email.trim().toLocaleLowerCase("id-ID") === email)) {
      return "duplicate-email";
    }

    window.localStorage.setItem(DEMO_TENANT_ACCOUNTS_KEY, JSON.stringify([...accounts, account]));
    return "saved";
  } catch {
    return "storage-error";
  }
}

export function findDemoTenantAccount(username: string): DemoTenantAccount | undefined {
  const normalizedUsername = username.trim().toLocaleLowerCase("id-ID");
  return readDemoTenantAccounts().find((account) => account.username.trim().toLocaleLowerCase("id-ID") === normalizedUsername);
}
