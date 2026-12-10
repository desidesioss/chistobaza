import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  arrivals,
  bonusFaq,
  categories,
  clients,
  homeStoreFaq,
  storeFaqAll,
  pageFaqOrder,
  priceOrder,
  promos,
  tiers,
} from "../data/content.js";
import { pallets, palletProductId, palletUnitPrice } from "../data/pallets.js";
import {
  SITE_HOME_DESCRIPTION,
  SITE_HOME_H1,
  SITE_HOME_HERO_LEDE,
  SITE_HOME_TITLE,
  SITE_NAME,
  SITE_ORG_DESCRIPTION,
} from "../data/site.js";
import { cabinetBonusTiers } from "../data/cabinetBonuses.js";
import { mockOrders } from "../data/orders.js";
import { formatNumber, MIN_ORDER, PALLET, TRUCK_PALLETS } from "../js/pricing.js";
import {
  absUrl,
  actions,
  breadcrumbLd,
  cabinetDashboardMarkup,
  calculatorMarkup,
  catalogToolbarMarkup,
  demoModeBannerMarkup,
  loginFormMarkup,
  registerFormMarkup,
  e,
  faqAccordionList,
  pageHero,
  pageHref,
  renderPage,
} from "./layout.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const truckPieces = PALLET * TRUCK_PALLETS;
const MONTHS = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
const urls = [];

const products = new Map();
categories.forEach((category) => {
  category.products.forEach((product) => {
    if (products.has(product.id)) throw new Error("Повторяется id товара " + product.id);
    products.set(product.id, { ...product, category });
  });
});

function ruDate(iso) {
  const [year, month, day] = iso.split("-").map(Number);
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

function productById(id) {
  const product = products.get(id);
  if (!product) throw new Error("Нет товара " + id);
  return product;
}

function clientBySlug(slug) {
  const client = clients.find((item) => item.slug === slug);
  if (!client) throw new Error("Нет клиента " + slug);
  return client;
}

function categoryBySlug(slug) {
  const category = categories.find((item) => item.slug === slug);
  if (!category) throw new Error("Нет категории " + slug);
  return category;
}

function faqLd(items) {
  return {
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a },
    })),
  };
}

function arrivalItem(dir, arrival) {
  const product = productById(arrival.productId);
  const href = `${pageHref(dir, `katalog/${product.category.slug}`)}#${product.id}`;
  return `<li><time datetime="${e(arrival.iso)}">${e(ruDate(arrival.iso))}</time><strong><a href="${e(href)}">${e(product.name)}</a></strong><span>${e(product.pack)}, ${e(formatNumber(arrival.qty))} шт</span></li>`;
}

function arrivalList(dir, list) {
  return `<ul class="quiet-arrivals">${list.map((item) => arrivalItem(dir, item)).join("")}</ul>`;
}

function pageFaqSection(dir, items, footHtml = "") {
  if (!items.length) return "";
  return `<section class="section section--page-faq"><div class="shell shell--narrow">
    <h2 class="page-faq-heading">Справка</h2>
    ${faqAccordionList(items)}
    ${footHtml}
  </div></section>`;
}

function faqFootLink(dir, to, label) {
  return `<p class="hint faq-accordion-foot"><a href="${e(pageHref(dir, to))}">${e(label)}</a></p>`;
}

function bonusRulesFaq() {
  return [
    ...tiers.map((tier) => ({ q: tier.title, a: tier.text })),
    ...priceOrder.map((step) => ({ q: step.title, a: step.text })),
  ];
}

function formatRub(value) {
  return `${e(formatNumber(value))} ₽`;
}

function productThumb(dir, product) {
  if (product.imageFront) {
    const src = assetHref(dir, product.imageFront);
    return `<img class="product-thumb" src="${e(src)}" alt="" width="320" height="320" loading="lazy" decoding="async">`;
  }
  return `<div class="product-thumb product-thumb--empty" aria-hidden="true"><span>Фото</span></div>`;
}

function stockBuyForm(dir, product) {
  const id = product.id;
  return `<form class="add-line stock-buy" method="post" data-product="${e(id)}">
      <input type="hidden" name="pieces" value="1">
      <button class="btn btn-primary btn-buy" type="submit">Купить</button>
      <p class="form-alert stock-buy-alert" id="add-alert-${e(id)}" role="alert" hidden></p>
    </form>`;
}

