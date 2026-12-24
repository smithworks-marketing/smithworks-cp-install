import { redirect } from "next/navigation";

export default function NotFoundAppearancePage() {
  redirect("/admin/analytics/not-found?tab=page");
}
