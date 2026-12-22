import { resolveTxt } from "node:dns/promises";

export const DMARC_VALUE = "v=DMARC1; p=none;";

export function sendingOpen(input: { staff: boolean; paid: boolean }) {
  return input.staff || input.paid;
}

export function sendingStanding(input: { domain: string; domainId: string; domainStatus: string; paused?: boolean }) {
  if (!input.domain && !input.domainId) return "Not started";
  if (input.paused) return "Paused";
  if (input.domainStatus === "verified") return "Connected";
  return "DNS waiting";
}

export function pausedAfterSave(previous: { paid: boolean }, next: { paid: boolean; paused: boolean }) {
  if (previous.paid && !next.paid) return true;
  return next.paused;
}

export function domainOnResend(input: { domain: string; domainId: string }, remote: Array<{ id: string; name: string }> | null) {
  if (!input.domain && !input.domainId) return "—";
  if (!remote) return "Unknown";
  const names = new Set(remote.map((item) => item.name));
  const ids = new Set(remote.map((item) => item.id));
  if ((input.domainId && ids.has(input.domainId)) || (input.domain && names.has(input.domain.toLowerCase()))) return "Yes";
  return "No";
}

export function dmarcHost(domain: string) {
  return `_dmarc.${domain}`;
}

export async function dmarcPresent(domain: string) {
  if (!domain) return false;
  try {
    const rows = await Promise.race([
      resolveTxt(dmarcHost(domain)),
      new Promise<string[][]>((resolve) => setTimeout(() => resolve([]), 3000)),
    ]);
    return rows.some((parts) => parts.join("").toLowerCase().includes("v=dmarc1"));
  } catch {
    return false;
  }
}
