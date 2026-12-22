(function () {
  if (window.__smithworksRecipe) return;
  window.__smithworksRecipe = true;

  function amountValue(amount) {
    var text = String(amount || "").trim();
    var mixed = text.match(/^(\d+)\s+(\d+)\/(\d+)$/);
    if (mixed) return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]);
    var fraction = text.match(/^(\d+)\/(\d+)$/);
    if (fraction) return Number(fraction[1]) / Number(fraction[2]);
    var value = Number(text);
    return Number.isFinite(value) ? value : null;
  }

  function scaleAmount(amount, factor, unit) {
    if (factor === 1) return String(amount || "");
    var value = amountValue(amount);
    if (value == null || !Number.isFinite(factor)) return String(amount || "");
    var scaled = value * factor;
    if (String(unit || "").trim().toLowerCase() === "g") return String(Math.round(scaled));
    return String(Math.round(scaled * 100) / 100);
  }

  function displayQuantity(amount, unit) {
    var qty = String(amount || "").trim();
    var name = String(unit || "").trim();
    if (!qty) return "";
    if (!name) return qty;
    return ["g", "kg", "mg", "ml", "l"].indexOf(name.toLowerCase()) >= 0 ? qty + name : qty + " " + name;
  }

  function apply(block, factor) {
    block.querySelectorAll("[data-amount]").forEach(function (item) {
      var shown = displayQuantity(scaleAmount(item.getAttribute("data-amount") || "", factor, item.getAttribute("data-unit") || ""), item.getAttribute("data-unit") || "");
      var target = item.querySelector(".amount");
      if (target) target.textContent = shown;
    });
    block.querySelectorAll("[data-scale]").forEach(function (button) {
      var selected = Number(button.getAttribute("data-scale")) === factor;
      button.setAttribute("aria-pressed", selected ? "true" : "false");
    });
    var input = block.querySelector("[data-scale-input]");
    if (input && document.activeElement !== input) input.value = String(factor);
  }

  document.addEventListener("click", function (event) {
    var target = event.target;
    if (!(target instanceof Element)) return;
    var scale = target.closest("[data-scale]");
    if (scale) {
      var block = scale.closest("[data-recipe-scale]");
      var factor = Number(scale.getAttribute("data-scale"));
      if (block && Number.isFinite(factor)) apply(block, factor);
      return;
    }
    var print = target.closest("[data-recipe-print]");
    if (!print) return;
    var recipe = print.closest("[data-recipe-scale]");
    var pageId = recipe ? recipe.getAttribute("data-page-id") || "" : "";
    if (pageId) fetch("/api/print", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pageId: pageId }) }).catch(function () {});
    window.print();
  });

  document.addEventListener("change", function (event) {
    var target = event.target;
    if (!(target instanceof HTMLInputElement) || !target.hasAttribute("data-scale-input")) return;
    var block = target.closest("[data-recipe-scale]");
    var factor = Number(target.value);
    if (block && Number.isFinite(factor) && factor >= 0) apply(block, factor);
  });

  var WIDTH_KEY = "sw-recipe-facts-width";
  var WIDTH_MAX = 500;

  function rootFont() {
    var size = parseFloat(getComputedStyle(document.documentElement).fontSize);
    return Number.isFinite(size) && size > 0 ? size : 16;
  }

  function minWidth() {
    return 20 * rootFont();
  }

  function readWidth() {
    try {
      var saved = Number(localStorage.getItem(WIDTH_KEY));
      if (!Number.isFinite(saved)) return null;
      return Math.min(WIDTH_MAX, Math.max(minWidth(), saved));
    } catch (error) {
      return null;
    }
  }

  function roomFor(columns) {
    if (!columns) return WIDTH_MAX;
    return Math.max(minWidth(), Math.min(WIDTH_MAX, columns.clientWidth - 15.5 * rootFont()));
  }

  function showWidth(px, limit) {
    var cap = limit == null ? WIDTH_MAX : limit;
    var width = Math.round(Math.min(cap, Math.max(minWidth(), px)));
    document.documentElement.style.setProperty("--sw-recipe-facts", width + "px");
    document.querySelectorAll("[data-recipe-split]").forEach(function (handle) {
      handle.setAttribute("aria-valuemin", String(Math.round(minWidth())));
      handle.setAttribute("aria-valuemax", String(WIDTH_MAX));
      handle.setAttribute("aria-valuenow", String(width));
    });
    return width;
  }

  function saveWidth(px, limit) {
    var width = showWidth(px, limit);
    try { localStorage.setItem(WIDTH_KEY, String(width)); } catch (error) {}
    return width;
  }

  var savedWidth = readWidth();
  if (savedWidth != null) showWidth(savedWidth);
  document.querySelectorAll("[data-recipe-split]").forEach(function (handle) {
    handle.setAttribute("role", "separator");
    handle.setAttribute("aria-orientation", "vertical");
    handle.setAttribute("aria-valuemin", String(Math.round(minWidth())));
    handle.setAttribute("aria-valuemax", String(WIDTH_MAX));
    handle.setAttribute("aria-valuenow", String(Math.round(savedWidth == null ? minWidth() : savedWidth)));
  });

  var drag = null;

  document.addEventListener("pointerdown", function (event) {
    var target = event.target;
    if (!(target instanceof Element)) return;
    var handle = target.closest("[data-recipe-split]");
    if (!handle || getComputedStyle(handle.parentElement || handle).display === "none") return;
    var columns = handle.closest(".sw-recipe-columns");
    var facts = columns ? columns.querySelector(".sw-recipe-facts") : null;
    if (!columns || !facts) return;
    drag = { pointer: event.pointerId, startX: event.clientX, startWidth: facts.getBoundingClientRect().width, columns: columns };
    handle.setPointerCapture(event.pointerId);
    document.documentElement.classList.add("sw-recipe-dragging");
    event.preventDefault();
  });

  document.addEventListener("pointermove", function (event) {
    if (!drag || event.pointerId !== drag.pointer) return;
    showWidth(drag.startWidth + event.clientX - drag.startX, roomFor(drag.columns));
  });

  function endDrag(event) {
    if (!drag || event.pointerId !== drag.pointer) return;
    saveWidth(drag.startWidth + event.clientX - drag.startX, roomFor(drag.columns));
    drag = null;
    document.documentElement.classList.remove("sw-recipe-dragging");
  }

  document.addEventListener("pointerup", endDrag);
  document.addEventListener("pointercancel", endDrag);

  document.addEventListener("keydown", function (event) {
    var target = event.target;
    if (!(target instanceof HTMLElement) || !target.hasAttribute("data-recipe-split")) return;
    var current = Number(target.getAttribute("aria-valuenow")) || minWidth();
    var next = current;
    if (event.key === "ArrowRight") next = current + 16;
    else if (event.key === "ArrowLeft") next = current - 16;
    else if (event.key === "Home") next = minWidth();
    else if (event.key === "End") next = WIDTH_MAX;
    else return;
    saveWidth(next, roomFor(target.closest(".sw-recipe-columns")));
    event.preventDefault();
  });
})();
