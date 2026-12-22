import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const { caps } = await requireStaff();
  if (!caps.has("install.settings")) return NextResponse.json({ state: "" }, { status: 403 });
  try {
    const text = fs.readFileSync(path.join(process.cwd(), "var", "core-update-state.json"), "utf8");
    return NextResponse.json(JSON.parse(text));
  } catch {
    return NextResponse.json({ state: "" });
  }
}
