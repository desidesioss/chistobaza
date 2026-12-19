import { arrivals, categories } from "../data/content.js";
import { pallets, palletProductId } from "../data/pallets.js";
import { CATEGORIES, FORMSUBMIT_INBOX, SEGMENTS, VOLUMES } from "../data/options.js";
import {
  accountFromProfile,
  getSessionProfile,
  logoutUser,
  updateUserProfile,
} from "./auth-demo.js";
import { writeUserOrders } from "./cabinet-store.js";
import { buildOrderPlainText, buildOrderSubmission, submissionResult } from "./order-mail.js";
import {
  initCabinetDashboard,
  recordCabinetOrderOnSend,
  refreshCabinetDashboard,
} from "./cabinet-dashboard.js";
import { cartBadgeFromOrder, cartItemsMetaText } from "./header-cart.js";
import {
  browserStorage,
  DRAFTS_KEY,
  ORDER_KEY,
  readDrafts as readDraftsStorage,
  readJson as readJsonStorage,
  readOrder as readOrderStorage,
  storageGet,
  storageRemove,
  storageSet,
  writeDrafts,
  writeJson as writeJsonStorage,
  writeOrder as writeOrderStorage,
} from "./local-store.js";
import { clampPercent } from "./bonuses.js";
import { initCatalogFilters } from "./catalog-filters.js";
import { initProductGallery } from "./product-gallery.js";
import { kabinetRootUrl } from "./cabinet-url.js";
import { initCabinetTabs } from "./cabinet-page.js";
import { prefersReducedMotion } from "./dialog-motion.js";
import { initMotionUi } from "./motion-ui.js";
import { initPageTransitions } from "./page-transitions.js";
import { initSiteSplash } from "./site-splash.js";
import { initPalletsPage } from "./pallets-page.js";
import { applyCabinetPreorderIfNeeded, applyPreorderToOrder } from "./preorder.js";
import { labelOf } from "./site-account.js";
import {
  describeQuote,
  formatNumber,
  innError,
  isPalletProductId,
  linesLaundryMode,
  MIN_ORDER,
  normalizeInn,
  orderLinesError,
  PALLET,
  quote,
} from "./pricing.js";

const storage = browserStorage();
const LAUNDRY_SLUG = "sredstva-dlya-stirki";
const LOGGED_TITLE = "Текущая заявка";

const PRODUCTS = new Map();
const LINE_PRICES = new Map();
const PALLET_MAX_LOTS = new Map();

function palletMaxLotsFromStatus(status) {
  const match = String(status).match(/(\d+)\s*шт/);
  return match ? Number(match[1]) : 1;
}
categories.forEach((category) => {
  category.products.forEach((product) => {
    PRODUCTS.set(product.id, {
      id: product.id,
      name: product.name,
      pack: product.pack,
      categorySlug: category.slug,
      categoryName: category.name,
    });
    if (product.priceNew) LINE_PRICES.set(product.id, product.priceNew);
  });
});

pallets.forEach((pallet) => {
  const id = palletProductId(pallet.id);
  PRODUCTS.set(id, {
    id,
    name: `Паллет «${pallet.title}»`,
    pack: `${formatNumber(pallet.priceRub)} ₽ · 1 паллет`,
    categorySlug: "pallety-opt",
    categoryName: "Паллеты (опт)",
  });
  LINE_PRICES.set(id, pallet.priceRub);
  PALLET_MAX_LOTS.set(id, palletMaxLotsFromStatus(pallet.status));
});

const pieces = document.getElementById("pieces");
const mix = document.getElementById("mix");
const secondOrder = document.getElementById("second-order");
const laundry = document.getElementById("laundry");
const calcForm = document.getElementById("calc");

let editing = false;

function assertNever(value) {
  throw new Error("Неизвестный вариант: " + value);
}

function readJson(key) {
  return storage ? readJsonStorage(storage, key) : null;
}

function writeJson(key, value) {
  return storage ? writeJsonStorage(storage, key, value) : false;
}

function asText(value) {
  return typeof value === "string" ? value : "";
}

function sanitizePieces(value) {
  const digits = String(value ?? "").replace(/\D/g, "").slice(0, 6);
  if (!digits) return "";
  return String(Number(digits));
}

function palletLotWord(count) {
  if (count === 1) return "лот";
  if (count >= 2 && count < 5) return "лота";
  return "лотов";
}

function minPiecesForProduct(productId) {
  return isPalletProductId(productId) ? 1 : MIN_ORDER;
}

function keepPiecesDigits(input) {
  const cleaned = sanitizePieces(input.value);
  if (cleaned === input.value) return;
  const atEnd = input.selectionStart === input.value.length;
  const start = input.selectionStart ?? cleaned.length;
  input.value = cleaned;
  const pos = atEnd ? cleaned.length : Math.min(start, cleaned.length);
  if (typeof input.setSelectionRange === "function") input.setSelectionRange(pos, pos);
}

function newDraftId() {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  } catch {
    /* страница открыта не в безопасном контексте */
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function loggedLede(account) {
  if (account.secondOrder) return "Режим второго заказа: бонус вместо скидки 7%.";
  return "Первая заявка: скидка 7% (кроме фуры).";
}

function parseOptionalStoredPercent(value) {
  if (value == null || value === "") return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return clampPercent(n);
}

function accountRecord(account) {
  return {
    company: account.company,
    inn: account.inn,
    person: account.person,
    phone: account.phone,
    email: account.email,
    segment: account.segment,
    volume: account.volume,
    comment: account.comment,
    registeredAt: account.registeredAt,
    secondOrder: account.secondOrder === true,
    individualDiscountPercent: clampPercent(account.individualDiscountPercent ?? 0),
    customVolumeBonusPercent: account.customVolumeBonusPercent == null
      ? null
      : parseOptionalStoredPercent(account.customVolumeBonusPercent),
  };
}

function readAccount() {
  if (!storage) return null;
  return getSessionProfile(storage);
}

function mergeLines(lines) {
  const merged = [];
  if (!Array.isArray(lines)) return merged;
  for (const line of lines) {
    if (!line || typeof line.productId !== "string") continue;
    const productId = line.productId.trim();
    if (!productId || productId.length > 80) continue;
    if (!Number.isInteger(line.pieces) || line.pieces < 1 || line.pieces > 999999) continue;
    const found = merged.find((item) => item.productId === productId);
    if (found) found.pieces = Math.min(999999, found.pieces + line.pieces);
    else merged.push({ productId, pieces: line.pieces });
  }
  return merged;
}

function readOrder() {
  return storage ? readOrderStorage(storage) : { lines: [], comment: "" };
}

function writeOrder(order) {
  return storage ? writeOrderStorage(storage, order) : false;
}

function isLineList(lines) {
  return Array.isArray(lines) && lines.length > 0 && lines.every((line) => (
    line
    && typeof line.productId === "string"
    && line.productId.length > 0
    && line.productId.length <= 80
    && Number.isInteger(line.pieces)
    && line.pieces >= 1
    && line.pieces <= 999999
  ));
}

function readDrafts() {
  return storage ? readDraftsStorage(storage) : [];
}

function closeMobileNav() {
  const menu = document.querySelector(".mobile-nav");
  if (!menu) return;
  menu.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target || !target.closest("a")) return;
    window.setTimeout(() => {
      menu.open = false;
    }, 0);
  });
}

function calcOrderPieces() {
  const palletsEntered = Math.max(0, Math.floor(Number(sanitizePieces(pieces.value)) || 0));
  return palletsEntered * PALLET;
}

