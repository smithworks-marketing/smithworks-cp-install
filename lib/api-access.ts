import { allCapabilities, roleCapabilities } from "@/lib/data/permissions";

export const API_KEY_CHOICES = ["admin", "user-manager", "dashboard-manager", "content-manager", "authenticated"] as const;

export const DEFAULT_API_KEY_ROLES = ["admin", "user-manager", "dashboard-manager", "content-manager"];

export function readApiKeyRoles(raw: string | null) {
  if (!raw) return [...DEFAULT_API_KEY_ROLES];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [...DEFAULT_API_KEY_ROLES];
    return parsed.filter((item): item is string => API_KEY_CHOICES.includes(item as (typeof API_KEY_CHOICES)[number]));
  } catch {
    return [...DEFAULT_API_KEY_ROLES];
  }
}

export function roleMayHoldKey(role: string, allowed: readonly string[]) {
  if (role === "staff") return true;
  return allowed.includes(role);
}

export function roleScopes(role: string) {
  if (role === "staff") return allCapabilities();
  return roleCapabilities(role);
}

export function readApiKeyBlocked(raw: string | null) {
  if (!raw) return [] as string[];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return [...new Set(parsed.filter((item): item is string => typeof item === "string" && item.length === 36))];
  } catch {
    return [];
  }
}

export function keyStillOpen(input: { expiresAt: string; neverRotate: boolean; staff: boolean; now: string }) {
  if (input.neverRotate && input.staff) return true;
  return input.expiresAt >= input.now;
}

export function expiredKeysHidden(raw: string | null) {
  return raw !== "off";
}

export function keyRowHidden(status: string, hide: boolean) {
  return hide && (status === "Expired" || status === "Revoked");
}
