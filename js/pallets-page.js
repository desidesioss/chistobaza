const compositionById = new Map();

function loadCompositionData() {
  const node = document.getElementById("pallets-composition-data");
  if (!node || !node.textContent) return;
  try {
    const list = JSON.parse(node.textContent);
    if (!Array.isArray(list)) return;
    list.forEach((entry) => {
      if (entry && entry.id && Array.isArray(entry.composition)) {
        compositionById.set(entry.id, { title: entry.title, composition: entry.composition });
      }
    });
  } catch {
    /* ignore */
  }
}

function renderDialogList(dialog, query) {
  const list = dialog.querySelector("#pallet-dialog-list");
  if (!list) return;
  const palletId = dialog.dataset.palletId;
  const data = palletId ? compositionById.get(palletId) : null;
  list.replaceChildren();
  if (!data) return;
  const q = normalizeSearch(query);
  const items = data.composition.filter((line) => !q || normalizeSearch(line).includes(q));
  if (!items.length) {
    const empty = document.createElement("li");
    empty.className = "pallet-dialog-empty";
    empty.textContent = "Ничего не найдено";
    list.append(empty);
    return;
  }
  items.forEach((line) => {
    const li = document.createElement("li");
    li.textContent = line;
    list.append(li);
  });
}

function normalizeSearch(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function openPalletDialog(palletId) {
  const dialog = document.getElementById("pallet-dialog");
  const data = compositionById.get(palletId);
  if (!(dialog instanceof HTMLDialogElement) || !data) return;
  const title = dialog.querySelector("#pallet-dialog-title");
  if (title) title.textContent = `Состав: паллет «${data.title}»`;
  dialog.dataset.palletId = palletId;
  const search = dialog.querySelector("#pallet-dialog-search");
  if (search instanceof HTMLInputElement) {
    search.value = "";
  }
  renderDialogList(dialog, "");
  if (!dialog.open) dialog.showModal();
  if (search instanceof HTMLInputElement) search.focus();
}

function closePalletDialog() {
  const dialog = document.getElementById("pallet-dialog");
  if (dialog instanceof HTMLDialogElement && dialog.open) dialog.close();
}

export function initPalletsPage() {
  if (!document.querySelector(".pallet-grid")) return;
  loadCompositionData();

  document.querySelectorAll("[data-pallet-open]").forEach((button) => {
    button.addEventListener("click", () => {
      const id = button.getAttribute("data-pallet-open");
      if (id) openPalletDialog(id);
    });
  });

  const dialog = document.getElementById("pallet-dialog");
  if (dialog instanceof HTMLDialogElement) {
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) closePalletDialog();
    });
    dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      closePalletDialog();
    });
    const close = dialog.querySelector("#pallet-dialog-close");
    if (close) close.addEventListener("click", closePalletDialog);
    const search = dialog.querySelector("#pallet-dialog-search");
    if (search instanceof HTMLInputElement) {
      search.addEventListener("input", () => renderDialogList(dialog, search.value));
    }
  }
}