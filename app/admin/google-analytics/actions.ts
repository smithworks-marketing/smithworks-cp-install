"use server";

import { redirect } from "next/navigation";
import { recordAudit, setSetting } from "@/lib/data/operations";
import { googleContainerId, googleMeasurementId, googleSkipRoles } from "@/lib/google-analytics";
import { requireStaff } from "@/lib/session";

export async function saveGoogleAnalyticsAction(form: FormData) {
  const { person, caps } = await requireStaff();
  if (!caps.has("install.settings")) throw new Error("You cannot change Google Analytics.");
  const manager = String(form.get("kind") || "") === "tag-manager";
  const raw = String(form.get(manager ? "containerId" : "measurementId") || "");
  const id = manager ? googleContainerId(raw) : googleMeasurementId(raw);
  if (raw.trim() && !id) redirect(`/admin/google-analytics?error=${manager ? "container" : "measurement"}`);
  await setSetting("google_tag_kind", manager ? "tag-manager" : "analytics");
  await setSetting("google_measurement_id", manager ? "" : id);
  await setSetting("google_container_id", manager ? id : "");
  await setSetting("google_analytics_skip_roles", JSON.stringify(googleSkipRoles(form.getAll("skipRole"))));
  await setSetting("cache_generation", String(Date.now()));
  await recordAudit({ actorId: person.id, action: "google-analytics.save", targetType: "setting", targetId: "google_tag_kind", result: "ok" });
  redirect("/admin/google-analytics?saved=1");
}
