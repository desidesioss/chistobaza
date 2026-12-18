import test from "node:test";
import assert from "node:assert/strict";
import { cartBadgeFromOrder, cartItemsMetaText } from "./header-cart.js";
import { palletProductId } from "../data/pallets.js";

test("бейдж корзины: штуки, лоты и смешанный заказ", () => {
  const palletId = palletProductId("standart");
  assert.equal(cartBadgeFromOrder({ lines: [] }).value, 0);
  assert.equal(cartBadgeFromOrder({ lines: [{ productId: "x", pieces: 50 }] }).value, 50);
  assert.equal(cartBadgeFromOrder({ lines: [{ productId: palletId, pieces: 2 }] }).value, 2);
  const mixed = cartBadgeFromOrder({
    lines: [
      { productId: palletId, pieces: 1 },
      { productId: "x", pieces: 50 },
    ],
  });
  assert.equal(mixed.value, 2);
  assert.match(mixed.ariaLabel, /позици/i);
});

test("мета корзины разделяет лоты и штуки", () => {
  const palletId = palletProductId("standart");
  const text = cartItemsMetaText({
    lines: [
      { productId: palletId, pieces: 1 },
      { productId: "x", pieces: 100 },
    ],
  });
  assert.match(text, /лот/i);
  assert.match(text, /шт/i);
});