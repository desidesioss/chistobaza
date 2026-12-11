import {
  amountAfterIndividualDiscount,
  cashbackRubFromNet,
  countCompletedOrders,
  resolveCashbackPercent,
} from "./bonuses.js";

export const ORDERS_STORAGE_KEY = "belizna.orders.v1";

/** Демо: оценка суммы новой заявки без каталожных цен (см. README). */
export const DEMO_RUB_PER_PIECE = 1200;

function asText(value) {
  return typeof value === "string" ? value : "";
}

export function validOrder(item) {
  if (!item || typeof item !== "object" || Array.isArray(item)) return false;
  if (typeof item.id !== "string" || !item.id) return false;
  if (typeof item.number !== "string" || !item.number) return false;
  if (typeof item.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(item.date)) return false;
  if (!Number.isInteger(item.pieces) || item.pieces < 1) return false;
  if (!Number.isFinite(item.sumRub) || item.sumRub < 0) return false;
  const status = asText(item.status);
  if (!["новый", "в работе", "выполнен", "отменён"].includes(status)) return false;
  if (item.lines != null) {
    if (!Array.isArray(item.lines)) return false;
    for (const line of item.lines) {
      if (!line || typeof line.productId !== "string" || !line.productId) return false;
      if (!Number.isInteger(line.pieces) || line.pieces < 1) return false;
    }
  }
  return true;
}

export function readStoredOrders(readJson) {
  const data = readJson(ORDERS_STORAGE_KEY);
  if (!Array.isArray(data)) return [];
  return data.filter(validOrder);
}

/**
 * CRM: заменить loadOrders() / data source
 * @param {{ mockOrders?: object[], storedOrders?: object[] }} sources
 */
export function loadOrders({ mockOrders = [], storedOrders = [] }) {
  const byId = new Map();
  for (const item of mockOrders) {
    if (validOrder(item)) byId.set(item.id, item);
  }
  for (const item of storedOrders) {
    if (validOrder(item)) byId.set(item.id, item);
  }
  return [...byId.values()].sort((a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number));
}

function orderNumberFromDate(date) {
  const part = date.replace(/-/g, "").slice(2);
  const suffix = String(Math.floor(Math.random() * 900) + 100);
  return `${part}-${suffix}`;
}

export function economicsForHistoryOrder(order, account, completedBefore) {
  const individualDiscountPercent = Number.isFinite(order.individualDiscountPercent)
    ? order.individualDiscountPercent
    : account.individualDiscountPercent;
  const customVolumeBonusPercent = account.customVolumeBonusPercent;
  const cashback = resolveCashbackPercent({
    pieces: order.pieces,
    completedOrderCount: completedBefore,
    customVolumeBonusPercent,
  });
  const net = amountAfterIndividualDiscount(order.sumRub, individualDiscountPercent);
  const cashbackRub = Number.isFinite(order.cashbackRub)
    ? order.cashbackRub
    : cashbackRubFromNet(net, cashback.percent);
  return {
    individualDiscountPercent,
    cashbackPercent: Number.isFinite(order.cashbackPercent) ? order.cashbackPercent : cashback.percent,
    cashbackRub,
  };
}

export function createOrderFromCart({
  lines,
  account,
  existingOrders,
  now = new Date(),
  rubPerPiece = DEMO_RUB_PER_PIECE,
}) {
  const pieces = lines.reduce((sum, line) => sum + (Number(line.pieces) || 0), 0);
  const date = now.toISOString().slice(0, 10);
  const sumRub = Math.round(pieces * rubPerPiece);
  const completedBefore = countCompletedOrders(existingOrders);
  const draft = {
    id: `local-${now.getTime()}`,
    number: orderNumberFromDate(date),
    date,
    pieces,
    sumRub,
    status: "новый",
    individualDiscountPercent: account.individualDiscountPercent ?? 0,
    cashbackPercent: null,
    cashbackRub: 0,
  };
  const economics = economicsForHistoryOrder(draft, account, completedBefore);
  return {
    ...draft,
    individualDiscountPercent: economics.individualDiscountPercent,
    cashbackPercent: economics.cashbackPercent,
    cashbackRub: economics.cashbackRub,
  };
}

export function upsertStoredOrder(storedOrders, order) {
  if (!validOrder(order)) return storedOrders;
  const next = storedOrders.filter((item) => item.id !== order.id);
  next.unshift(order);
  return next.slice(0, 50);
}