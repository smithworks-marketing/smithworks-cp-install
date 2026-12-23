"use client";

import { useEffect, useRef, useState, type CSSProperties, type MouseEvent as ReactMouseEvent, type ReactNode } from "react";
import { EditorDialog } from "@/components/EditorDialog";
import { useSiteVariables } from "@/components/SiteVariables";
import { FileBrowser, filePreview, rememberedFolder, uploadLibraryImage, type LibraryFile, type LibraryFolder } from "@/components/FilePicker";
import { formatHtml } from "@/lib/format-html";
import { fontColor } from "@/lib/html";
import { SITE_VARIABLES, siteLogoImage } from "@/lib/site-variables";
import { MAX_UPLOAD_LABEL } from "@/lib/file-limit";
import { IMAGE_ACCEPT } from "@/lib/upload-kind";
import { imageDetailsAction } from "@/app/admin/actions";

export type Swatch = { id: string; label: string; value: string };

const MARKS = ["bold", "italic", "underline", "strikeThrough", "insertUnorderedList", "insertOrderedList", "superscript", "subscript"] as const;

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  );
}

function Tool({
  label,
  pressed,
  onClick,
  children,
}: {
  label: string;
  pressed?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button type="button" className="editor-tool" aria-label={label} title={label} aria-pressed={pressed || undefined} onClick={onClick}>
      {children}
    </button>
  );
}

const HANDLES = ["nw", "n", "ne", "e", "se", "s", "sw", "w"] as const;

function replaceFontTags(root: ParentNode) {
  root.querySelectorAll("font").forEach((node) => {
    const span = document.createElement("span");
    const color = fontColor(node.getAttribute("color") || "");
    while (node.firstChild) span.appendChild(node.firstChild);
    if (color) {
      span.style.color = color;
      node.replaceWith(span);
      return;
    }
    node.replaceWith(...span.childNodes);
  });
}

function clearInlineColor(root: ParentNode) {
  replaceFontTags(root);
  [...root.querySelectorAll<HTMLElement>("[style]")].forEach((node) => {
    node.style.removeProperty("color");
    if (!node.getAttribute("style")?.trim()) node.removeAttribute("style");
    if (node.tagName === "SPAN" && !node.attributes.length) node.replaceWith(...node.childNodes);
  });
}

function storedHtml(root: HTMLElement) {
  const clone = root.cloneNode(true) as HTMLElement;
  clone.querySelectorAll(".is-selected").forEach((node) => {
    node.classList.remove("is-selected");
    if (!node.getAttribute("class")?.trim()) node.removeAttribute("class");
  });
  return clone.innerHTML;
}

const NEW_TABLE = `<div class="table-responsive"><table class="table table-striped"><thead class="table-light"><tr><th scope="col">Header</th><th scope="col">Header</th></tr></thead><tbody><tr><td>Cell</td><td>Cell</td></tr></tbody></table></div>`;

function tableBox(table: HTMLTableElement) {
  const parent = table.parentElement;
  return parent?.classList.contains("table-responsive") ? parent : table;
}

function readTable(table: HTMLTableElement) {
  return {
    header: Boolean(table.tHead && table.tHead.rows.length),
    zebra: table.classList.contains("table-striped"),
    scroll: Boolean(table.parentElement?.classList.contains("table-responsive")),
  };
}

function headerCells(row: HTMLTableRowElement) {
  for (const cell of [...row.cells]) {
    if (cell.tagName === "TH") {
      cell.setAttribute("scope", "col");
      continue;
    }
    const th = document.createElement("th");
    th.innerHTML = cell.innerHTML;
    th.setAttribute("scope", "col");
    cell.replaceWith(th);
  }
}

function bodyCells(row: HTMLTableRowElement) {
  for (const cell of [...row.cells]) {
    if (cell.tagName === "TD") continue;
    const td = document.createElement("td");
    td.innerHTML = cell.innerHTML;
    cell.replaceWith(td);
  }
}

function setTableHeader(table: HTMLTableElement, on: boolean) {
  table.classList.add("table");
  if (on) {
    const head = table.tHead || table.createTHead();
    head.classList.add("table-light");
    if (head.rows.length) {
      for (const row of head.rows) headerCells(row);
      return;
    }
    const body = table.tBodies[0] || table.createTBody();
    const source = body.rows[0];
    if (source) {
      headerCells(source);
      head.appendChild(source);
      return;
    }
    const row = head.insertRow();
    for (let index = 0; index < 2; index += 1) {
      const th = document.createElement("th");
      th.scope = "col";
      th.textContent = "Header";
      row.appendChild(th);
    }
    return;
  }
  const head = table.tHead;
  if (!head) return;
  const body = table.tBodies[0] || table.createTBody();
  const anchor = body.rows[0] || null;
  for (const row of [...head.rows]) {
    bodyCells(row);
    body.insertBefore(row, anchor);
  }
  head.remove();
}

function setTableZebra(table: HTMLTableElement, on: boolean) {
  table.classList.add("table");
  table.classList.toggle("table-striped", on);
}

function setTableScroll(table: HTMLTableElement, on: boolean) {
  const parent = table.parentElement;
  const wrapped = parent?.classList.contains("table-responsive") ? parent : null;
  if (on) {
    if (wrapped) return;
    const wrap = document.createElement("div");
    wrap.className = "table-responsive";
    table.replaceWith(wrap);
    wrap.appendChild(table);
    return;
  }
  wrapped?.replaceWith(table);
}

function digits(value: string) {
  return value.replace(/\D/g, "").slice(0, 4);
}

function px(value: string) {
  const match = /^(\d+(?:\.\d+)?)px$/.exec(value.trim());
  return match ? String(Math.round(Number(match[1]))) : "";
}

const IMAGE_ALIGN = ["left", "center", "right", "wrap-left", "wrap-right"] as const;
type ImageAlign = "" | (typeof IMAGE_ALIGN)[number];

function safeClass(value: string) {
  return value.split(/\s+/).filter((token) => /^[A-Za-z][\w-]*$/.test(token) && token !== "is-selected" && !token.startsWith("sw-img-")).join(" ");
}

