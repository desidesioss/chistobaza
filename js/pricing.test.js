import assert from "node:assert/strict";
import test from "node:test";
import {
  BONUS_FURA_PALLETS,
  BONUS_MIN_PALLETS,
  LAUNDRY_DOUBLE_UNTIL,
  MIN_ORDER,
  PALLET,
  TRUCK_PALLETS,
  bonusPercentForPallets,
  describeQuote,
  formatNumber,
  innError,
  isValidInn,
  laundryDoubleActive,
  linesLaundryMode,
  mixCompositionError,
  orderLinesError,
  quote,
  requestLaundryMode,
} from "./pricing.js";

const NOW = new Date("2026-11-22T12:00:00+03:00");

test("логистика зафиксирована правилами отгрузки", () => {
  assert.equal(MIN_ORDER, 4);
  assert.equal(PALLET, 100);
  assert.equal(TRUCK_PALLETS, 127);
  assert.equal(BONUS_MIN_PALLETS, 5);
  assert.equal(BONUS_FURA_PALLETS, 30);
  assert.equal(PALLET * TRUCK_PALLETS, 12700);
});

test("бонусные ступени по паллетам", () => {
  assert.equal(bonusPercentForPallets(4), 0);
  assert.equal(bonusPercentForPallets(5), 3);
  assert.equal(bonusPercentForPallets(9), 3);
  assert.equal(bonusPercentForPallets(10), 5);
  assert.equal(bonusPercentForPallets(19), 5);
  assert.equal(bonusPercentForPallets(20), 7);
  assert.equal(bonusPercentForPallets(29), 7);
  assert.equal(bonusPercentForPallets(30), 10);
  assert.equal(bonusPercentForPallets(127), 10);
});

test("уровни и хвост", () => {
  assert.equal(quote(0).state, "empty");
  assert.equal(quote(3).state, "too-small");
  assert.equal(quote(4).tier, "below");
  assert.equal(quote(499).tier, "below");
  assert.equal(quote(500).tier, "tier3");
  assert.equal(quote(103).state, "bad-tail");
  assert.equal(quote(1000).tier, "tier5");
  assert.equal(quote(2000).tier, "tier7");
  assert.equal(quote(3000).tier, "fura");
  assert.equal(quote(12700).tier, "fura");
  assert.equal(quote(12700).fullTrucks, 1);
  assert.equal(quote(12703).state, "bad-tail");
  assert.equal(quote("5 00").n, 500);
});

test("первый заказ не складывается с бонусом", () => {
  const first = describeQuote(700, { firstOrder: true, now: NOW });
  assert.match(first.bonus, /−7%/);
  assert.match(first.bonus, /3%/);
  assert.match(first.bonus, /не начисляется/);

  const second = describeQuote(700, { firstOrder: false, now: NOW });
  assert.match(second.bonus, /3%/);
  assert.doesNotMatch(second.bonus, /−7%/);

  const laundry = describeQuote(700, { firstOrder: false, laundryMode: "all", now: NOW });
  assert.match(laundry.bonus, /6%/);

  const tier5 = describeQuote(1000, { firstOrder: false, now: NOW });
  assert.match(tier5.bonus, /5%/);

  const fura = describeQuote(3000, { firstOrder: true, laundryMode: "all", now: NOW });
  assert.match(fura.bonus, /10%/);
  assert.match(fura.bonus, /−7%/);
});

test("микс только полными палетами", () => {
  assert.match(describeQuote(500, { mix: true, now: NOW }).mixText, /8 позиций/);
  assert.match(describeQuote(700, { mix: true, now: NOW }).mixText, /8 позиций/);
  assert.equal(describeQuote(200, { now: NOW }).mixText, "");
});

test("двойной бонус стирки заканчивается после 31 декабря 2026", () => {
  assert.equal(laundryDoubleActive(new Date("2026-12-31T23:59:59+03:00")), true);
  assert.equal(laundryDoubleActive(new Date("2027-01-01T00:00:00+03:00")), false);
  const expired = describeQuote(500, {
    firstOrder: false,
    laundryMode: "all",
    now: new Date("2027-01-01T00:00:00+03:00"),
  });
  assert.match(expired.bonus, /действовали/);
  assert.match(expired.bonus, /3%/);
  assert.doesNotMatch(expired.bonus, /6%/);
  assert.equal(LAUNDRY_DOUBLE_UNTIL.startsWith("2026-12-31"), true);
});

test("ИНН проверяется контрольной суммой", () => {
  assert.equal(isValidInn("7707083893"), true);
  assert.equal(isValidInn("7707 083893"), true);
  assert.equal(isValidInn("7707083894"), false);
  assert.equal(isValidInn("0000000000"), false);
  assert.match(innError("123"), /10 или 12/);
  assert.match(innError("7707083894"), /контрольная сумма/);
  assert.equal(innError("7707083893"), "");
  assert.equal(isValidInn("500100732259"), true);
  assert.equal(isValidInn("000000000000"), false);
  assert.match(innError("0000000000"), /нул/);
  assert.match(innError("000000000000"), /нул/);
  assert.doesNotMatch(innError("0000000000"), /контрольная сумма/);
});

test("строки заявки: одна позиция без микса, несколько только целыми палетами", () => {
  assert.match(orderLinesError([]), /каталога/);
  assert.equal(orderLinesError([{ pieces: 130 }]), "");
  assert.equal(orderLinesError([{ pieces: 50 }, { pieces: 50 }]), "");
  assert.match(orderLinesError([{ pieces: 50 }, { pieces: 50 }, { pieces: 50 }]), /100/);
  assert.match(orderLinesError([{ pieces: 50 }, { pieces: 50 }, { pieces: 50 }]), /не хватает/);
  assert.match(orderLinesError([{ pieces: 3 }, { pieces: 97 }]), /кратна 5/);
  assert.match(orderLinesError(Array.from({ length: 9 }, () => ({ pieces: 20 }))), /8/);
  assert.equal(linesLaundryMode([{ pieces: 100, laundry: true }]), "all");
  assert.equal(linesLaundryMode([{ pieces: 40, laundry: false }]), "no");
  assert.equal(linesLaundryMode([
    { pieces: 50, laundry: true },
    { pieces: 50, laundry: false },
  ]), "part");
  assert.equal(linesLaundryMode([]), "no");
});

test("в миксе ×2 относится только к позициям стирки", () => {
  const first = describeQuote(500, { mix: true, firstOrder: true, laundryMode: "part", registered: true, now: NOW });
  assert.match(first.bonus, /только к позициям стирки/);
  const second = describeQuote(500, { mix: true, firstOrder: false, laundryMode: "part", registered: true, now: NOW });
  assert.match(second.bonus, /только к позициям стирки/);
  assert.doesNotMatch(second.bonus, /−7%/);
});

test("микс — 2–8 позиций, шаг 5, сумма 100", () => {
  assert.equal(mixCompositionError("Гель для посуды — 60, ополаскиватель — 40"), "");
  assert.equal(mixCompositionError("порошок 50, гель 30, кондиционер 20"), "");
  assert.match(mixCompositionError("abc"), /2 до 8/);
  assert.match(mixCompositionError("только гель — 100"), /2 до 8/);
  assert.match(mixCompositionError("гель — 60, ополаскиватель — 30"), /100/);
  assert.match(mixCompositionError("гель — 51, ополаскиватель — 49"), /шаг 5/);
  assert.equal(requestLaundryMode("sredstva-dlya-stirki"), "all");
  assert.equal(requestLaundryMode("sredstva-dlya-posudy"), "no");
});