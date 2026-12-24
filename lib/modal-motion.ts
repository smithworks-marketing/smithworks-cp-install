const ROOT_FLAG = "__swModalMotion";

function reducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function cssTime(name: string, fallback: number) {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  if (raw.endsWith("ms")) {
    const value = Number(raw.slice(0, -2));
    return Number.isFinite(value) ? value : fallback;
  }
  if (raw.endsWith("s")) {
    const value = Number(raw.slice(0, -1));
    return Number.isFinite(value) ? value * 1000 : fallback;
  }
  return fallback;
}

function closeWait() {
  return cssTime("--sw-modal-shrink", 140) + cssTime("--sw-modal-fade", 80);
}

function isOverlay(node: Node): node is HTMLElement {
  return node instanceof HTMLElement && (node.classList.contains("modal-backdrop") || node.classList.contains("notice-modal"));
}

function playOpen(root: HTMLElement) {
  if (reducedMotion() || root.dataset.swModalGhost === "1" || root.classList.contains("file-manager")) return;
  root.classList.remove("is-sw-modal-out");
  root.classList.add("is-sw-modal-in");
}

function holdOverlay(node: HTMLElement, parent: Node, next: Node | null) {
  if (reducedMotion() || node.dataset.swModalGhost === "1") return;
  node.dataset.swModalGhost = "1";
  node.classList.remove("is-sw-modal-in");
  node.classList.add("is-sw-modal-out");
  node.style.pointerEvents = "none";
  if (next && next.parentNode === parent) parent.insertBefore(node, next);
  else parent.appendChild(node);
  window.setTimeout(() => node.remove(), closeWait());
}

export function initModalMotion() {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const flagged = window as Window & { [ROOT_FLAG]?: boolean };
  if (flagged[ROOT_FLAG]) return;
  flagged[ROOT_FLAG] = true;

  const proto = HTMLDialogElement.prototype;
  const nativeShow = proto.showModal;
  const nativeClose = proto.close;

  proto.showModal = function showModal() {
    nativeShow.call(this);
    playOpen(this);
  };

  proto.close = function close(returnValue?: string) {
    if (!this.open || reducedMotion() || this.dataset.swModalClosing === "1") {
      nativeClose.call(this, returnValue);
      return;
    }
    this.dataset.swModalClosing = "1";
    this.classList.remove("is-sw-modal-in");
    this.classList.add("is-sw-modal-out");
    window.setTimeout(() => {
      nativeClose.call(this, returnValue);
      this.classList.remove("is-sw-modal-out");
      delete this.dataset.swModalClosing;
    }, closeWait());
  };

  document.addEventListener("cancel", (event) => {
    const dialog = event.target;
    if (!(dialog instanceof HTMLDialogElement) || reducedMotion()) return;
    event.preventDefault();
    dialog.close();
  }, true);

  const observer = new MutationObserver((records) => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (isOverlay(node)) playOpen(node);
        if (node instanceof HTMLDialogElement && node.open) playOpen(node);
      }
      for (const node of record.removedNodes) {
        if (isOverlay(node)) holdOverlay(node, record.target, record.nextSibling);
      }
    }
  });
  observer.observe(document.body, { childList: true, subtree: true });

  for (const node of document.querySelectorAll<HTMLElement>(".modal-backdrop, .notice-modal")) playOpen(node);
  for (const node of document.querySelectorAll<HTMLDialogElement>("dialog[open]")) playOpen(node);
}
