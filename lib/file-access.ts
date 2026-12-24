import { personCapabilities } from "@/lib/session";

export async function canReadFile(file: { visibility?: unknown; company_id?: unknown }, person: { id: string; status: string } | null) {
  if (String(file.visibility) === "public") return true;
  if (!person || person.status !== "active") return false;
  const { caps, companyIds } = await personCapabilities(person.id);
  if (caps.has("files.manage")) return true;
  const companyId = file.company_id ? String(file.company_id) : "";
  return Boolean(companyId) && companyIds.includes(companyId);
}

export function fileCacheControl(visibility: unknown, show: boolean) {
  if (String(visibility) !== "public") return "private, no-store";
  return show ? "public, max-age=3600" : "private, no-store";
}