function renderCalc() {
  if (!pieces || !calcForm) return;
  const described = describeQuote(calcOrderPieces(), {
    mix: Boolean(mix && mix.checked),
    firstOrder: secondOrder ? !secondOrder.checked : true,
    registered: Boolean(readAccount()),
    laundryMode: laundry && laundry.checked ? "all" : "no",
  });
  const title = document.getElementById("calc-title");
  const detail = document.getElementById("calc-detail");
  const bonus = document.getElementById("calc-bonus");
  const mixLine = document.getElementById("calc-mix");
  const result = document.getElementById("calc-result");
  if (title) title.textContent = described.title;
  if (detail) {
    detail.textContent = described.detail;
    detail.hidden = !described.detail;
  }
  if (bonus) {
    bonus.textContent = described.bonus;
    bonus.hidden = !described.bonus;
  }
  if (result) {
    result.className = described.tone === "bad" ? "calc-result calc-result-bad" : "calc-result";
  }
  const pallets = document.getElementById("m-pallets");
  const loose = document.getElementById("m-loose");
  const trucks = document.getElementById("m-trucks");
  const left = document.getElementById("m-left");
  if (pallets) pallets.textContent = formatNumber(described.pallets);
  if (loose) loose.textContent = formatNumber(described.loose);
  if (trucks) trucks.textContent = formatNumber(described.fullTrucks);
  if (left) left.textContent = formatNumber(described.leftover);
  calcForm.querySelectorAll("[data-chip]").forEach((button) => {
    if (button.getAttribute("data-chip") === String(described.pallets)) button.setAttribute("data-active", "true");
    else button.removeAttribute("data-active");
  });
  if (mixLine) {
    mixLine.hidden = !described.mixText;
    mixLine.textContent = described.mixText;
  }
}

function initCalc() {
  if (!pieces || !calcForm) return;
  calcForm.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const stepButton = target.closest("[data-step]");
    const chipButton = target.closest("[data-chip]");
    if (stepButton && calcForm.contains(stepButton)) {
      const step = Number(stepButton.getAttribute("data-step"));
      if (!Number.isFinite(step)) return;
      const current = Math.max(0, Math.floor(Number(sanitizePieces(pieces.value)) || 0));
      const next = Math.max(0, Math.min(9999, current + step));
      pieces.value = String(next);
      renderCalc();
      return;
    }
    if (chipButton && calcForm.contains(chipButton)) {
      pieces.value = sanitizePieces(chipButton.getAttribute("data-chip") || "");
      renderCalc();
    }
  });
  pieces.addEventListener("input", () => {
    keepPiecesDigits(pieces);
    renderCalc();
  });
  [mix, secondOrder, laundry].forEach((input) => {
    if (input) input.addEventListener("change", renderCalc);
  });
  calcForm.addEventListener("submit", (event) => event.preventDefault());
  renderCalc();
}

function field(name) {
  return document.querySelector(`[name="${name}"]`);
}

function setInvalid(names) {
  ["company", "inn", "person", "phone", "email", "segment", "volume", "consent", "comment"].forEach((name) => {
    const input = field(name);
    if (input) input.setAttribute("aria-invalid", names.has(name) ? "true" : "false");
  });
}

function showAlert(id, messages) {
  const box = document.getElementById(id);
  if (!box) return;
  if (!messages.length) {
    box.hidden = true;
    box.textContent = "";
    return;
  }
  box.hidden = false;
  box.textContent = messages.join(" ");
}

function showFormAlert(form, message, tone = "error") {
  const box = form.querySelector(".form-alert");
  if (!box) return;
  if (!message) {
    box.hidden = true;
    box.textContent = "";
    box.classList.remove("form-alert--ok");
    return;
  }
  box.hidden = false;
  box.textContent = message;
  box.classList.toggle("form-alert--ok", tone === "ok");
}

function clearOrderStatus() {
  const status = document.getElementById("order-status");
  if (status) status.textContent = "";
}

function registrationErrorsFromFields(fields, requireConsent) {
  const errors = [];
  const company = asText(fields.company).trim();
  const person = asText(fields.person).trim();
  const phone = asText(fields.phone);
  const email = asText(fields.email).trim();
  const comment = asText(fields.comment).trim();
  const segment = asText(fields.segment);
  const volume = asText(fields.volume);
  if (company.length < 2 || company.length > 200) errors.push(["company", "Укажите название компании."]);
  const innMessage = innError(fields.inn);
  if (innMessage) errors.push(["inn", innMessage]);
  if (person.length < 2 || person.length > 120) errors.push(["person", "Укажите контактное лицо."]);
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 15 || phone.length > 40) errors.push(["phone", "Нужен телефон из 10–15 цифр."]);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) errors.push(["email", "Проверьте адрес почты."]);
  if (!SEGMENTS.some((item) => item.value === segment)) errors.push(["segment", "Выберите, кто заказывает."]);
  if (!VOLUMES.some((item) => item.value === volume)) errors.push(["volume", "Выберите ожидаемый объём."]);
  if (comment.length > 1000) errors.push(["comment", "Комментарий длиннее 1000 знаков."]);
  if (requireConsent && !fields.consent) errors.push(["consent", "Нужно согласие, чтобы сохранить заявку в этом браузере."]);
  return errors;
}

function registrationErrors(data) {
  return registrationErrorsFromFields({
    company: data.get("company"),
    inn: data.get("inn"),
    person: data.get("person"),
    phone: data.get("phone"),
    email: data.get("email"),
    segment: data.get("segment"),
    volume: data.get("volume"),
    comment: data.get("comment"),
    consent: data.get("consent"),
  }, true);
}

function fillAccountForm(account) {
  const form = document.getElementById("register");
  if (!form) return;
  ["company", "inn", "person", "phone", "email", "segment", "volume", "comment"].forEach((name) => {
    const input = form.elements.namedItem(name);
    if (input && "value" in input) input.value = account[name] || "";
  });
  const consent = form.elements.namedItem("consent");
  if (consent && "checked" in consent) consent.checked = true;
}

function renderAccount(account, focus) {
  const accountEl = document.getElementById("account");
  if (!accountEl) return;
  accountEl.replaceChildren();
  const kicker = document.createElement("p");
  kicker.className = "kicker";
  kicker.textContent = "Профиль компании";
  const heading = document.createElement("h3");
  heading.id = "account-heading";
  heading.tabIndex = -1;
  heading.textContent = account.company;
  const list = document.createElement("dl");
  list.className = "account-list";
  const inCabinetProfile = Boolean(document.getElementById("profile-discount"));
  const rows = [
    ["ИНН", account.inn],
    ["Контакт", account.person],
    ["Телефон", account.phone],
    ["Почта", account.email],
    ["Адрес доставки", "Не указан, уточнит менеджер"],
    ["Сегмент", labelOf(SEGMENTS, account.segment)],
    ["Ожидаемый объём", labelOf(VOLUMES, account.volume)],
  ];
  if (account.comment) rows.push(["Комментарий", account.comment]);
  if (!inCabinetProfile) {
    rows.push(["Инд. скидка", `${formatNumber(account.individualDiscountPercent ?? 0)}%`]);
    if (account.customVolumeBonusPercent != null) {
      rows.push(["Кэшбэк от 3001 шт", `${formatNumber(account.customVolumeBonusPercent)}%`]);
    }
  }
  const wideRows = new Set(["Адрес доставки", "Комментарий"]);
  rows.forEach(([title, value]) => {
    const wrap = document.createElement("div");
    if (wideRows.has(title)) wrap.className = "account-list-wide";
    const term = document.createElement("dt");
    term.textContent = title;
    const desc = document.createElement("dd");
    desc.textContent = value;
    wrap.append(term, desc);
    list.append(wrap);
  });
  const note = document.createElement("p");
  note.className = "sample-note";
  note.className = inCabinetProfile ? "hint account-cabinet-note" : "sample-note";
  note.textContent = inCabinetProfile
    ? "Данные компании хранятся в этом браузере. Скидку и тариф меняйте в блоке ниже."
    : account.segment === "social"
      ? "Для социального учреждения квартальная цена фиксируется договором и заменяет скидку на позиции, которые в него вошли. Заявка на сервер не отправляется."
      : "Заявка хранится в этом браузере и на сервер не отправляется.";
  const actions = document.createElement("div");
  actions.className = "actions";
  const erase = document.createElement("button");
  erase.type = "button";
  erase.className = "btn btn-ghost";
  erase.textContent = "Стереть черновик заявки";
  erase.addEventListener("click", eraseOrderDraft);
  actions.append(erase);
  if (inCabinetProfile) {
    accountEl.className = "account account--cabinet";
    accountEl.append(list, note, actions);
  } else {
    accountEl.className = "account";
    accountEl.append(kicker, heading, list, note, actions);
  }
  accountEl.hidden = false;
  if (focus) heading.focus();
}

