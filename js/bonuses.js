import { PALLET, bonusPercentForPallets } from "./pricing.js";

export const FIRST_ORDER_CASHBACK_MIN_PIECES = 50;
export const FIRST_ORDER_CASHBACK_PERCENT = 10;

function assertNever(value) {
  throw new Error("Неизвестный вариант: " + value);
}

export function clampPercent(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, Math.round(n * 100) / 100));
}

function parseOptionalPercent(value) {
  if (value == null || value === "") return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return clampPercent(n);
}

export function volumeTierPercent(pieces, _customVolumeBonusPercent) {
  const n = Math.max(0, Math.floor(Number(pieces) || 0));
  const pallets = Math.floor(n / PALLET);
  const percent = bonusPercentForPallets(pallets);
  if (percent === 0) return { kind: "below-min", percent: 0 };
  return { kind: "ok", percent };
}

export function firstOrderCashbackHint(pieces) {
  const n = Math.max(0, Math.floor(Number(pieces) || 0));
  if (n >= FIRST_ORDER_CASHBACK_MIN_PIECES) return "";
  const need = FIRST_ORDER_CASHBACK_MIN_PIECES - n;
  return `На первый выполненный заказ кэшбэк ${FIRST_ORDER_CASHBACK_PERCENT}% начисляется от ${FIRST_ORDER_CASHBACK_MIN_PIECES} штук. Добавьте ещё ${need} шт.`;
}

/**
 * @returns {{ percent: number | null, hint: string }}
 */
export function resolveCashbackPercent({ pieces, completedOrderCount, customVolumeBonusPercent }) {
  const completed = Math.max(0, Math.floor(Number(completedOrderCount) || 0));
  const n = Math.max(0, Math.floor(Number(pieces) || 0));

  if (completed === 0) {
    if (n < FIRST_ORDER_CASHBACK_MIN_PIECES) {
      return { percent: 0, hint: firstOrderCashbackHint(n) };
    }
    return { percent: FIRST_ORDER_CASHBACK_PERCENT, hint: "" };
  }

  const tier = volumeTierPercent(n, customVolumeBonusPercent);
  switch (tier.kind) {
    case "below-min":
      return { percent: 0, hint: "Кэшбэк по ступеням начинается от 5 паллет в заказе." };
    case "ok":
      return { percent: tier.percent, hint: "" };
    default:
      return assertNever(tier.kind);
  }
}

export function amountAfterIndividualDiscount(grossSumRub, individualDiscountPercent) {
  const gross = Math.max(0, Number(grossSumRub) || 0);
  const discount = clampPercent(individualDiscountPercent);
  return Math.round(gross * (1 - discount / 100));
}

export function cashbackRubFromNet(netSumRub, cashbackPercent) {
  if (cashbackPercent == null || !Number.isFinite(cashbackPercent)) return 0;
  const net = Math.max(0, Number(netSumRub) || 0);
  return Math.round(net * clampPercent(cashbackPercent) / 100);
}

/** Кэшбэк считается от суммы после инд. скидки. */
export function orderPayment({
  grossSumRub,
  individualDiscountPercent,
  pieces,
  completedOrderCount,
  customVolumeBonusPercent,
}) {
  const net = amountAfterIndividualDiscount(grossSumRub, individualDiscountPercent);
  const cashback = resolveCashbackPercent({ pieces, completedOrderCount, customVolumeBonusPercent });
  const cashbackRub = cashbackRubFromNet(net, cashback.percent);
  return {
    grossSumRub: Math.max(0, Number(grossSumRub) || 0),
    individualDiscountPercent: clampPercent(individualDiscountPercent),
    toPayRub: net,
    cashbackPercent: cashback.percent,
    cashbackRub,
    hint: cashback.hint,
  };
}

export function countCompletedOrders(orders) {
  if (!Array.isArray(orders)) return 0;
  return orders.filter((item) => item && item.status === "выполнен").length;
}

export function bonusBalanceRubFromOrders(orders) {
  if (!Array.isArray(orders)) return 0;
  return orders
    .filter((item) => item && item.status === "выполнен")
    .reduce((sum, item) => sum + (Number(item.cashbackRub) || 0), 0);
}