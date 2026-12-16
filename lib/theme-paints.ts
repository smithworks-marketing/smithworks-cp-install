export type Paint = { background: string; color: string; borderColor: string };
export type PaintPair = { rest: Paint; hover: Paint };

export function token(vars: Record<string, string>, id: string, fallback = "") {
  const value = vars[`--${id.replaceAll("__", "-")}`];
  return value || fallback;
}

export function flag(vars: Record<string, string>, id: string) {
  return token(vars, id) === "true";
}

export function unit(value: string) {
  if (!value) return "";
  return /[a-z%]/i.test(value) ? value : `${value}px`;
}

function hex(value: string) {
  const raw = value.trim();
  if (/^#[0-9a-fA-F]{3}$/.test(raw)) return `#${raw[1]}${raw[1]}${raw[2]}${raw[2]}${raw[3]}${raw[3]}`;
  return /^#[0-9a-fA-F]{6}$/.test(raw) ? raw : "";
}

function shade(value: string, amount: number) {
  const color = hex(value);
  if (!color) return value;
  const num = Number.parseInt(color.slice(1), 16);
  const mix = (channel: number) => Math.round(Math.min(255, Math.max(0, channel + (amount < 0 ? channel * amount : (255 - channel) * amount))));
  const next = [mix((num >> 16) & 255), mix((num >> 8) & 255), mix(num & 255)];
  return `#${next.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

function reverseGradient(value: string) {
  if (value.includes("to bottom")) return value.replace("to bottom", "to top");
  if (value.includes("to top")) return value.replace("to top", "to bottom");
  if (value.includes("to right")) return value.replace("to right", "to left");
  if (value.includes("to left")) return value.replace("to left", "to right");
  if (value.includes("deg")) return value;
  return value.replace("linear-gradient(", "linear-gradient(to top, ");
}

export function buttonChrome(vars: Record<string, string>, size: "small" | "medium" | "large" = "medium") {
  const height = size === "small" ? "buttons_inputs__size_small__height" : size === "large" ? "buttons_inputs__size_large__height" : "buttons_inputs__height";
  const pad = size === "small" ? "buttons_inputs__size_small__button_l_r_padding" : size === "large" ? "buttons_inputs__size_large__button_l_r_padding" : "buttons_inputs__button_l_r_padding";
  const fontSize = size === "small" ? "buttons_inputs__size_small__font_size" : size === "large" ? "buttons_inputs__size_large__font_size" : "button_font_size";
  return {
    fontFamily: token(vars, "button_font", "inherit"),
    fontWeight: token(vars, "button_font_weight", "600"),
    fontSize: unit(token(vars, fontSize, "14")),
    letterSpacing: token(vars, "button_letter_spacing"),
    textTransform: flag(vars, "button_uppercase") ? "uppercase" as const : "none" as const,
    borderRadius: unit(token(vars, "button_border_radius", token(vars, "border_radius", "4"))),
    borderWidth: unit(token(vars, "button_border_width", "1")),
    minHeight: unit(token(vars, height, "46")),
    padding: `0 ${unit(token(vars, pad, "20"))}`,
  };
}

function solid(vars: Record<string, string>, name: string, fallback: Paint, hoverFallback: Paint): PaintPair {
  const on = flag(vars, `enable_${name}_button_color_override`) || flag(vars, `enable_${name}_override`) || flag(vars, `enable_${name}_button_override`);
  if (!on) return { rest: fallback, hover: hoverFallback };
  const prefix = name === "primary" || name === "secondary" || name === "tertiary"
    ? `${name}_button_`
    : name.startsWith("outline_")
      ? `sw_button_overrides__${name}_override__`
      : `sw_button_overrides__${name}_button_override__`;
  return {
    rest: {
      background: token(vars, `${prefix}background_color`, fallback.background),
      color: token(vars, `${prefix}text_color`, fallback.color),
      borderColor: token(vars, `${prefix}border_color`, fallback.borderColor),
    },
    hover: {
      background: token(vars, `${prefix}background_hover_color`, hoverFallback.background),
      color: token(vars, `${prefix}text_hover_color`, hoverFallback.color),
      borderColor: token(vars, `${prefix}border_hover_color`, hoverFallback.borderColor),
    },
  };
}

function gradientPair(vars: Record<string, string>, name: string, white: string): PaintPair {
  const base = token(vars, `gradient_${name}`);
  if (!flag(vars, `enable_gradient_${name}_override`)) {
    return {
      rest: { background: base, color: white, borderColor: "transparent" },
      hover: { background: reverseGradient(base), color: white, borderColor: "transparent" },
    };
  }
  return {
    rest: { background: token(vars, `gradient_${name}_background_color`, base), color: token(vars, `gradient_${name}_text_color`, white), borderColor: "transparent" },
    hover: { background: token(vars, `gradient_${name}_background_hover_color`, reverseGradient(base)), color: token(vars, `gradient_${name}_text_hover_color`, white), borderColor: "transparent" },
  };
}

export function buttonPaints(vars: Record<string, string>) {
  const primary = token(vars, "primary", "#005287");
  const secondary = token(vars, "secondary", "#c93520");
  const tertiary = token(vars, "tertiary", "#cccccc");
  const headings = token(vars, "headings_color", "#182120");
  const body = token(vars, "body_color", "#182120");
  const light = token(vars, "light", "#ededed");
  const dark = token(vars, "dark", "#333333");
  const link = token(vars, "link_color", "#0072b2");
  const linkHover = token(vars, "link_hover_color", "#005287");
  const white = "#ffffff";
  const black = "#000000";
  const fill = (color: string, text = white): Paint => ({ background: color, color: text, borderColor: color });
  const outline = (color: string, text = color): Paint => ({ background: "transparent", color: text, borderColor: color });
  return {
    primary: solid(vars, "primary", fill(primary), fill(shade(primary, -0.28))),
    secondary: solid(vars, "secondary", fill(secondary), fill(shade(secondary, -0.22))),
    tertiary: solid(vars, "tertiary", fill(tertiary, headings), fill(shade(tertiary, -0.12), headings)),
    gradientOne: gradientPair(vars, "one", white),
    gradientTwo: gradientPair(vars, "two", white),
    outlinePrimary: solid(vars, "outline_primary", outline(primary), fill(primary)),
    outlineSecondary: solid(vars, "outline_secondary", outline(secondary), fill(secondary)),
    outlineTertiary: solid(vars, "outline_tertiary", outline(tertiary, headings), fill(tertiary, headings)),
    white: solid(vars, "white", { background: white, color: headings, borderColor: token(vars, "borders", "#e5e7ea") }, { background: white, color: primary, borderColor: primary }),
    light: solid(vars, "light", fill(light, headings), fill(shade(light, -0.08), headings)),
    black: solid(vars, "black", fill(black), fill("#222222")),
    dark: solid(vars, "dark", fill(dark), fill(shade(dark, 0.16))),
    outlineWhite: solid(vars, "outline_white", outline(white), fill(white, black)),
    outlineDark: solid(vars, "outline_dark", outline(dark), fill(dark)),
    link,
    linkHover,
    body,
    headings,
  };
}

const BUTTONS = [
  ["primary", "primary"],
  ["secondary", "secondary"],
  ["tertiary", "tertiary"],
  ["gradient-one", "gradientOne"],
  ["gradient-two", "gradientTwo"],
  ["white", "white"],
  ["light", "light"],
  ["black", "black"],
  ["dark", "dark"],
  ["outline-primary", "outlinePrimary"],
  ["outline-secondary", "outlineSecondary"],
  ["outline-tertiary", "outlineTertiary"],
  ["outline-white", "outlineWhite"],
  ["outline-dark", "outlineDark"],
] as const;

const BLUR: Record<string, string> = {
  primary: "primary_button_override__background_blur",
  secondary: "secondary_button_override__background_blur",
  tertiary: "tertiary_button_override__background_blur",
  "gradient-one": "gradient_one_button_override__background_blur",
  "gradient-two": "gradient_two_button_override__background_blur",
  white: "sw_button_overrides__white_button_override__background_blur",
  light: "sw_button_overrides__light_button_override__background_blur",
  black: "sw_button_overrides__black_button_override__background_blur",
  dark: "sw_button_overrides__dark_button_override__background_blur",
  "outline-primary": "sw_button_overrides__outline_primary_override__background_blur",
  "outline-secondary": "sw_button_overrides__outline_secondary_override__background_blur",
  "outline-tertiary": "sw_button_overrides__outline_tertiary_override__background_blur",
  "outline-white": "sw_button_overrides__outline_white_override__background_blur",
  "outline-dark": "sw_button_overrides__outline_dark_override__background_blur",
};

function overrideOn(vars: Record<string, string>, name: string) {
  if (name.startsWith("gradient-")) return flag(vars, `enable_gradient_${name.slice("gradient-".length)}_override`);
  if (name.startsWith("outline-")) return flag(vars, `enable_outline_${name.slice("outline-".length)}_override`);
  if (name === "primary" || name === "secondary" || name === "tertiary") return flag(vars, `enable_${name}_button_color_override`);
  return flag(vars, `enable_${name}_button_override`);
}

export function buttonStyleVars(vars: Record<string, string>) {
  const look = buttonPaints(vars);
  const style: Record<string, string> = {
    "--sw-btn-font-size": unit(token(vars, "button_font_size", "14")),
    "--sw-btn-case": flag(vars, "button_uppercase") ? "uppercase" : "none",
    "--sw-btn-focus": flag(vars, "show_button_focus_border") ? "0 0 0 2px var(--primary, #005287)" : "none",
  };
  if (flag(vars, "enable_simple_link_override")) style["--sw-link-font"] = token(vars, "sw_button_overrides__simple_link_override__font", "inherit");
  for (const [name, key] of BUTTONS) {
    const paint = look[key];
    style[`--sw-btn-${name}-bg`] = paint.rest.background;
    style[`--sw-btn-${name}-color`] = paint.rest.color;
    style[`--sw-btn-${name}-border`] = paint.rest.borderColor;
    style[`--sw-btn-${name}-hover-bg`] = paint.hover.background;
    style[`--sw-btn-${name}-hover-color`] = paint.hover.color;
    style[`--sw-btn-${name}-hover-border`] = paint.hover.borderColor;
    const blur = overrideOn(vars, name) ? unit(token(vars, BLUR[name], "0")) : "0px";
    style[`--sw-btn-${name}-blur`] = blur || "0px";
  }
  return style;
}

const TYPE_SIZES: Array<[string, string]> = [
  ["h1", "h1"],
  ["h2", "h2"],
  ["h3", "h3"],
  ["h4", "h4"],
  ["h5", "h5"],
  ["h6", "h6"],
  ["l", "display4"],
  ["xl", "display3"],
  ["xxl", "display2"],
  ["xxxl", "display1"],
];

function pixels(value: string) {
  const number = Number.parseFloat(value);
  return Number.isFinite(number) ? number : 0;
}

function responsiveSize(min: string, max: string, baseRaw: string) {
  const base = pixels(baseRaw) || 16;
  const minPx = pixels(min);
  const maxPx = pixels(max);
  if (!minPx || !maxPx) return "";
  const minRem = minPx / base;
  const maxRem = maxPx / base;
  const vw = (100 * (maxPx - minPx)) / (1140 - 768);
  const rems = ((768 * maxPx - 1140 * minPx) / (768 - 1140)) / base;
  return `clamp(${Number(minRem.toFixed(4))}rem, ${Number(vw.toFixed(4))}vw + ${Number(rems.toFixed(4))}rem, ${Number(maxRem.toFixed(4))}rem)`;
}

export function typeStyleVars(vars: Record<string, string>) {
  const style: Record<string, string> = {};
  const base = token(vars, "base_font_size", "16px");
  for (const [name, prefix] of TYPE_SIZES) {
    const size = token(vars, `${prefix}_font_size`);
    const clamped = flag(vars, `${prefix}_responsive_typography`)
      ? responsiveSize(token(vars, `${prefix}_minimum_font_size`), token(vars, `${prefix}_maximum_font_size`), base)
      : "";
    if (clamped || size) style[`--sw-type-${name}-size`] = clamped || size;
  }
  const paragraph = flag(vars, "base_font_responsive_typography")
    ? responsiveSize(token(vars, "base_font_minimum_font_size"), token(vars, "base_font_maximum_font_size"), base)
    : base;
  if (paragraph) style["--sw-type-p-size"] = paragraph;
  return style;
}
