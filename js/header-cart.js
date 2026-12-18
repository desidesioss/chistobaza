import { readOrder as readOrderStorage } from "./local-store.js";
import { formatNumber, isPalletProductId } from "./pricing.js";

export function cartBadgeFromOrder(order) {
  const lines = order?.lines ?? [];
  if (!lines.length) {
    return { value: 0, ariaLabel: "Корзина пуста" };
  }
  const palletLines = lines.filter((line) => isPalletProductId(line.productId));
  const catalogLines = lines.filter((line) => !isPalletProductId(line.productId));
  if (palletLines.length && catalogLines.length) {
    const n = lines.length;
    const word = n === 1 ? "позиция" : n < 5 ? "позиции" : "позиций";
    return { value: n, ariaLabel: `${formatNumber(n)} ${word} в корзине` };
  }
  if (palletLines.length) {
    const lots = palletLines.reduce((sum, line) => sum + line.pieces, 0);
    const lotWord = lots === 1 ? "лот" : lots < 5 ? "лота" : "лотов";
    return { value: lots, ariaLabel: `${formatNumber(lots)} ${lotWord} в корзине` };
  }
  const pieces = catalogLines.reduce((sum, line) => sum + line.pieces, 0);
  return { value: pieces, ariaLabel: `${formatNumber(pieces)} шт в корзине` };
}

export function cartItemsMetaText(order) {
  const lines = order?.lines ?? [];
  const lineCount = lines.length;
  const lineWord = lineCount === 1 ? "позиция" : lineCount < 5 ? "позиции" : "позиций";
  const palletLots = lines
    .filter((line) => isPalletProductId(line.productId))
    .reduce((sum, line) => sum + line.pieces, 0);
  const catalogPieces = lines
    .filter((line) => !isPalletProductId(line.productId))
    .reduce((sum, line) => sum + line.pieces, 0);
  if (palletLots && catalogPieces) {
    return `${formatNumber(lineCount)} ${lineWord} · ${formatNumber(palletLots)} лот. и ${formatNumber(catalogPieces)} шт.`;
  }
  if (palletLots) {
    const lotWord = palletLots === 1 ? "лот" : palletLots < 5 ? "лота" : "лотов";
    return `${formatNumber(palletLots)} ${lotWord} · ${formatNumber(lineCount)} ${lineWord}`;
  }
  return `${formatNumber(catalogPieces)} шт. · ${formatNumber(lineCount)} ${lineWord}`;
}

export function paintHeaderCart(storage) {
  if (!storage) return;
  const order = readOrderStorage(storage);
  const { value, ariaLabel } = cartBadgeFromOrder(order);
  const empty = value === 0;
  document.querySelectorAll("#header-cart-count, #mobile-cart-count").forEach((node) => {
    if (!(node instanceof HTMLElement)) return;
    node.textContent = formatNumber(value);
    node.classList.toggle("header-cart-count--empty", empty);
    node.toggleAttribute("hidden", empty);
    node.setAttribute("aria-label", ariaLabel);
  });
  const cartLink = document.getElementById("header-cart");
  if (cartLink instanceof HTMLElement) {
    cartLink.setAttribute("aria-label", empty ? "Корзина" : `Корзина, ${ariaLabel}`);
  }
}