import assert from "node:assert/strict";
import test from "node:test";
import {
  FIRST_ORDER_CASHBACK_MIN_PIECES,
  FIRST_ORDER_CASHBACK_PERCENT,
  amountAfterIndividualDiscount,
  bonusBalanceRubFromOrders,
  firstOrderCashbackHint,
  orderPayment,
  resolveCashbackPercent,
  volumeTierPercent,
} from "./bonuses.js";

test("первый выполненный: 40 шт — 0% и подсказка", () => {
  const r = resolveCashbackPercent({ pieces: 40, completedOrderCount: 0, customVolumeBonusPercent: null });
  assert.equal(r.percent, 0);
  assert.match(r.hint, /50/);
  assert.ok(firstOrderCashbackHint(40).includes("10"));
});

test("первый выполненный: 60 шт — 10%", () => {
  const r = resolveCashbackPercent({ pieces: 60, completedOrderCount: 0, customVolumeBonusPercent: null });
  assert.equal(r.percent, FIRST_ORDER_CASHBACK_PERCENT);
  assert.equal(r.hint, "");
});

test("второй заказ: 150 шт — 3%", () => {
  const r = resolveCashbackPercent({ pieces: 150, completedOrderCount: 1, customVolumeBonusPercent: null });
  assert.equal(r.percent, 3);
});

test("объём 3001+ без custom — без процента", () => {
  const tier = volumeTierPercent(3100, null);
  assert.equal(tier.kind, "custom-missing");
  const r = resolveCashbackPercent({ pieces: 3100, completedOrderCount: 2, customVolumeBonusPercent: "" });
  assert.equal(r.percent, null);
  assert.match(r.hint, /менеджера/);
});

test("объём 3001+ с custom %", () => {
  const r = resolveCashbackPercent({ pieces: 4000, completedOrderCount: 2, customVolumeBonusPercent: 12 });
  assert.equal(r.percent, 12);
});

test("инд. скидка уменьшает оплату, кэшбэк от суммы после скидки", () => {
  const pay = orderPayment({
    grossSumRub: 100000,
    individualDiscountPercent: 10,
    pieces: 150,
    completedOrderCount: 1,
    customVolumeBonusPercent: null,
  });
  assert.equal(pay.toPayRub, 90000);
  assert.equal(pay.cashbackPercent, 3);
  assert.equal(pay.cashbackRub, 2700);
});

test("ступени объёма", () => {
  assert.equal(volumeTierPercent(100, null).percent, 2);
  assert.equal(volumeTierPercent(101, null).percent, 3);
  assert.equal(volumeTierPercent(301, null).percent, 5);
  assert.equal(volumeTierPercent(501, null).percent, 7);
  assert.equal(volumeTierPercent(1001, null).percent, 10);
});

test("баланс из выполненных заказов", () => {
  const balance = bonusBalanceRubFromOrders([
    { status: "выполнен", cashbackRub: 1000 },
    { status: "новый", cashbackRub: 500 },
    { status: "выполнен", cashbackRub: 250 },
  ]);
  assert.equal(balance, 1250);
});

test("порог первого заказа зафиксирован", () => {
  assert.equal(FIRST_ORDER_CASHBACK_MIN_PIECES, 50);
  assert.equal(amountAfterIndividualDiscount(200, 0), 200);
});