function eraseOrderDraft() {
  const confirmed = window.confirm("Стереть текущую заявку и черновики в этом браузере? Аккаунты кабинета останутся.");
  if (!confirmed || !storage) return;
  const orderGone = storageRemove(storage, ORDER_KEY);
  const draftsGone = storageRemove(storage, DRAFTS_KEY);
  if (!orderGone || !draftsGone) {
    showAlert("order-alert", ["Браузер не дал стереть данные в этом устройстве."]);
    return;
  }
  showAlert("order-alert", []);
  paint({ resetForm: true });
  renderCalc();
}

function startEdit(account) {
  editing = true;
  fillAccountForm(account);
  showAlert("form-alert", []);
  setInvalid(new Set());
  paint();
  const company = field("company");
  if (company) company.focus();
}

function cancelEdit() {
  editing = false;
  showAlert("form-alert", []);
  setInvalid(new Set());
  paint();
}

function paint({ resetForm = false, focusAccount = false } = {}) {
  const account = readAccount();
  const form = document.getElementById("register");
  if (!form) {
    if (account) renderAccount(account, focusAccount);
    renderSecond(account);
    renderOrderLines();
    syncComment();
    renderOrderQuote();
    renderDrafts();
    renderCalc();
    renderAddStatus();
    refreshCabinetDashboard(account ? accountFromProfile(account) : null);
    return;
  }
  if (!account) editing = false;
  const title = document.getElementById("cabinet-title");
  const lede = document.getElementById("cabinet-lede");
  const submit = document.getElementById("register-submit");
  const cancel = document.getElementById("cancel-edit");
  if (account && !editing) {
    form.hidden = true;
    if (cancel) cancel.hidden = true;
    if (submit) submit.textContent = "Зарегистрировать компанию";
    if (title) title.textContent = LOGGED_TITLE;
    if (lede) {
      lede.textContent = loggedLede(account);
      lede.hidden = false;
    }
    renderAccount(account, focusAccount);
  } else if (account && editing) {
    form.hidden = false;
    if (cancel) cancel.hidden = false;
    if (submit) submit.textContent = "Сохранить изменения";
    if (title) title.textContent = "Правка данных компании";
    if (lede) {
      lede.textContent = loggedLede(account);
      lede.hidden = false;
    }
    renderAccount(account, false);
  } else {
    form.hidden = false;
    if (cancel) cancel.hidden = true;
    if (submit) submit.textContent = "Зарегистрировать компанию";
    const accountEl = document.getElementById("account");
    if (accountEl) {
      accountEl.hidden = true;
      accountEl.replaceChildren();
    }
    if (title && title.dataset.default) title.textContent = title.dataset.default;
    if (lede && lede.dataset.default) lede.textContent = lede.dataset.default;
    if (resetForm) form.reset();
    setInvalid(new Set());
  }
  renderSecond(account);
  renderOrderLines();
  syncComment();
  renderOrderQuote();
  renderDrafts();
  renderCalc();
  renderAddStatus();
  refreshCabinetDashboard(account ? accountFromProfile(account) : null);
}

function onRegister(event) {
  event.preventDefault();
  window.location.href = new URL("register/index.html", window.location.href).href;
}

function pendingArrivals(productId, now = new Date()) {
  return arrivals
    .filter((item) => {
      if (item.productId !== productId) return false;
      const end = Date.parse(`${item.iso}T23:59:59+03:00`);
      return Number.isFinite(end) && now.getTime() <= end;
    })
    .sort((a, b) => a.iso.localeCompare(b.iso));
}

function formatArrivalDate(iso) {
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/Moscow",
  }).format(new Date(`${iso}T12:00:00+03:00`));
}

function lineLabel(line) {
  const product = PRODUCTS.get(line.productId);
  const name = product ? product.name : "Позиция снята с каталога";
  if (isPalletProductId(line.productId)) {
    return `${name} — ${formatNumber(line.pieces)} ${palletLotWord(line.pieces)}`;
  }
  return `${name} — ${formatNumber(line.pieces)} шт.`;
}

function orderQuote(order, account) {
  if (!order.lines.length) {
    return {
      title: "В заявке пока нет позиций",
      detail: "Заявку собирают из каталога.",
      metrics: "",
      bonus: "",
      mix: "",
      bad: false,
      described: null,
      mixError: "",
    };
  }
  const catalogLines = order.lines.filter((line) => !isPalletProductId(line.productId));
  const palletLines = order.lines.filter((line) => isPalletProductId(line.productId));
  if (palletLines.length && !catalogLines.length) {
    const totalRub = palletLines.reduce((sum, line) => {
      const unit = LINE_PRICES.get(line.productId);
      return sum + (unit ? unit * line.pieces : 0);
    }, 0);
    const lots = palletLines.reduce((sum, line) => sum + line.pieces, 0);
    return {
      title: lots === 1 ? "Бронь паллета" : `Бронь паллетов: ${formatNumber(lots)}`,
      detail: totalRub > 0 ? `Ориентир по прайсу: ${formatNumber(Math.round(totalRub))} ₽` : "",
      metrics: "",
      bonus: "Менеджер подтвердит состав лота, остаток и срок отгрузки.",
      mix: "",
      bad: false,
      described: null,
      mixError: "",
    };
  }
  const enriched = catalogLines.map((line) => {
    const product = PRODUCTS.get(line.productId);
    return {
      pieces: line.pieces,
      laundry: Boolean(product && product.categorySlug === LAUNDRY_SLUG),
    };
  });
  const mixError = order.lines.length > 1 ? orderLinesError(order.lines) : "";
  const described = describeQuote(catalogLines.reduce((sum, line) => sum + line.pieces, 0), {
    mix: order.lines.length > 1 && !mixError,
    firstOrder: !(account && account.secondOrder),
    registered: Boolean(account),
    laundryMode: linesLaundryMode(enriched),
  });
  return {
    title: described.title,
    detail: described.detail,
    metrics: `Палет ${formatNumber(described.pallets)}, хвост ${formatNumber(described.loose)} шт, фур ${formatNumber(described.fullTrucks)}.`,
    bonus: mixError ? "" : described.bonus,
    mix: mixError || described.mixText,
    bad: described.tone === "bad" || Boolean(mixError),
    described,
    mixError,
  };
}

function syncCabinetOrderKind(order) {
  const panel = document.getElementById("cabinet-panel-order");
  const lede = document.getElementById("cabinet-lede");
  if (!panel) return;
  const catalogLines = order.lines.filter((line) => !isPalletProductId(line.productId));
  const palletLines = order.lines.filter((line) => isPalletProductId(line.productId));
  let kind = "empty";
  if (palletLines.length && !catalogLines.length) kind = "pallets";
  else if (catalogLines.length && !palletLines.length) kind = "catalog";
  else if (order.lines.length) kind = "mixed";
  panel.dataset.orderKind = kind;
  if (!lede) return;
  const account = readAccount();
  if (kind === "pallets") {
    lede.hidden = true;
    return;
  }
  lede.hidden = false;
  if (kind === "empty") {
    lede.textContent =
      "Корзина пуста. Добавьте позиции из каталога или паллет, затем «Отправить заявку» или сохраните черновик в браузере.";
  } else if (kind === "mixed") {
    lede.textContent =
      "Смешанная заявка: штучный опт и лотовые паллеты. Проверьте объём и состав перед отправкой менеджеру.";
  } else if (account) {
    lede.textContent = loggedLede(account);
  } else if (lede.dataset.default) {
    lede.textContent = lede.dataset.default;
  }
}

