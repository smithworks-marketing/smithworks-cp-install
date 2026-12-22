type SliderState = { index: number; timers: number[] };

const states = new WeakMap<HTMLElement, SliderState>();
const watched = new WeakSet<Window>();

function numberFrom(value: string | undefined, fallback: number) {
  const count = Number(value);
  return count > 0 ? count : fallback;
}

function originals(row: HTMLElement) {
  const track = row.querySelector<HTMLElement>(":scope > .sw-cards-viewport > .sw-cards-track");
  const scope = track || row;
  return [...scope.querySelectorAll<HTMLElement>(":scope > .sw-card:not([data-clone])")];
}

function clearTimers(row: HTMLElement) {
  const state = states.get(row);
  if (!state) return;
  for (const id of state.timers) window.clearInterval(id);
  state.timers = [];
}

function gapOf(row: HTMLElement) {
  return Number.parseFloat(getComputedStyle(row).getPropertyValue("--cards-gap")) || 0;
}

function slidesToShow(row: HTMLElement) {
  const frame = row.closest<HTMLElement>(".public-frame");
  const preview = frame?.dataset.previewSize;
  if (preview === "sm") return numberFrom(row.dataset.sm, 1);
  if (preview === "md") return numberFrom(row.dataset.md, 1);
  if (preview === "lg") return numberFrom(row.dataset.lg, 1);
  if (preview === "xl") return numberFrom(row.dataset.xl, 1);
  const width = row.ownerDocument.defaultView?.innerWidth || 1200;
  if (width <= 767) return numberFrom(row.dataset.sm, 1);
  if (width <= 991) return numberFrom(row.dataset.md, 1);
  if (width <= 1199) return numberFrom(row.dataset.lg, 1);
  return numberFrom(row.dataset.xl, 1);
}

function shift(index: number, size: number, gap: number) {
  return `translateX(-${index * (size + gap)}px)`;
}

function paintDots(row: HTMLElement, index: number) {
  const dots = row.parentElement?.querySelector<HTMLElement>(":scope > .sw-cards-dots");
  if (!dots) return;
  const length = originals(row).length;
  if (dots.childElementCount !== length) {
    dots.replaceChildren();
    for (let dot = 0; dot < length; dot += 1) {
      const button = row.ownerDocument.createElement("button");
      button.type = "button";
      button.className = "sw-cards-dot";
      button.setAttribute("aria-label", `Show card ${dot + 1}`);
      button.addEventListener("click", (event) => {
        event.preventDefault();
        move(row, dot, true);
      });
      dots.append(button);
    }
  }
  [...dots.children].forEach((dot, dotIndex) => {
    dot.classList.toggle("is-on", dotIndex === index);
    dot.setAttribute("aria-current", dotIndex === index ? "true" : "false");
  });
}

function move(row: HTMLElement, next: number, animate: boolean) {
  const state = states.get(row);
  const track = row.querySelector<HTMLElement>(":scope > .sw-cards-viewport > .sw-cards-track");
  const cards = originals(row);
  if (!state || !track || !cards.length || track.classList.contains("is-marquee")) return;
  const length = cards.length;
  const size = Number.parseFloat(track.style.getPropertyValue("--slide-size")) || 0;
  const gap = gapOf(row);
  const apply = (index: number, motion: boolean) => {
    state.index = index;
    track.style.transition = motion ? "transform 300ms ease" : "none";
    track.style.transform = shift(index, size, gap);
    paintDots(row, index % length);
  };
  if (next < 0) {
    apply(length, false);
    track.getBoundingClientRect();
    apply(length - 1, true);
    return;
  }
  if (next >= length) {
    apply(length, animate);
    const snap = () => {
      track.removeEventListener("transitionend", snap);
      if (states.get(row)?.index === length) apply(0, false);
    };
    track.addEventListener("transitionend", snap);
    return;
  }
  apply(next, animate);
}

function nudge(row: HTMLElement) {
  const track = row.querySelector<HTMLElement>(":scope > .sw-cards-viewport > .sw-cards-track");
  const state = states.get(row);
  if (!track || !state || row.dataset.dragging === "true" || track.classList.contains("is-marquee")) return;
  const size = Number.parseFloat(track.style.getPropertyValue("--slide-size")) || 0;
  const gap = gapOf(row);
  const base = shift(state.index, size, gap);
  track.style.transition = "transform 280ms ease";
  track.style.transform = `translateX(calc(-${state.index * (size + gap)}px + 18px))`;
  window.setTimeout(() => {
    if (states.get(row)?.index === state.index && !track.classList.contains("is-marquee")) {
      track.style.transform = base;
    }
  }, 320);
}

