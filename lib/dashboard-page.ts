import { frameStyle, lineBorderStyle, outerBorderStyle, paintColor, BRAND_COLORS, OUTER_EDGES, type BrandColor, type HeroPaint, type LineBorder, type ModuleFrame, type OuterBorder, type OuterEdge } from "@/lib/hero";

export const PAGE_WIDTHS = ["default", "small", "large", "custom"] as const;
export type PageWidth = (typeof PAGE_WIDTHS)[number];

export type DashboardPage = {
  outer: ModuleFrame;
  inner: ModuleFrame;
  outerBackground: HeroPaint;
  innerBackground: HeroPaint;
  outerBorder: OuterBorder;
  innerBorder: LineBorder;
};

export const PAGE_WIDTH_HELP = "Default, Small, and Large come from the theme. Custom is a width you type, up to 4000 pixels. A narrower page makes the panel columns smaller. They still add up to 12.";

function pixels(value: unknown, max: number, fallback: string) {
  const digits = String(value ?? "").replace(/\D/g, "").slice(0, 4);
  if (!digits) return fallback;
  return String(Math.min(max, Number(digits)));
}

function paint(value: unknown, fallback: HeroPaint): HeroPaint {
  if (!value || typeof value !== "object") return fallback;
  const row = value as Record<string, unknown>;
  const brand = row.brand === "custom" || BRAND_COLORS.includes(row.brand as BrandColor) ? row.brand as HeroPaint["brand"] : "";
  const digits = String(row.hex || "").replace(/[^0-9a-fA-F]/g, "");
  const hex = digits.length >= 6 ? `#${digits.slice(0, 6)}` : digits.length >= 3 ? `#${digits.slice(0, 3)}` : "";
  return { brand, hex, opacity: pixels(row.opacity, 100, brand ? "100" : "") };
}

function frame(value: unknown, fallback: ModuleFrame): ModuleFrame {
  const row = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const width = PAGE_WIDTHS.includes(row.width as PageWidth) ? row.width as PageWidth : fallback.width;
  return {
    width,
    custom: pixels(row.custom, 4000, ""),
    marginTop: pixels(row.marginTop, 400, fallback.marginTop),
    marginBottom: pixels(row.marginBottom, 400, fallback.marginBottom),
    padTop: pixels(row.padTop, 400, fallback.padTop),
    padRight: pixels(row.padRight, 400, fallback.padRight),
    padBottom: pixels(row.padBottom, 400, fallback.padBottom),
    padLeft: pixels(row.padLeft, 400, fallback.padLeft),
  };
}

function blankFrame(pad: string): ModuleFrame {
  return { width: "default", custom: "", marginTop: "0", marginBottom: "0", padTop: pad, padRight: pad, padBottom: pad, padLeft: pad };
}

const clearPaint = (): HeroPaint => ({ brand: "", hex: "", opacity: "" });

export function defaultDashboardPage(): DashboardPage {
  return {
    outer: blankFrame("0"),
    inner: blankFrame("16"),
    outerBackground: clearPaint(),
    innerBackground: { brand: "custom", hex: "#f3f5f6", opacity: "100" },
    outerBorder: { edge: "off", weight: "0", color: clearPaint() },
    innerBorder: { weight: "0", color: clearPaint() },
  };
}

export function dashboardPageFrom(value: unknown): DashboardPage {
  const fallback = defaultDashboardPage();
  const row = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const outerBorder = row.outerBorder && typeof row.outerBorder === "object" ? row.outerBorder as Record<string, unknown> : {};
  const innerBorder = row.innerBorder && typeof row.innerBorder === "object" ? row.innerBorder as Record<string, unknown> : {};
  const edge = OUTER_EDGES.includes(outerBorder.edge as OuterEdge) ? outerBorder.edge as OuterEdge : "off";
  return {
    outer: frame(row.outer, fallback.outer),
    inner: frame(row.inner, fallback.inner),
    outerBackground: paint(row.outerBackground, fallback.outerBackground),
    innerBackground: paint(row.innerBackground, fallback.innerBackground),
    outerBorder: { edge, weight: pixels(outerBorder.weight, 40, "0"), color: paint(outerBorder.color, clearPaint()) },
    innerBorder: { weight: pixels(innerBorder.weight, 40, "0"), color: paint(innerBorder.color, clearPaint()) },
  };
}

export function dashboardPageStyle(page: DashboardPage, box: "outer" | "inner") {
  const frameBox = box === "outer" ? page.outer : page.inner;
  const background = paintColor(box === "outer" ? page.outerBackground : page.innerBackground);
  const border = box === "outer" ? outerBorderStyle(page.outerBorder) : lineBorderStyle(page.innerBorder);
  const style: Record<string, string> = { ...frameStyle(frameBox), ...border };
  if (background) style.backgroundColor = background;
  return style;
}
