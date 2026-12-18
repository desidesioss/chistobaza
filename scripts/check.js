import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SEGMENTS, VOLUMES } from "../data/options.js";
import { categories } from "../data/content.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];

function walk(dir, found = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".git" || entry.name === ".cursor") continue;
    if (entry.name === "docs" || entry.name === "partner-stoklot") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, found);
    else if (entry.name.endsWith(".html")) found.push(full);
  }
  return found;
}

function fail(message) {
  errors.push(message);
}

const files = walk(root);
const titles = new Map();
const descriptions = new Map();

function resolveHref(fromFile, href) {
  if (!href || href.startsWith("mailto:") || href.startsWith("tel:") || href.startsWith("http://") || href.startsWith("https://")) return null;
  const [pathPart, hash = ""] = href.split("#");
  const pathOnly = (pathPart || "").split("?")[0];
  let file = fromFile;
  if (pathOnly) {
    if (pathOnly.startsWith("/")) {
      const rel = pathOnly.replace(/^\/+/, "");
      file = rel === "" ? path.join(root, "index.html") : rel.endsWith("/") ? path.join(root, rel, "index.html") : path.join(root, rel);
    } else {
      file = path.resolve(path.dirname(fromFile), pathOnly);
    }
  }
  return { file, hash };
}

for (const file of files) {
  const html = fs.readFileSync(file, "utf8");
  const rel = path.relative(root, file);
  if (!html.startsWith("<!DOCTYPE html>")) fail(`${rel}: нет doctype`);
  if (!html.includes('<html lang="ru">')) fail(`${rel}: нет lang=ru`);
  const h1 = html.match(/<h1[\s>]/g) || [];
  const relNorm = rel.replace(/\\/g, "/");
  const isCabinetApp = relNorm === "kabinet/index.html";
  if (!isCabinetApp && h1.length !== 1) fail(`${rel}: h1 = ${h1.length}`);
  if (isCabinetApp && h1.length > 1) fail(`${rel}: h1 = ${h1.length}`);
  const title = (html.match(/<title>([^<]*)<\/title>/) || [])[1] || "";
  const description = (html.match(/<meta name="description" content="([^"]*)">/) || [])[1] || "";
  if (!title) fail(`${rel}: пустой title`);
  if (title.length < 20 || title.length > 80) fail(`${rel}: title ${title.length}: ${title}`);
  if (!description) fail(`${rel}: пустой description`);
  if (description.length < 80 || description.length > 200) fail(`${rel}: description ${description.length}: ${description}`);
  if (titles.has(title)) fail(`${rel}: повтор title с ${titles.get(title)}`);
  titles.set(title, rel);
  if (descriptions.has(description)) fail(`${rel}: повтор description с ${descriptions.get(description)}`);
  descriptions.set(description, rel);
  if (!html.includes('rel="canonical"')) fail(`${rel}: нет canonical`);
  if (!html.includes('name="viewport"')) fail(`${rel}: нет viewport`);
  if (html.includes("lorem") || html.includes("TODO")) fail(`${rel}: черновой текст`);
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
  const dupes = ids.filter((id, index) => ids.indexOf(id) !== index);
  if (dupes.length) fail(`${rel}: повторяются id ${[...new Set(dupes)].join(", ")}`);
  const idSet = new Set(ids);
  for (const match of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const href = match[1];
    if (href.startsWith("data:")) continue;
    const target = resolveHref(file, href);
    if (!target) continue;
    let linkFile = target.file;
    if (fs.existsSync(linkFile) && fs.statSync(linkFile).isDirectory()) {
      linkFile = path.join(linkFile, "index.html");
    }
    if (!fs.existsSync(linkFile)) fail(`${rel}: битая ссылка ${href}`);
    else if (target.hash) {
      const linked = fs.readFileSync(linkFile, "utf8");
      if (!linked.includes(`id="${target.hash}"`)) fail(`${rel}: нет #${target.hash} в ${path.relative(root, target.file)}`);
    }
  }
  const headings = [...html.matchAll(/<h([1-6])\b/g)].map((match) => Number(match[1]));
  let previousHeading = 0;
  for (const level of headings) {
    if (previousHeading && level > previousHeading + 1) {
      fail(`${rel}: пропущен уровень заголовка h${previousHeading} → h${level}`);
      break;
    }
    previousHeading = level;
  }
  for (const match of html.matchAll(/<button\b([^>]*)>/g)) {
    if (!/\btype\s*=/.test(match[1])) fail(`${rel}: кнопка без type`);
  }
  let formDepth = 0;
  for (const tag of html.matchAll(/<\/?form\b/g)) {
    if (tag[0].startsWith("</")) formDepth = Math.max(0, formDepth - 1);
    else {
      if (formDepth > 0) fail(`${rel}: форма внутри формы`);
      formDepth += 1;
    }
  }
  for (const match of html.matchAll(/<(input|select|textarea)\b([^>]*)>/g)) {
    const attrs = match[2];
    if (/\btype\s*=\s*["']hidden["']/.test(attrs)) continue;
    if (/\baria-label(?:ledby)?\s*=/.test(attrs)) continue;
    const id = (attrs.match(/\bid\s*=\s*["']([^"']+)["']/) || [])[1];
    if (id && html.includes(`for="${id}"`)) continue;
    const before = html.slice(0, match.index);
    const openLabels = (before.match(/<label\b/g) || []).length;
    const closeLabels = (before.match(/<\/label>/g) || []).length;
    if (openLabels > closeLabels) continue;
    fail(`${rel}: поле без подписи ${id || match[1]}`);
  }
  const jsonBlocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  if (!jsonBlocks.length) fail(`${rel}: нет JSON-LD`);
  jsonBlocks.forEach((block) => {
    try {
      JSON.parse(block[1]);
    } catch (error) {
      fail(`${rel}: JSON-LD не разбирается: ${error.message}`);
    }
  });
}

const cabinet = fs.readFileSync(path.join(root, "kabinet", "index.html"), "utf8");
const cabinetLogin = fs.readFileSync(path.join(root, "kabinet", "login", "index.html"), "utf8");
const cabinetRegister = fs.readFileSync(path.join(root, "kabinet", "register", "index.html"), "utf8");
SEGMENTS.forEach((segment) => {
  if (!cabinetRegister.includes(`value="${segment.value}"`)) fail(`регистрация без сегмента ${segment.value}`);
});
VOLUMES.forEach((volume) => {
  if (!cabinetRegister.includes(`value="${volume.value}"`)) fail(`регистрация без объёма ${volume.value}`);
});
if (!cabinet.includes('id="order-lines"')) fail("кабинет без списка заявки");
if (!cabinet.includes("Сохранить черновик")) fail("кабинет без сохранения черновика");
if (!cabinet.includes("Отправить заявку")) fail("кабинет без отправки заявки");
if (!cabinet.includes("noindex")) fail("кабинет попал в индекс");
if (!cabinet.includes('id="client-dashboard"')) fail("кабинет без дашборда");
if (!cabinet.includes('id="orders-table"')) fail("кабинет без истории заказов");
if (!cabinetLogin.includes('id="login-form"')) fail("вход без формы");
if (!cabinetRegister.includes('id="register-form"')) fail("регистрация без формы");
if (!fs.existsSync(path.join(root, "js", "auth-demo.js"))) fail("нет js/auth-demo.js");
if (!fs.existsSync(path.join(root, "js", "cabinet-store.js"))) fail("нет js/cabinet-store.js");
categories.forEach((category) => {
  const page = fs.readFileSync(path.join(root, "katalog", category.slug, "index.html"), "utf8");
  if (!category.products.length) return;
  if (!page.includes("В корзину") && !page.includes("В заявку") && !page.includes("Купить")) {
    fail(`каталог ${category.slug} без кнопки в корзину`);
  }
  category.products.forEach((product) => {
    if (!page.includes(`data-product="${product.id}"`)) fail(`нет заявки для ${product.id}`);
    const hasQty = page.includes(`id="add-pieces-${product.id}"`) || page.includes(`data-product="${product.id}"`);
    if (!hasQty) fail(`нет поля штук для ${product.id}`);
  });
});

const palletsPage = path.join(root, "pallety-opt", "index.html");
if (!fs.existsSync(palletsPage)) fail("нет страницы паллет");
const palletsHtml = fs.readFileSync(palletsPage, "utf8");
if (!palletsHtml.includes("pallet-grid") || (!palletsHtml.includes("В корзину") && !palletsHtml.includes("Забронировать паллет"))) {
  fail("страница паллет без витрины");
}
if (!palletsHtml.includes("Паллет «Стандарт»")) fail("паллеты без стандарта");

const bonus = fs.readFileSync(path.join(root, "bonusy", "index.html"), "utf8");
["50", "100", "127", "12", "7%", "микс"].forEach((needle) => {
  if (!bonus.includes(needle)) fail(`бонусы без «${needle}»`);
});

const faqPage = path.join(root, "voprosy-otvety", "index.html");
if (!fs.existsSync(faqPage)) fail("нет страницы вопросов и ответов");
const faqHtml = fs.readFileSync(faqPage, "utf8");
if (!faqHtml.includes("двойные бонусы")) fail("FAQ без вопросов про бонусы");
const home = fs.readFileSync(path.join(root, "index.html"), "utf8");
if (!home.includes('id="faq"') || !home.includes("Вопросы и ответы")) fail("на главной нет блока FAQ");
if (!home.includes("voprosy-otvety")) fail("главная без ссылки на вопросы и ответы");
if (home.includes("data-catalog-grid")) fail("на главной не должно быть полной сетки каталога");
if (!home.includes("Популярные лоты") || !home.includes("product-grid--showcase")) fail("главная без витрины");

const css = fs.readFileSync(path.join(root, "css", "site.css"), "utf8");
if (!css.includes("[hidden]")) fail("CSS не прячет [hidden]");

const sitemap = fs.readFileSync(path.join(root, "sitemap.xml"), "utf8");
for (const match of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) {
  const loc = match[1].replace(/^https?:\/\/[^/]+/, "");
  const rel = loc === "/" ? "index.html" : loc.endsWith("/") ? `${loc.slice(1)}index.html` : loc.slice(1);
  if (!fs.existsSync(path.join(root, rel))) fail(`sitemap ведёт в никуда: ${match[1]}`);
}
if (sitemap.includes("/kabinet/") || sitemap.includes("/404.html")) fail("в sitemap попала служебная страница");
const sitemapUrlCount = (sitemap.match(/<loc>/g) || []).length;
if (sitemapUrlCount < 55) fail(`sitemap слишком короткий: ${sitemapUrlCount} url`);

const notFound = fs.readFileSync(path.join(root, "404.html"), "utf8");
for (const match of notFound.matchAll(/(?:href|src)="([^"]+)"/g)) {
  const href = match[1];
  if (href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:") || href.startsWith("http://") || href.startsWith("https://") || href.startsWith("data:")) continue;
  if (!href.startsWith("/")) fail(`404.html: относительная ссылка ${href} сломается на вложенном адресе`);
}

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log(`Проверено HTML: ${files.length}`);