function bindControls(row: HTMLElement) {
  const stage = row.parentElement;
  if (!stage || stage.dataset.bound === "true") return;
  stage.dataset.bound = "true";
  stage.querySelector<HTMLButtonElement>(":scope > .sw-cards-arrow.is-prev")?.addEventListener("click", (event) => {
    event.preventDefault();
    const state = states.get(row);
    if (state) move(row, state.index - 1, true);
  });
  stage.querySelector<HTMLButtonElement>(":scope > .sw-cards-arrow.is-next")?.addEventListener("click", (event) => {
    event.preventDefault();
    const state = states.get(row);
    if (state) move(row, state.index + 1, true);
  });
  const viewport = () => row.querySelector<HTMLElement>(":scope > .sw-cards-viewport");
  let startX = 0;
  let startIndex = 0;
  let moved = false;
  stage.addEventListener("pointerdown", (event) => {
    const track = row.querySelector<HTMLElement>(".sw-cards-track");
    if (!viewport() || !track || track.classList.contains("is-marquee")) return;
    if ((event.target as Element | null)?.closest("a, button")) return;
    startX = event.clientX;
    startIndex = states.get(row)?.index || 0;
    moved = false;
    row.dataset.dragging = "true";
  });
  stage.addEventListener("pointermove", (event) => {
    if (row.dataset.dragging !== "true") return;
    const track = row.querySelector<HTMLElement>(".sw-cards-track");
    if (!track) return;
    const size = Number.parseFloat(track.style.getPropertyValue("--slide-size")) || 0;
    const gap = gapOf(row);
    const delta = event.clientX - startX;
    moved = moved || Math.abs(delta) > 4;
    track.style.transition = "none";
    track.style.transform = `translateX(${-startIndex * (size + gap) + delta}px)`;
  });
  const finish = (event: PointerEvent) => {
    if (row.dataset.dragging !== "true") return;
    row.dataset.dragging = "false";
    if (!moved) return;
    const track = row.querySelector<HTMLElement>(".sw-cards-track");
    const size = Number.parseFloat(track?.style.getPropertyValue("--slide-size") || "") || 1;
    const gap = gapOf(row);
    const steps = Math.round((startX - event.clientX) / (size + gap));
    move(row, startIndex + steps, true);
  };
  stage.addEventListener("pointerup", finish);
  stage.addEventListener("pointercancel", finish);
}

function rest(row: HTMLElement) {
  clearTimers(row);
  const track = row.querySelector<HTMLElement>(":scope > .sw-cards-viewport > .sw-cards-track");
  if (track) {
    originals(row).forEach((card) => row.append(card));
    track.parentElement?.remove();
  }
  row.classList.remove("is-sliding");
  row.parentElement?.classList.remove("is-controls");
  const state = states.get(row);
  if (state) state.index = 0;
}

function layout(row: HTMLElement) {
  const view = row.ownerDocument.defaultView;
  const reduced = Boolean(view?.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const show = slidesToShow(row);
  const cards = originals(row);
  const sliding = row.dataset.slider === "true" && cards.length > show;
  const autoplay = sliding && row.dataset.autoplay === "true" && !reduced;
  const marquee = autoplay && row.dataset.marquee === "true";
  const bounce = sliding && !autoplay && row.dataset.bounce === "true" && !reduced;
  const key = `${show}:${row.clientWidth}:${sliding}:${marquee}:${bounce}:${cards.length}`;
  if (row.dataset.layoutKey === key) return;
  row.dataset.layoutKey = key;
  clearTimers(row);
  if (!sliding) {
    rest(row);
    return;
  }
  bindControls(row);
  let viewport = row.querySelector<HTMLElement>(":scope > .sw-cards-viewport");
  let track = row.querySelector<HTMLElement>(":scope > .sw-cards-viewport > .sw-cards-track");
  if (!viewport || !track) {
    viewport = row.ownerDocument.createElement("div");
    track = row.ownerDocument.createElement("div");
    viewport.className = "sw-cards-viewport";
    track.className = "sw-cards-track";
    cards.forEach((card) => track?.append(card));
    row.prepend(viewport);
    viewport.append(track);
  }
  track.querySelectorAll("[data-clone]").forEach((clone) => clone.remove());
  const size = Math.max(0, (viewport.clientWidth - gapOf(row) * (show - 1)) / show);
  track.style.setProperty("--slide-size", `${size}px`);
  cards.forEach((card) => {
    const clone = card.cloneNode(true) as HTMLElement;
    clone.dataset.clone = "true";
    clone.setAttribute("aria-hidden", "true");
    track?.append(clone);
  });
  row.classList.add("is-sliding");
  track.classList.toggle("is-marquee", marquee);
  const seconds = numberFrom(row.dataset.seconds, 5);
  if (marquee) track.style.setProperty("--marquee-duration", `${seconds * cards.length}s`);
  else track.style.removeProperty("--marquee-duration");
  const stage = row.parentElement;
  stage?.classList.toggle("is-controls", !marquee);
  if (stage) {
    stage.dataset.arrows = row.dataset.arrows || "true";
    stage.dataset.dots = row.dataset.dots || "true";
  }
  const state = states.get(row) || { index: 0, timers: [] };
  states.set(row, state);
  if (!marquee) move(row, state.index % cards.length, false);
  if (autoplay && !marquee) {
    state.timers.push(window.setInterval(() => {
      const current = states.get(row);
      if (current) move(row, current.index + 1, true);
    }, seconds * 1000));
  }
  if (bounce) state.timers.push(window.setInterval(() => nudge(row), seconds * 1000));
}

function watch(view: Window | null) {
  if (!view || watched.has(view)) return;
  watched.add(view);
  view.addEventListener("resize", () => {
    view.document.querySelectorAll<HTMLElement>(".sw-cards-row[data-ready]").forEach((row) => layout(row));
  });
}

export function initCardsSliders(root: ParentNode) {
  const view = root instanceof Document ? root.defaultView : (root as Element).ownerDocument?.defaultView || null;
  root.querySelectorAll<HTMLElement>(".sw-cards-row[data-slider='true']").forEach((row) => {
    if (row.dataset.ready !== "true") {
      row.dataset.ready = "true";
      states.set(row, { index: 0, timers: [] });
      if (view && "ResizeObserver" in view) new view.ResizeObserver(() => layout(row)).observe(row);
    }
    layout(row);
  });
  watch(view);
}
