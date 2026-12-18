import { pallets, palletProductId } from "../data/pallets.js";
import { formatNumber, isPalletProductId } from "./pricing.js";
import {
  bonusBalanceRubFromOrders,
  clampPercent,
  countCompletedOrders,
  orderPayment,
} from "./bonuses.js";
import { loadUserOrders } from "./cabinet-store.js";
import {
  DEMO_RUB_PER_PIECE,
  createOrderFromCart,
  upsertStoredOrder,
} from "./orders.js";

function parseOptionalProfilePercent(raw) {
  const text = String(raw ?? "").trim();
  if (!text) return null;
  const n = Number(text.replace(",", "."));
  if (!Number.isFinite(n)) return null;
  return clampPercent(n);
}

function formatMoney(value) {
  return `${formatNumber(Math.round(Number(value) || 0))} ₽`;
}

function formatPercent(value) {
  if (value == null || !Number.isFinite(value)) return "—";
  return `${formatNumber(value)}%`;
}

let state = null;

function allOrders() {
  if (!state?.storage || !state.email) return [];
  return loadUserOrders(state.storage, state.email);
}

function persistOrders(orders) {
  if (!state?.storage || !state.email || !state.writeUserOrders) return false;
  return state.writeUserOrders(state.storage, state.email, orders);
}

function renderCabinetWelcome(account) {
  const welcome = document.getElementById("cabinet-welcome");
  const company = document.getElementById("cabinet-welcome-company");
  const ordersEl = document.getElementById("welcome-orders");
  const balanceEl = document.getElementById("welcome-balance");
  if (!welcome || !company) return;
  if (!account) {
    welcome.hidden = true;
    return;
  }
  welcome.hidden = false;
  company.textContent = account.company || account.email || "Компания";
  const orders = allOrders();
  if (ordersEl) ordersEl.textContent = formatNumber(orders.length);
  if (balanceEl) balanceEl.textContent = formatMoney(bonusBalanceRubFromOrders(orders));
}

function renderSummary(account) {
  const bar = document.getElementById("dashboard-summary");
  if (!bar) return;
  const orders = allOrders();
  const discount = document.getElementById("summary-discount");
  const balance = document.getElementById("summary-balance");
  const count = document.getElementById("summary-orders");
  const completed = document.getElementById("summary-completed");
  if (discount) discount.textContent = formatPercent(account.individualDiscountPercent ?? 0);
  if (balance) balance.textContent = formatMoney(bonusBalanceRubFromOrders(orders));
  if (count) count.textContent = formatNumber(orders.length);
  if (completed) completed.textContent = formatNumber(countCompletedOrders(orders));
  bar.hidden = false;
}

const PALLETS_BY_PRODUCT_ID = new Map(
  pallets.map((pallet) => [palletProductId(pallet.id), pallet]),
);

function renderPalletReservations() {
  const list = document.getElementById("pallet-reservations-list");
  const empty = document.getElementById("pallet-reservations-empty");
  if (!list || !empty || !state?.readOrder) return;

  const order = state.readOrder();
  const lines = (order?.lines ?? []).filter((line) => isPalletProductId(line.productId));
  list.replaceChildren();

  if (!lines.length) {
    list.hidden = true;
    empty.hidden = false;
    return;
  }
  empty.hidden = true;
  list.hidden = false;

  lines.forEach((line) => {
    const pallet = PALLETS_BY_PRODUCT_ID.get(line.productId);
    const title = pallet?.title || line.productId;
    const price = pallet?.priceRub;

    const card = document.createElement("article");
    card.className = "cabinet-pallet-card";
    const head = document.createElement("h3");
    head.className = "cabinet-pallet-card-title";
    head.textContent = pallet ? `Паллет «${title}»` : title;
    const dl = document.createElement("dl");
    dl.className = "order-card-meta";
    const lots = line.pieces;
    const lotLabel =
      lots === 1 ? "1 паллет" : lots < 5 ? `${formatNumber(lots)} паллета` : `${formatNumber(lots)} паллетов`;
    const totalRub = price != null ? price * lots : null;
    const rows = [
      ["Статус", `В заявке, ${lotLabel}`],
      [
        "Стоимость",
        totalRub != null
          ? `${formatNumber(totalRub)} ₽`
          : price != null
            ? `${formatNumber(price)} ₽ за лот`
            : "По прайсу паллета",
      ],
    ];
    rows.forEach(([dt, dd]) => {
      const block = document.createElement("div");
      const term = document.createElement("dt");
      term.textContent = dt;
      const desc = document.createElement("dd");
      desc.textContent = dd;
      block.append(term, desc);
      dl.append(block);
    });
    card.append(head, dl);
    list.append(card);
  });
}