function alignClass(align: ImageAlign) {
  return align ? `sw-img-${align}` : "";
}

function readAlign(className: string): ImageAlign {
  const found = className.split(/\s+/).find((token) => token.startsWith("sw-img-"));
  const align = found?.replace("sw-img-", "") || "";
  return IMAGE_ALIGN.includes(align as (typeof IMAGE_ALIGN)[number]) ? align as ImageAlign : "";
}

function percentInput(value: string) {
  const clean = value.replace(/\D/g, "").slice(0, 2);
  if (clean && Number(clean) > 50) return "50";
  return clean;
}

function percentValue(value: string) {
  const number = Number(value);
  if (!number || number >= 50) return "";
  return String(number);
}

function TableSwitch({ id, label, help, checked, onChange }: { id: string; label: string; help: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <div className="switch-row">
      <span>
        <label htmlFor={id}>{label}</label>
        <span className="file-help is-up">
          <button type="button" className="file-help-button" aria-label={`${label} help`}>?</button>
          <span className="file-help-tip" role="tooltip">{help}</span>
        </span>
      </span>
      <input id={id} type="checkbox" role="switch" checked={checked} onChange={(event) => onChange(event.target.checked)} />
    </div>
  );
}

function UploadHelp() {
  return (
    <span className="file-help">
      <button type="button" className="file-help-button" aria-label="Image upload help">?</button>
      <span className="file-help-tip" role="tooltip">JPG, PNG, WebP, or SVG, up to {MAX_UPLOAD_LABEL}. A bigger file is not uploaded.</span>
    </span>
  );
}

