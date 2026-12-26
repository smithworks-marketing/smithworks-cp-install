import { getSetting, setSetting } from "@/lib/data/operations";
import { isProtectedSetting, protectSetting, revealSetting } from "@/lib/settings-secret";

export const SECRET_SETTING_KEYS = ["resend", "resend_webhook_secret", "ai_keys", "hubspot_client_secret"] as const;

export async function getSecretSetting(key: string) {
  const raw = await getSetting(key);
  if (!raw) return "";
  const plain = revealSetting(raw);
  if (!isProtectedSetting(raw) && plain) await setSetting(key, protectSetting(plain));
  return plain;
}

export async function setSecretSetting(key: string, value: string) {
  await setSetting(key, value ? protectSetting(value) : "");
}

export async function rewriteStoredSecrets() {
  for (const key of SECRET_SETTING_KEYS) {
    const raw = await getSetting(key);
    if (!raw || isProtectedSetting(raw)) continue;
    await setSetting(key, protectSetting(raw));
  }
}