function productCard(dir, product) {
  const searchBlob = `${product.name} ${product.pack} ${product.discountLabel || ""}`.trim();
  const badge = product.discountPercent > 0 ? `<span class="stock-badge">−${e(String(product.discountPercent))}%</span>` : "";
  const reason = product.discountLabel
    ? `<span class="stock-reason">${e(product.discountLabel)}</span>`
    : "";
  const oldPrice = product.priceOld ? `<span class="price-old">${formatRub(product.priceOld)}</span>` : "";
  const newPrice = product.priceNew ? `<span class="price-new">${formatRub(product.priceNew)}</span>` : "";
  const detailId = `product-detail-${product.id}`;
  const detailLabel = e(`Описание: ${product.name}`);
  return `<article class="product product--stock" id="${e(product.id)}"
    data-shop-category="${e(product.shopCategory || "")}"
    data-discount-reason="${e(product.discountReason || "")}"
    data-search="${e(searchBlob)}">
    <button type="button" class="product-stock-media product-stock-open" data-product-detail="${e(detailId)}" aria-expanded="false" aria-controls="${e(detailId)}" aria-label="${detailLabel}">
      ${badge}
      ${productThumb(dir, product)}
    </button>
    <div class="product-stock-body">
      ${reason}
      <h3 class="product-title">
        <button type="button" class="product-title-open product-stock-open" data-product-detail="${e(detailId)}" aria-expanded="false" aria-controls="${e(detailId)}">${e(product.name)}</button>
      </h3>
      <div class="product-prices">${oldPrice}${newPrice}</div>
      ${stockBuyForm(dir, product)}
      <details class="product-detail" id="${e(detailId)}">
        <summary class="visually-hidden">${detailLabel}</summary>
        <p>${e(product.text)}</p>
      </details>
    </div>
  </article>`;
}

function writePage(page) {
  const html = renderPage(page);
  const file = page.outFile
    ? path.join(root, page.outFile)
    : page.dir
      ? path.join(root, page.dir, "index.html")
      : path.join(root, "index.html");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html, "utf8");
  if (!page.robots || !page.robots.includes("noindex")) {
    urls.push({
      loc: page.canonicalPath,
      priority: page.priority,
      changefreq: page.changefreq || "monthly",
    });
  }
}

function homeHeroMarkup() {
  const logoSrc = assetHref("", "images/logo-stoknik.svg");
  const palletsHref = pageHref("", "pallety-opt");
  const catalogHref = pageHref("", "katalog");
  return `<section class="home-hero">
    <div class="shell home-hero-inner">
      <img class="home-hero-logo" src="${e(logoSrc)}" alt="" width="320" height="168" decoding="async" fetchpriority="high">
      <h1 class="visually-hidden">${e(SITE_HOME_H1)} — ${e(SITE_NAME)}</h1>
      <p class="home-hero-lede">${e(SITE_HOME_HERO_LEDE)}</p>
      <div class="home-hero-actions">
        <a class="btn btn-primary" href="${e(catalogHref)}">Смотреть каталог</a>
        <a class="btn btn-ghost btn-hero-secondary" href="${e(palletsHref)}">Оптовые паллеты</a>
      </div>
    </div>
  </section>`;
}

function allProductsList() {
  return categories.flatMap((category) => category.products.map((product) => product));
}

function homePopularProducts() {
  const inbound = new Map();
  arrivals.forEach((item) => {
    inbound.set(item.productId, (inbound.get(item.productId) || 0) + item.qty);
  });
  return [...allProductsList()]
    .sort((left, right) => {
      const byInbound = (inbound.get(right.id) || 0) - (inbound.get(left.id) || 0);
      if (byInbound !== 0) return byInbound;
      return (left.stock ?? 999) - (right.stock ?? 999);
    })
    .slice(0, 4);
}

function homeDiscountProducts(excludeIds) {
  return [...allProductsList()]
    .filter((product) => product.discountPercent > 0 && !excludeIds.has(product.id))
    .sort((left, right) => {
      const byDiscount = right.discountPercent - left.discountPercent;
      if (byDiscount !== 0) return byDiscount;
      return (right.priceOld ?? 0) - (left.priceOld ?? 0);
    })
    .slice(0, 4);
}

function showcaseRowMarkup(dir, { title, href, linkLabel, items }) {
  const cards = items.map((product) => productCard(dir, product)).join("");
  return `<section class="section section--showcase">
    <div class="shell shell--wide">
      <div class="showcase-head">
        <h2 class="showcase-title">${e(title)}</h2>
        <a class="showcase-more" href="${e(href)}">${e(linkLabel)}</a>
      </div>
      <div class="product-grid product-grid--stock product-grid--showcase">${cards}</div>
    </div>
  </section>`;
}

