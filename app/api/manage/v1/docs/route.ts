import { NextResponse } from "next/server";
import { findApiKey } from "@/lib/data/operations";
import { enabledExtensionIds } from "@/lib/extension-state";
import { documentationText } from "@/lib/guides";
import { allowRate } from "@/lib/rate";

export async function GET(request: Request) {
  if (!(await enabledExtensionIds()).has("management-api")) {
    return NextResponse.json({ code: "not_found", message: "The Management API is off." }, { status: 404 });
  }
  const header = request.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  const key = token ? await findApiKey(token) : null;
  if (!key || !key.scopes.split(",").includes("documentation.read")) {
    return NextResponse.json({ code: "unauthorized", message: "This key cannot read the documentation." }, { status: 401 });
  }
  if (!key.personId && key.scopes.split(",").some((scope) => scope !== "documentation.read")) {
    return NextResponse.json({ code: "forbidden", message: "This key can read documentation only." }, { status: 403 });
  }
  if (!allowRate(key.id)) {
    return NextResponse.json({ code: "rate_limit", message: "The key has reached 60 requests in a minute." }, { status: 429 });
  }
  return NextResponse.json({ text: await documentationText() });
}
