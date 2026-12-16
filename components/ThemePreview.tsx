"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { keepPreviewHere } from "@/components/preview-links";
import type { BrandAssets } from "@/lib/theme-brand";
import { themeGroupId, themeGroupLabel } from "@/components/ThemeFields";
import { PublicFormFields, themeFormFields } from "@/components/PublicForm";
import { ButtonStudio, FontMap, GeneralStyles, SampleImage, SamplePagination, SampleTables, SpacerBars } from "@/components/ThemeSpecimens";
import type { ThemeGroup } from "@/lib/theme-style";

const TYPE_ROWS = [
  ["Display 1", "display1_font", "display1_font_size", "sw-display-xxxl"],
  ["Display 2", "display2_font", "display2_font_size", "sw-display-xxl"],
  ["Display 3", "display3_font", "display3_font_size", "sw-display-xl"],
  ["Display 4", "display4_font", "display4_font_size", "sw-display-l"],
  ["H1", "h1_font", "h1_font_size", "sw-display-h1"],
  ["H2", "h2_font", "h2_font_size", "sw-display-h2"],
  ["H3", "h3_font", "h3_font_size", "sw-display-h3"],
  ["H4", "h4_font", "h4_font_size", "sw-display-h4"],
  ["H5", "h5_font", "h5_font_size", "sw-display-h5"],
  ["H6", "h6_font", "h6_font_size", "sw-display-h6"],
  ["Body", "primary_font", "base_font_size", "sw-display-p"],
  ["Blockquote", "blockquote_font", "blockquote_font_size", ""],
  ["Lead", "lead_paragraph_font", "lead_paragraph_font_size", "sw-content-large"],
  ["Small", "small_font", "small_font_size", "sw-content-small"],
] as const;

function cssValue(vars: Record<string, string>, id: string) {
  return vars[`--${id}`] || "";
}

function ThemeForm() {
  const [sent, setSent] = useState(false);
  return (
    <form className="sw-form" onSubmit={(event) => { event.preventDefault(); setSent(true); }}>
      {sent ? <p>Preview only. Nothing was sent.</p> : null}
      <PublicFormFields fields={themeFormFields} idPrefix="theme-form" />
      <button className="btn btn-primary" type="submit">Send</button>
    </form>
  );
}