function homeBody() {
  const dir = "";
  const popular = homePopularProducts();
  const popularIds = new Set(popular.map((product) => product.id));
  const discount = homeDiscountProducts(popularIds);
  return `${homeHeroMarkup()}
    ${showcaseRowMarkup(dir, {
      title: "Популярные лоты",
      href: pageHref(dir, "katalog"),
      linkLabel: "Весь каталог →",
      items: popular,
    })}
    ${showcaseRowMarkup(dir, {
      title: "Максимальная выгода: топ-4 по скидке",
      href: pageHref(dir, "aktsii"),
      linkLabel: "Все акции →",
      items: discount,
    })}
    <section class="section section--faq section--faq-home" id="faq">
      <div class="shell shell--narrow">
        <h2 class="faq-accordion-title">Вопросы и ответы</h2>
        ${faqAccordionList(homeStoreFaq)}
        <p class="hint faq-accordion-foot"><a href="${e(pageHref("", "voprosy-otvety"))}">Паллеты, бонусы и оплата</a></p>
      </div>
    </section>`;
}

function faqPageBody() {
  const dir = "voprosy-otvety";
  return `${pageHero({
    dir,
    crumbs: [],
    current: "Вопросы и ответы",
    title: "Вопросы и ответы",
  })}
  <section class="section section--faq">
    <div class="shell shell--narrow">
      <h2 class="faq-group-title">Покупка и уценка</h2>
      ${faqAccordionList(homeStoreFaq)}
      <h2 class="faq-group-title">Паллеты, опт и бонусы</h2>
      ${faqAccordionList(bonusFaq)}
      <p class="hint faq-accordion-foot"><a href="${e(pageHref(dir, "bonusy"))}">Открыть калькулятор и уровни цен</a></p>
    </div>
  </section>`;
}

function allProductCards(dir) {
  return categories.flatMap((category) => category.products.map((product) => productCard(dir, product))).join("");
}

function formatPalletRub(value) {
  return `${e(formatNumber(value))} ₽`;
}

function palletCard(dir, pallet) {
  const pid = palletProductId(pallet.id);
  const preview = pallet.composition.slice(0, 5);
  const extra = pallet.composition.length - preview.length;
  const unitPrice = palletUnitPrice(pallet);
  let unitsLine = "";
  if (pallet.unitsTotal && pallet.unitLabel) {
    unitsLine = `<p class="pallet-card-units">${e(formatNumber(pallet.unitsTotal))} ${e(pallet.unitLabel)}</p>`;
  } else if (pallet.unitsMin && pallet.unitsMax && pallet.unitLabel) {
    unitsLine = `<p class="pallet-card-units">${e(formatNumber(pallet.unitsMin))}–${e(formatNumber(pallet.unitsMax))} ${e(pallet.unitLabel)}</p>`;
  }
  const avgLine = unitPrice
    ? `<p class="pallet-card-avg">≈ ${e(formatNumber(unitPrice))} ₽ за ед.</p>`
    : "";
  const previewHtml = preview.map((line) => `<li>${e(line)}</li>`).join("");
  const moreHtml = extra > 0 ? `<li class="pallet-preview-more">Ещё ${e(formatNumber(extra))} в составе</li>` : "";
  return `<article class="pallet-card" data-pallet-id="${e(pallet.id)}">
    <header class="pallet-card-head">
      <h2 class="pallet-card-title">Паллет «${e(pallet.title)}»</h2>
      <p class="pallet-card-status">${e(pallet.status)}</p>
    </header>
    <p class="pallet-card-price">${formatPalletRub(pallet.priceRub)}</p>
    ${unitsLine}
    ${avgLine}
    <ul class="pallet-preview">${previewHtml}${moreHtml}</ul>
    <div class="pallet-card-actions">
      <button type="button" class="btn btn-ghost pallet-open-composition" data-pallet-open="${e(pallet.id)}">Весь состав</button>
      <form class="add-line pallet-reserve" method="post" data-product="${e(pid)}">
        <input type="hidden" name="pieces" value="1">
        <button class="btn btn-primary" type="submit">Забронировать паллет</button>
        <p class="form-alert pallet-reserve-alert" role="alert" hidden></p>
      </form>
    </div>
  </article>`;
}

function palletsBody() {
  const dir = "pallety-opt";
  const cards = pallets.map((pallet) => palletCard(dir, pallet)).join("");
  const compositionJson = JSON.stringify(
    pallets.map((pallet) => ({ id: pallet.id, title: pallet.title, composition: pallet.composition })),
  ).replace(/</g, "\\u003c");
  return `${pageHero({
    dir,
    crumbs: [],
    current: "Паллеты (опт)",
    title: "Паллеты (опт)",
  })}
  <section class="section section--pallets"><div class="shell shell--wide">
    <p class="pallet-page-lead">Лотовые паллеты: фиксированный прайс и состав из прайса. Штучный каталог и микс по 100 шт — в разделе «Каталог» и «Бонусы».</p>
    <div class="pallet-grid">${cards}</div>
  </section>
  <dialog class="pallet-dialog" id="pallet-dialog" aria-labelledby="pallet-dialog-title">
    <div class="pallet-dialog-panel">
      <header class="pallet-dialog-head">
        <h2 class="pallet-dialog-title" id="pallet-dialog-title">Состав паллета</h2>
        <button type="button" class="pallet-dialog-close" id="pallet-dialog-close" aria-label="Закрыть">×</button>
      </header>
      <label class="field pallet-dialog-search-wrap">
        <span class="visually-hidden">Поиск по составу</span>
        <input class="field-input" type="search" id="pallet-dialog-search" placeholder="Поиск по позициям" autocomplete="off">
      </label>
      <ul class="pallet-dialog-list" id="pallet-dialog-list"></ul>
    </div>
  </dialog>
  <script type="application/json" id="pallets-composition-data">${compositionJson}</script>`;
}

