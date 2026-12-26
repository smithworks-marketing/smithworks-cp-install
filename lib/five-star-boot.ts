type FiveStarPage = {
  on: boolean;
  canSee: boolean;
  canRate: boolean;
  signedIn: boolean;
  accountRequest: boolean;
  comments: "off" | "collect" | "display";
  ratedColor: string;
  emptyColor: string;
  average: number;
  count: number;
  mine: { stars: number; comment: string } | null;
  ratings: Array<{ stars: number; comment: string; name: string }>;
};

const STAR = `<svg class="sw-five-star-star" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="m12 3.2 2.4 5.3 5.8.6-4.4 3.9 1.3 5.7L12 16.8 6.9 18.7l1.3-5.7L3.8 9.1l5.8-.6z"/></svg>`;

export function bindFiveStar(root: ParentNode = document) {
  const slots = [...root.querySelectorAll<HTMLElement>("[data-five-star]")];
  for (const slot of slots) paintSlot(slot);
  if (!document.querySelector(".five-star-dialog")) document.body.append(dialogNode());
}

function paintSlot(slot: HTMLElement) {
  if (slot.dataset.preview === "1") {
    slot.innerHTML = previewHtml(slot.dataset.display || "total");
    return;
  }
  const pageId = slot.dataset.pageId || "";
  if (!pageId) {
    slot.replaceChildren();
    return;
  }
  fetch(`/api/five-star?pageId=${encodeURIComponent(pageId)}`).then((response) => response.json()).then((page: FiveStarPage) => {
    if (!page.on || !page.canSee) {
      slot.replaceChildren();
      return;
    }
    applyStarColors(page);
    slot.innerHTML = pageHtml(page, slot.dataset.display || "total");
    const rate = slot.querySelector<HTMLElement>("[data-five-star-rate]");
    rate?.addEventListener("click", (event) => {
      event.preventDefault();
      openDialog(pageId, page);
    });
  }).catch(() => slot.replaceChildren());
}

function applyStarColors(page: FiveStarPage) {
  const root = document.documentElement;
  if (page.ratedColor) root.style.setProperty("--sw-five-star-rated", page.ratedColor);
  else root.style.removeProperty("--sw-five-star-rated");
  if (page.emptyColor) root.style.setProperty("--sw-five-star-empty", page.emptyColor);
  else root.style.removeProperty("--sw-five-star-empty");
}

function previewHtml(display: string) {
  const stars = starRow(4);
  if (display === "stars") return `<div class="sw-five-star-stars" aria-label="4 stars">${stars}</div>`;
  return `<p class="sw-five-star-total">${stars} 4.0 · 12 ratings</p>`;
}

function pageHtml(page: FiveStarPage, display: string) {
  const filled = Math.round(page.average);
  const stars = starRow(filled);
  const label = page.count ? `${page.average.toFixed(1)} · ${page.count} ${page.count === 1 ? "rating" : "ratings"}` : "No ratings yet";
  const rate = page.canRate || !page.signedIn ? `<a class="simple-link sw-five-star-rate" href="#" data-five-star-rate>${page.mine ? "Change your rating" : "Rate this page"}</a>` : "";
  const comments = display === "comments" || display === "people" ? commentList(page, display === "people") : "";
  if (display === "stars") return `<div class="sw-five-star-stars" aria-label="${escapeText(label)}">${stars}</div>${rate}`;
  return `<p class="sw-five-star-total"><span class="sw-five-star-stars" aria-hidden="true">${stars}</span> ${escapeText(label)}</p>${rate}${comments}`;
}

function commentList(page: FiveStarPage, people: boolean) {
  if (page.comments !== "display" || !page.ratings.length) return "";
  const items = page.ratings.filter((row) => people || row.comment).map((row) => {
    const stars = people ? `<span class="sw-five-star-stars" aria-label="${row.stars} stars">${starRow(row.stars)}</span>` : "";
    const comment = row.comment ? `<p class="sw-five-star-comment">${escapeText(row.comment)}</p>` : "";
    return `<li class="sw-five-star-item">${stars}<span class="sw-five-star-name">${escapeText(row.name)}</span>${comment}</li>`;
  });
  return items.length ? `<ul class="sw-five-star-list">${items.join("")}</ul>` : "";
}

function starRow(filled: number) {
  return [1, 2, 3, 4, 5].map((star) => STAR.replace("sw-five-star-star", star <= filled ? "sw-five-star-star" : "sw-five-star-star is-empty")).join("");
}