function Section({ id, title, selected, onSelect, children }: { id: string; title: string; selected: string; onSelect: (id: string) => void; children: ReactNode }) {
  return (
    <section data-theme-group={id} className={selected === id ? "theme-section is-editing" : "theme-section"} onClick={() => onSelect(id)}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

function Mark({ src, label, empty, dark = false, marked = false }: { src: string; label: string; empty: string; dark?: boolean; marked?: boolean }) {
  return (
    <figure className={dark ? "brand-tile is-dark" : "brand-tile"}>
      {src ? <img src={src} alt="" /> : <span className="brand-empty">{empty}</span>}
      <figcaption>{label}{marked ? " · Favicon" : ""}</figcaption>
    </figure>
  );
}

function ThemeBoard({ groups, vars, brand, selected, onSelect }: { groups: ThemeGroup[]; vars: Record<string, string>; brand: BrandAssets; selected: string; onSelect: (id: string) => void }) {
  const present = new Set(groups.map((group) => themeGroupId(group.name)));
  const colors = groups.find((group) => themeGroupId(group.name) === "colors");
  const largest = Math.max(
    Number.parseFloat(cssValue(vars, "default")) || 0,
    Number.parseFloat(cssValue(vars, "large")) || 0,
    Number.parseFloat(cssValue(vars, "small")) || 0,
    1,
  );
  return (
    <div className="theme-board">
      {present.has("brand") ? (
        <Section id="brand" title="Brand Kit" selected={selected} onSelect={onSelect}>
          <div className="brand-row">
            <Mark src={brand.light} label="Light background" empty="No logo set" />
            <Mark src={brand.dark} label="Dark background" empty="No logo set" dark />
            <Mark src={brand.one} label="Icon" empty="No icon set" marked={brand.faviconIcon !== "two"} />
            <Mark src={brand.two} label="Second icon" empty="No icon set" marked={brand.faviconIcon === "two"} />
          </div>
        </Section>
      ) : null}
      {colors ? (
        <Section id="colors" title="Colors" selected={selected} onSelect={onSelect}>
          <p className="theme-note">These colors are the theme palette and the font colors in the rich text editor.</p>
          <div className="swatches">
            {colors.fields.map((field) => {
              const value = cssValue(vars, field.id.replace(/__/g, "-"));
              return (
                <div className="swatch" key={field.id}>
                  <i style={field.type === "color" ? { background: value } : { backgroundImage: value }} />
                  <strong>{field.label}</strong>
                  <span>{value}</span>
                </div>
              );
            })}
            <div className="swatch"><i style={{ background: "#ffffff" }} /><strong>White</strong><span>#ffffff</span></div>
            <div className="swatch"><i style={{ background: "#000000" }} /><strong>Black</strong><span>#000000</span></div>
          </div>
        </Section>
      ) : null}
      {present.has("typography") ? (
        <Section id="typography" title="Typography" selected={selected} onSelect={onSelect}>
          <FontMap vars={vars} />
          <table className="theme-type">
            <thead>
              <tr><th>Style</th><th>Sample</th><th>Size</th></tr>
            </thead>
            <tbody>
              {TYPE_ROWS.map(([label, font, size, sampleClass]) => {
                const fontSize = cssValue(vars, size);
                if (!cssValue(vars, font) && !fontSize) return null;
                return (
                  <tr key={label}>
                    <td>{label}</td>
                    <td>{sampleClass ? <span className={sampleClass}>{label}</span> : <blockquote>{label}</blockquote>}</td>
                    <td>{fontSize.replace("px", "")}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <h3 className="specimen-heading">General styles</h3>
          <GeneralStyles />
        </Section>
      ) : null}
      {present.has("misc") ? (
        <Section id="misc" title="Images" selected={selected} onSelect={onSelect}>
          <SampleImage />
          <article className="theme-card">
            <h3>Card</h3>
            <p>Background and radius come from the theme.</p>
          </article>
        </Section>
      ) : null}
      {present.has("buttons") ? (
        <Section id="buttons" title="Buttons" selected={selected} onSelect={onSelect}>
          <ButtonStudio onOverrides={() => onSelect("button-overrides")} />
        </Section>
      ) : null}
      {present.has("colors") ? (
        <section className="theme-section" onClick={() => onSelect("colors")}>
          <h2>Tables</h2>
          <SampleTables />
        </section>
      ) : null}
      {present.has("forms") ? (
        <Section id="forms" title="Forms" selected={selected} onSelect={onSelect}>
          <ThemeForm />
        </Section>
      ) : null}
      {present.has("containers") ? (
        <Section id="containers" title="Containers" selected={selected} onSelect={onSelect}>
          {(["default", "large", "small"] as const).map((id) => {
            const value = cssValue(vars, id);
            const width = `${Math.max(8, (Number.parseFloat(value) || 0) / largest * 100)}%`;
            return (
              <p className="container-line" key={id}>
                <span>{id[0].toUpperCase()}{id.slice(1)} {value}</span>
                <i style={{ width }} />
              </p>
            );
          })}
        </Section>
      ) : null}
      {present.has("colors") ? (
        <section className="theme-section" onClick={() => onSelect("colors")}>
          <h2>Pagination</h2>
          <SamplePagination />
        </section>
      ) : null}
      {present.has("padding") ? (
        <Section id="padding" title="Padding & Spacers" selected={selected} onSelect={onSelect}>
          <SpacerBars vars={vars} />
        </Section>
      ) : null}
      {present.has("theme-settings") ? (
        <Section id="theme-settings" title="SW Theme Settings" selected={selected} onSelect={onSelect}>
          <div className="link-pair">
            <p className="link-sample"><a href="#theme" onClick={(event) => event.preventDefault()}>Link on a light background</a></p>
            <p className="link-sample is-dark"><a href="#theme" onClick={(event) => event.preventDefault()}>Link on a dark background</a></p>
          </div>
        </Section>
      ) : null}
      {present.has("button-overrides") && !present.has("buttons") ? (
        <Section id="button-overrides" title={themeGroupLabel("SW Button Overrides")} selected={selected} onSelect={onSelect}>
          <ButtonStudio onOverrides={() => onSelect("button-overrides")} />
        </Section>
      ) : null}
    </div>
  );
}

export function ThemePreview({
  width,
  groups,
  vars,
  bootstrapCss = "",
  fontCss = "",
  themeCss = "",
  brand,
  selected,
  onSelect,
}: {
  width: number | string;
  groups: ThemeGroup[];
  vars: Record<string, string>;
  bootstrapCss?: string;
  fontCss?: string;
  themeCss?: string;
  brand: BrandAssets;
  selected: string;
  onSelect: (id: string) => void;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const root = useRef<Root | null>(null);
  const mount = useRef<HTMLElement | null>(null);
  const fontStyle = useRef<HTMLStyleElement | null>(null);
  const themeStyle = useRef<HTMLStyleElement | null>(null);
  const bootstrapRef = useRef(bootstrapCss);
  const fontRef = useRef(fontCss);
  const themeRef = useRef(themeCss);
  const varsRef = useRef(vars);
  bootstrapRef.current = bootstrapCss;
  const groupsRef = useRef(groups);
  const brandRef = useRef(brand);
  const selectedRef = useRef(selected);
  const selectRef = useRef(onSelect);
  const scrolled = useRef("");
  varsRef.current = vars;
  fontRef.current = fontCss;
  themeRef.current = themeCss;
  groupsRef.current = groups;
  brandRef.current = brand;
  selectedRef.current = selected;
  selectRef.current = onSelect;
  function paint() {
    const node = mount.current;
    if (!node || !root.current) return;
    for (const key of Array.from(node.style)) {
      if (key.startsWith("--")) node.style.removeProperty(key);
    }
    for (const [key, value] of Object.entries(varsRef.current)) node.style.setProperty(key, value);
    if (fontStyle.current) fontStyle.current.textContent = fontRef.current;
    if (themeStyle.current) themeStyle.current.textContent = themeRef.current;
    root.current.render(
      <ThemeBoard
        groups={groupsRef.current}
        vars={varsRef.current}
        brand={brandRef.current}
        selected={selectedRef.current}
        onSelect={(id) => selectRef.current(id)}
      />,
    );
    const chosen = selectedRef.current;
    if (chosen && chosen !== scrolled.current) {
      scrolled.current = chosen;
      requestAnimationFrame(() => node.querySelector(`[data-theme-group="${chosen}"]`)?.scrollIntoView({ block: "nearest" }));
    }
    if (!chosen) scrolled.current = "";
  }
  useEffect(() => {
    const iframe = frame.current;
    if (!iframe) return;
    const boot = () => {
      const doc = iframe.contentDocument;
      if (!doc?.body || root.current) return;
      const floor = doc.createElement("style");
      floor.textContent = bootstrapRef.current;
      doc.head.appendChild(floor);
      for (const node of document.querySelectorAll('link[rel="stylesheet"], style')) doc.head.appendChild(node.cloneNode(true));
      try {
        if (document.adoptedStyleSheets.length) doc.adoptedStyleSheets = [...document.adoptedStyleSheets];
      } catch {
        /* The preview still has the copied style tags. */
      }
      const theme = doc.createElement("style");
      theme.textContent = themeRef.current;
      doc.head.appendChild(theme);
      themeStyle.current = theme;
      const faces = doc.createElement("style");
      faces.textContent = fontRef.current;
      doc.head.appendChild(faces);
      fontStyle.current = faces;
      const extra = doc.createElement("style");
      extra.textContent = ".public-frame .theme-section { cursor: pointer; } .public-frame .theme-section.is-editing { outline: 2px solid #0072b2; outline-offset: -2px; }";
      doc.head.appendChild(extra);
      doc.body.style.margin = "0";
      keepPreviewHere(doc);
      const host = doc.createElement("div");
      host.className = "public-frame";
      doc.body.appendChild(host);
      mount.current = host;
      root.current = createRoot(host);
      paint();
    };
    iframe.addEventListener("load", boot);
    boot();
    return () => {
      iframe.removeEventListener("load", boot);
      root.current?.unmount();
      root.current = null;
      mount.current = null;
      fontStyle.current = null;
      themeStyle.current = null;
    };
  }, []);
  useEffect(() => { paint(); });
  return <iframe ref={frame} title="Theme preview" style={{ width }} />;
}