function catalogBody() {
  const dir = "katalog";
  const cards = allProductCards(dir);
  return `${pageHero({
    dir,
    crumbs: [],
    current: "Каталог",
    title: "Каталог",
  })}
  <section class="section section--catalog"><div class="shell shell--wide">
    ${catalogToolbarMarkup()}
    <p class="hint" id="catalog-empty" hidden>Ничего не найдено</p>
    <div class="product-grid product-grid--stock" data-catalog-grid>${cards}</div>
  </div></section>
  ${pageFaqSection(dir, pageFaqOrder, faqFootLink(dir, "voprosy-otvety", "Все вопросы и ответы"))}`;
}

function assetHref(fromDir, file) {
  const from = fromDir || ".";
  return path.relative(from, path.join(root, file)).split(path.sep).join("/");
}

function productPhotos(dir, product) {
  if (!product.imageFront || !product.imageBack) return "";
  const front = assetHref(dir, product.imageFront);
  const back = assetHref(dir, product.imageBack);
  const alt = e(product.name);
  return `<figure class="product-photos" aria-label="Фото товара">
    <img src="${e(front)}" alt="${alt} — этикетка" width="480" height="480" loading="lazy" decoding="async">
    <img src="${e(back)}" alt="${alt} — состав и применение" width="480" height="480" loading="lazy" decoding="async">
  </figure>`;
}

function addToOrderForm(dir, product) {
  const id = product.id;
  const cabinet = pageHref(dir, "kabinet");
  return `<div class="product-order">
    <form class="add-line product-order-form" method="post" data-product="${e(id)}">
      <div class="product-order-row">
        <div class="field product-order-qty">
          <label class="field-label" for="add-pieces-${e(id)}">Добавить, шт</label>
          <div class="qty-stepper">
            <button class="qty-step" type="button" data-qty-delta="-5" aria-label="Минус 5 штук">−5</button>
            <input class="field-input qty-input" id="add-pieces-${e(id)}" name="pieces" inputmode="numeric" value="50" maxlength="6" autocomplete="off">
            <button class="qty-step" type="button" data-qty-delta="5" aria-label="Плюс 5 штук">+5</button>
          </div>
        </div>
        <button class="btn btn-primary product-order-submit" type="submit">В заявку</button>
      </div>
      <p class="form-alert" id="add-alert-${e(id)}" role="alert" hidden></p>
    </form>
    <aside class="product-order-foot" data-order-status="${e(id)}">
      <div class="product-order-summary">
        <span class="product-order-summary-kicker">В заявке по позиции</span>
        <p class="product-order-summary-qty"><span data-order-count="${e(id)}">0</span> шт</p>
      </div>
      <a class="btn btn-ghost product-order-cabinet" href="${e(cabinet)}">
        <span class="product-order-cabinet-title">Перейти в кабинет</span>
        <span class="product-order-cabinet-hint" data-order-cabinet-hint>Составить заявку и отправить</span>
      </a>
    </aside>
  </div>`;
}

function categoryBody(category) {
  const dir = `katalog/${category.slug}`;
  const cards = category.products.length
    ? category.products.map((product) => productCard(dir, product)).join("")
    : `<p class="hint">Позиции готовим к публикации. Напишите в заявке, что нужно — подберём SKU.</p>`;
  const related = category.clients.map((slug) => {
    const client = clientBySlug(slug);
    return `<li><a href="${e(pageHref(dir, `klienty/${client.slug}`))}">${e(client.name)}</a></li>`;
  }).join("");
  const batch = arrivals.filter((item) => productById(item.productId).category.slug === category.slug);
  const batchBlock = batch.length
    ? `<div class="fold-block"><h3 class="fold-heading">Ближайшие партии</h3>${arrivalList(dir, batch)}</div>`
    : "";
  const faqItems = [...category.faqs, ...pageFaqOrder];
  const relatedBlock = related ? `<ul class="chip-list chip-list--compact">${related}</ul>` : "";
  const batchSection = batchBlock ? `<section class="section section--quiet"><div class="shell shell--narrow">${batchBlock}</div></section>` : "";
  return `${pageHero({
    dir,
    crumbs: [{ dir: "katalog", name: "Каталог" }],
    current: category.name,
    title: category.h1,
  })}
  <section class="section section--catalog"><div class="shell shell--wide">
    ${catalogToolbarMarkup()}
    <p class="hint" id="catalog-empty" hidden>Ничего не найдено</p>
    <div class="product-grid product-grid--stock" data-catalog-grid>${cards}</div>
  </div></section>
  ${batchSection}
  <section class="section section--after"><div class="shell shell--narrow">
    ${relatedBlock}
    <h2 class="page-faq-heading">Справка</h2>
    ${faqAccordionList(faqItems)}
    ${faqFootLink(dir, "voprosy-otvety", "Все вопросы и ответы")}
  </div></section>`;
}