function renderOrderQuote() {
  const box = document.getElementById("order-quote");
  if (!box) return;
  const order = readOrder();
  syncCabinetOrderKind(order);
  const view = orderQuote(order, readAccount());
  const title = document.getElementById("order-title");
  const detail = document.getElementById("order-detail");
  const metrics = document.getElementById("order-metrics");
  const bonus = document.getElementById("order-bonus");
  const mixLine = document.getElementById("order-mix");
  if (title) title.textContent = view.title;
  if (detail) {
    detail.textContent = view.detail;
    detail.hidden = !view.detail;
  }
  if (metrics) {
    metrics.textContent = view.metrics;
    metrics.hidden = !view.metrics;
  }
  if (bonus) {
    bonus.textContent = view.bonus;
    bonus.hidden = !view.bonus;
  }
  if (mixLine) {
    mixLine.hidden = !view.mix;
    mixLine.textContent = view.mix;
  }
  box.className = view.bad
    ? "calc-result cabinet-order-summary calc-result-bad"
    : "calc-result cabinet-order-summary";
}

function buildOrderQtyStepper(productId, nameText, pieces, pallet) {
  const minPieces = minPiecesForProduct(productId);
  const stepDelta = pallet ? 1 : MIN_ORDER;
  const edit = document.createElement("div");
  edit.className = "order-line-qty";
  const stepper = document.createElement("div");
  stepper.className = "qty-stepper qty-stepper--compact order-line-stepper";
  stepper.setAttribute("role", "group");
  stepper.setAttribute("aria-label", pallet ? "Количество лотов" : "Количество штук");
  const minus = document.createElement("button");
  minus.type = "button";
  minus.className = "qty-step";
  minus.textContent = pallet ? "−1" : `−${MIN_ORDER}`;
  minus.setAttribute(
    "aria-label",
    pallet ? "Минус один лот" : `Минус ${formatNumber(MIN_ORDER)} штук`,
  );
  const input = document.createElement("input");
  input.className = "field-input qty-input";
  input.id = `order-qty-${productId}`;
  input.inputMode = "numeric";
  input.maxLength = pallet ? 4 : 6;
  input.autocomplete = "off";
  input.value = String(pieces);
  input.setAttribute("aria-label", pallet ? `Лотов, ${nameText}` : `Штук, ${nameText}`);
  const plus = document.createElement("button");
  plus.type = "button";
  plus.className = "qty-step";
  plus.textContent = pallet ? "+1" : `+${MIN_ORDER}`;
  plus.setAttribute(
    "aria-label",
    pallet ? "Плюс один лот" : `Плюс ${formatNumber(MIN_ORDER)} штук`,
  );
  const bumpAndSync = () => input.dispatchEvent(new Event("input", { bubbles: true }));
  minus.addEventListener("click", () => {
    bumpQtyInput(input, -stepDelta, minPieces);
    bumpAndSync();
  });
  plus.addEventListener("click", () => {
    bumpQtyInput(input, stepDelta, minPieces);
    bumpAndSync();
  });
  stepper.append(minus, input, plus);
  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "btn btn-ghost order-line-remove";
  remove.textContent = "Убрать";
  remove.setAttribute("aria-label", `Убрать ${nameText}`);
  edit.append(stepper, remove);
  return { edit, input, remove, minPieces };
}

function buildPalletOrderLine(line) {
  const product = PRODUCTS.get(line.productId);
  const nameText = product ? product.name : line.productId;
  const unit = LINE_PRICES.get(line.productId);
  const item = document.createElement("li");
  item.className = "order-line order-line--pallet";
  const row = document.createElement("div");
  row.className = "order-line-row";
  const body = document.createElement("div");
  body.className = "order-line-body";
  const name = document.createElement("strong");
  name.className = "order-line-name";
  name.textContent = nameText;
  const meta = document.createElement("p");
  meta.className = "order-line-meta";
  meta.textContent = unit
    ? `${formatLineMoney(unit)} за лот · ${formatLineMoney(unit * line.pieces)}`
    : `${formatNumber(line.pieces)} ${palletLotWord(line.pieces)}`;
  body.append(name, meta);
  const { edit, input, remove } = buildOrderQtyStepper(line.productId, nameText, line.pieces, true);
  row.append(body, edit);
  item.append(row);
  return { item, input, remove };
}

function buildCatalogOrderLine(line, nameText, product) {
  const item = document.createElement("li");
  item.className = "order-line order-line--catalog";
  const row = document.createElement("div");
  row.className = "order-line-row";
  const body = document.createElement("div");
  body.className = "order-line-body";
  const name = document.createElement("strong");
  name.className = "order-line-name";
  name.textContent = nameText;
  const meta = document.createElement("p");
  meta.className = "order-line-meta hint";
  meta.textContent = product ? product.pack : line.productId;
  body.append(name, meta);
  const { edit, input, remove } = buildOrderQtyStepper(line.productId, nameText, line.pieces, false);
  row.append(body, edit);
  item.append(row);
  return { item, input, remove };
}

function syncComment() {
  const comment = document.getElementById("order-comment");
  if (!comment || document.activeElement === comment) return;
  comment.value = readOrder().comment;
}

function removeOrderLine(productId) {
  const current = readOrder();
  current.lines = current.lines.filter((entry) => entry.productId !== productId);
  if (!writeOrder(current)) {
    showAlert("order-alert", ["Браузер не дал сохранить заявку в этом устройстве."]);
    return;
  }
  showAlert("order-alert", []);
  clearOrderStatus();
  renderOrderLines();
  renderOrderQuote();
  renderAddStatus();
}

function renderOrderLines() {
  const list = document.getElementById("order-lines");
  if (!list) return;
  const order = readOrder();
  syncCabinetOrderKind(order);
  list.replaceChildren();
  if (!order.lines.length) {
    const empty = document.createElement("li");
    empty.className = "order-line order-line--empty hint";
    empty.textContent = "Пока пусто. Добавьте товар из каталога, корзины или брони паллета.";
    list.append(empty);
    return;
  }
  order.lines.forEach((line) => {
    const product = PRODUCTS.get(line.productId);
    const nameText = product ? product.name : "Позиция снята с каталога";
    const attachRemove = (remove, productId, label) => {
      remove.addEventListener("click", () => removeOrderLine(productId));
      remove.setAttribute("aria-label", `Убрать ${label}`);
    };
    const minPieces = minPiecesForProduct(line.productId);
    const persistQty = (ok, opts) => {
      if (!ok) {
        showAlert("order-alert", ["Браузер не дал сохранить заявку в этом устройстве."]);
        return;
      }
      if (opts?.removed) {
        removeOrderLine(line.productId);
        return;
      }
      showAlert("order-alert", []);
      clearOrderStatus();
      renderOrderQuote();
      renderAddStatus();
    };
    if (isPalletProductId(line.productId)) {
      const { item, input, remove } = buildPalletOrderLine(line);
      attachRemove(remove, line.productId, nameText);
      const syncPalletMeta = () => {
        const unit = LINE_PRICES.get(line.productId);
        const meta = item.querySelector(".order-line-meta");
        const pieces = Number(sanitizePieces(input.value));
        if (meta && unit && pieces) {
          meta.textContent = `${formatLineMoney(unit)} за лот · ${formatLineMoney(unit * pieces)}`;
        }
      };
      bindLinePiecesInput(input, line.productId, minPieces, (ok, opts) => {
        persistQty(ok, opts);
        if (!opts?.removed) syncPalletMeta();
      });
      list.append(item);
      return;
    }
    const { item, input, remove } = buildCatalogOrderLine(line, nameText, product);
    attachRemove(remove, line.productId, nameText);
    bindLinePiecesInput(input, line.productId, minPieces, persistQty);
    pendingArrivals(line.productId).forEach((arrival) => {
      const note = document.createElement("p");
      note.className = "hint order-line-note";
      note.textContent = `Партия ${formatArrivalDate(arrival.iso)}: ${formatNumber(arrival.qty)} шт.`;
      item.append(note);
    });
    list.append(item);
  });
}