function renderBonusHistory() {
  const empty = document.getElementById("bonus-history-empty");
  const wrap = document.getElementById("bonus-history-wrap");
  const tbody = document.getElementById("bonus-history-body");
  if (!empty || !wrap || !tbody) return;

  const orders = allOrders().filter((item) => item.status === "выполнен" && (Number(item.cashbackRub) || 0) > 0);
  tbody.replaceChildren();

  if (!orders.length) {
    wrap.hidden = true;
    empty.hidden = false;
    return;
  }
  empty.hidden = true;
  wrap.hidden = false;

  orders.forEach((order) => {
    const tr = document.createElement("tr");
    [order.date, `№ ${order.number}`, formatMoney(order.cashbackRub)].forEach((text) => {
      const td = document.createElement("td");
      td.textContent = text;
      tr.append(td);
    });
    tbody.append(tr);
  });
}

function renderOrdersTable() {
  const wrap = document.getElementById("orders-history");
  const empty = document.getElementById("orders-empty");
  const table = document.getElementById("orders-table");
  const cards = document.getElementById("orders-cards");
  if (!wrap || !empty || !table || !cards) return;

  const orders = allOrders();
  const tbody = table.querySelector("tbody");
  if (!tbody) return;
  tbody.replaceChildren();
  cards.replaceChildren();

  if (!orders.length) {
    wrap.hidden = true;
    empty.hidden = false;
    return;
  }
  empty.hidden = true;
  wrap.hidden = false;

  orders.forEach((order) => {
    function repeatOrderToCart() {
      if (!state?.writeOrder) return;
      const lines = Array.isArray(order.lines) && order.lines.length
        ? order.lines
        : [{ productId: "synergetic-gel-universal-5l", pieces: Math.max(50, order.pieces) }];
      const ok = state.writeOrder({ lines: lines.map((line) => ({ ...line })), comment: "" });
      if (!ok) {
        state.showAlert?.("dashboard-alert", ["Браузер не дал сохранить корзину."]);
        return;
      }
      state.showAlert?.("dashboard-alert", [`Состав заказа № ${order.number} скопирован в корзину.`]);
      state.renderAddStatus?.();
      const cartUrl = new URL("../korzina/index.html", window.location.href);
      window.location.href = cartUrl.href;
    }

    const tr = document.createElement("tr");
    [
      order.number,
      order.date,
      formatNumber(order.pieces),
      formatMoney(order.sumRub),
      order.status,
    ].forEach((text) => {
      const td = document.createElement("td");
      td.textContent = text;
      tr.append(td);
    });
    const repeat = document.createElement("td");
    const repeatBtn = document.createElement("button");
    repeatBtn.type = "button";
    repeatBtn.className = "btn btn-ghost btn-repeat-order";
    repeatBtn.textContent = "В корзину";
    repeatBtn.addEventListener("click", repeatOrderToCart);
    repeat.append(repeatBtn);
    tr.append(repeat);
    tbody.append(tr);

    const card = document.createElement("article");
    card.className = "order-card";
    const title = document.createElement("h4");
    title.textContent = `№ ${order.number}`;
    const dl = document.createElement("dl");
    dl.className = "order-card-meta";
    [
      ["Дата", order.date],
      ["Штук", formatNumber(order.pieces)],
      ["Сумма", formatMoney(order.sumRub)],
      ["Статус", order.status],
    ].forEach(([dt, dd]) => {
      const block = document.createElement("div");
      const term = document.createElement("dt");
      term.textContent = dt;
      const desc = document.createElement("dd");
      desc.textContent = dd;
      block.append(term, desc);
      dl.append(block);
    });
    const repeatCard = document.createElement("button");
    repeatCard.type = "button";
    repeatCard.className = "btn btn-ghost btn-repeat-order";
    repeatCard.textContent = "Повторить в корзину";
    repeatCard.addEventListener("click", repeatOrderToCart);
    card.append(title, dl, repeatCard);
    cards.append(card);
  });
}

