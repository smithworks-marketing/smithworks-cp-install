"use server";

import fs from "node:fs";
import path from "node:path";
import { redirect } from "next/navigation";
import { query } from "@/lib/data/db";
import { nowIso } from "@/lib/data/ids";
import { createPasswordReset, createPersonApiKey, OperationError, revokeOwnApiKey, saveFile, setSetting } from "@/lib/data/operations";
import { assertExtensionEnabled } from "@/lib/extension-state";
import { filesDirectory, removeStoredFile } from "@/lib/files-storage";
import { accountEmailChange } from "@/lib/account-email";
import { sendMail } from "@/lib/mail";
import { savePersonProfile } from "@/lib/person-profile";
import { saveMeetingLink } from "@/lib/data/hubspot";
import { saveSubscriptionChoices } from "@/lib/data/subscriptions";
import { requirePerson } from "@/lib/session";

const TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

export async function saveAccountAction(form: FormData) {
  const person = await requirePerson();
  const firstName = String(form.get("firstName") || "");
  const lastName = String(form.get("lastName") || "");
  const publicName = String(form.get("publicName") || "");
  const showPublicName = form.get("showPublicName") === "1";
  if (!firstName.trim() || !lastName.trim()) redirect("/account?error=First%20and%20last%20name%20are%20required.");
  if (showPublicName && !publicName.trim()) redirect("/account?error=Add%20a%20public%20name%20to%20show%20it%20instead%20of%20your%20name.");
  const emailChange = accountEmailChange(person.email, String(form.get("email") || ""), String(form.get("emailConfirm") || ""));
  if (emailChange.error) redirect(`/account?error=${encodeURIComponent(emailChange.error)}`);
  if (emailChange.email) {
    const taken = await query<Array<{ id: string }>>("SELECT id FROM people WHERE email = ? AND id <> ? LIMIT 1", [emailChange.email, person.id]);
    if (taken[0]) redirect("/account?error=That%20email%20is%20already%20in%20use.");
  }
  let imageId: string | undefined;
  if (form.get("removeImage") === "1") imageId = "";
  const upload = form.get("image");
  if (upload instanceof File && upload.size) {
    if (!TYPES.has(upload.type) || upload.size > 8 * 1024 * 1024) redirect("/account?error=Use%20a%20JPEG%2C%20PNG%2C%20WebP%2C%20or%20GIF%20under%208%20MB.");
    const sharp = (await import("sharp")).default;
    const source = Buffer.from(await upload.arrayBuffer());
    let bytes: Buffer;
    try {
      bytes = await sharp(source).rotate().resize(512, 512, { fit: "cover", position: "centre" }).webp({ quality: 82 }).toBuffer();
    } catch {
      redirect("/account?error=That%20image%20could%20not%20be%20read.");
    }
    const storageKey = `account-${person.id}-${Date.now()}.webp`;
    const directory = filesDirectory();
    fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
    fs.writeFileSync(path.join(directory, storageKey), bytes);
    try {
      imageId = await saveFile({ name: `${person.email} photo.webp`, mime: "image/webp", bytes: bytes.length, visibility: "public", storageKey });
    } catch (error) {
      removeStoredFile(storageKey);
      const message = error instanceof OperationError ? error.message : "The image was not saved.";
      redirect(`/account?error=${encodeURIComponent(message)}`);
    }
  }
  await savePersonProfile(person.id, { firstName, lastName, publicName, showPublicName, imageId, email: emailChange.email, bio: String(form.get("bio") || "") });
  await setSetting("cache_generation", String(Date.now()));
  redirect("/account?saved=1");
}

export async function accountResetAction() {
  const person = await requirePerson();
  const created = await createPasswordReset(person.id, person.id);
  const base = (process.env.APP_BASE_URL || "https://cp.smithworks.marketing").replace(/\/$/, "");
  const link = `${base}/reset/${created.token}`;
  let sent = false;
  try {
    const { sendPasswordResetEmail } = await import("@/lib/data/email-delivery");
    sent = await sendPasswordResetEmail({ to: person.email, name: person.name || "", link });
  } catch {
    sent = false;
  }
  if (!sent) {
    try {
      sent = await sendMail({
        to: person.email,
        subject: "Reset your Smithworks password",
        text: `Set a new password for your account:\n\n${link}\n\nThis link works for one hour. If you did not ask for it, you can ignore this email.`,
      });
    } catch {
      sent = false;
    }
  }
  if (!sent) {
    await query("UPDATE password_resets SET used_at = ? WHERE person_id = ? AND used_at IS NULL", [nowIso(), person.id]);
    redirect("/account?error=The%20reset%20email%20could%20not%20be%20sent.");
  }
  redirect("/account?reset=sent");
}

export async function accountKeyAction(form: FormData) {
  const person = await requirePerson();
  await assertExtensionEnabled("management-api");
  if (String(form.get("intent") || "") === "revoke") {
    try {
      await revokeOwnApiKey(String(form.get("id") || ""), person.id);
    } catch (error) {
      const message = error instanceof OperationError ? error.message : "That key could not be revoked.";
      redirect(`/account?tab=keys&error=${encodeURIComponent(message)}`);
    }
    redirect("/account?tab=keys");
  }
  let created: { token: string };
  try {
    created = await createPersonApiKey({
      personId: person.id,
      name: String(form.get("name") || ""),
      neverRotate: form.get("neverRotate") === "on",
    });
  } catch (error) {
    if (typeof error === "object" && error && "digest" in error && String((error as { digest: string }).digest).startsWith("NEXT_REDIRECT")) throw error;
    const message = error instanceof OperationError ? error.message : "The key could not be created.";
    redirect(`/account?tab=keys&error=${encodeURIComponent(message)}`);
  }
  redirect(`/account?tab=keys&key=${encodeURIComponent(created.token)}`);
}

export async function saveMeetingLinkAction(form: FormData) {
  const person = await requirePerson();
  try {
    await saveMeetingLink(person.id, String(form.get("meetingUrl") || ""));
  } catch (error) {
    const message = error instanceof OperationError ? error.message : "That link could not be saved.";
    redirect(`/account?error=${encodeURIComponent(message)}`);
  }
  redirect("/account?saved=1");
}

export async function saveAccountSubscriptionsAction(form: FormData) {
  const person = await requirePerson();
  try {
    await saveSubscriptionChoices(person.email, new Set(form.getAll("subscription").map(String)));
  } catch (error) {
    const message = error instanceof OperationError ? error.message : "Those choices could not be saved.";
    redirect(`/account?tab=preferences&error=${encodeURIComponent(message)}`);
  }
  redirect("/account?tab=preferences&saved=1");
}

export async function hideExpiredKeysAction(form: FormData) {
  const person = await requirePerson();
  await setSetting(`keys_hide_expired:${person.id}`, form.get("hide") === "1" ? "on" : "off");
  redirect("/account?tab=keys");
}