function clientsBody() {
  const dir = "klienty";
  const clientFaq = [
    { q: "Кому не отгружаем", a: "Частным лицам и заказам меньше 50 штук." },
    { q: "Как выбрать объём", a: "Мелкий опт от 50 штук, палета 100, опт от 500. Калькулятор — в разделе «Бонусы»." },
  ];
  return `${pageHero({
    dir,
    crumbs: [],
    current: "Клиенты",
    title: "Типы объектов",
  })}
  <section class="section"><div class="shell">
    <ul class="client-list">${clients.map((client) => `<li><a id="${e(client.slug)}" href="${e(pageHref(dir, `klienty/${client.slug}`))}">${e(client.name)}</a></li>`).join("")}</ul>
  </div></section>
  ${pageFaqSection(dir, clientFaq)}`;
}

function clientBody(client) {
  const dir = `klienty/${client.slug}`;
  const cats = client.categories.map((slug) => {
    const category = categoryBySlug(slug);
    return `<li><a href="${e(pageHref(dir, `katalog/${category.slug}`))}">${e(category.name)}</a></li>`;
  }).join("");
  const clientFaqs = [
    { q: "Типичный объём", a: client.volume },
    { q: "Как закупать", a: client.paragraphs.join(" ") },
  ];
  return `${pageHero({
    dir,
    crumbs: [{ dir: "klienty", name: "Клиенты" }],
    current: client.name,
    title: client.h1,
  })}
  <section class="section"><div class="shell shell--narrow">
    <ul class="chip-list chip-list--compact">${cats}</ul>
    ${faqAccordionList(clientFaqs)}
    <p class="hint faq-accordion-foot"><a href="${e(pageHref(dir, "kabinet"))}">Заявка в кабинете</a></p>
  </div></section>`;
}

function promosBody() {
  const dir = "aktsii";
  const list = promos.map((promo) => `<article class="promo-card promo-card--compact">
      <p class="promo-figure">${e(promo.figure)}</p>
      <h2 class="promo-card-title">${e(promo.title)}</h2>
    </article>`).join("");
  const promoFaq = promos.flatMap((promo) => [{ q: promo.title, a: promo.points.join(" ") }]);
  return `${pageHero({
    dir,
    crumbs: [],
    current: "Акции",
    title: "Акции",
  })}
  <section class="section"><div class="shell">
    <div class="promo-list promo-list--compact">${list}</div>
  </div></section>
  ${pageFaqSection(dir, promoFaq)}`;
}

function arrivalsBody() {
  const dir = "postupleniya";
  const arrivalsFaq = [
    { q: "Это остаток на полке?", a: "Нет, план ближайших поставок. Фактический приход уточняем в ответе на заявку." },
    { q: "Приоритет при нехватке", a: "При ограниченной партии сначала закрываем заявки опта от 500 штук." },
    { q: "Нет нужной позиции", a: "Напишите в заявке в кабинете — попросим место в ближайшей машине." },
  ];
  return `${pageHero({
    dir,
    crumbs: [],
    current: "Поступления",
    title: "Поступления",
  })}
  <section class="section"><div class="shell shell--narrow">
    ${arrivalList(dir, arrivals)}
  </div></section>
  ${pageFaqSection(dir, arrivalsFaq)}`;
}

function bonusBody() {
  const dir = "bonusy";
  return `${pageHero({
    dir,
    crumbs: [],
    current: "Бонусы",
    title: "Бонусы и паллеты",
  })}
  <section class="section section--tight" id="paleta"><div class="shell">
    <dl class="fact-row">
      <div><strong>${e(formatNumber(MIN_ORDER))}</strong><span>мин., шт</span></div>
      <div><strong>${e(formatNumber(PALLET))}</strong><span>палета</span></div>
      <div><strong>${e(formatNumber(TRUCK_PALLETS))}</strong><span>палет / фура</span></div>
      <div><strong>${e(formatNumber(truckPieces))}</strong><span>шт / фура</span></div>
    </dl>
  </div></section>
  <section class="section section--calc"><div class="shell shell--narrow">
    <h2 class="section-head-title">Калькулятор</h2>
    ${calculatorMarkup()}
    ${faqFootLink(dir, "voprosy-otvety", "Вопросы и ответы")}
  </div></section>
  ${pageFaqSection(dir, bonusRulesFaq())}`;
}

