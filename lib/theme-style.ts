export type ThemeOption = { value: string; label: string };
export type ThemeField = { id: string; label: string; type: string; default?: string; help?: string; suffix?: string; options?: ThemeOption[] };
export type ThemeGroup = { name: string; fields: ThemeField[] };

export function themeValue(field: ThemeField, stored: Record<string, string>) {
  const raw = stored[field.id];
  const value = raw === undefined || raw === "" ? field.default || "" : raw;
  if (!value) return "";
  if (field.type === "color" && /^#[0-9a-fA-F]{3}$/.test(value)) {
    return `#${value[1]}${value[1]}${value[2]}${value[2]}${value[3]}${value[3]}`;
  }
  if (field.type === "number" && field.suffix && !/[a-z%]/i.test(value)) return `${value}${field.suffix}`;
  return value;
}

export function formFieldVars(token: (id: string, fallback: string) => string) {
  return {
    "--buttons-inputs-height": token("buttons_inputs__height", "50px"),
    "--buttons-inputs-button-l-r-padding": token("buttons_inputs__button_l_r_padding", "25px"),
    "--forms-fields-text-font": token("forms__fields__text__font", "inherit"),
    "--forms-fields-text-font-size": token("forms__fields__text__font_size", "14px"),
    "--forms-fields-text-color": token("forms__fields__text__color", "#30343b"),
    "--forms-fields-text-focus-color": token("forms__fields__text__focus_color", "#30343b"),
    "--forms-fields-background-color": token("forms__fields__background__color", "#f2f2f2"),
    "--forms-fields-border-focus-color": token("forms__fields__border__focus_color", "#0c63ff"),
    "--border": token("border", "1px solid #C0D0DE"),
    "--radius": token("radius", "4px"),
  };
}

export function styleFromFields(fields: ThemeField[], stored: Record<string, string>) {
  const style: Record<string, string> = {};
  for (const field of fields) {
    const value = themeValue(field, stored);
    if (value) style[`--${field.id.replace(/__/g, "-")}`] = value;
  }
  return style;
}

export function storedFromForm(form: HTMLFormElement, fields: ThemeField[], fontKeys: string[] = []) {
  const data = new FormData(form);
  const stored: Record<string, string> = {};
  for (const field of fields) {
    stored[field.id] = field.type === "boolean" ? (data.get(field.id) === "1" ? "true" : "false") : String(data.get(field.id) ?? "");
  }
  for (const key of fontKeys) {
    if (/^font_load__[a-z0-9-]+$/.test(key)) stored[key] = data.get(key) === "1" ? "true" : "false";
  }
  return stored;
}
