function normalizeSearch(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function syncDetailTriggers(card, detailId, open) {
  if (!card) return;
  card.querySelectorAll(".product-stock-open").forEach((control) => {
    if (control.getAttribute("data-product-detail") !== detailId) return;
    control.setAttribute("aria-expanded", open ? "true" : "false");
  });
}

export function initProductDetailToggles() {
  document.querySelectorAll(".product--stock").forEach((card) => {
    card.querySelectorAll(".product-stock-open").forEach((btn) => {
      btn.addEventListener("click", () => {
        const detailId = btn.getAttribute("data-product-detail");
        const details = detailId ? document.getElementById(detailId) : null;
        if (!(details instanceof HTMLDetailsElement)) return;
        const open = !details.open;
        details.open = open;
        syncDetailTriggers(card, detailId, open);
      });
    });
    const details = card.querySelector("details.product-detail");
    if (details) {
      details.addEventListener("toggle", () => {
        syncDetailTriggers(card, details.id, details.open);
      });
    }
  });
}

function catalogPageUrl(fromInput) {
  const url = new URL("katalog/index.html", window.location.href);
  const q = fromInput.value.trim();
  if (q) url.searchParams.set("q", q);
  else url.searchParams.delete("q");
  return url;
}

export function initHeaderSearch() {
  const input = document.getElementById("catalog-search");
  if (!(input instanceof HTMLInputElement)) return;

  const params = new URLSearchParams(window.location.search);
  const initial = params.get("q");
  if (initial && !input.value) input.value = initial;

  const form = input.closest("form");
  if (form) {
    form.addEventListener("submit", (event) => {
      if (document.querySelector("[data-catalog-grid]")) {
        event.preventDefault();
        return;
      }
      event.preventDefault();
      window.location.href = catalogPageUrl(input).href;
    });
  }
}

export function initCatalogFilters() {
  initHeaderSearch();

  const grid = document.querySelector("[data-catalog-grid]");
  if (!grid) return;

  const products = [...grid.querySelectorAll(".product[data-shop-category]")];
  if (!products.length) return;

  const search = document.getElementById("catalog-search");
  const categorySelect = document.getElementById("shop-category-select");
  const reasonSelect = document.getElementById("shop-reason-select");
  const empty = document.getElementById("catalog-empty");

  let category = "all";
  let reason = "all";
  let query = search instanceof HTMLInputElement ? search.value : "";

  function apply() {
    const q = normalizeSearch(query);
    let visible = 0;
    products.forEach((card) => {
      const cardCategory = card.getAttribute("data-shop-category") || "";
      const cardReason = card.getAttribute("data-discount-reason") || "";
      const hay = normalizeSearch(card.getAttribute("data-search") || card.textContent);
      const matchCategory = category === "all" || cardCategory === category;
      const matchReason = reason === "all" || cardReason === reason;
      const matchSearch = !q || hay.includes(q);
      const show = matchCategory && matchReason && matchSearch;
      card.hidden = !show;
      if (show) visible += 1;
    });
    if (empty) empty.hidden = visible > 0;
  }

  if (categorySelect instanceof HTMLSelectElement) {
    categorySelect.addEventListener("change", () => {
      category = categorySelect.value || "all";
      apply();
    });
  }

  if (reasonSelect instanceof HTMLSelectElement) {
    reasonSelect.addEventListener("change", () => {
      reason = reasonSelect.value || "all";
      apply();
    });
  }

  if (search instanceof HTMLInputElement) {
    search.addEventListener("input", () => {
      query = search.value;
      apply();
    });
  }

  apply();
}