function renderSecond(account) {
  const note = document.getElementById("second-order-note");
  const button = document.getElementById("toggle-second");
  if (!note || !button) return;
  const palletOnly =
    document.getElementById("cabinet-panel-order")?.dataset.orderKind === "pallets";
  if (!account || palletOnly) {
    note.hidden = true;
    button.hidden = true;
    return;
  }
  note.hidden = false;
  button.hidden = false;
  button.textContent = account.secondOrder
    ? "Считать следующую заявку первой"
    : "Считать следующие заявки как второй заказ";
}

function toggleSecondOrder() {
  const account = readAccount();
  if (!account || !storage) return;
  if (!updateUserProfile(storage, account.email, { secondOrder: !account.secondOrder })) {
    showAlert("order-alert", ["Браузер не дал сохранить пометку в этом устройстве."]);
    return;
  }
  showAlert("order-alert", []);
  const lede = document.getElementById("cabinet-lede");
  const fresh = readAccount();
  if (lede && fresh && !editing) lede.textContent = loggedLede(fresh);
  renderSecond(readAccount());
  renderOrderQuote();
}

function formsubmitEndpoint() {
  const inbox = asText(FORMSUBMIT_INBOX).trim();
  if (!inbox) return "";
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inbox)) return inbox;
  if (/^[a-zA-Z0-9._@-]{8,}$/.test(inbox)) return inbox;
  return "";
}

function orderProblems(order, view) {
  const errors = [];
  if (!order.lines.length) errors.push(orderLinesError(order.lines));
  else if (view.mixError) errors.push(view.mixError);
  else if (!view.described || view.described.state !== "ok") errors.push(view.title);
  if (order.comment.trim().length > 1000) errors.push("Комментарий длиннее 1000 знаков.");
  return errors;
}

function mailLines(order) {
  return order.lines.map((line) => {
    const product = PRODUCTS.get(line.productId);
    const arrival = pendingArrivals(line.productId)[0];
    const pallet = isPalletProductId(line.productId);
    const qty = formatNumber(line.pieces);
    return {
      name: product ? product.name : line.productId,
      pack: product ? product.pack : "",
      pieces: qty,
      quantityLabel: pallet ? `${qty} ${palletLotWord(line.pieces)}` : `${qty} шт.`,
      arrival: arrival ? `${formatArrivalDate(arrival.iso)}, ${formatNumber(arrival.qty)} шт.` : "",
    };
  });
}

function buildCurrentOrderSubmission() {
  const order = readOrder();
  const account = readAccount();
  const view = orderQuote(order, account);
  const badge = cartBadgeFromOrder(order);
  const volumeLabel =
    badge.value > 0 ? badge.ariaLabel.replace(/ в корзине$/, "") : `${formatNumber(order.lines.reduce((s, l) => s + l.pieces, 0))} шт.`;
  return {
    account: {
      company: account.company,
      inn: account.inn,
      person: account.person,
      phone: account.phone,
      email: account.email,
      segment: labelOf(SEGMENTS, account.segment),
      volume: labelOf(VOLUMES, account.volume),
      comment: account.comment,
      secondOrder: account.secondOrder === true,
    },
    lines: mailLines(order),
    comment: order.comment.trim(),
    summary: {
      headline: `${volumeLabel}, ${view.title}`,
      title: view.title,
      detail: view.detail,
      metrics: view.metrics,
      bonus: view.bonus,
      mix: view.mix,
    },
  };
}

async function copyOrderToClipboard({ statusId = "order-status", alertId = "order-alert" } = {}) {
  const order = readOrder();
  const account = readAccount();
  const view = orderQuote(order, account);
  const errors = orderProblems(order, view);
  if (!account) {
    showAlert(alertId, ["Сначала войдите в кабинет, чтобы скопировать заявку с контактами."]);
    return;
  }
  if (errors.length) {
    showAlert(alertId, errors);
    return;
  }
  const text = buildOrderPlainText(buildCurrentOrderSubmission());
  const status = document.getElementById(statusId);
  try {
    await navigator.clipboard.writeText(text);
    showAlert(alertId, []);
    if (status) status.textContent = "Состав скопирован. Вставьте в письмо или мессенджер менеджеру.";
  } catch {
    showAlert(alertId, ["Браузер не дал скопировать текст. Выделите состав вручную."]);
  }
}

function setSending(sending) {
  const button = document.getElementById("send-order");
  if (!button) return;
  button.disabled = sending;
  button.textContent = sending ? "Отправляем…" : "Отправить заявку";
}

async function sendOrder() {
  const order = readOrder();
  const account = readAccount();
  const view = orderQuote(order, account);
  const errors = orderProblems(order, view);
  const inbox = formsubmitEndpoint();
  if (!account) errors.unshift("Сначала войдите в кабинет: менеджеру нужны название и контакты.");
  if (!inbox) errors.push("Почта менеджера на сайте не указана, письмо отправить некуда.");
  if (errors.length) {
    showAlert("order-alert", errors);
    clearOrderStatus();
    return;
  }
  const submission = buildOrderSubmission(buildCurrentOrderSubmission());
  setSending(true);
  showAlert("order-alert", []);
  clearOrderStatus();
  try {
    const response = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(inbox)}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        _subject: submission.subject,
        _template: "table",
        _captcha: "true",
        _replyto: account.email,
        email: account.email,
        ...submission.fields,
      }),
    });
    const payload = await response.json().catch(() => null);
    const result = submissionResult(payload);
    switch (result.kind) {
      case "sent":
        showAlert("order-alert", []);
        recordCabinetOrderOnSend();
        {
          const status = document.getElementById("order-status");
          if (status) status.textContent = result.message;
        }
        break;
      case "confirm":
      case "failed":
        showAlert("order-alert", [result.message]);
        break;
      default: {
        const unreachable = result.kind;
        throw new Error("Неизвестный ответ отправки: " + unreachable);
      }
    }
  } catch {
    showAlert("order-alert", ["Письмо не ушло. Проверьте интернет и попробуйте ещё раз."]);
  } finally {
    setSending(false);
  }
}

function saveDraft() {
  const order = readOrder();
  const view = orderQuote(order, readAccount());
  const errors = orderProblems(order, view);
  const comment = order.comment.trim();
  if (errors.length) {
    showAlert("order-alert", errors);
    clearOrderStatus();
    return;
  }
  const drafts = readDrafts();
  drafts.unshift({
    id: newDraftId(),
    createdAt: new Date().toISOString(),
    lines: order.lines.map((line) => ({ productId: line.productId, pieces: line.pieces })),
    comment,
    title: view.described.title,
  });
  if (!writeDrafts(storage, drafts.slice(0, 20))) {
    showAlert("order-alert", ["Браузер не дал сохранить черновик в этом устройстве."]);
    return;
  }
  showAlert("order-alert", []);
  const status = document.getElementById("order-status");
  if (status) status.textContent = "Черновик сохранён в этом браузере. Партию это не бронирует.";
  renderDrafts();
}

function openDraft(draft) {
  const order = {
    lines: mergeLines(draft.lines),
    comment: asText(draft.comment).trim().slice(0, 1000),
  };
  if (!writeOrder(order)) {
    showAlert("order-alert", ["Браузер не дал открыть черновик в этом устройстве."]);
    return;
  }
  showAlert("order-alert", []);
  clearOrderStatus();
  renderOrderLines();
  syncComment();
  renderOrderQuote();
  renderAddStatus();
  const heading = document.getElementById("order-heading");
  if (heading) heading.focus();
}

function draftTime(draft) {
  const time = document.createElement("time");
  const created = new Date(draft.createdAt || "");
  if (!Number.isNaN(created.getTime())) {
    time.dateTime = created.toISOString();
    time.textContent = new Intl.DateTimeFormat("ru-RU", { dateStyle: "medium", timeStyle: "short" }).format(created);
  }
  return time;
}

