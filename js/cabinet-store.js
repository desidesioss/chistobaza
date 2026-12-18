import { amountAfterIndividualDiscount, bonusBalanceRubFromOrders, countCompletedOrders, resolveCashbackPercent } from "./bonuses.js";
const STORAGE_PREFIX = "chistobaza_";

function normalizeEmail(email) {
  return String(email).trim().toLowerCase();
}
import { economicsForHistoryOrder, validOrder } from "./orders.js";
import { readJson, writeJson } from "./local-store.js";

export function ordersKeyForEmail(email) {
  return `${STORAGE_PREFIX}orders.v1.${normalizeEmail(email)}`;
}

export function readUserOrders(storage, email) {
  const data = readJson(storage, ordersKeyForEmail(email));
  if (!Array.isArray(data)) return [];
  return data.filter(validOrder);
}

export function writeUserOrders(storage, email, orders) {
  const list = Array.isArray(orders) ? orders.filter(validOrder).slice(0, 50) : [];
  return writeJson(storage, ordersKeyForEmail(email), list);
}

export function loadUserOrders(storage, email) {
  return readUserOrders(storage, email).sort(
    (a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number),
  );
}


export function syncOrderEconomics(order, account, completedBefore) {
  return { ...order, ...economicsForHistoryOrder(order, account, completedBefore) };
}

export function userBonusStats(orders) {
  return {
    bonusBalanceRub: bonusBalanceRubFromOrders(orders),
    completedOrdersCount: countCompletedOrders(orders),
  };
}

export function previewCashbackForPieces(account, orders, pieces, grossSumRub) {
  const completed = countCompletedOrders(orders);
  const net = amountAfterIndividualDiscount(grossSumRub, account.individualDiscountPercent ?? 0);
  const cashback = resolveCashbackPercent({
    pieces,
    completedOrderCount: completed,
    customVolumeBonusPercent: account.customVolumeBonusPercent,
  });
  return { net, cashback };
}