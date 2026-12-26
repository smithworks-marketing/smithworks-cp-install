import { ALIGNS, BUTTON_STYLES, buttonClass, type Align, type ButtonStyle } from "@/lib/hero";

export type TryAgain = {
  enabled: boolean;
  text: string;
  align: Align;
  alignMd: "" | Align;
  alignSm: "" | Align;
  style: ButtonStyle;
};

export const TRY_AGAIN_TEXT = "Try again";
export const TRY_AGAIN_START: TryAgain = { enabled: true, text: TRY_AGAIN_TEXT, align: "left", alignMd: "", alignSm: "", style: "primary" };

function oneAlign(value: unknown, fallback: Align): Align {
  return ALIGNS.includes(value as Align) ? value as Align : fallback;
}

function optionalAlign(value: unknown): "" | Align {
  return ALIGNS.includes(value as Align) ? value as Align : "";
}

function buttonText(value: unknown) {
  const text = String(value ?? "").replace(/<[^>]*>/g, "").trim().slice(0, 80);
  return text || TRY_AGAIN_TEXT;
}

export function readTryAgain(value: unknown): TryAgain {
  const row = value && typeof value === "object" ? value as Record<string, unknown> : {};
  return {
    enabled: row.enabled !== false && row.enabled !== "off" && row.enabled !== "0",
    text: buttonText(row.text),
    align: oneAlign(row.align, "left"),
    alignMd: optionalAlign(row.alignMd),
    alignSm: optionalAlign(row.alignSm),
    style: BUTTON_STYLES.includes(row.style as ButtonStyle) ? row.style as ButtonStyle : "primary",
  };
}

export function tryAgainFromForm(form: FormData): TryAgain {
  return readTryAgain({
    enabled: form.get("tryShow") === "off" ? false : true,
    text: form.get("tryText"),
    align: form.get("tryAlign"),
    alignMd: form.get("tryAlignMd"),
    alignSm: form.get("tryAlignSm"),
    style: form.get("tryStyle"),
  });
}

export function tryAgainClass(tryAgain: TryAgain) {
  const classes = ["could-not-load-try", `sw-align-${tryAgain.align}`];
  if (tryAgain.alignMd) classes.push(`sw-align-md-${tryAgain.alignMd}`);
  if (tryAgain.alignSm) classes.push(`sw-align-sm-${tryAgain.alignSm}`);
  return classes.join(" ");
}

export function tryAgainButtonClass(tryAgain: TryAgain, admin: boolean) {
  return admin ? "" : buttonClass(tryAgain.style, "default");
}