function removeDraftButton(draft) {
  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "btn btn-ghost";
  remove.textContent = "Удалить черновик";
  remove.addEventListener("click", () => {
    const saved = writeDrafts(storage, readDrafts().filter((entry) => entry.id !== draft.id));
    if (!saved) {
      showAlert("order-alert", ["Браузер не дал удалить черновик в этом устройстве."]);
      return;
    }
    showAlert("order-alert", []);
    renderDrafts();
  });
  return remove;
}

function renderLineDraft(draft) {
  const item = document.createElement("li");
  const sum = draft.lines.reduce((total, line) => total + line.pieces, 0);
  const title = document.createElement("strong");
  title.textContent = `${asText(draft.title) || "Заявка"} · ${formatNumber(sum)} шт.`;
  const meta = document.createElement("span");
  meta.textContent = draft.lines.map(lineLabel).join(", ");
  const comment = document.createElement("span");
  comment.textContent = asText(draft.comment);
  const open = document.createElement("button");
  open.type = "button";
  open.className = "btn btn-ghost";
  open.textContent = "Открыть в заявке";
  open.addEventListener("click", () => openDraft(draft));
  item.append(title, meta, comment, draftTime(draft), open, removeDraftButton(draft));
  if (!draft.comment) comment.remove();
  return item;
}

function renderLegacyDraft(draft) {
  const item = document.createElement("li");
  const title = document.createElement("strong");
  title.textContent = `${labelOf(CATEGORIES, draft.category) || "Категория"} · ${formatNumber(draft.pieces)} шт.`;
  const metaText = `${draft.mix === true ? "Микс. " : ""}${asText(draft.title)}`.trim();
  const meta = document.createElement("span");
  meta.textContent = metaText;
  const comment = document.createElement("span");
  comment.textContent = asText(draft.comment);
  item.append(title, meta, comment, draftTime(draft), removeDraftButton(draft));
  if (!metaText) meta.remove();
  if (!draft.comment) comment.remove();
  return item;
}

function renderDraftItem(draft) {
  const kind = Array.isArray(draft.lines) ? "lines" : "legacy";
  switch (kind) {
    case "lines":
      return renderLineDraft(draft);
    case "legacy":
      return renderLegacyDraft(draft);
    default:
      return assertNever(kind);
  }
}

function renderDrafts() {
  const list = document.getElementById("drafts");
  if (!list) return;
  const drafts = readDrafts();
  list.replaceChildren();
  if (!drafts.length) {
    const empty = document.createElement("li");
    empty.textContent = "Черновиков пока нет.";
    list.append(empty);
    return;
  }
  drafts.forEach((draft) => list.append(renderDraftItem(draft)));
}

function orderTotalPieces(order) {
  return order.lines.reduce((sum, line) => sum + line.pieces, 0);
}

let lastCartTotalPieces = 0;
let cartMotionReady = false;

function bumpCartCount(node) {
  if (!(node instanceof HTMLElement) || prefersReducedMotion()) return;
  node.classList.remove("motion-cart-bump");
  void node.offsetWidth;
  node.classList.add("motion-cart-bump");
  const onEnd = (event) => {
    if (event.animationName !== "motion-cart-pop") return;
    node.removeEventListener("animationend", onEnd);
    node.classList.remove("motion-cart-bump");
  };
  node.addEventListener("animationend", onEnd);
}

function renderAddStatus() {
  const order = readOrder();
  const { value: badgeTotal, ariaLabel } = cartBadgeFromOrder(order);
  document.querySelectorAll("[data-order-count]").forEach((node) => {
    const id = node.getAttribute("data-order-count");
    const line = order.lines.find((item) => item.productId === id);
    const pieces = line ? line.pieces : 0;
    node.textContent = formatNumber(pieces);
    const foot = node.closest("[data-order-status]");
    if (foot) foot.toggleAttribute("data-active", pieces > 0);
  });
  document.querySelectorAll("[data-order-cabinet-hint]").forEach((node) => {
    node.textContent = badgeTotal > 0
      ? `Сейчас ${ariaLabel} — отправить менеджеру`
      : "Составить заявку и отправить";
  });
  const paintCartCount = (node, count) => {
    if (!(node instanceof HTMLElement)) return;
    node.textContent = formatNumber(count);
    const empty = count === 0;
    node.classList.toggle("header-cart-count--empty", empty);
    node.toggleAttribute("hidden", empty);
    node.setAttribute("aria-label", ariaLabel);
  };
  const cartCount = document.getElementById("header-cart-count");
  if (cartCount) {
    paintCartCount(cartCount, badgeTotal);
    if (cartMotionReady && badgeTotal > lastCartTotalPieces) bumpCartCount(cartCount);
  }
  const mobileCount = document.getElementById("mobile-cart-count");
  if (mobileCount) {
    paintCartCount(mobileCount, badgeTotal);
    if (cartMotionReady && badgeTotal > lastCartTotalPieces) bumpCartCount(mobileCount);
  }
  const cartLink = document.getElementById("header-cart");
  if (cartLink instanceof HTMLElement) {
    cartLink.setAttribute(
      "aria-label",
      badgeTotal === 0 ? "Корзина" : `Корзина, ${ariaLabel}`,
    );
  }
  lastCartTotalPieces = badgeTotal;
  cartMotionReady = true;
}

function bumpQtyInput(input, delta, min = MIN_ORDER) {
  const current = Number(sanitizePieces(input.value)) || 0;
  const next = Math.min(999999, Math.max(min, current + delta));
  input.value = String(next);
}

function debounce(fn, ms) {
  let timer = 0;
  return (...args) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => fn(...args), ms);
  };
}

function bindLinePiecesInput(input, productId, min, onPersist) {
  const persistPieces = debounce(() => {
    const cleaned = sanitizePieces(input.value);
    if (!cleaned) return;
    const current = readOrder();
    const found = current.lines.find((entry) => entry.productId === productId);
    if (!found) return;
    let pieces = Number(cleaned);
    if (isPalletProductId(productId)) {
      const maxLots = PALLET_MAX_LOTS.get(productId);
      if (maxLots && pieces > maxLots) pieces = maxLots;
    }
    found.pieces = pieces;
    if (String(pieces) !== cleaned) input.value = String(pieces);
    if (!writeOrder(current)) {
      onPersist(false);
      return;
    }
    onPersist(true);
  }, 200);

  input.addEventListener("input", () => {
    keepPiecesDigits(input);
    persistPieces();
  });
  input.addEventListener("blur", () => {
    const cleaned = sanitizePieces(input.value);
    if (cleaned && Number(cleaned) >= min) return;
    if (cleaned && Number(cleaned) >= 1 && Number(cleaned) < min) {
      input.value = String(min);
      const current = readOrder();
      const found = current.lines.find((entry) => entry.productId === productId);
      if (found) {
        found.pieces = min;
        writeOrder(current);
      }
      onPersist(true);
      return;
    }
    const current = readOrder();
    current.lines = current.lines.filter((entry) => entry.productId !== productId);
    writeOrder(current);
    onPersist(true, { removed: true });
  });
}

