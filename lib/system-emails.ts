import fs from "node:fs";
import path from "node:path";
import { readEmailInstances, type EmailInstance } from "@/lib/email-document";

export type SystemEmail = {
  extensionId: string;
  key: string;
  title: string;
  type: "confirmation" | "notification";
  subject: string;
  instances: EmailInstance[];
};

const KEY = /^[a-z][a-z0-9-]{0,63}$/;

export function parseSystemEmailFile(extensionId: string, raw: string): SystemEmail[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const seen = new Set<string>();
  const emails: SystemEmail[] = [];
  for (const item of parsed) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const key = typeof row.key === "string" ? row.key.trim() : "";
    const title = typeof row.title === "string" ? row.title.trim() : "";
    const subject = typeof row.subject === "string" ? row.subject.trim() : "";
    const type = row.type === "confirmation" || row.type === "notification" ? row.type : "";
    if (!KEY.test(key) || seen.has(key) || !title || title.length > 255 || !subject || subject.length > 255 || !type) continue;
    const instances = readEmailInstances(JSON.stringify(row.instances ?? []));
    if (!instances.length) continue;
    seen.add(key);
    emails.push({ extensionId, key, title, type, subject, instances });
  }
  return emails;
}

function loadSystemEmails(): SystemEmail[] {
  const dirs = [path.join(process.cwd(), "core", "extensions"), path.join(process.cwd(), "packages")];
  const entries: Array<{ id: string; name: string; order: number; file: string }> = [];
  for (const dir of dirs) {
    if (!fs.existsSync(dir)) continue;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const folder = path.join(dir, entry.name);
      const manifestPath = path.join(folder, "extension.json");
      const emailsPath = path.join(folder, "emails.json");
      if (!fs.existsSync(manifestPath) || !fs.existsSync(emailsPath)) continue;
      try {
        const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as { id?: string; name?: string; order?: number };
        if (!manifest.id || !manifest.name) continue;
        entries.push({ id: manifest.id, name: manifest.name, order: manifest.order || 0, file: emailsPath });
      } catch {
        continue;
      }
    }
  }
  entries.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
  const seen = new Set<string>();
  const emails: SystemEmail[] = [];
  for (const entry of entries) {
    let raw = "";
    try {
      raw = fs.readFileSync(entry.file, "utf8");
    } catch {
      continue;
    }
    for (const email of parseSystemEmailFile(entry.id, raw)) {
      if (seen.has(email.key)) continue;
      seen.add(email.key);
      emails.push(email);
    }
  }
  return emails;
}

export const SYSTEM_EMAILS: SystemEmail[] = loadSystemEmails();