function dialogNode() {
  const dialog = document.createElement("dialog");
  dialog.className = "five-star-dialog";
  dialog.innerHTML = `<form method="dialog">
    <h2>Rate this page</h2>
    <div class="sw-five-star-pick" role="group" aria-label="Stars"></div>
    <label class="form-label" for="five-star-comment">Comment</label>
    <textarea class="form-control" id="five-star-comment" name="comment" rows="3" maxlength="500"></textarea>
    <p class="five-star-signin" hidden>Sign in to leave a rating. <a href="/login">Sign in</a></p>
    <div class="five-star-request" hidden>
      <p>Request an account to leave a rating. A staff member reviews the request.</p>
      <label class="form-label" for="five-star-name">Name</label>
      <input class="form-control" id="five-star-name" name="name" autocomplete="name">
      <label class="form-label" for="five-star-email">Email</label>
      <input class="form-control" id="five-star-email" name="email" type="email" autocomplete="email">
      <label class="form-label" for="five-star-note">Note</label>
      <textarea class="form-control" id="five-star-note" name="note" rows="2" maxlength="500"></textarea>
    </div>
    <p class="error five-star-error" hidden></p>
    <p class="actions">
      <button type="submit" class="btn btn-primary five-star-save">Save rating</button>
      <button type="button" class="btn five-star-close">Close</button>
    </p>
  </form>`;
  const pick = dialog.querySelector(".sw-five-star-pick");
  if (pick) {
    for (let star = 1; star <= 5; star += 1) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.star = String(star);
      button.setAttribute("aria-label", `${star} ${star === 1 ? "star" : "stars"}`);
      button.innerHTML = STAR;
      button.addEventListener("click", () => setStars(dialog, star));
      button.addEventListener("mouseenter", () => paintStars(dialog, star));
      pick.append(button);
    }
    pick.addEventListener("mouseleave", () => paintStars(dialog, Number(dialog.dataset.stars || "0")));
  }
  dialog.querySelector(".five-star-close")?.addEventListener("click", () => dialog.close());
  dialog.querySelector("form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    void saveDialog(dialog);
  });
  return dialog;
}

function openDialog(pageId: string, page: FiveStarPage) {
  const dialog = document.querySelector<HTMLDialogElement>(".five-star-dialog");
  if (!dialog) return;
  dialog.dataset.pageId = pageId;
  setStars(dialog, page.mine?.stars || 0);
  const comment = dialog.querySelector<HTMLTextAreaElement>("#five-star-comment");
  if (comment) comment.value = page.mine?.comment || "";
  const commentWrap = comment?.closest("label")?.previousElementSibling === null ? comment.parentElement : comment;
  const showComment = page.comments !== "off" && page.canRate;
  if (comment) comment.hidden = !showComment;
  const commentLabel = dialog.querySelector<HTMLLabelElement>('label[for="five-star-comment"]');
  if (commentLabel) commentLabel.hidden = !showComment;
  const signin = dialog.querySelector<HTMLElement>(".five-star-signin");
  const request = dialog.querySelector<HTMLElement>(".five-star-request");
  const save = dialog.querySelector<HTMLButtonElement>(".five-star-save");
  if (signin) signin.hidden = page.signedIn || page.accountRequest;
  if (request) request.hidden = page.signedIn || !page.accountRequest;
  if (save) {
    save.hidden = !page.canRate && !(page.accountRequest && !page.signedIn);
    save.textContent = page.canRate ? "Save rating" : "Request account";
  }
  const error = dialog.querySelector<HTMLElement>(".five-star-error");
  if (error) {
    error.hidden = true;
    error.textContent = "";
  }
  dialog.showModal();
}

function paintStars(dialog: HTMLDialogElement, stars: number) {
  for (const button of dialog.querySelectorAll<HTMLButtonElement>(".sw-five-star-pick button")) {
    button.classList.toggle("is-on", Number(button.dataset.star) <= stars);
  }
}

function setStars(dialog: HTMLDialogElement, stars: number) {
  dialog.dataset.stars = String(stars);
  paintStars(dialog, stars);
}

async function saveDialog(dialog: HTMLDialogElement) {
  const error = dialog.querySelector<HTMLElement>(".five-star-error");
  const pageId = dialog.dataset.pageId || "";
  const save = dialog.querySelector<HTMLButtonElement>(".five-star-save");
  try {
    if (save?.textContent === "Request account") {
      const response = await fetch("/api/five-star", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          request: true,
          name: dialog.querySelector<HTMLInputElement>("#five-star-name")?.value || "",
          email: dialog.querySelector<HTMLInputElement>("#five-star-email")?.value || "",
          note: dialog.querySelector<HTMLTextAreaElement>("#five-star-note")?.value || "",
        }),
      });
      const body = await response.json() as { error?: string };
      if (!response.ok) throw new Error(body.error || "That request was not saved.");
      dialog.close();
      return;
    }
    const stars = Number(dialog.dataset.stars || "0");
    const response = await fetch("/api/five-star", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        pageId,
        stars,
        comment: dialog.querySelector<HTMLTextAreaElement>("#five-star-comment")?.value || "",
      }),
    });
    const body = await response.json() as FiveStarPage & { error?: string };
    if (!response.ok) throw new Error(body.error || "That rating was not saved.");
    dialog.close();
    bindFiveStar(document);
  } catch (caught) {
    if (error) {
      error.hidden = false;
      error.textContent = caught instanceof Error ? caught.message : "That rating was not saved.";
    }
  }
}

function escapeText(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
