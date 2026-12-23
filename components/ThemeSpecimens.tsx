"use client";

import { token, unit } from "@/lib/theme-paints";

function fontName(value: string) {
  return value.split(",")[0]?.replaceAll("\"", "").trim() || value;
}

function stopClick(event: { preventDefault: () => void }) {
  event.preventDefault();
}

function Pair({ label, className, children }: { label: string; className: string; children?: string }) {
  return (
    <div className="button-pair">
      <div><span>Default</span><a className={className} href="#theme" onClick={stopClick}>{children || label}</a></div>
      <div><span>Hover</span><a className={`${className} is-hover`} href="#theme" onClick={stopClick}>{children || label}</a></div>
    </div>
  );
}

function Chevron() {
  return (
    <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
      <path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

function SampleCopy() {
  return (
    <>
      <p>Standard paragraph with an <a href="#theme" onClick={(event) => event.preventDefault()}>in-page link</a>, <strong>strong</strong>, <em>emphasis</em>, <s>strikethrough</s>, and <u>underline</u>.</p>
      <div className="list-pair">
        <div>
          <h4>Ordered list</h4>
          <ol>
            <li>First item</li>
            <li><a href="#theme" onClick={(event) => event.preventDefault()}>Linked item</a></li>
            <li>Nested<ol><li>Nested A</li><li>Nested B</li></ol></li>
          </ol>
        </div>
        <div>
          <h4>Unordered list</h4>
          <ul>
            <li>First item</li>
            <li><a href="#theme" onClick={(event) => event.preventDefault()}>Linked item</a></li>
            <li>Nested<ul><li>Nested one</li><li>Nested two</li></ul></li>
          </ul>
        </div>
      </div>
    </>
  );
}

export function FontMap({ vars }: { vars: Record<string, string> }) {
  const cards = [
    ["Heading", "h1_font", "H1 Font (headings)"],
    ["Body", "primary_font", "Primary Font (body)"],
    ["Button", "button_font", "Button Font"],
  ] as const;
  return (
    <div className="font-map">
      {cards.map(([label, id, field]) => {
        const family = token(vars, id);
        return (
          <article key={id}>
            <p>{label}</p>
            <strong style={{ fontFamily: family }}>{fontName(family)}</strong>
            <p>Theme: {field}</p>
          </article>
        );
      })}
    </div>
  );
}

export function GeneralStyles() {
  return (
    <div className="style-pair">
      <article className="style-panel">
        <h3>Light background</h3>
        <SampleCopy />
        <blockquote>Blockquote in a light section.</blockquote>
        <p className="rule-label">Horizontal rule</p>
        <hr />
        <code>{"/* sample code */"}</code>
      </article>
      <article className="style-panel is-dark">
        <h3>Dark background</h3>
        <SampleCopy />
        <blockquote>Blockquote in a dark section.</blockquote>
        <p className="rule-label">Horizontal rule</p>
        <hr />
        <code>{"/* sample code */"}</code>
      </article>
    </div>
  );
}

export function SampleImage() {
  return (
    <figure className="sample-image">
      <svg viewBox="0 0 960 420" role="img" aria-label="Sample image">
        <defs>
          <linearGradient id="theme-sample-sky" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--dark, #333333)" />
            <stop offset="0.55" stopColor="#005287" />
            <stop offset="1" stopColor="#7ccbf8" />
          </linearGradient>
        </defs>
        <rect width="960" height="420" fill="url(#theme-sample-sky)" />
        <rect x="70" y="70" width="250" height="160" rx="8" fill="#ffffff" opacity="0.14" />
        <rect x="90" y="92" width="150" height="10" rx="5" fill="#ffffff" opacity="0.8" />
        <rect x="90" y="116" width="210" height="8" rx="4" fill="#ffffff" opacity="0.45" />
        <rect x="90" y="136" width="180" height="8" rx="4" fill="#ffffff" opacity="0.45" />
        <rect x="90" y="168" width="120" height="36" rx="6" fill="var(--primary, #005287)" />
        <rect x="390" y="86" width="470" height="250" rx="10" fill="#0d1b2a" opacity="0.72" />
        <rect x="414" y="112" width="120" height="72" rx="6" fill="var(--primary, #005287)" />
        <rect x="550" y="112" width="120" height="72" rx="6" fill="var(--secondary, #c93520)" />
        <rect x="686" y="112" width="140" height="72" rx="6" fill="var(--tertiary, #cccccc)" />
        <rect x="414" y="204" width="412" height="12" rx="6" fill="#ffffff" opacity="0.7" />
        <rect x="414" y="230" width="300" height="12" rx="6" fill="#ffffff" opacity="0.4" />
        <rect x="414" y="254" width="250" height="12" rx="6" fill="#ffffff" opacity="0.4" />
      </svg>
      <figcaption>Sample image using the theme border radius.</figcaption>
    </figure>
  );
}

const BUTTONS = [
  ["Primary", "btn btn-primary"],
  ["Secondary", "btn btn-secondary"],
  ["Tertiary", "btn btn-tertiary"],
  ["Gradient one", "btn btn-gradient-one"],
  ["Gradient two", "btn btn-gradient-two"],
] as const;

const OVERRIDES = [
  ["Outline primary", "btn btn-outline-primary"],
  ["Outline secondary", "btn btn-outline-secondary"],
  ["Outline tertiary", "btn btn-outline-tertiary"],
  ["White", "btn btn-white"],
  ["Light", "btn btn-light"],
  ["Black", "btn btn-black"],
  ["Dark", "btn btn-dark"],
  ["Outline white", "btn btn-outline-white"],
  ["Outline dark", "btn btn-outline-dark"],
] as const;

export function ButtonStudio({ onOverrides }: { onOverrides: () => void }) {
  const panel = (dark: boolean) => (
    <article className={dark ? "button-panel is-dark" : "button-panel"}>
      <h3>{dark ? "Dark background" : "Light background"}</h3>
      <h4>Buttons & Inputs</h4>
      {BUTTONS.map(([label, className]) => <Pair key={label} label={label} className={className} />)}
      <div data-theme-group="button-overrides" onClick={(event) => { event.stopPropagation(); onOverrides(); }}>
        <h4>SW Button Overrides</h4>
        <div className="button-pair">
          <div><span>Default</span><a className="simple-link" href="#theme" onClick={stopClick}>Simple link</a></div>
          <div><span>Hover</span><a className="simple-link is-link-hover" href="#theme" onClick={stopClick}>Simple link</a></div>
        </div>
        {OVERRIDES.map(([label, className]) => <Pair key={label} label={label} className={className} />)}
      </div>
      <h4>Sizes</h4>
      <div className="size-row">
        <a className="btn btn-primary btn-sm" href="#theme" onClick={stopClick}>Small</a>
        <a className="btn btn-primary" href="#theme" onClick={stopClick}>Medium</a>
        <a className="btn btn-primary btn-lg" href="#theme" onClick={stopClick}>Large</a>
      </div>
      <h4>Text and icons</h4>
      <div className="size-row">
        <a href="#theme" onClick={stopClick}>Text button</a>
        <span className="sw-plain">Plain text</span>
        <a className="btn btn-primary" href="#theme" onClick={stopClick}><Chevron /> Primary</a>
        <a className="btn btn-primary" href="#theme" onClick={stopClick}>Primary <Chevron /></a>
      </div>
    </article>
  );
  return <div className="style-pair">{panel(false)}{panel(true)}</div>;
}

export function SampleTables() {
  const light = [
    ["Sample row link", "Active", "Mar 24, 2026"],
    ["Another row", "Draft", "Mar 23, 2026"],
    ["Row with a longer title", "Scheduled", "Mar 22, 2026"],
    ["Plain title", "Archived", "Mar 21, 2026"],
    ["Short link", "Review", "Mar 20, 2026"],
  ];
  const dark = [
    ["Sample link", "OK"],
    ["Second row", "OK"],
    ["Third row with a linked title", "OK"],
    ["Fourth row, plain text", "Pending"],
    ["Fifth row", "OK"],
  ];
  return (
    <div className="table-stack">
      <h3>Light background</h3>
      <table className="specimen-table">
        <thead><tr><th>Title</th><th>Status</th><th>Updated</th></tr></thead>
        <tbody>
          {light.map(([title, status, date]) => (
            <tr key={title}><td>{title.includes("link") || title.includes("longer") || title === "Short link" ? <a href="#theme" onClick={(event) => event.preventDefault()}>{title}</a> : title}</td><td>{status}</td><td>{date}</td></tr>
          ))}
        </tbody>
      </table>
      <h3>Dark background</h3>
      <table className="specimen-table is-dark">
        <thead><tr><th>Title</th><th>Status</th></tr></thead>
        <tbody>
          {dark.map(([title, status]) => (
            <tr key={title}><td>{title.includes("link") || title.includes("linked") || title === "Fifth row" ? <a href="#theme" onClick={(event) => event.preventDefault()}>{title}</a> : title}</td><td>{status}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function SamplePagination() {
  return (
    <div className="pager-stack">
      <nav className="pager" aria-label="Light pagination">
        <a className="is-current" href="#theme" onClick={(event) => event.preventDefault()}>1</a>
        <a href="#theme" onClick={(event) => event.preventDefault()}>2</a>
        <a href="#theme" onClick={(event) => event.preventDefault()}>3</a>
        <a href="#theme" onClick={(event) => event.preventDefault()}>Next</a>
      </nav>
      <nav className="pager is-dark" aria-label="Dark pagination">
        <a href="#theme" onClick={(event) => event.preventDefault()}>Prev</a>
        <a className="is-current" href="#theme" onClick={(event) => event.preventDefault()}>2</a>
        <a href="#theme" onClick={(event) => event.preventDefault()}>3</a>
      </nav>
    </div>
  );
}

export function SpacerBars({ vars }: { vars: Record<string, string> }) {
  const rows = [
    ["sw_padding_half", "Padding half"],
    ["sw_padding_full", "Padding full"],
    ["sw_spacer_25", "25"],
    ["sw_spacer_50", "50"],
    ["sw_spacer_75", "75"],
    ["sw_spacer_100", "100"],
  ];
  return (
    <div className="spacer-bars">
      {rows.map(([id, label]) => {
        const value = unit(token(vars, id, "0"));
        return (
          <p key={id}>
            <i style={{ width: value }} />
            <span>{label} · {value}</span>
          </p>
        );
      })}
    </div>
  );
}
