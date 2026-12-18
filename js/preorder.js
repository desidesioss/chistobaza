import { categories } from "../data/content.js";
import { MIN_ORDER } from "./pricing.js";
import { kabinetRootUrl } from "./cabinet-url.js";
import { browserStorage, readOrder, writeOrder } from "./local-store.js";

const PRODUCTS = new Map();
categories.forEach((category) => {
  category.products.forEach((product) => {
    PRODUCTS.set(product.id, product);
  });
});

export function preorderProductFromUrl() {
  const id = new URLSearchParams(window.location.search).get("preorder");
  if (!id || !PRODUCTS.has(id)) return null;
  return { id, name: PRODUCTS.get(id).name };
}

export function applyPreorderToOrder(storage, productId) {
  const product = PRODUCTS.get(productId);
  if (!product || !storage) return false;
  const order = readOrder(storage);
  const existing = order.lines.find((line) => line.productId === productId);
  if (existing) existing.pieces = Math.max(existing.pieces, MIN_ORDER);
  else order.lines.push({ productId, pieces: MIN_ORDER });
  const note = `Предзаказ поступления: ${product.name}.`;
  if (!order.comment.includes(note)) {
    order.comment = order.comment ? `${order.comment}\n${note}` : note;
  }
  return writeOrder(storage, order);
}

export function initPreorderRegisterHint() {
  const item = preorderProductFromUrl();
  if (!item) return;
  const box = document.getElementById("preorder-hint");
  if (box instanceof HTMLElement) {
    box.hidden = false;
    box.textContent = `Предзаказ: после регистрации в заявку попадёт «${item.name}» (${MIN_ORDER} шт, минимум заказа).`;
  }
  const comment = document.querySelector("#register-form textarea[name='comment']");
  if (comment instanceof HTMLTextAreaElement && !comment.value.trim()) {
    comment.value = `Предзаказ поступления: ${item.name}.`;
  }
  const login = document.querySelector('a[href*="login"]');
  if (login instanceof HTMLAnchorElement) {
    const loginUrl = new URL(login.getAttribute("href") || "login/index.html", window.location.href);
    loginUrl.searchParams.set("preorder", item.id);
    login.setAttribute("href", `${loginUrl.pathname}${loginUrl.search}`);
  }
}

export async function finishPreorderAfterAuth(storage) {
  const item = preorderProductFromUrl();
  if (item && storage) applyPreorderToOrder(storage, item.id);
  const url = kabinetRootUrl("index.html");
  if (item) {
    url.searchParams.set("preorder", item.id);
    url.hash = "order";
  }
  return url.href;
}

export function applyCabinetPreorderIfNeeded() {
  const storage = browserStorage();
  const item = preorderProductFromUrl();
  if (!storage || !item) return false;
  applyPreorderToOrder(storage, item.id);
  const clean = new URL(window.location.href);
  clean.searchParams.delete("preorder");
  history.replaceState(null, "", `${clean.pathname}${clean.search}${clean.hash || "#order"}`);
  return true;
}