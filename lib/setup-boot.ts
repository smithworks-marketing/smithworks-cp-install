import { databaseConfigured } from "@/lib/database-config";

let started = false;
let timers = false;

function startTimers() {
  if (timers) return;
  timers = true;
  const timer = setInterval(() => {
    import("./data/operations").then((mod) => mod.applyDueSchedules()).catch(() => undefined);
    import("./site-backup").then((mod) => mod.runDueSiteBackup()).catch(() => undefined);
    import("./data/hubspot").then((mod) => mod.pollHubspot()).catch(() => undefined);
    import("./data/resend-webhook").then((mod) => mod.ensureResendWebhook()).catch(() => undefined);
  }, 60_000);
  timer.unref();
}

export async function startInstalledDatabase() {
  if (started) return;
  const { migrate } = await import("./data/migrate");
  const { main } = await import("./data/seed");
  await migrate();
  const { ensureSettingsSecret } = await import("./settings-secret");
  ensureSettingsSecret();
  const { rewriteStoredSecrets } = await import("./secret-settings");
  await rewriteStoredSecrets();
  const { rewriteHubspotSecrets } = await import("./data/hubspot");
  await rewriteHubspotSecrets();
  const { dropUnshippedExtension } = await import("./extension-state");
  await dropUnshippedExtension("example-extension");
  const { assignMissingPageNumbers, backfillPublishedTitles } = await import("./data/operations");
  await backfillPublishedTitles();
  await assignMissingPageNumbers();
  await main();
  started = true;
  startTimers();
}

export function resetInstalledDatabase() {
  started = false;
}

export async function ensureDatabaseStarted() {
  if (process.env.DATABASE_USER && process.env.DATABASE_PASSWORD && process.env.DATABASE_NAME) {
    process.env.DATABASE_LOGIN_LOCKED = "1";
  }
  if (!databaseConfigured()) return;
  try {
    await startInstalledDatabase();
  } catch {
    return;
  }
}