function initAddToOrder() {
  document.querySelectorAll(".add-line").forEach((form) => {
    const input = form.querySelector('input[name="pieces"]');
    if (!(input instanceof HTMLInputElement)) return;
    const productId = form.getAttribute("data-product") || "";
    const minAdd = minPiecesForProduct(productId);
    input.addEventListener("input", () => keepPiecesDigits(input));
    form.querySelectorAll("[data-qty-delta]").forEach((control) => {
      control.addEventListener("click", () => {
        const delta = Number(control.getAttribute("data-qty-delta"));
        if (!Number.isFinite(delta)) return;
        bumpQtyInput(input, delta, minAdd);
        input.focus();
      });
    });
    form.querySelectorAll("[data-qty-set]").forEach((control) => {
      control.addEventListener("click", () => {
        const value = Number(control.getAttribute("data-qty-set"));
        if (!Number.isFinite(value) || value < minAdd) return;
        input.value = String(value);
        input.focus();
      });
    });
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const added = Number(sanitizePieces(input.value));
      if (!PRODUCTS.has(productId)) {
        showFormAlert(form, "Этой позиции нет в каталоге.");
        return;
      }
      const palletLine = isPalletProductId(productId);
      if (!added) {
        showFormAlert(form, palletLine ? "Укажите число лотов." : "Укажите число штук.");
        input.focus();
        return;
      }
      if (added < minAdd) {
        showFormAlert(
          form,
          palletLine
            ? "Для паллета укажите не меньше 1 лота."
            : `Минимум для мелкого опта — ${formatNumber(MIN_ORDER)} шт.`,
        );
        input.focus();
        return;
      }
      const order = readOrder();
      const found = order.lines.find((line) => line.productId === productId);
      const next = (found ? found.pieces : 0) + added;
      if (next > 999999) {
        showFormAlert(
          form,
          palletLine
            ? "В корзине не больше 9999 лотов одной позиции."
            : "В заявке не больше 999999 штук одной позиции.",
        );
        return;
      }
      const maxLots = Number(form.getAttribute("data-pallet-max-lots"));
      let finalNext = next;
      if (palletLine && Number.isFinite(maxLots) && maxLots > 0 && next > maxLots) {
        finalNext = maxLots;
        showFormAlert(
          form,
          `По витрине на этот лот — ${formatNumber(maxLots)} ${palletLotWord(maxLots)}. В корзине будет не больше.`,
        );
      }
      if (found) found.pieces = finalNext;
      else order.lines.push({ productId, pieces: finalNext });
      if (!writeOrder(order)) {
        showFormAlert(form, "Браузер не дал сохранить заявку в этом устройстве.");
        return;
      }
      const inCart = finalNext;
      const unit = palletLine ? palletLotWord(inCart) : "шт.";
      if (!(palletLine && Number.isFinite(maxLots) && maxLots > 0 && next > maxLots)) {
        showFormAlert(form, `Добавлено — в позиции ${formatNumber(inCart)} ${unit}`, "ok");
      }
      window.setTimeout(() => showFormAlert(form, ""), 4000);
      renderAddStatus();
      if (document.getElementById("order-lines")) {
        renderOrderLines();
        renderOrderQuote();
      }
      renderCartPage();
    });
  });
  renderAddStatus();
}

function formatLineMoney(value) {
  return `${formatNumber(Math.round(value))} ₽`;
}

function paintCartTotals() {
  const order = readOrder();
  const itemsMeta = document.getElementById("cart-items-meta");
  const sumBox = document.getElementById("cart-sum");
  const sumValue = document.getElementById("cart-sum-value");
  let sum = 0;
  order.lines.forEach((line) => {
    const unit = LINE_PRICES.get(line.productId);
    if (unit) sum += unit * line.pieces;
  });
  if (itemsMeta) {
    itemsMeta.textContent = cartItemsMetaText(order);
  }
  if (sumBox && sumValue) {
    if (sum > 0) {
      sumValue.textContent = formatLineMoney(sum);
      sumBox.hidden = false;
    } else {
      sumBox.hidden = true;
      sumValue.textContent = "";
    }
  }
}

function bindCartCopyOrder() {
  const copy = document.getElementById("cart-copy-order");
  if (!copy || copy.dataset.bound === "1") return;
  copy.dataset.bound = "1";
  copy.addEventListener("click", async () => {
    const hint = document.querySelector(".cart-lede");
    const order = readOrder();
    if (!order.lines.length) {
      if (hint) hint.textContent = "Корзина пуста. Добавьте позиции из каталога или паллет.";
      return;
    }
    if (!readAccount()) {
      if (hint) {
        hint.textContent = "Чтобы скопировать заявку с контактами, войдите в кабинет.";
      }
      return;
    }
    const view = orderQuote(order, readAccount());
    const errors = orderProblems(order, view);
    if (errors.length) {
      if (hint) hint.textContent = errors[0];
      return;
    }
    try {
      await navigator.clipboard.writeText(buildOrderPlainText(buildCurrentOrderSubmission()));
      if (hint) {
        hint.textContent =
          "Состав скопирован. Вставьте в мессенджер или оформите отправку в кабинете.";
      }
    } catch {
      if (hint) hint.textContent = "Не удалось скопировать. Откройте кабинет и используйте кнопку там.";
    }
  });
}

function renderCartPage() {
  bindCartCopyOrder();
  const list = document.getElementById("cart-lines");
  if (!list) return;
  const order = readOrder();
  list.replaceChildren();
  const title = document.getElementById("cart-quote-title");
  const detail = document.getElementById("cart-quote-detail");
  const metrics = document.getElementById("cart-quote-metrics");
  const mixLine = document.getElementById("cart-quote-mix");
  const quoteBox = document.getElementById("cart-quote");
  const view = orderQuote(order, readAccount());

  if (title) title.textContent = view.title;
  if (detail) {
    detail.textContent = view.detail;
    detail.hidden = !view.detail;
  }
  if (metrics) {
    metrics.textContent = view.metrics;
    metrics.hidden = !view.metrics;
  }
  if (mixLine) {
    mixLine.textContent = view.mix;
    mixLine.hidden = !view.mix;
  }
  if (quoteBox) {
    quoteBox.className = view.bad
      ? "calc-result cart-quote calc-result-bad"
      : "calc-result cart-quote";
  }

  const itemsMeta = document.getElementById("cart-items-meta");
  const sumBox = document.getElementById("cart-sum");
  const sumValue = document.getElementById("cart-sum-value");
  const panel = document.getElementById("cart-panel");

  const resetAsideMoney = () => {
    if (sumBox) sumBox.hidden = true;
    if (sumValue) sumValue.textContent = "";
    if (itemsMeta) itemsMeta.textContent = "";
    if (panel) panel.classList.add("cart-panel--empty");
  };

  if (!order.lines.length) {
    resetAsideMoney();
    const empty = document.createElement("li");
    empty.className = "cart-lines-empty";
    const emptyTitle = document.createElement("p");
    emptyTitle.textContent = "Корзина пуста";
    const emptyHint = document.createElement("p");
    emptyHint.className = "hint";
    emptyHint.textContent = "Добавьте штуки из каталога или лотовый паллет.";
    empty.append(emptyTitle, emptyHint);
    list.append(empty);
    return;
  }

  if (panel) panel.classList.remove("cart-panel--empty");

  order.lines.forEach((line) => {
    const product = PRODUCTS.get(line.productId);
    const pallet = isPalletProductId(line.productId);
    const minPieces = minPiecesForProduct(line.productId);
    const unit = LINE_PRICES.get(line.productId);
    const lineSum = unit ? unit * line.pieces : null;
    const nameText = product ? product.name : line.productId;
    const item = document.createElement("li");
    item.className = pallet ? "cart-line cart-line--pallet" : "cart-line";
    const row = document.createElement("div");
    row.className = "cart-line-row";
    const body = document.createElement("div");
    body.className = "cart-line-body";
    const name = document.createElement("strong");
    name.className = "cart-line-name";
    name.textContent = nameText;
    const meta = document.createElement("span");
    meta.className = "cart-line-meta";
    meta.textContent = pallet
      ? lineSum != null
        ? `${formatLineMoney(unit)} за лот · ${formatLineMoney(lineSum)}`
        : `${formatNumber(line.pieces)} ${palletLotWord(line.pieces)}`
      : `${formatNumber(line.pieces)} шт${lineSum != null ? ` · ${formatLineMoney(lineSum)}` : ""}`;
    body.append(name, meta);
    const qty = document.createElement("div");
    qty.className = "cart-line-qty";
    const stepDelta = pallet ? 1 : MIN_ORDER;
    const stepper = document.createElement("div");
    stepper.className = "qty-stepper qty-stepper--compact cart-line-stepper";
    stepper.setAttribute("role", "group");
    stepper.setAttribute("aria-label", pallet ? "Количество лотов" : "Количество штук");
    const minus = document.createElement("button");
    minus.type = "button";
    minus.className = "qty-step";
    minus.textContent = pallet ? "−1" : `−${MIN_ORDER}`;
    minus.setAttribute(
      "aria-label",
      pallet ? "Минус один лот" : `Минус ${formatNumber(MIN_ORDER)} штук`,
    );
    const inputId = `cart-qty-${line.productId}`;
    const input = document.createElement("input");
    input.className = "field-input qty-input";
    input.id = inputId;
    input.inputMode = "numeric";
    input.maxLength = pallet ? 4 : 6;
    input.autocomplete = "off";
    input.value = String(line.pieces);
    input.setAttribute("aria-label", pallet ? `Лотов, ${nameText}` : `Штук, ${nameText}`);
    const plus = document.createElement("button");
    plus.type = "button";
    plus.className = "qty-step";
    plus.textContent = pallet ? "+1" : `+${MIN_ORDER}`;
    plus.setAttribute(
      "aria-label",
      pallet ? "Плюс один лот" : `Плюс ${formatNumber(MIN_ORDER)} штук`,
    );
    const bumpAndSync = () => {
      input.dispatchEvent(new Event("input", { bubbles: true }));
    };
    minus.addEventListener("click", () => {
      bumpQtyInput(input, -stepDelta, minPieces);
      bumpAndSync();
    });
    plus.addEventListener("click", () => {
      bumpQtyInput(input, stepDelta, minPieces);
      bumpAndSync();
    });
    stepper.append(minus, input, plus);
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "btn btn-ghost cart-line-remove";
    remove.textContent = "Удалить";
    remove.setAttribute("aria-label", `Удалить ${nameText}`);
    remove.addEventListener("click", () => {
      const current = readOrder();
      current.lines = current.lines.filter((entry) => entry.productId !== line.productId);
      writeOrder(current);
      renderAddStatus();
      renderCartPage();
      renderOrderLines();
      renderOrderQuote();
    });
    const syncCartMeta = () => {
      const count = Number(sanitizePieces(input.value));
      if (!count) return;
      if (pallet && unit) {
        meta.textContent = `${formatLineMoney(unit)} за лот · ${formatLineMoney(unit * count)}`;
      } else if (!pallet && unit) {
        meta.textContent = `${formatNumber(count)} шт · ${formatLineMoney(unit * count)}`;
      }
    };
    bindLinePiecesInput(input, line.productId, minPieces, (_ok, opts) => {
      if (opts?.removed) {
        renderAddStatus();
        renderCartPage();
        renderOrderLines();
        renderOrderQuote();
        return;
      }
      syncCartMeta();
      renderAddStatus();
      paintCartTotals();
      renderOrderQuote();
    });
    qty.append(stepper, remove);
    row.append(body, qty);
    item.append(row);
    list.append(item);
  });

  paintCartTotals();
}