function renderBonusCalc(account) {
  const piecesInput = document.getElementById("bonus-pieces");
  const sumInput = document.getElementById("bonus-sum");
  const title = document.getElementById("bonus-calc-title");
  const detail = document.getElementById("bonus-calc-detail");
  const hint = document.getElementById("bonus-calc-hint");
  const box = document.getElementById("bonus-calc-result");
  if (!piecesInput || !sumInput || !title || !detail || !hint || !box) return;

  const pieces = Math.max(0, Math.floor(Number(String(piecesInput.value).replace(/\D/g, "")) || 0));
  const gross = Math.max(0, Math.floor(Number(String(sumInput.value).replace(/\D/g, "")) || 0));
  const completed = countCompletedOrders(allOrders());
  const pay = orderPayment({
    grossSumRub: gross,
    individualDiscountPercent: account.individualDiscountPercent ?? 0,
    pieces,
    completedOrderCount: completed,
    customVolumeBonusPercent: account.customVolumeBonusPercent,
  });

  title.textContent = pay.cashbackPercent != null
    ? `Кэшбэк ${formatPercent(pay.cashbackPercent)}`
    : "Процент уточняется";
  detail.textContent = `К оплате ${formatMoney(pay.toPayRub)}. На баланс ${formatMoney(pay.cashbackRub)}.`;
  hint.textContent = pay.hint;
  hint.hidden = !pay.hint;
  box.className = pay.hint ? "calc-result calc-result-bad" : "calc-result";
}

function bindProfileFields(account) {
  const discount = document.getElementById("profile-discount");
  const custom = document.getElementById("profile-custom-bonus");
  if (discount) discount.value = account.individualDiscountPercent != null ? String(account.individualDiscountPercent) : "";
  if (custom) custom.value = account.customVolumeBonusPercent != null ? String(account.customVolumeBonusPercent) : "";
}

export function refreshCabinetDashboard(account) {
  const root = document.getElementById("client-dashboard");
  if (!root) return;
  root.hidden = !account;
  if (!account) return;
  bindProfileFields(account);
  renderCabinetWelcome(account);
  renderSummary(account);
  renderOrdersTable();
  renderBonusHistory();
  renderPalletReservations();
  renderBonusCalc(account);
}

export function recordCabinetOrderOnSend() {
  if (!state) return;
  const account = state.readAccount();
  const order = state.readOrder();
  if (!account || !order.lines.length || !state.storage || !state.email) return;
  const created = createOrderFromCart({
    lines: order.lines,
    account,
    existingOrders: allOrders(),
    rubPerPiece: DEMO_RUB_PER_PIECE,
  });
  const next = upsertStoredOrder(allOrders(), created);
  persistOrders(next);
  refreshCabinetDashboard(account);
}

export function profilePercentsFromDashboard() {
  const discount = document.getElementById("profile-discount");
  const custom = document.getElementById("profile-custom-bonus");
  return {
    individualDiscountPercent: parseOptionalProfilePercent(discount?.value) ?? 0,
    customVolumeBonusPercent: parseOptionalProfilePercent(custom?.value),
  };
}

export function initCabinetDashboard(deps) {
  if (!document.getElementById("client-dashboard")) return;
  state = deps;

  document.getElementById("save-profile-bonuses")?.addEventListener("click", () => {
    const account = state.readAccount();
    if (!account) return;
    const percents = profilePercentsFromDashboard();
    const next = { ...account, ...percents };
    if (!state.writeAccount(next)) {
      state.showAlert("dashboard-alert", ["Браузер не дал сохранить поля кабинета."]);
      return;
    }
    state.showAlert("dashboard-alert", []);
    state.paint?.();
    refreshCabinetDashboard(state.readAccount());
  });

  ["bonus-pieces", "bonus-sum"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", () => {
      const account = state.readAccount();
      if (account) renderBonusCalc(account);
    });
  });

  document.getElementById("bonus-calc-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const account = state.readAccount();
    if (account) renderBonusCalc(account);
  });

  refreshCabinetDashboard(state.readAccount());
}