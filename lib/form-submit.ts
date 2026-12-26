function isPageForm(form: HTMLFormElement) {
  try {
    return new URL(form.action, form.ownerDocument.defaultView?.location.href || "https://cp.smithworks.marketing").pathname === "/forms";
  } catch {
    return false;
  }
}

function showError(form: HTMLFormElement, message: string) {
  const previous = form.previousElementSibling;
  const note = previous instanceof HTMLElement && previous.classList.contains("sw-form-error")
    ? previous
    : form.ownerDocument.createElement("p");
  note.className = "sw-form-error";
  note.textContent = message;
  if (note.parentElement !== form.parentElement) form.before(note);
}

async function finish(form: HTMLFormElement) {
  const height = form.offsetHeight;
  const button = form.querySelector<HTMLButtonElement>("button[type=submit]");
  if (button) button.disabled = true;
  try {
    const response = await fetch(form.action, {
      method: "POST",
      body: new FormData(form),
      headers: { Accept: "application/json" },
    });
    const type = response.headers.get("content-type") || "";
    if (!type.includes("application/json")) throw new Error("The form could not stay on the page.");
    const result = await response.json() as { ok?: boolean; redirect?: string; message?: string; error?: string };
    if (result.redirect) {
      window.location.assign(result.redirect);
      return;
    }
    if (!result.ok) {
      showError(form, result.error || "Could not save");
      if (button) button.disabled = false;
      return;
    }
    const note = form.ownerDocument.createElement("div");
    note.className = "sw-form-sent";
    if (form.id) note.id = form.id;
    note.setAttribute("role", "status");
    note.tabIndex = -1;
    note.style.margin = "0";
    note.style.boxSizing = "border-box";
    note.style.minHeight = `${height}px`;
    note.innerHTML = result.message || form.dataset.success || "<p>Your message was saved.</p>";
    form.replaceWith(note);
    note.focus({ preventScroll: true });
  } catch {
    form.dataset.native = "1";
    if (button) button.disabled = false;
    form.requestSubmit();
  }
}

export function bindFormSubmit(doc: Document) {
  const onSubmit = (event: Event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement) || !isPageForm(form) || form.dataset.native === "1") return;
    event.preventDefault();
    void finish(form);
  };
  doc.addEventListener("submit", onSubmit, true);
  return () => doc.removeEventListener("submit", onSubmit, true);
}
