const linkHandlers = new WeakMap<HTMLIFrameElement, ((link: HTMLAnchorElement) => void) | undefined>();

export function scrollPreviewModule(doc: Document, id: string) {
  if (!id) return;
  const node = doc.querySelector(`[data-preview-module="${CSS.escape(id)}"]`);
  const scroller = doc.scrollingElement;
  if (!node || !scroller) return;
  const top = node.getBoundingClientRect().top + scroller.scrollTop;
  scroller.scrollTop = Math.max(0, top);
}

export function keepPreviewHere(doc: Document, onLink?: (link: HTMLAnchorElement) => void) {
  const view = doc.defaultView;
  if (!view) return;
  const block = (event: Event) => {
    const target = event.target;
    if (!(target instanceof view.Element)) return;
    const link = target.closest("a");
    if (!(link instanceof view.HTMLAnchorElement)) return;
    event.preventDefault();
    const href = link.getAttribute("href") || "";
    if (link.dataset.studioLink === "parent" && href.startsWith("/admin/")) {
      event.stopPropagation();
      view.parent?.location.assign(href);
      return;
    }
    onLink?.(link);
  };
  doc.addEventListener("click", block, true);
  doc.addEventListener("submit", (event) => event.preventDefault(), true);
}

export function bindPreviewFrame(node: HTMLIFrameElement | null, onLink?: (link: HTMLAnchorElement) => void) {
  if (!node) return;
  linkHandlers.set(node, onLink);
  const apply = () => {
    const doc = node.contentDocument;
    if (!doc || doc.documentElement.dataset.previewHeld === "1") return;
    if (doc.location.href === "about:blank") return;
    doc.documentElement.dataset.previewHeld = "1";
    keepPreviewHere(doc, (link) => linkHandlers.get(node)?.(link));
  };
  if (node.dataset.previewBound !== "1") {
    node.dataset.previewBound = "1";
    node.addEventListener("load", apply);
  }
  apply();
}
