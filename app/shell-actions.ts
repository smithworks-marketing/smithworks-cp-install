"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { setSetting, getSetting } from "@/lib/data/operations";
import { currentPerson, safeReturn } from "@/lib/session";

export async function helpAction() {
  const person = await currentPerson();
  if (!person) redirect("/login");
  const next = (await getSetting(`help:${person.id}`)) === "off" ? "on" : "off";
  await setSetting(`help:${person.id}`, next);
  const referer = (await headers()).get("referer") || "";
  let back = "/admin/help";
  try {
    const url = new URL(referer);
    back = `${url.pathname}${url.search}`;
  } catch {
    back = "/admin/help";
  }
  redirect(safeReturn(back));
}
