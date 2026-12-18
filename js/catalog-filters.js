function normalizeSearch(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function debounce(fn, ms) {
  let timer = 0;
  return (...args) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => fn(...args), ms);
  };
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
  const sortSelect = document.getElementById("shop-sort-select");
  const instockOnly = document.getElementById("shop-instock-only");
  const empty = document.getElementById("catalog-empty");
  const meta = document.getElementById("catalog-filter-meta");

  const params = new URLSearchParams(window.location.search);

  let category = "all";
  let reason = "all";
  let sort = "default";
  let inStock = false;
  let query = search instanceof HTMLInputElement ? normalizeSearch(params.get("q") || search.value) : "";
  if (search instanceof HTMLInputElement && params.get("q")) search.value = params.get("q");

  function syncSearchUrl() {
    const url = new URL(window.location.href);
    const trimmed = search instanceof HTMLInputElement ? search.value.trim() : String(query).trim();
    if (trimmed) url.searchParams.set("q", trimmed);
    else url.searchParams.delete("q");
    window.history.replaceState(null, "", url);
  }

  const syncSearchUrlDebounced = debounce(syncSearchUrl, 280);

  function sortCards(list) {
    if (sort === "default") return list;
    const rows = [...list];
    const readers = {
      "price-asc": (a, b) => Number(a.getAttribute("data-price-new")) - Number(b.getAttribute("data-price-new")),
      "price-desc": (a, b) => Number(b.getAttribute("data-price-new")) - Number(a.getAttribute("data-price-new")),
      "discount-desc": (a, b) =>
        Number(b.getAttribute("data-discount-percent")) - Number(a.getAttribute("data-discount-percent")),
      "stock-desc": (a, b) => Number(b.getAttribute("data-stock")) - Number(a.getAttribute("data-stock")),
    };
    const cmp = readers[sort];
    if (!cmp) return rows;
    rows.sort(cmp);
    rows.forEach((card) => grid.append(card));
    return rows;
  }

  function apply({ syncUrl = true } = {}) {
    const q = normalizeSearch(query);
    let visible = 0;
    const sorted = sortCards(products);
    sorted.forEach((card) => {
      const cardCategory = card.getAttribute("data-shop-category") || "";
      const cardReason = card.getAttribute("data-discount-reason") || "";
      const stock = Number(card.getAttribute("data-stock")) || 0;
      const hay = normalizeSearch(card.getAttribute("data-search") || "");
      const matchCategory = category === "all" || cardCategory === category;
      const matchReason = reason === "all" || cardReason === reason;
      const matchSearch = !q || hay.includes(q);
      const matchStock = !inStock || stock > 0;
      const show = matchCategory && matchReason && matchSearch && matchStock;
      card.hidden = !show;
      if (show) visible += 1;
    });
    if (empty) empty.hidden = visible > 0;
    if (meta) {
      if (visible > 0) {
        meta.hidden = false;
        meta.textContent =
          visible === products.length
            ? `${visible} позиций`
            : `${visible} из ${products.length} позиций`;
      } else {
        meta.hidden = !q;
        meta.textContent = q ? "По запросу ничего не найдено" : "";
      }
    }
    if (syncUrl) syncSearchUrlDebounced();
  }

  function syncQueryFromInput() {
    if (search instanceof HTMLInputElement) query = search.value;
  }

  const applySearchDebounced = debounce(() => apply(), 160);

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
      syncQueryFromInput();
      applySearchDebounced();
    });
  }

  if (sortSelect instanceof HTMLSelectElement) {
    sortSelect.addEventListener("change", () => {
      sort = sortSelect.value || "default";
      apply();
    });
  }

  if (instockOnly instanceof HTMLInputElement) {
    instockOnly.addEventListener("change", () => {
      inStock = instockOnly.checked;
      apply();
    });
  }

  apply({ syncUrl: false });
}