function initArrivalsPreorder() {
  document.querySelectorAll("[data-preorder]").forEach((button) => {
    button.addEventListener("click", () => {
      const productId = button.getAttribute("data-preorder");
      const registerHref = button.getAttribute("data-register-href");
      if (!productId) return;
      if (readAccount() && storage) {
        applyPreorderToOrder(storage, productId);
        renderAddStatus();
        renderCartPage();
        const cartLink = document.getElementById("header-cart");
        if (cartLink instanceof HTMLAnchorElement) {
          window.location.href = cartLink.href;
          return;
        }
      }
      if (registerHref) window.location.href = registerHref;
    });
  });
}

function initCabinet() {
  const form = document.getElementById("register");
  const hasOrder = document.getElementById("order");
  if (!form && !hasOrder) return;
  const title = document.getElementById("cabinet-title");
  const lede = document.getElementById("cabinet-lede");
  if (title) title.dataset.default = title.textContent;
  if (lede) lede.dataset.default = lede.textContent;
  const cancel = document.getElementById("cancel-edit");
  if (cancel) cancel.addEventListener("click", cancelEdit);
  const save = document.getElementById("save-draft");
  if (save) save.addEventListener("click", saveDraft);
  const send = document.getElementById("send-order");
  if (send) send.addEventListener("click", sendOrder);
  const copyOrder = document.getElementById("copy-order");
  if (copyOrder) copyOrder.addEventListener("click", () => copyOrderToClipboard());
  const toggle = document.getElementById("toggle-second");
  if (toggle) toggle.addEventListener("click", toggleSecondOrder);
  const comment = document.getElementById("order-comment");
  if (comment) {
    const saveComment = debounce(() => {
      const order = readOrder();
      order.comment = comment.value.slice(0, 1000);
      if (!writeOrder(order)) {
        showAlert("order-alert", ["Браузер не дал сохранить заявку в этом устройстве."]);
        return;
      }
      showAlert("order-alert", []);
      clearOrderStatus();
    }, 250);
    comment.addEventListener("input", saveComment);
  }
  form?.addEventListener("submit", onRegister);
  paint();
}

function resolveKabinetEntry(gate) {
  if (!gate) return { ok: false, redirected: false, preorderApplied: false };
  if (!storage) {
    gate.hidden = false;
    gate.textContent =
      "Браузер не сохраняет данные сайта. Разрешите хранение для этого адреса и откройте кабинет снова.";
    return { ok: false, redirected: false, preorderApplied: false };
  }
  const profile = readAccount();
  if (!profile) {
    const login = kabinetRootUrl("login/index.html");
    login.search = window.location.search;
    window.location.replace(login.href);
    return { ok: false, redirected: true, preorderApplied: false };
  }
  gate.hidden = true;
  const dashboard = document.getElementById("client-dashboard");
  if (dashboard instanceof HTMLElement) dashboard.hidden = false;
  const preorderApplied = applyCabinetPreorderIfNeeded();
  return { ok: true, redirected: false, preorderApplied };
}

async function boot() {
  const kabinetGate = document.getElementById("cabinet-auth-gate");
  let preorderApplied = false;
  try {
    if (kabinetGate) {
      const entry = resolveKabinetEntry(kabinetGate);
      if (!entry.ok) return;
      preorderApplied = entry.preorderApplied;
    }
  } catch (error) {
    console.error(error);
    if (kabinetGate) {
      kabinetGate.hidden = false;
      kabinetGate.textContent = "Не удалось открыть кабинет. Обновите страницу или войдите снова.";
      const login = kabinetRootUrl("login/index.html");
      kabinetGate.append(document.createElement("br"));
      const link = document.createElement("a");
      link.href = login.href;
      link.textContent = "Перейти ко входу";
      kabinetGate.append(link);
    }
    return;
  }

  closeMobileNav();
  initCalc();
  if (document.querySelector(".add-line")) initAddToOrder();
  initPageTransitions();
  initSiteSplash();
  initMotionUi();
  initCatalogFilters();
  initProductGallery();
  initPalletsPage();
  initArrivalsPreorder();
  if (document.getElementById("cart-lines")) renderCartPage();
  initCabinet();
  const profile = readAccount();
  if (preorderApplied) paint();
  if (document.getElementById("client-dashboard")) {
    initCabinetDashboard({
      storage,
      email: profile?.email ?? "",
      readAccount: () => {
        const current = readAccount();
        return current ? accountFromProfile(current) : null;
      },
      readOrder,
      readJson,
      writeJson,
      writeUserOrders,
      writeAccount: (account) => {
        const current = readAccount();
        if (!current || !storage) return false;
        return updateUserProfile(storage, current.email, account);
      },
      paint,
      showAlert,
      writeOrder,
      renderAddStatus,
    });
  }
  if (kabinetGate && storage && readAccount()) {
    initCabinetTabs({
      onLogout: () => {
        logoutUser(storage);
        window.location.href = kabinetRootUrl("login/index.html").href;
      },
    });
  }
}

boot();