function cabinetBody() {
  const dir = "kabinet";
  return `${demoModeBannerMarkup()}
  <p class="shell hint" id="cabinet-auth-gate">Проверяем вход…</p>
  ${pageHero({
    dir,
    crumbs: [],
    current: "Кабинет",
    title: "Кабинет",
  })}
  ${cabinetDashboardMarkup(dir, cabinetBonusTiers)}`;
}

function cabinetLoginBody() {
  const dir = "kabinet/login";
  return `${demoModeBannerMarkup()}
  ${pageHero({
    dir: "kabinet",
    crumbs: [{ dir: "kabinet", name: "Кабинет" }],
    current: "Вход",
    title: "Вход",
  })}
  <section class="section"><div class="shell"><div class="form-card">${loginFormMarkup(dir)}</div></div></section>`;
}

function cabinetRegisterBody() {
  const dir = "kabinet/register";
  return `${demoModeBannerMarkup()}
  ${pageHero({
    dir: "kabinet",
    crumbs: [{ dir: "kabinet", name: "Кабинет" }],
    current: "Регистрация",
    title: "Регистрация",
  })}
  <section class="section"><div class="shell"><div class="form-card">${registerFormMarkup(dir)}</div></div></section>`;
}

function dataBody() {
  const dir = "dannye";
  const dataFaq = [
    { q: "Где хранится кабинет", a: "В localStorage браузера: аккаунты chistobaza_*, сессия, профиль по почте, история заказов, черновики заявки. Пароль в демо — только SHA-256 для UI." },
    { q: "Что уходит менеджеру", a: "По кнопке «Отправить заявку» — компания, контакты, позиции и расчёт письмом через FormSubmit. Сайт копию не хранит, партию не бронирует." },
    { q: "Чего на сайте нет", a: "Нет аналитических cookie и общей базы заявок без сервера. Подключаются шрифты Google Fonts." },
    { q: "Как стереть данные", a: "Кнопка в кабинете «Стереть данные этого браузера» или очистка данных сайта в настройках браузера." },
  ];
  return `${pageHero({
    dir,
    crumbs: [],
    current: "Данные заявки",
    title: "Данные заявки",
  })}
  ${pageFaqSection(dir, dataFaq, faqFootLink(dir, "kabinet", "В кабинет"))}`;
}

function mapBody() {
  const dir = "karta-sayta";
  const group = (title, links) => `<h2>${e(title)}</h2><ul class="map-list">${links.join("")}</ul>`;
  const link = (to, label) => `<li><a href="${e(pageHref(dir, to))}">${e(label)}</a></li>`;
  return `${pageHero({
    dir,
    crumbs: [],
    current: "Карта сайта",
    title: "Карта сайта",
  })}
  <section class="section"><div class="shell">
    ${group("Сайт", [
      link("", "Главная"),
      link("aktsii", "Акции"),
      link("postupleniya", "Поступления"),
      link("pallety-opt", "Паллеты (опт)"),
      link("bonusy", "Бонусы"),
      link("voprosy-otvety", "Вопросы и ответы"),
      link("kabinet", "Кабинет"),
      link("dannye", "Данные заявки"),
    ])}
    ${group("Каталог", [link("katalog", "Все группы"), ...categories.map((category) => link(`katalog/${category.slug}`, category.name))])}
    ${group("Клиенты", [link("klienty", "Все типы объектов"), ...clients.map((client) => link(`klienty/${client.slug}`, client.name))])}
  </div></section>`;
}

function notFoundBody() {
  return `<header class="page-hero"><div class="shell">
    <p class="kicker">404</p>
    <h1 class="display">Такой страницы нет</h1>
    ${actions("", [{ dir: "", label: "На главную", primary: true }, { dir: "katalog", label: "Каталог" }, { dir: "karta-sayta", label: "Карта сайта" }], true)}
  </div></header>`;
}

const organization = {
  "@type": "Organization",
  name: SITE_NAME,
  url: absUrl("/"),
  description: SITE_ORG_DESCRIPTION,
};

