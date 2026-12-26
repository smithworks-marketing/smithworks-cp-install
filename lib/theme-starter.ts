const REPLACEMENTS: Record<string, readonly [string, string]> = {
  link_visited_color: ["#0072b2", "#0a3d66"],
  gradient_one: ["linear-gradient(to bottom, #0072b2, #000000)", "linear-gradient(to bottom, #005287, #000000)"],
  gradient_two: ["linear-gradient(to right, #0072b2, #000000)", "linear-gradient(to left, #c93520, #000000)"],
  dark: ["#071229", "#333333"],
  light: ["#f8f9fa", "#ededed"],
  danger: ["#DC3545", "#e06666"],
  warning: ["#ffc107", "#ffd966"],
  info: ["#17a2b8", "#7ccbf8"],
  success: ["#28a745", "#0072b2"],
  h1_font_weight: ["400", "700"],
  h2_font_weight: ["500", "700"],
  h2_letter_spacing: ["-0.001", "-0.01"],
  h3_font_size: ["28", "32"],
  h3_font_weight: ["500", "700"],
  h3_maximum_font_size: ["28", "32"],
  h4_font_size: ["20", "24"],
  h4_font_weight: ["500", "700"],
  h5_font_size: ["16", "20"],
  h5_font_weight: ["500", "700"],
  h5_letter_spacing: ["-0.016", "-0.01"],
  h6_font_size: ["14", "16"],
  h6_font_weight: ["500", "700"],
  h6_letter_spacing: ["-0.014", "-0.01"],
  display1_font: ["sans-serif", "Roboto, sans-serif"],
  display1_font_size: ["90", "72"],
  display1_font_weight: ["500", "700"],
  display1_line_height: ["1", "1.2"],
  display1_letter_spacing: ["-0.018", "-0.01"],
  display1_maximum_font_size: ["90", "72"],
  display2_font: ["sans-serif", "Roboto, sans-serif"],
  display2_font_size: ["80", "60"],
  display2_font_weight: ["500", "700"],
  display2_line_height: ["1.1", "1.2"],
  display2_maximum_font_size: ["80", "60"],
  lead_paragraph_font: ["Atkinson Hyperlegible", "Roboto, sans-serif"],
  small_font: ["Poppins", "Roboto, sans-serif"],
  small_line_height: ["1.2", "1.35"],
  button_font: ["sans-serif", "Roboto, sans-serif"],
  button_font_weight: ["300", "700"],
  button_border_radius: ["8", "4"],
  forms__labels__text__font: ["sans-serif", "Roboto, sans-serif"],
  forms__labels__text__color: ["#000", "#182120"],
  forms__fields__text__font: ["Poppins", "Roboto, sans-serif"],
  radius: ["8", "4"],
  large: ["1800", "1440"],
  link_color_dark_bg: ["#7dd3fc", "#a6cee4"],
  link_hover_color_dark_bg: ["#bae6fd", "#cce3f0"],
  link_visited_color_dark_bg: ["#7dd3fc", "#a6cee4"],
  link_text_decoration: ["underline", "none"],
  show_button_focus_border: ["true", "false"],
};

function expandHex(value: string) {
  const hex = value.trim().toLowerCase();
  if (/^#[0-9a-f]{3}$/.test(hex)) return `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`;
  return hex;
}

function stillOld(stored: string, previous: string) {
  if (stored === previous) return true;
  if (stored.toLowerCase() === `${previous.toLowerCase()}px`) return true;
  if (previous.startsWith("#") && stored.trim().startsWith("#")) return expandHex(stored) === expandHex(previous);
  return false;
}

export function alignStoredStarter(stored: Record<string, string>) {
  let changed = false;
  const next = { ...stored };
  for (const [id, [previous, updated]] of Object.entries(REPLACEMENTS)) {
    const value = next[id];
    if (value === undefined || !stillOld(value, previous)) continue;
    next[id] = updated;
    changed = true;
  }
  return changed ? next : stored;
}
