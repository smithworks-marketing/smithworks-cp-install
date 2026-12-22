import { NextResponse, type NextRequest } from "next/server";
import type { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import { faIcon, faIcons } from "@/lib/fa-icons";
import { requireStaff } from "@/lib/session";

function title(name: string) {
  return name.replace(/-/g, " ").replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}

function pack(icon: IconDefinition) {
  const [width, height, , , path] = icon.icon;
  return {
    id: icon.iconName,
    label: title(icon.iconName),
    width,
    height,
    path: Array.isArray(path) ? path.join(" ") : String(path),
  };
}

export async function GET(request: NextRequest) {
  await requireStaff();
  const id = request.nextUrl.searchParams.get("id") || "";
  const query = (request.nextUrl.searchParams.get("q") || "").trim().toLowerCase();
  const total = faIcons().size;
  if (id) {
    const found = faIcon(id);
    return NextResponse.json({ total, icon: found ? pack(found) : null });
  }
  if (!query) return NextResponse.json({ total, icons: [] });
  const icons = [];
  for (const icon of faIcons().values()) {
    const name = icon.iconName;
    if (name.includes(query) || name.replace(/-/g, " ").includes(query)) icons.push(pack(icon));
  }
  icons.sort((a, b) => a.label.localeCompare(b.label));
  return NextResponse.json({ total, icons: icons.slice(0, 96), more: icons.length > 96 });
}