const pages = [
  {
    dir: "",
    title: SITE_HOME_TITLE,
    description: SITE_HOME_DESCRIPTION,
    nav: null,
    canonicalPath: "/",
    priority: "1.0",
    changefreq: "weekly",
    body: homeBody(),
    jsonLd: [organization, { "@type": "WebSite", name: SITE_NAME, url: absUrl("/"), inLanguage: "ru-RU" }],
  },
  {
    dir: "katalog",
    title: `Каталог уценённого стока оптом — ${SITE_NAME}`,
    description: "Витрина СТОКНИК: химия, дом, электроника и разное. Фильтры по категории и причине уценки. Опт от 50 штук, палета 100, микс до 8 позиций.",
    nav: "catalog",
    canonicalPath: "/katalog/",
    priority: "0.9",
    crumbs: [],
    crumbName: "Каталог",
    body: catalogBody(),
    jsonLd: [{
      "@type": "ItemList",
      name: "Каталог уценённого стока",
      itemListElement: categories.map((category, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: category.name,
        url: absUrl(`/katalog/${category.slug}/`),
      })),
    }],
  },
];

categories.forEach((category) => {
  pages.push({
    dir: `katalog/${category.slug}`,
    title: category.title,
    description: category.description,
    nav: "catalog",
    canonicalPath: `/katalog/${category.slug}/`,
    priority: "0.8",
    crumbs: [{ dir: "katalog", name: "Каталог" }],
    crumbName: category.name,
    body: categoryBody(category),
    jsonLd: [
      faqLd(category.faqs),
      {
        "@type": "ItemList",
        name: category.name,
        itemListElement: category.products.map((product, index) => ({
          "@type": "ListItem",
          position: index + 1,
          item: {
            "@type": "Product",
            name: product.name,
            description: product.text,
            category: category.name,
            brand: { "@type": "Brand", name: SITE_NAME },
            additionalProperty: [
              { "@type": "PropertyValue", name: "Упаковка", value: product.pack },
              { "@type": "PropertyValue", name: "Учётная единица", value: product.unit },
              { "@type": "PropertyValue", name: "Минимальный заказ", value: "50 штук" },
            ],
          },
        })),
      },
    ],
  });
});

pages.push({
  dir: "klienty",
  title: `Уценённый сток для объектов оптом — ${SITE_NAME}`,
  description: "Поставляем уценённый сток оптом отелям, ресторанам, гостиницам, производствам, химчисткам, прачечным и социальным учреждениям.",
  nav: null,
  canonicalPath: "/klienty/",
  priority: "0.9",
  crumbs: [],
  crumbName: "Клиенты",
  body: clientsBody(),
});

clients.forEach((client) => {
  pages.push({
    dir: `klienty/${client.slug}`,
    title: client.title,
    description: client.description,
    nav: null,
    canonicalPath: `/klienty/${client.slug}/`,
    priority: "0.7",
    crumbs: [{ dir: "klienty", name: "Клиенты" }],
    crumbName: client.name,
    body: clientBody(client),
  });
});