export function RichTextEditor({
  name,
  defaultValue,
  files,
  folders,
  canDelete,
  swatches,
  defaultFontSize = 16,
  onChange,
  contentClass = "",
  themeVars,
  contentColor = "",
  editorDark = false,
  personalize = [],
}: {
  name: string;
  defaultValue: string;
  files: LibraryFile[];
  folders: LibraryFolder[];
  canDelete: boolean;
  swatches: Swatch[];
  defaultFontSize?: number;
  onChange?: (html: string) => void;
  contentClass?: string;
  themeVars?: Record<string, string>;
  contentColor?: string;
  editorDark?: boolean;
  personalize?: Array<{ id: string; label: string }>;
}) {
  const site = useSiteVariables();
  const editor = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const saved = useRef<Range | null>(null);
  const [html, setHtml] = useState(defaultValue);
  const [library, setLibrary] = useState(files);
  const [libraryFolders, setLibraryFolders] = useState(folders);
  const [panel, setPanel] = useState<"color" | "link" | "embed" | "">("");
  const [imageOpen, setImageOpen] = useState(false);
  const [imageView, setImageView] = useState<"edit" | "browse">("edit");
  const [sourceOpen, setSourceOpen] = useState(false);
  const [sourceText, setSourceText] = useState("");
  const sourceBaseline = useRef("");
  const imageBaseline = useRef<string | null>(null);
  const [alt, setAlt] = useState("");
  const [decorative, setDecorative] = useState(false);
  const [imageId, setImageId] = useState("");
  const [imageMissing, setImageMissing] = useState(false);
  const [imageError, setImageError] = useState("");
  const [imagePending, setImagePending] = useState(false);
  const [replacing, setReplacing] = useState(false);
  const editingImage = useRef<HTMLImageElement | null>(null);
  const selectedImage = useRef<HTMLImageElement | null>(null);
  const selectedTable = useRef<HTMLTableElement | null>(null);
  const [tableOn, setTableOn] = useState<{ header: boolean; zebra: boolean; scroll: boolean } | null>(null);
  const history = useRef<string[]>([]);
  const historyIndex = useRef(0);
  const applying = useRef(false);
  const dialogOpen = useRef(false);
  const [frame, setFrame] = useState<{ top: number; left: number; width: number; height: number } | null>(null);
  const [imageWidth, setImageWidth] = useState("");
  const [imageHeight, setImageHeight] = useState("");
  const [constrain, setConstrain] = useState(true);
  const [sizeEdited, setSizeEdited] = useState(false);
  const [imageClass, setImageClass] = useState("");
  const [marginLinked, setMarginLinked] = useState(true);
  const [marginAll, setMarginAll] = useState("");
  const [margin, setMargin] = useState({ top: "", right: "", bottom: "", left: "" });
  const [align, setAlign] = useState<ImageAlign>("");
  const [wrapMd, setWrapMd] = useState("");
  const [wrapXl, setWrapXl] = useState("");
  const ratioRef = useRef(1);
  const hadSize = useRef(false);
  const originalSize = useRef({ width: 0, height: 0 });
  dialogOpen.current = imageOpen || sourceOpen;
  const [address, setAddress] = useState("https://");
  const [active, setActive] = useState<Record<string, boolean>>({});
  function imageSnapshot() {
    return JSON.stringify({ alt, decorative, imageId, imageWidth, imageHeight, constrain, imageClass, margin, align, wrapMd, wrapXl });
  }
  const imageDirty = imageBaseline.current !== null && imageSnapshot() !== imageBaseline.current;
  useEffect(() => {
    if (!imageOpen) {
      imageBaseline.current = null;
      return;
    }
    if (imageBaseline.current === null) imageBaseline.current = imageSnapshot();
  }, [imageOpen, alt, decorative, imageId, imageWidth, imageHeight, constrain, imageClass, margin, align, wrapMd, wrapXl]);
  useEffect(() => {
    if (editor.current && editor.current.innerHTML === "") editor.current.innerHTML = defaultValue;
    if (editor.current && history.current.length === 0) {
      history.current = [storedHtml(editor.current)];
      historyIndex.current = 0;
    }
    document.execCommand("enableObjectResizing", false, "false");
  }, [defaultValue]);

  function measure() {
    const img = selectedImage.current;
    if (!img || !editor.current?.contains(img) || !root.current) {
      setFrame(null);
      return;
    }
    const box = img.getBoundingClientRect();
    const rootBox = root.current.getBoundingClientRect();
    setFrame({
      top: box.top - rootBox.top - root.current.clientTop,
      left: box.left - rootBox.left - root.current.clientLeft,
      width: box.width,
      height: box.height,
    });
  }

  function record() {
    if (applying.current || !editor.current) return;
    const next = storedHtml(editor.current);
    const index = historyIndex.current;
    if (history.current[index] === next) return;
    const stack = history.current.slice(0, index + 1);
    stack.push(next);
    if (stack.length > 80) stack.shift();
    history.current = stack;
    historyIndex.current = stack.length - 1;
  }

  function showHistory(nextIndex: number) {
    const next = history.current[nextIndex];
    if (next == null || !editor.current) return;
    applying.current = true;
    historyIndex.current = nextIndex;
    editor.current.innerHTML = next;
    selectedImage.current = null;
    selectedTable.current = null;
    setTableOn(null);
    setFrame(null);
    write(next);
    applying.current = false;
  }

  const editHistory = useRef({ undo: () => {}, redo: () => {} });
  editHistory.current = {
    undo: () => { if (historyIndex.current > 0) showHistory(historyIndex.current - 1); },
    redo: () => { if (historyIndex.current < history.current.length - 1) showHistory(historyIndex.current + 1); },
  };

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const meta = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();
      if (!meta || (key !== "z" && key !== "y") || dialogOpen.current) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select")) return;
      const surface = editor.current;
      if (!surface) return;
      const inside = surface.contains(target) || surface.contains(document.activeElement) || Boolean(surface.querySelector("img.is-selected"));
      if (!inside) return;
      event.preventDefault();
      if (key === "y" || event.shiftKey) editHistory.current.redo();
      else editHistory.current.undo();
    }
    function place() { if (selectedImage.current) measure(); }
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, []);

  useEffect(() => {
    function mark() {
      const node = window.getSelection()?.anchorNode;
      if (!node || !editor.current?.contains(node)) return;
      const next: Record<string, boolean> = {};
      for (const command of MARKS) {
        try { next[command] = document.queryCommandState(command); } catch { next[command] = false; }
      }
      setActive(next);
    }
    document.addEventListener("selectionchange", mark);
    return () => document.removeEventListener("selectionchange", mark);
  }, []);

  useEffect(() => {
    function close(event: globalThis.MouseEvent) {
      if (!root.current?.contains(event.target as Node)) setPanel("");
    }
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  function write(next: string) {
    setHtml(next);
    onChange?.(next);
  }

  function sync() {
    if (!editor.current) return;
    replaceFontTags(editor.current);
    write(storedHtml(editor.current));
    record();
  }

  function paintColor(color: string) {
    const surface = editor.current;
    if (!surface) return;
    surface.focus();
    restore();
    const selection = window.getSelection();
    if (!selection || !selection.rangeCount || selection.isCollapsed || !surface.contains(selection.anchorNode)) return;
    const range = selection.getRangeAt(0);
    let box: Node | null = range.commonAncestorContainer;
    if (box.nodeType === Node.TEXT_NODE) box = box.parentElement;
    while (box instanceof HTMLElement && surface.contains(box)) {
      const colored = box.tagName === "FONT" || (box.tagName === "SPAN" && Boolean(box.style.color));
      if (!colored) break;
      const whole = document.createRange();
      whole.selectNodeContents(box);
      const covers = range.compareBoundaryPoints(Range.START_TO_START, whole) <= 0 && range.compareBoundaryPoints(Range.END_TO_END, whole) >= 0;
      if (!covers) break;
      range.selectNode(box);
      box = box.parentElement;
    }
    const fragment = range.extractContents();
    clearInlineColor(fragment);
    if (color) {
      const walker = document.createTreeWalker(fragment, NodeFilter.SHOW_TEXT);
      const texts: Text[] = [];
      while (walker.nextNode()) {
        const text = walker.currentNode;
        if (text.textContent) texts.push(text as Text);
      }
      texts.forEach((text) => {
        const span = document.createElement("span");
        span.style.color = color;
        text.parentNode?.insertBefore(span, text);
        span.appendChild(text);
      });
    }
    const nodes = [...fragment.childNodes];
    if (!nodes.length) return;
    range.insertNode(fragment);
    const next = document.createRange();
    next.setStartBefore(nodes[0]);
    next.setEndAfter(nodes[nodes.length - 1]);
    selection.removeAllRanges();
    selection.addRange(next);
    saved.current = next.cloneRange();
    sync();
  }

  function remember() {
    const selection = window.getSelection();
    if (!selection || !selection.rangeCount || !editor.current?.contains(selection.anchorNode)) return;
    saved.current = selection.getRangeAt(0).cloneRange();
  }

  function restore() {
    const range = saved.current;
    const selection = window.getSelection();
    if (!range || !selection) return;
    selection.removeAllRanges();
    selection.addRange(range);
  }

  function hold(event: ReactMouseEvent) {
    remember();
    if ((event.target as HTMLElement).closest("button")) event.preventDefault();
  }

  function run(command: string, value?: string) {
    editor.current?.focus();
    restore();
    document.execCommand(command, false, value);
    sync();
  }

  function insert(markup: string) {
    editor.current?.focus();
    restore();
    document.execCommand("insertHTML", false, markup);
    sync();
  }

  function formatBlock(tag: string) {
    editor.current?.focus();
    restore();
    document.execCommand("formatBlock", false, `<${tag}>`);
    sync();
  }

  function toggle(next: typeof panel) {
    setPanel(panel === next ? "" : next);
  }

  function addLink() {
    const href = address.trim();
    if (!/^https?:\/\//.test(href) && !(href.startsWith("/") && !href.startsWith("//"))) return;
    run("createLink", href);
    setPanel("");
  }

  function addEmbed() {
    const src = address.trim();
    if (!src.startsWith("https://")) return;
    insert(`<iframe src="${src.replace(/"/g, "")}" title="Embed" width="100%" height="360"></iframe>`);
    setPanel("");
  }

  function marginAllowed(side: "top" | "right" | "bottom" | "left") {
    if (align === "wrap-left" && side === "left") return false;
    if (align === "wrap-right" && side === "right") return false;
    if (align === "left" && side === "right") return false;
    if (align === "right" && side === "left") return false;
    if (align === "center" && (side === "left" || side === "right")) return false;
    return true;
  }

  function imageStyle() {
    const parts: string[] = [];
    if ((sizeEdited || hadSize.current) && imageWidth) parts.push(`width: ${imageWidth}px`);
    if ((sizeEdited || hadSize.current) && imageHeight && !constrain) parts.push(`height: ${imageHeight}px`);
    if (align.startsWith("wrap")) {
      const md = percentValue(wrapMd);
      const xl = percentValue(wrapXl);
      if (md) parts.push(`--sw-img-md: ${md}%`);
      if (xl) parts.push(`--sw-img-xl: ${xl}%`);
      if ((sizeEdited || hadSize.current) && imageWidth) parts.push(`--sw-img-width: ${imageWidth}px`);
      if ((sizeEdited || hadSize.current) && imageHeight && !constrain) parts.push(`--sw-img-height: ${imageHeight}px`);
    }
    const sides = marginLinked ? { top: marginAll, right: marginAll, bottom: marginAll, left: marginAll } : margin;
    (["top", "right", "bottom", "left"] as const).forEach((side) => {
      if (marginAllowed(side) && sides[side] !== "") parts.push(`margin-${side}: ${sides[side]}px`);
    });
    return parts.join("; ");
  }

  function imageMarkup(id: string, altText: string) {
    const safeAlt = altText.replace(/"/g, "");
    const classes = [safeClass(imageClass), alignClass(align)].filter(Boolean).join(" ");
    const style = imageStyle();
    const md = percentValue(wrapMd) || "50";
    const sizes = align.startsWith("wrap") ? `(max-width: 767px) 100vw, ${md}vw` : "(max-width: 768px) 100vw, 1200px";
    return `<img src="/files/${id}?inline=1&amp;w=1600" srcset="/files/${id}?inline=1&amp;w=800 800w, /files/${id}?inline=1&amp;w=1600 1600w" sizes="${sizes}" alt="${safeAlt}"${classes ? ` class="${classes}"` : ""}${style ? ` style="${style}"` : ""}>`;
  }

  function addImage() {
    if (!imageId || (!decorative && !alt.trim())) return;
    const safeAlt = decorative ? "" : alt.replace(/"/g, "");
    const current = editingImage.current;
    if (replacing && current && editor.current?.contains(current)) {
      current.outerHTML = imageMarkup(imageId, safeAlt);
      const next = editor.current.querySelector(`img[src="/files/${imageId}?inline=1&w=1600"]`) as HTMLImageElement | null;
      if (next) {
        next.classList.add("is-selected");
        selectedImage.current = next;
        measure();
      }
      sync();
    } else {
      insert(imageMarkup(imageId, safeAlt));
    }
    setImageOpen(false);
    setReplacing(false);
    editingImage.current = null;
    setAlt("");
    setDecorative(false);
    setImageMissing(false);
  }

  function readImage(img: HTMLImageElement | null) {
    const width = img ? px(img.style.width) : "";
    const height = img ? px(img.style.height) : "";
    const naturalW = img?.naturalWidth || 0;
    const naturalH = img?.naturalHeight || 0;
    const ratio = width && height ? Number(width) / Number(height) : (naturalW && naturalH ? naturalW / naturalH : 1);
    hadSize.current = Boolean(width || height);
    setSizeEdited(false);
    setImageWidth(width);
    setImageHeight(height || (width ? String(Math.max(1, Math.round(Number(width) / ratio))) : ""));
    setConstrain(!height);
    ratioRef.current = ratio;
    setImageClass(img ? safeClass(img.className) : "");
    setAlign(img ? readAlign(img.className) : "");
    setWrapMd(img ? percentInput(img.style.getPropertyValue("--sw-img-md")) : "");
    setWrapXl(img ? percentInput(img.style.getPropertyValue("--sw-img-xl")) : "");
    const sides = {
      top: img ? px(img.style.marginTop) : "",
      right: img ? px(img.style.marginRight) : "",
      bottom: img ? px(img.style.marginBottom) : "",
      left: img ? px(img.style.marginLeft) : "",
    };
    const shorthand = img ? px(img.style.margin) : "";
    const linked = !img || Boolean(shorthand) || (sides.top === sides.right && sides.right === sides.bottom && sides.bottom === sides.left);
    setMarginLinked(linked);
    setMargin(shorthand ? { top: shorthand, right: shorthand, bottom: shorthand, left: shorthand } : sides);
    setMarginAll(shorthand || (linked ? sides.top : ""));
  }

  function openImage(img: HTMLImageElement | null) {
    editingImage.current = img;
    setReplacing(Boolean(img));
    const src = img?.getAttribute("src") || "";
    const key = decodeURIComponent(src.match(/\/files\/([^/?]+)/)?.[1] || "");
    const file = library.find((item) => item.id === key || item.name === key);
    setImageId(file?.id || (/^[0-9a-f-]{36}$/i.test(key) ? key : ""));
    const currentAlt = img?.getAttribute("alt") || "";
    setAlt(currentAlt);
    setDecorative(img ? currentAlt === "" : false);
    readImage(img);
    setImageMissing(false);
    setImageError("");
    setImageView("edit");
    setImageOpen(true);
    setPanel("");
  }

  function changeWidth(value: string) {
    const clean = digits(value);
    setImageWidth(clean);
    setSizeEdited(true);
    if (constrain && ratioRef.current && clean) setImageHeight(String(Math.max(1, Math.round(Number(clean) / ratioRef.current))));
  }

  function changeHeight(value: string) {
    const clean = digits(value);
    setImageHeight(clean);
    setSizeEdited(true);
    if (constrain && ratioRef.current && clean) setImageWidth(String(Math.max(1, Math.round(Number(clean) * ratioRef.current))));
  }

  useEffect(() => {
    if (!imageOpen || !imageId) return;
    let cancel = false;
    imageDetailsAction(imageId).then((result) => {
      if (cancel || "error" in result || !result.width || !result.height) return;
      originalSize.current = { width: result.width, height: result.height };
      if (!hadSize.current) ratioRef.current = result.width / result.height;
    });
    return () => { cancel = true; };
  }, [imageOpen, imageId]);

  function resetSize() {
    const img = editingImage.current;
    const width = originalSize.current.width || img?.naturalWidth || 0;
    const height = originalSize.current.height || img?.naturalHeight || 0;
    if (!width || !height) return;
    setImageWidth(String(width));
    setImageHeight(String(height));
    setConstrain(true);
    setSizeEdited(true);
    ratioRef.current = width / height;
  }

  function toggleConstrain() {
    setConstrain((current) => {
      const next = !current;
      if (next && imageWidth && ratioRef.current) setImageHeight(String(Math.max(1, Math.round(Number(imageWidth) / ratioRef.current))));
      return next;
    });
  }

  function markTable(table: HTMLTableElement) {
    editor.current?.querySelectorAll(".is-selected").forEach((node) => node.classList.remove("is-selected"));
    tableBox(table).classList.add("is-selected");
    selectedTable.current = table;
    setTableOn(readTable(table));
  }

  function applyTable(patch: Partial<{ header: boolean; zebra: boolean; scroll: boolean }>) {
    const table = selectedTable.current;
    if (!table || !editor.current?.contains(table)) return;
    const next = { ...readTable(table), ...patch };
    setTableHeader(table, next.header);
    setTableZebra(table, next.zebra);
    setTableScroll(table, next.scroll);
    markTable(table);
    sync();
  }

  function insertTable() {
    const before = new Set(editor.current?.querySelectorAll("table") ?? []);
    insert(NEW_TABLE);
    const added = [...(editor.current?.querySelectorAll("table") || [])].find((table) => !before.has(table));
    if (added) markTable(added);
  }

  function chooseEditorImage(event: ReactMouseEvent) {
    const target = event.target as HTMLElement;
    const img = target.closest("img");
    editor.current?.querySelectorAll(".is-selected").forEach((node) => node.classList.remove("is-selected"));
    if (img && editor.current?.contains(img)) {
      event.preventDefault();
      img.classList.add("is-selected");
      selectedImage.current = img;
      selectedTable.current = null;
      setTableOn(null);
      measure();
      return;
    }
    selectedImage.current = null;
    setFrame(null);
    const table = target.closest("table");
    if (table && editor.current?.contains(table)) {
      markTable(table);
      return;
    }
    selectedTable.current = null;
    setTableOn(null);
  }

  function startResize(event: ReactMouseEvent, dir: string) {
    event.preventDefault();
    event.stopPropagation();
    const img = selectedImage.current;
    if (!img) return;
    const target = img;
    const startX = event.clientX;
    const startY = event.clientY;
    const startW = target.getBoundingClientRect().width;
    const startH = target.getBoundingClientRect().height;
    const ratio = startW / startH || 1;
    const corner = dir.length === 2;
    function move(moveEvent: MouseEvent) {
      const dx = moveEvent.clientX - startX;
      const dy = moveEvent.clientY - startY;
      let width = startW;
      let height = startH;
      if (dir.includes("e")) width = startW + dx;
      if (dir.includes("w")) width = startW - dx;
      if (dir.includes("s")) height = startH + dy;
      if (dir.includes("n")) height = startH - dy;
      if (corner) {
        if (Math.abs(width - startW) >= Math.abs(height - startH)) height = width / ratio;
        else width = height * ratio;
      } else if (dir === "e" || dir === "w") height = startH;
      else width = startW;
      target.style.width = `${Math.max(20, Math.round(width))}px`;
      target.style.height = `${Math.max(20, Math.round(height))}px`;
      measure();
    }
    function stop() {
      document.removeEventListener("mousemove", move);
      document.removeEventListener("mouseup", stop);
      sync();
    }
    document.addEventListener("mousemove", move);
    document.addEventListener("mouseup", stop);
  }

  async function uploadForImage(list: FileList | null) {
    const file = list?.[0];
    if (!file) return;
    setImagePending(true);
    setImageError("");
    const result = await uploadLibraryImage(file, library, rememberedFolder(libraryFolders));
    setImagePending(false);
    if ("error" in result) {
      setImageError(result.error);
      return;
    }
    setLibrary(result.files);
    setImageId(result.id);
    setImageMissing(false);
  }

  function applySource() {
    const next = sourceText;
    if (editor.current) editor.current.innerHTML = next;
    write(editor.current ? storedHtml(editor.current) : next);
    record();
    setSourceOpen(false);
  }

  function setSize(size: string) {
    const text = saved.current?.toString() || "";
    if (!text) return;
    const safe = text.replace(/[&<>"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[character] || character);
    const pixels = Number(size.replace("px", ""));
    if (!size) insert(safe);
    else if (Number.isInteger(pixels) && pixels >= 8 && pixels <= 72) insert(`<span style="font-size: ${pixels}px">${safe}</span>`);
  }

  const imageReady = Boolean(imageId) && (decorative || Boolean(alt.trim()));

  return (
    <div className="editor" ref={root}>
      <div className="editor-bar" role="toolbar" aria-label="Formatting" onMouseDown={hold}>
        <div className="editor-group">
          <select className="editor-select editor-style" aria-label="Paragraph style" defaultValue="p" onChange={(event) => formatBlock(event.target.value)}>
            <option value="p">Paragraph</option>
            <option value="h1">Heading 1</option>
            <option value="h2">Heading 2</option>
            <option value="h3">Heading 3</option>
            <option value="h4">Heading 4</option>
            <option value="h5">Heading 5</option>
            <option value="h6">Heading 6</option>
            <option value="blockquote">Quote</option>
          </select>
          <select className="editor-select editor-size" aria-label="Font size" defaultValue="" onChange={(event) => setSize(event.target.value)}>
            <option value="">Default ({defaultFontSize})</option>
            {Array.from({ length: 65 }, (_, index) => index + 8).map((size) => <option key={size} value={`${size}px`}>{size}</option>)}
          </select>
        </div>
        <div className="editor-group">
          <Tool label="Bold" pressed={active.bold} onClick={() => run("bold")}><Icon><path d="M4.5 2.5h4.2a2.4 2.4 0 0 1 0 4.8H4.5zM4.5 7.3h5a2.6 2.6 0 0 1 0 5.2h-5z" /></Icon></Tool>
          <Tool label="Italic" pressed={active.italic} onClick={() => run("italic")}><Icon><path d="M10 2.5H6.5M9.5 13.5H6M9.2 2.5L6.8 13.5" /></Icon></Tool>
          <Tool label="Underline" pressed={active.underline} onClick={() => run("underline")}><Icon><path d="M4.5 2.5v5a3.5 3.5 0 0 0 7 0v-5M3.5 13.5h9" /></Icon></Tool>
          <Tool label="Strikethrough" pressed={active.strikeThrough} onClick={() => run("strikeThrough")}><Icon><path d="M3 8.5h10M6 8.5c0-2 1-3.5 2.8-3.5 1.4 0 2.2.8 2.2 1.8M10 8.5c0 2-1 3.5-2.8 3.5-1.5 0-2.4-.9-2.4-2" /></Icon></Tool>
        </div>
        <div className="editor-group editor-anchor">
          <Tool label="Text color" pressed={panel === "color"} onClick={() => toggle("color")}><Icon><path d="M5 12.5L8 3.5l3 9M6.2 9.5h3.6" /><path d="M3.5 14.5h9" strokeWidth="2" /></Icon></Tool>
          {panel === "color" ? (
            <div className="editor-pop swatch-grid" role="listbox" aria-label="Theme colors">
              <button type="button" className="is-auto" title="Auto" aria-label="Auto" onClick={() => { paintColor(""); setPanel(""); }}>Auto</button>
              {swatches.map((swatch) => (
                <button key={swatch.id} type="button" title={swatch.label} aria-label={swatch.label} style={{ background: swatch.value }} onClick={() => { paintColor(swatch.value); setPanel(""); }} />
              ))}
            </div>
          ) : null}
        </div>
        <div className="editor-group">
          <Tool label="Bulleted list" pressed={active.insertUnorderedList} onClick={() => run("insertUnorderedList")}><Icon><path d="M6 4h7M6 8h7M6 12h7" /><circle cx="3.2" cy="4" r="0.8" fill="currentColor" stroke="none" /><circle cx="3.2" cy="8" r="0.8" fill="currentColor" stroke="none" /><circle cx="3.2" cy="12" r="0.8" fill="currentColor" stroke="none" /></Icon></Tool>
          <Tool label="Numbered list" pressed={active.insertOrderedList} onClick={() => run("insertOrderedList")}><Icon><path d="M6 4h7M6 8h7M6 12h7M3 3.2v2.2M2.4 7.2h1.4L2.4 9h1.6M2.3 11.2h1.6l-1.5 1.6h1.7" /></Icon></Tool>
          <Tool label="Outdent" onClick={() => run("outdent")}><Icon><path d="M7 4h6M7 8h6M7 12h6M5 6L3 8l2 2" /></Icon></Tool>
          <Tool label="Indent" onClick={() => run("indent")}><Icon><path d="M7 4h6M7 8h6M7 12h6M3 6l2 2-2 2" /></Icon></Tool>
        </div>
        <div className="editor-group">
          <Tool label="Link" pressed={panel === "link"} onClick={() => { setAddress("https://"); toggle("link"); }}><Icon><path d="M6.6 9.4l-1.2 1.2a2.2 2.2 0 0 1-3.1-3.1l1.8-1.8a2.2 2.2 0 0 1 3.1 0" /><path d="M9.4 6.6l1.2-1.2a2.2 2.2 0 0 1 3.1 3.1l-1.8 1.8a2.2 2.2 0 0 1-3.1 0" /></Icon></Tool>
          <Tool label="Image" pressed={imageOpen} onClick={() => openImage(null)}><Icon><path d="M2.5 3.5h11v9h-11z" /><path d="M2.5 10.5l2.4-2.2 1.8 1.6 2.4-2.6 3.4 3.2" /><circle cx="6" cy="6.2" r="0.7" fill="currentColor" stroke="none" /></Icon></Tool>
        </div>
        <div className="editor-group">
          <Tool label="Embed" pressed={panel === "embed"} onClick={() => { setAddress("https://"); toggle("embed"); }}><Icon><path d="M2.5 4.5h11v7h-11zM6.8 6.8l2.6 1.5-2.6 1.5z" /></Icon></Tool>
          <Tool label="Table" pressed={Boolean(tableOn)} onClick={insertTable}><Icon><path d="M2.5 3.5h11v9h-11zM2.5 7.5h11M8 3.5v9" /></Icon></Tool>
          <Tool label="Horizontal line" onClick={() => run("insertHorizontalRule")}><Icon><path d="M2.5 8h11" /></Icon></Tool>
        </div>
        <div className="editor-group">
          <Tool label="Superscript" pressed={active.superscript} onClick={() => run("superscript")}><Icon><path d="M2.5 11.5l4-5-4-4M10 3.2h3.2L10.6 6H13" /></Icon></Tool>
          <Tool label="Subscript" pressed={active.subscript} onClick={() => run("subscript")}><Icon><path d="M2.5 11.5l4-5-4-4M10 10.2h3.2l-2.6 2.8H13" /></Icon></Tool>
          <Tool label="Code" onClick={() => insert("<code>code</code>")}><Icon><path d="M6 4.5L3 8l3 3.5M10 4.5L13 8l-3 3.5" /></Icon></Tool>
        </div>
        <div className="editor-group">
          <select className="editor-select editor-variable" aria-label="Insert variable" defaultValue="" onChange={(event) => {
            const choice = event.target.value;
            event.currentTarget.value = "";
            if (!choice) return;
            if (choice === "siteLogo") insert(siteLogoImage(site.siteLogo));
            else insert(`{${choice}}`);
          }}>
            <option value="">Variable</option>
            {SITE_VARIABLES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
          {personalize.length ? (
            <select className="editor-select editor-personalize" aria-label="Personalize" defaultValue="" onChange={(event) => {
              const choice = event.target.value;
              event.currentTarget.value = "";
              if (choice) insert(`{${choice}}`);
            }}>
              <option value="">Personalize</option>
              {personalize.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select>
          ) : null}
          <Tool label="Source code" pressed={sourceOpen} onClick={() => { const next = formatHtml(editor.current?.innerHTML || html); sourceBaseline.current = next; setSourceText(next); setSourceOpen(true); setPanel(""); }}><Icon><path d="M5 5.5L2.5 8 5 10.5M11 5.5L13.5 8 11 10.5M9 3.5l-2 9" /></Icon></Tool>
        </div>
      </div>
      {tableOn ? (
        <div className="editor-panel table-options" role="group" aria-label="Table">
          <TableSwitch id={`${name}-table-header`} label="Header" help="The first row is the header, with a light background." checked={tableOn.header} onChange={(checked) => applyTable({ header: checked })} />
          <TableSwitch id={`${name}-table-zebra`} label="Zebra rows" help="Every other row in the body has a light background." checked={tableOn.zebra} onChange={(checked) => applyTable({ zebra: checked })} />
          <TableSwitch id={`${name}-table-scroll`} label="Scroll on small screens" help="On a narrow screen the table scrolls sideways instead of squeezing the columns." checked={tableOn.scroll} onChange={(checked) => applyTable({ scroll: checked })} />
        </div>
      ) : null}
      {panel === "link" ? (
        <div className="editor-panel">
          <label htmlFor={`${name}-link`}>Link address</label>
          <input id={`${name}-link`} value={address} onChange={(event) => setAddress(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); addLink(); } }} />
          <button type="button" className="editor-insert" onClick={addLink}>Insert link</button>
        </div>
      ) : null}
      {panel === "embed" ? (
        <div className="editor-panel">
          <label htmlFor={`${name}-embed`}>Embed address</label>
          <input id={`${name}-embed`} value={address} onChange={(event) => setAddress(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); addEmbed(); } }} />
          <button type="button" className="editor-insert" onClick={addEmbed}>Insert embed</button>
        </div>
      ) : null}
      {imageOpen ? (
        <EditorDialog title={imageView === "browse" ? "Files" : "Image"} files={imageView === "browse"} dirty={imageDirty} onHold={() => setImageView("edit")} onClose={() => setImageOpen(false)} onEscape={() => { if (imageView === "browse") setImageView("edit"); else setImageOpen(false); }}>
          {imageView === "browse" ? (
            <FileBrowser
              files={library}
              folders={libraryFolders}
              value={imageId}
              canDelete={canDelete}
              onFiles={setLibrary}
              onFolders={setLibraryFolders}
              onChange={(id) => { setImageId(id); setImageMissing(false); setImageView("edit"); }}
            />
          ) : (
            <>
            <div className="image-edit">
              {imageId && !imageMissing ? (
                <img className="file-preview" src={filePreview(imageId)} alt="" onError={() => setImageMissing(true)} />
              ) : <span className="file-preview is-empty">No image selected</span>}
              <p className="file-name">{library.find((file) => file.id === imageId)?.name || "Choose an image from Files, or upload one."}</p>
              <p className="file-actions">
                <button type="button" className="dialog-secondary" onClick={() => setImageView("browse")}>File browser</button>
                <label className="dialog-upload">
                  {imagePending ? "Uploading" : "Upload Image"}
                  <input accept={IMAGE_ACCEPT} type="file" disabled={imagePending} onChange={(event) => uploadForImage(event.target.files)} />
                </label>
                <UploadHelp />
              </p>
              {imageError ? <p className="error">{imageError}</p> : null}
              <label htmlFor={`${name}-alt`}>Alt text</label>
              <input id={`${name}-alt`} value={alt} disabled={decorative} onChange={(event) => setAlt(event.target.value)} />
              <div className="image-metrics">
                <span>Size</span>
                <label>Width<input inputMode="numeric" aria-label="Width" value={imageWidth} onChange={(event) => changeWidth(event.target.value)} /></label>
                <button type="button" className="image-lock" aria-pressed={constrain} aria-label="Constrain proportions" onClick={toggleConstrain}>
                  <Icon>{constrain ? <path d="M6 7.2V5.2a2 2 0 0 1 4 0v2M4.5 7.2h7v5h-7z" /> : <path d="M6 7.2V5.2a2 2 0 0 1 3.8-.8M4.5 7.2h7v5h-7z" />}</Icon>
                </button>
                <label>Height<input inputMode="numeric" aria-label="Height" value={imageHeight} onChange={(event) => changeHeight(event.target.value)} /></label>
                <button type="button" className="dialog-secondary" onClick={resetSize}>Reset to original size</button>
              </div>
              <div className="image-align">
                <p className="image-align-label">
                  Alignment
                  <span className="file-help is-up">
                    <button type="button" className="file-help-button" aria-label="Image alignment help">?</button>
                    <span className="file-help-tip" role="tooltip">Left, center, and right keep the picture on that side. Wrap sits beside the words on a wide screen. On a phone the picture is full width.</span>
                  </span>
                </p>
                <div className="image-align-row">
                  {IMAGE_ALIGN.map((option) => (
                    <button key={option} type="button" className="image-align-button" aria-pressed={align === option} aria-label={option === "wrap-left" ? "Wrap left" : option === "wrap-right" ? "Wrap right" : `Align ${option}`} onClick={() => setAlign(align === option ? "" : option)}>
                      <Icon>
                        {option === "left" ? <><rect x="1.5" y="3" width="6" height="7" /><path d="M1.5 12.5h13" /></> : null}
                        {option === "center" ? <><rect x="5" y="3" width="6" height="7" /><path d="M1.5 12.5h13" /></> : null}
                        {option === "right" ? <><rect x="8.5" y="3" width="6" height="7" /><path d="M1.5 12.5h13" /></> : null}
                        {option === "wrap-left" ? <><rect x="1.5" y="2.5" width="6" height="7" /><path d="M9 4h5.5M9 6.5h5.5M1.5 12.5h13" /></> : null}
                        {option === "wrap-right" ? <><rect x="8.5" y="2.5" width="6" height="7" /><path d="M1.5 4H7M1.5 6.5H7M1.5 12.5h13" /></> : null}
                      </Icon>
                    </button>
                  ))}
                  {align.startsWith("wrap") ? (
                    <div className="image-wrap-widths">
                      <label>MD/LG<span className="image-percent"><input inputMode="numeric" aria-label="MD/LG max width" placeholder="50" value={wrapMd} onChange={(event) => setWrapMd(percentInput(event.target.value))} />%</span></label>
                      <label>XL<span className="image-percent"><input inputMode="numeric" aria-label="XL max width" placeholder="50" value={wrapXl} onChange={(event) => setWrapXl(percentInput(event.target.value))} />%</span></label>
                      <span className="file-help is-up image-wrap-help">
                        <button type="button" className="file-help-button" aria-label="Wrap width help">?</button>
                        <span className="file-help-tip" role="tooltip">How wide a wrapped picture can be. 50 is half the column. On a phone the picture is full width.</span>
                      </span>
                    </div>
                  ) : null}
                </div>
              </div>
              <div className="image-metrics">
                <p className="image-align-label">
                  Margin
                  <span className="file-help is-up">
                    <button type="button" className="file-help-button" aria-label="Image margin help">?</button>
                    <span className="file-help-tip" role="tooltip">Space around the picture, in pixels. One number sets every side. The link sets each side.</span>
                  </span>
                </p>
                {marginLinked ? (
                  <label>All sides<input inputMode="numeric" aria-label="Margin on every side" value={marginAll} onChange={(event) => { const clean = digits(event.target.value); setMarginAll(clean); setMargin({ top: clean, right: clean, bottom: clean, left: clean }); }} /></label>
                ) : (
                  <>
                    <label>Top<input inputMode="numeric" aria-label="Top margin" value={margin.top} onChange={(event) => setMargin({ ...margin, top: digits(event.target.value) })} /></label>
                    <label>Right<input inputMode="numeric" aria-label="Right margin" value={margin.right} onChange={(event) => setMargin({ ...margin, right: digits(event.target.value) })} /></label>
                    <label>Bottom<input inputMode="numeric" aria-label="Bottom margin" value={margin.bottom} onChange={(event) => setMargin({ ...margin, bottom: digits(event.target.value) })} /></label>
                    <label>Left<input inputMode="numeric" aria-label="Left margin" value={margin.left} onChange={(event) => setMargin({ ...margin, left: digits(event.target.value) })} /></label>
                  </>
                )}
                <button type="button" className="image-lock" aria-pressed={marginLinked} aria-label={marginLinked ? "Set each margin" : "Use the same margin on every side"} onClick={() => setMarginLinked((current) => {
                  if (current) return false;
                  const next = margin.top;
                  setMarginAll(next);
                  setMargin({ top: next, right: next, bottom: next, left: next });
                  return true;
                })}>
                  <Icon><path d="M6.2 8.5l-1.2 1.2a1.6 1.6 0 0 1-2.3-2.3l1.3-1.3a1.6 1.6 0 0 1 2.3 0" /><path d="M9.8 7.5l1.2-1.2a1.6 1.6 0 0 1 2.3 2.3l-1.3 1.3a1.6 1.6 0 0 1-2.3 0" /></Icon>
                </button>
              </div>
              <label htmlFor={`${name}-class`}>CSS Classes</label>
              <input id={`${name}-class`} value={imageClass} onChange={(event) => setImageClass(event.target.value)} />
              <p className="editor-check-row">
                <label className="editor-check"><input type="checkbox" checked={decorative} onChange={(event) => setDecorative(event.target.checked)} /> Decorative</label>
                <span className="file-help is-up">
                  <button type="button" className="file-help-button" aria-label="Decorative image help">?</button>
                  <span className="file-help-tip" role="tooltip">A decorative image is for looks only. Screen readers skip it, so it does not need alt text.</span>
                </span>
              </p>
              {imageId && !imageReady ? <p className="editor-note">Add alt text, or mark the image as decorative.</p> : null}
            </div>
            <p className="actions">
              <button type="button" className="dialog-secondary" onClick={() => setImageOpen(false)}>Cancel</button>
              <button type="button" className="dialog-primary" data-dialog-save disabled={!imageReady} onClick={addImage}>{replacing ? "Update" : "Insert image"}</button>
            </p>
            </>
          )}
        </EditorDialog>
      ) : null}
      {sourceOpen ? (
        <EditorDialog title="Source code" wide dirty={sourceText !== sourceBaseline.current} onClose={() => setSourceOpen(false)}>
          <textarea className="source-code" aria-label="Source code" spellCheck={false} value={sourceText} onChange={(event) => setSourceText(event.target.value)} />
          <p className="actions">
            <button type="button" className="dialog-secondary" onClick={() => setSourceOpen(false)}>Cancel</button>
            <button type="button" className="dialog-primary" data-dialog-save onClick={applySource}>Update</button>
          </p>
        </EditorDialog>
      ) : null}
      <div
        ref={editor}
        className={`editor-surface${contentClass ? ` ${contentClass}` : ""}${editorDark ? " is-dark-canvas" : ""}`}
        style={{ ...(themeVars || {}), ...(contentColor ? { color: contentColor } : {}), ...(editorDark ? { backgroundColor: "#333333" } : {}) } as CSSProperties}
        contentEditable
        role="textbox"
        aria-multiline="true"
        suppressContentEditableWarning
        onMouseDown={chooseEditorImage}
        onDoubleClick={(event) => {
          const img = (event.target as HTMLElement).closest("img");
          if (!img || !editor.current?.contains(img)) return;
          event.preventDefault();
          openImage(img);
        }}
        onInput={sync}
      />
      {frame ? (
        <div className="image-frame" style={{ top: frame.top, left: frame.left, width: frame.width, height: frame.height }}>
          {HANDLES.map((dir) => <button key={dir} type="button" className="image-handle" data-dir={dir} aria-label={`Resize ${dir}`} onMouseDown={(event) => startResize(event, dir)} />)}
        </div>
      ) : null}
      <textarea name={name} value={html} hidden readOnly />
    </div>
  );
}
