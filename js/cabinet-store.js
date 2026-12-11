import { amountAfterIndividualDiscount, bonusBalanceRubFromOrders, countCompletedOrders, resolveCashbackPercent } from "./bonuses.js";
const STORAGE_PREFIX = "chistobaza_";

function normalizeEmail(email) {
  return String(email).trim().toLowerCase();
}
import { DEMO_RUB_PER_PIECE, economicsForHistoryOrder, upsertStoredOrder, validOrder } from "./orders.js";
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

export function seedOrdersForDemoUser() {
  return [
    {
      id: "demo-seed-2410-001",
      number: "2410-001",
      date: "2024-10-05",
      pieces: 80,
      sumRub: 96000,
      status: "выполнен",
      individualDiscountPercent: 3,
      cashbackPercent: 10,
      cashbackRub: 9312,
      lines: [{ productId: "synergetic-gel-universal-5l", pieces: 80 }],
    },
    {
      id: "demo-2409-014",
      number: "2409-014",
      date: "2024-09-12",
      pieces: 320,
      sumRub: 384000,
      status: "выполнен",
      individualDiscountPercent: 3,
      cashbackPercent: 5,
      cashbackRub: 18624,
      lines: [{ productId: "synergetic-gel-3v1-5l", pieces: 300 }, { productId: "synergetic-posuda-pure-0-5l", pieces: 20 }],
    },
    {
      id: "demo-2411-002",
      number: "2411-002",
      date: "2024-11-03",
      pieces: 150,
      sumRub: 180000,
      status: "выполнен",
      individualDiscountPercent: 3,
      cashbackPercent: 3,
      cashbackRub: 5238,
    },
    {
      id: "demo-2501-008",
      number: "2501-008",
      date: "2025-01-18",
      pieces: 100,
      sumRub: 120000,
      status: "в работе",
      individualDiscountPercent: 3,
      cashbackPercent: 2,
      cashbackRub: 2332,
    },
  ];
}

function orderNumberFromDate(date) {
  const part = date.replace(/-/g, "").slice(2);
  const suffix = String(Math.floor(Math.random() * 900) + 100);
  return `${part}-${suffix}`;
}

export function addDemoOrder(storage, email, account, { now = new Date() } = {}) {
  const existing = loadUserOrders(storage, email);
  const date = now.toISOString().slice(0, 10);
  const pieces = [120, 200, 450][existing.length % 3];
  const sumRub = Math.round(pieces * DEMO_RUB_PER_PIECE);
  const completedBefore = countCompletedOrders(existing);
  const draft = {
    id: `demo-add-${now.getTime()}`,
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
  const order = { ...draft, ...economics };
  const next = upsertStoredOrder(existing, order);
  writeUserOrders(storage, email, next);
  return order;
}

export function completeNextOpenOrder(storage, email, account) {
  const orders = loadUserOrders(storage, email);
  const target = orders.find((item) => item.status === "новый" || item.status === "в работе");
  if (!target) return null;
  const completedBefore = countCompletedOrders(orders.filter((item) => item.id !== target.id));
  const economics = economicsForHistoryOrder(target, account, completedBefore);
  const updated = {
    ...target,
    status: "выполнен",
    individualDiscountPercent: economics.individualDiscountPercent,
    cashbackPercent: economics.cashbackPercent,
    cashbackRub: economics.cashbackRub,
  };
  const next = orders.map((item) => (item.id === target.id ? updated : item));
  writeUserOrders(storage, email, next);
  return updated;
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