pages.push(
  {
    dir: "aktsii",
    title: `Акции на уценённый сток оптом — ${SITE_NAME}`,
    description: "Скидка 7% на первый заказ, микс-палета без доплаты, квартальная цена для социальных учреждений и двойные бонусы на стирку до 31 декабря 2026.",
    nav: "promos",
    canonicalPath: "/aktsii/",
    priority: "0.8",
    changefreq: "weekly",
    crumbs: [],
    crumbName: "Акции",
    body: promosBody(),
  },
  {
    dir: "postupleniya",
    title: `Ближайшие поступления уценённого стока — ${SITE_NAME}`,
    description: "План ближайших партий: посуда, пищеблок, порошок, стекло и антисептик. Опт от 500 штук получает приоритет, если партия ограничена.",
    nav: "arrivals",
    canonicalPath: "/postupleniya/",
    priority: "0.8",
    changefreq: "weekly",
    crumbs: [],
    crumbName: "Поступления",
    body: arrivalsBody(),
  },
  {
    dir: "pallety-opt",
    title: `Паллеты оптом: лотовые паллеты — ${SITE_NAME}`,
    description:
      "Паллеты «Стандарт», «Премиум», «Микс», бытовая техника, химия Synergetic, одежда, обувь, КГТ и детские лоты. Цена паллета и состав по прайсу, бронь через заявку в кабинете.",
    nav: "wholesale",
    canonicalPath: "/pallety-opt/",
    priority: "0.9",
    crumbs: [],
    crumbName: "Паллеты (опт)",
    body: palletsBody(),
  },
  {
    dir: "bonusy",
    title: `Мелкий опт и опт: бонусы и палеты — ${SITE_NAME}`,
    description: "Мелкий опт от 50 штук, палета 100, опт от 500, фура 127 палет. Скидка 7% только на первый заказ, дальше бонус 1–3% без второй скидки сверху.",
    nav: "bonus",
    canonicalPath: "/bonusy/",
    priority: "0.9",
    crumbs: [],
    crumbName: "Бонусы",
    body: bonusBody(),
  },
  {
    dir: "voprosy-otvety",
    title: `Вопросы и ответы о стоке и опте — ${SITE_NAME}`,
    description: "Ответы про уценку, оригинал товара, возврат, доставку, оплату, паллеты, микс, скидку 7% и бонусы. Простым языком для покупателей стока.",
    nav: "faq",
    canonicalPath: "/voprosy-otvety/",
    priority: "0.8",
    crumbs: [],
    crumbName: "Вопросы и ответы",
    body: faqPageBody(),
    jsonLd: [faqLd(storeFaqAll)],
  },
  {
    dir: "kabinet",
    title: `Личный кабинет оптового покупателя — ${SITE_NAME}`,
    description: "Кабинет B2B: профиль компании, история заказов, бонусы и заявка из каталога. Демо входа и заказов в браузере до подключения CRM.",
    nav: "cabinet",
    canonicalPath: "/kabinet/",
    robots: "noindex, follow",
    crumbs: [],
    crumbName: "Кабинет",
    body: cabinetBody(),
  },
  {
    dir: "kabinet/login",
    title: `Вход в личный кабинет опта — ${SITE_NAME}`,
    description: "Вход для оптовых покупателей уценённого стока. Демо: demo@chistobaza.ru и пароль demo. Данные сессии только в этом браузере.",
    nav: "cabinet",
    canonicalPath: "/kabinet/login/",
    robots: "noindex, follow",
    crumbs: [{ dir: "kabinet", label: "Кабинет" }],
    crumbName: "Вход",
    body: cabinetLoginBody(),
    moduleScript: "js/login.js",
  },
  {
    dir: "kabinet/register",
    title: `Регистрация в личном кабинете — ${SITE_NAME}`,
    description: "Регистрация компании для оптовой закупки уценённого стока: ИНН, контакты и пароль для демо-кабинета в браузере до CRM.",
    nav: "cabinet",
    canonicalPath: "/kabinet/register/",
    robots: "noindex, follow",
    crumbs: [{ dir: "kabinet", label: "Кабинет" }],
    crumbName: "Регистрация",
    body: cabinetRegisterBody(),
    moduleScript: "js/register.js",
  },
  {
    dir: "dannye",
    title: `Данные заявки в браузере — ${SITE_NAME}`,
    description: "Кнопка «Отправить заявку» отправляет менеджеру компанию, контакты и позиции. Сайт свою копию не хранит и партию не бронирует.",
    nav: null,
    canonicalPath: "/dannye/",
    priority: "0.3",
    crumbs: [],
    crumbName: "Данные заявки",
    body: dataBody(),
  },
  {
    dir: "karta-sayta",
    title: `Карта сайта опта уценённого стока — ${SITE_NAME}`,
    description: "Все разделы сайта: каталог уценённого стока, типы объектов, акции, поступления, бонусная система и кабинет покупателя.",
    nav: null,
    canonicalPath: "/karta-sayta/",
    priority: "0.3",
    crumbs: [],
    crumbName: "Карта сайта",
    body: mapBody(),
  },
  {
    dir: "",
    outFile: "404.html",
    title: `Страница не найдена — ${SITE_NAME}`,
    description: "Такой страницы на сайте опта уценённого стока нет. Откройте каталог, карту сайта или главную.",
    nav: null,
    canonicalPath: "/404.html",
    robots: "noindex, follow",
    rootLinks: true,
    body: notFoundBody(),
  },
);

pages.forEach((page) => {
  const jsonLd = [...(page.jsonLd || [])];
  if (page.crumbs && page.crumbName) {
    jsonLd.push(breadcrumbLd(page.crumbs, page.crumbName, page.canonicalPath));
  }
  const { moduleScript, ...rest } = page;
  writePage({ ...rest, jsonLd, moduleScript });
});

const origin = (process.env.SITE_ORIGIN || "").replace(/\/$/, "");
const lastmod = new Date().toISOString().slice(0, 10);
const body = urls.map((url) => `  <url><loc>${e(absUrl(url.loc))}</loc><lastmod>${lastmod}</lastmod><changefreq>${url.changefreq}</changefreq><priority>${url.priority}</priority></url>`).join("\n");
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${body}
</urlset>
`;
fs.writeFileSync(path.join(root, "sitemap.xml"), sitemap, "utf8");
fs.writeFileSync(path.join(root, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${origin ? `${origin}/sitemap.xml` : "/sitemap.xml"}\n`, "utf8");

fs.writeFileSync(path.join(root, "kabinet", "orders.json"), `${JSON.stringify(mockOrders, null, 2)}\n`, "utf8");

console.log(`Страниц: ${pages.length}, в карте: ${urls.length}`);
