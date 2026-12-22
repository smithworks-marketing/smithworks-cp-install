"use server";

import { redirect } from "next/navigation";
import { resetPassword } from "@/lib/data/operations";

export async function resetPasswordAction(form: FormData) {
  const token = String(form.get("token") || "");
  try {
    await resetPassword(token, String(form.get("password") || ""));
  } catch (error) {
    const message = error instanceof Error ? error.message : "This reset link is not valid.";
    redirect(`/reset/${token}?error=${encodeURIComponent(message)}`);
  }
  redirect("/login?returnTo=/dashboard");
}
