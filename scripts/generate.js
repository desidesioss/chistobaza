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
  SITE_BRAND_LOGO,
  SITE_BRAND_LOGO_ALT,
  SITE_BRAND_LOGO_HEIGHT,
  SITE_BRAND_LOGO_WIDTH,
  SITE_BRAND_TAGLINE,
  SITE_HOME_DESCRIPTION,
  SITE_HOME_H1,
  SITE_HOME_HERO_LEDE,
  SITE_HOME_TITLE,
  SITE_NAME,
  SITE_ORG_DESCRIPTION,
  SITE_PARTNER_ORIGIN,
} from "../data/site.js";
import { mockOrders } from "../data/orders.js";
import { TEAM_MEMBERS, TEAM_PLACEHOLDER_NOTE } from "../data/team.js";
import { DISCOUNT_REASONS } from "../data/shop.js";
import {
  DELIVERY_FAQ,
  DOCUMENTS_SECTIONS,
  PRIVACY_POLICY_SECTIONS,
  HOW_TO_ORDER_STEPS,
  PAYMENT_FAQ,
  SITE_CONTACT,
} from "../data/info-pages.js";
import { formatNumber, MIN_ORDER, PALLET, TRUCK_PALLETS } from "../js/pricing.js";
import {
  absUrl,
  actions,
  breadcrumbLd,
  cabinetDashboardMarkup,
  calculatorMarkup,
  cartPageMarkup,
  catalogToolbarMarkup,
  catalogHubNavMarkup,
  authLoginSectionMarkup,
  authRegisterSectionMarkup,
  e,
  faqAccordionList,
  pageHero,
  pageHref,
  renderPage,
  stepsList,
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

function productRecord(product) {
  if (product.category) return product;
  return products.get(product.id) || product;
}

function productPageDir(product) {
  const row = productRecord(product);
  return `katalog/${row.category.slug}/${row.id}`;
}

function discountReasonLabel(reason) {
  const row = DISCOUNT_REASONS.find((item) => item.id === reason);
  return row && row.id !== "all" ? row.label : "";
}

function arrivalItem(dir, arrival) {
  const product = productById(arrival.productId);
  const href = pageHref(dir, productPageDir(product));
  const registerHref = `${pageHref(dir, "kabinet/register")}?preorder=${encodeURIComponent(arrival.productId)}`;
  return `<li class="arrival-row">
    <div class="arrival-row-body">
      <time datetime="${e(arrival.iso)}">${e(ruDate(arrival.iso))}</time>
      <strong><a href="${e(href)}">${e(product.name)}</a></strong>
      <span>${e(product.pack)}, ${e(formatNumber(arrival.qty))} шт</span>
    </div>
    <button type="button" class="btn btn-primary arrival-preorder" data-preorder="${e(arrival.productId)}" data-register-href="${e(registerHref)}">Предзаказ</button>
  </li>`;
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

function formatRubPerPiece(value) {
  return `${e(formatNumber(value))} ₽/шт`;
}

function documentTitle(label) {
  const suffix = ` — ${SITE_NAME}`;
  const max = 80;
  const full = `${label}${suffix}`;
  if (full.length <= max) return full;
  const room = max - suffix.length - 1;
  return `${label.slice(0, Math.max(12, room))}…${suffix}`;
}

const PILL_WARN_SVG = `<svg class="product-pill-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 8v5m0 3h.01M5 19h14L12 4 5 19z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

function productPillsHtml(product) {
  const reasonLabel = discountReasonLabel(product.discountReason);
  const stock = Number(product.stock) || 0;
  const pack = product.pack
    ? `<span class="product-pill product-pill--muted">${e(product.pack)}</span>`
    : "";
  const reason = reasonLabel
    ? `<span class="product-pill product-pill--warn">${PILL_WARN_SVG}<span>${e(reasonLabel)}</span></span>`
    : "";
  const stockPill = stock > 0
    ? `<span class="product-pill product-pill--stock"><span class="product-pill-dot" aria-hidden="true"></span><span>В наличии: ${e(formatNumber(stock))} шт</span></span>`
    : `<span class="product-pill product-pill--out">Нет на складе</span>`;
  return `<div class="product-pills">${pack}${reason}${stockPill}</div>`;
}

function productPriceBlockHtml(product) {
  const disc = product.discountPercent > 0
    ? `<span class="price-discount-pill">−${e(String(product.discountPercent))}%</span>`
    : "";
  const oldPrice = product.priceOld ? `<span class="price-old price-old--hero">${formatRubPerPiece(product.priceOld)}</span>` : "";
  const newPrice = product.priceNew ? `<span class="price-new price-new--hero">${formatRubPerPiece(product.priceNew)}</span>` : "";
  return `<div class="product-price-block" aria-label="Цена за штуку">${newPrice}${oldPrice}${disc}</div>`;
}

function productGalleryMarkup(dir, product) {
  if (!product.imageFront) {
    return `<div class="product-gallery product-gallery--empty"><p class="hint">Фото готовим к публикации</p></div>`;
  }
  const front = assetHref(dir, product.imageFront);
  const back = product.imageBack ? assetHref(dir, product.imageBack) : null;
  const alt = e(product.name);
  const shots = [{ src: front, label: "этикетка" }];
  if (back) shots.push({ src: back, label: "состав и применение" });
  const thumbs = shots.map((shot, index) => {
    const shotAlt = `${product.name} — ${shot.label}`;
    return `<li><button type="button" class="product-gallery__thumb${index === 0 ? " is-active" : ""}" data-gallery-src="${e(shot.src)}" data-gallery-alt="${e(shotAlt)}" aria-label="Фото ${index + 1}: ${e(shot.label)}"><img src="${e(shot.src)}" alt="" width="64" height="64" loading="lazy" decoding="async"></button></li>`;
  }).join("");
  return `<figure class="product-gallery" aria-label="Фото товара">
    <button type="button" class="product-gallery__stage product-gallery__open" aria-label="Открыть фото крупно">
      <img class="product-gallery__main product-gallery__main-img" src="${e(front)}" alt="${alt} — этикетка" width="480" height="480" decoding="async" fetchpriority="high">
    </button>
    <ul class="product-gallery__thumbs">${thumbs}</ul>
  </figure>`;
}

function productPhotoDialogMarkup() {
  return `<dialog class="pallet-dialog product-photo-dialog" id="product-photo-dialog" aria-labelledby="product-photo-dialog-title">
    <div class="pallet-dialog-panel product-photo-dialog-panel">
      <header class="pallet-dialog-head product-photo-dialog-head">
        <h2 class="pallet-dialog-title visually-hidden" id="product-photo-dialog-title">Фото товара</h2>
        <button type="button" class="pallet-dialog-close product-photo-dialog-close" id="product-photo-dialog-close" aria-label="Закрыть">×</button>
      </header>
      <div class="product-photo-dialog-stage">
        <img class="product-photo-dialog__img" id="product-photo-dialog-img" alt="" width="960" height="960" decoding="async">
      </div>
      <div class="product-photo-dialog-nav" id="product-photo-dialog-nav" hidden>
        <button type="button" class="btn btn-ghost" id="product-photo-dialog-prev">Назад</button>
        <button type="button" class="btn btn-ghost" id="product-photo-dialog-next">Дальше</button>
      </div>
    </div>
  </dialog>`;
}

function productThumb(dir, product, productHref) {
  const href = e(productHref);
  if (product.imageFront) {
    const src = assetHref(dir, product.imageFront);
    return `<a class="product-thumb-link" href="${href}" aria-label="${e(product.name)}"><img class="product-thumb" src="${e(src)}" alt="${e(product.name)}" width="320" height="320" loading="lazy" decoding="async"></a>`;
  }
  return `<a class="product-thumb-link product-thumb-link--empty" href="${href}"><span class="visually-hidden">${e(product.name)}</span><span class="product-thumb product-thumb--empty" aria-hidden="true">Фото</span></a>`;
}

function stockBuyForm(dir, product) {
  const id = product.id;
  const stock = Number(product.stock) || 0;
  const outOfStock = stock <= 0;
  if (outOfStock) {
  return `<div class="stock-buy stock-buy--empty">
      <p class="stock-buy-hint">Нет на складе</p>
      <a class="btn btn-ghost btn-buy" href="${e(pageHref(dir, "postupleniya"))}">Смотреть поступления</a>
    </div>`;
  }
  return `<form class="add-line stock-buy" method="post" data-product="${e(id)}">
      <div class="product-order-row product-order-row--buy product-order-row--card">
        <div class="qty-stepper qty-stepper--compact" role="group" aria-label="Количество">
          <button class="qty-step" type="button" data-qty-delta="-${e(String(MIN_ORDER))}" aria-label="Минус ${e(formatNumber(MIN_ORDER))} штук">−${e(String(MIN_ORDER))}</button>
          <label class="visually-hidden" for="card-qty-${e(id)}">Штук</label>
          <input class="field-input qty-input" id="card-qty-${e(id)}" name="pieces" inputmode="numeric" value="${e(String(MIN_ORDER))}" maxlength="6" autocomplete="off">
          <button class="qty-step" type="button" data-qty-delta="${e(String(MIN_ORDER))}" aria-label="Плюс ${e(formatNumber(MIN_ORDER))} штук">+${e(String(MIN_ORDER))}</button>
        </div>
        <button class="btn btn-primary btn-buy product-order-submit" type="submit">В корзину</button>
      </div>
      <p class="form-alert stock-buy-alert" id="add-alert-${e(id)}" role="alert" hidden></p>
    </form>`;
}

function productCard(dir, product) {
  product = productRecord(product);
  const searchBlob = `${product.name} ${product.pack}`.trim();
  const badge = product.discountPercent > 0 ? `<span class="stock-badge">−${e(String(product.discountPercent))}%</span>` : "";
  const detailId = `product-detail-${product.id}`;
  const detailLabel = e(`Описание: ${product.name}`);
  const productHref = pageHref(dir, productPageDir(product));
  const stock = Number(product.stock) || 0;
  return `<article class="product product--stock product--stock-card" id="${e(product.id)}"
    data-shop-category="${e(product.shopCategory || "")}"
    data-discount-reason="${e(product.discountReason || "")}"
    data-product-pack="${e(product.pack || "")}"
    data-price-new="${e(String(product.priceNew || 0))}"
    data-discount-percent="${e(String(product.discountPercent || 0))}"
    data-stock="${e(String(stock))}"
    data-search="${e(searchBlob)}">
  <div class="product-stock-media">
    ${badge}
    ${productThumb(dir, product, productHref)}
  </div>
    <div class="product-stock-body">
      <h2 class="product-title"><a class="product-title-link" href="${e(productHref)}">${e(product.name)}</a></h2>
      <div class="product-card-pills">${productPillsHtml(product)}</div>
      ${productPriceBlockHtml(product)}
      ${stockBuyForm(dir, product)}
      <details class="product-detail product-detail--seo" id="${e(detailId)}">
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
  const logoSrc = assetHref("", SITE_BRAND_LOGO);
  const catalogHref = pageHref("", "pallety-opt");
  return `<section class="home-hero">
    <div class="shell home-hero-inner">
      <img class="home-hero-logo" src="${e(logoSrc)}" alt="${e(SITE_BRAND_LOGO_ALT)}" width="${SITE_BRAND_LOGO_WIDTH}" height="${SITE_BRAND_LOGO_HEIGHT}" decoding="async" fetchpriority="high">
      <p class="home-hero-tagline">${e(SITE_BRAND_TAGLINE)}</p>
      <h1 class="visually-hidden">${e(SITE_HOME_H1)} — ${e(SITE_NAME)}</h1>
      <p class="home-hero-lede">${e(SITE_HOME_HERO_LEDE)}</p>
      <div class="home-hero-actions">
        <a class="btn btn-primary btn-hero-catalog" href="${e(catalogHref)}">Смотреть паллеты</a>
      </div>
    </div>
  </section>`;
}

function productHasPhotos(product) {
  if (!product.imageFront || !product.imageBack) return false;
  return fs.existsSync(path.join(root, product.imageFront)) && fs.existsSync(path.join(root, product.imageBack));
}

function allProductsList() {
  return categories.flatMap((category) => category.products.filter(productHasPhotos));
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

function homeFaqColumnsMarkup() {
  const purchase = homeStoreFaq.slice(0, 4);
  const order = homeStoreFaq.slice(4);
  return `<div class="faq-home-grid">
    <div class="faq-home-col">
      <h3 class="faq-home-col-title">Покупка и уценка</h3>
      ${faqAccordionList(purchase)}
    </div>
    <div class="faq-home-col">
      <h3 class="faq-home-col-title">Заказ и доставка</h3>
      ${faqAccordionList(order)}
    </div>
  </div>`;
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
      <div class="shell shell--wide">
        <h2 class="faq-accordion-title">Вопросы и ответы</h2>
        ${homeFaqColumnsMarkup()}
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

function palletVideoPosterFile(videoFile) {
  return videoFile.replace(/^videos\//, "images/").replace(/\.mp4$/i, "-poster.jpg");
}

function palletMediaItems(dir, pallet) {
  const images = Array.isArray(pallet.images) ? pallet.images : [];
  const videos = Array.isArray(pallet.videos) ? pallet.videos : [];
  const items = images.map((file, index) => ({
    type: "image",
    src: assetHref(dir, file),
    alt: `Паллет «${pallet.title}» — фото ${index + 1}`,
  }));
  videos.forEach((file, index) => {
    const posterFile = palletVideoPosterFile(file);
    const poster = fs.existsSync(path.join(root, posterFile)) ? assetHref(dir, posterFile) : null;
    items.push({
      type: "video",
      src: assetHref(dir, file),
      poster,
      alt: `Видео паллета «${pallet.title}», ${index + 1}`,
    });
  });
  return items;
}

function palletMediaCountLabel(imageCount, videoCount) {
  const parts = [];
  if (imageCount) parts.push(`${formatNumber(imageCount)} фото`);
  if (videoCount) parts.push(`${formatNumber(videoCount)} видео`);
  return parts.join(", ");
}

function palletMediaCoverMarkup(dir, pallet) {
  const images = Array.isArray(pallet.images) ? pallet.images : [];
  const videos = Array.isArray(pallet.videos) ? pallet.videos : [];
  if (!images.length && !videos.length) return "";
  const cover = images.length
    ? `<img class="pallet-media-cover" src="${e(assetHref(dir, images[0]))}" alt="" width="640" height="480" loading="lazy" decoding="async">`
    : `<span class="pallet-media-cover pallet-media-cover--video" aria-hidden="true">Видео</span>`;
  const count = palletMediaCountLabel(images.length, videos.length);
  return { cover, count };
}

function palletMediaTeaser(dir, pallet, { href = "", dialog = false } = {}) {
  const pack = palletMediaCoverMarkup(dir, pallet);
  if (!pack) return "";
  const { cover, count } = pack;
  const label = `Фото и видео паллета «${pallet.title}» (${count})`;
  if (href) {
    return `<div class="pallet-media-teaser">
    <a class="pallet-media-open pallet-media-open--page" href="${e(href)}" aria-label="${e(label)}">
      ${cover}
      <span class="pallet-media-count">${e(count)}</span>
    </a>
  </div>`;
  }
  if (dialog) {
    return `<div class="pallet-media-teaser">
    <button type="button" class="pallet-media-open" data-pallet-media="${e(pallet.id)}" aria-label="${e(`Открыть ${label.toLowerCase()}`)}">
      ${cover}
      <span class="pallet-media-count">${e(count)}</span>
    </button>
  </div>`;
  }
  return "";
}

function palletGalleryFirstSlideHtml(item) {
  if (item.type === "video") {
    const poster = item.poster ? ` poster="${e(item.poster)}"` : "";
    return `<div class="pallet-media-slide"><div class="pallet-media-video-wrap"><video class="pallet-media-stage-video" controls playsinline preload="metadata"${poster} aria-label="${e(item.alt || "Видео паллета")}"><source src="${e(item.src)}" type="video/mp4"></video></div></div>`;
  }
  return `<div class="pallet-media-slide"><img class="pallet-media-stage-img" src="${e(item.src)}" alt="${e(item.alt || "")}" width="640" height="480" decoding="async"></div>`;
}

function formatPalletGalleryCounter(items, itemIndex = 0) {
  const item = items[itemIndex];
  if (!item) return "";
  const photos = items.filter((entry) => entry.type === "image");
  const videos = items.filter((entry) => entry.type === "video");
  if (item.type === "video") {
    const videoIndex = videos.indexOf(item) + 1;
    return `Видео ${videoIndex} из ${videos.length}`;
  }
  const photoIndex = photos.indexOf(item) + 1;
  return `Фото ${photoIndex} из ${photos.length}`;
}

function palletInlineGalleryMarkup(dir, pallet) {
  const items = palletMediaItems(dir, pallet);
  if (!items.length) return "";
  const thumbs = items.map((item, index) => {
    const active = index === 0 ? " is-active" : "";
    if (item.type === "video") {
      const thumbSrc = item.poster || item.src;
      return `<li><button type="button" class="pallet-gallery__thumb pallet-gallery__thumb--video${active}" data-pallet-slide="${index}" aria-label="${e(item.alt)}"><img src="${e(thumbSrc)}" alt="" width="64" height="64" loading="lazy" decoding="async"><span class="pallet-gallery__thumb-play" aria-hidden="true"></span></button></li>`;
    }
    return `<li><button type="button" class="pallet-gallery__thumb${active}" data-pallet-slide="${index}" aria-label="${e(item.alt)}"><img src="${e(item.src)}" alt="" width="64" height="64" loading="lazy" decoding="async"></button></li>`;
  }).join("");
  const disabled = items.length <= 1 ? " disabled" : "";
  const counterText = formatPalletGalleryCounter(items, 0);
  return `<figure class="pallet-gallery" data-pallet-gallery="${e(pallet.id)}" data-pallet-slide="0" aria-label="Фото и видео паллета">
    <p class="pallet-gallery__counter" data-pallet-counter aria-live="polite">${e(counterText)}</p>
    <div class="pallet-gallery__stage pallet-gallery__stage--${e(items[0].type)}" data-pallet-stage>
      ${palletGalleryFirstSlideHtml(items[0])}
    </div>
    <div class="pallet-gallery__nav" role="group" aria-label="Листать медиа">
      <button type="button" class="btn btn-ghost pallet-gallery__step" data-pallet-prev${disabled}>Назад</button>
      <button type="button" class="btn btn-ghost pallet-gallery__step" data-pallet-next${disabled}>Дальше</button>
    </div>
    <ul class="pallet-gallery__thumbs">${thumbs}</ul>
  </figure>`;
}

function palletMaxLotsFromStatus(status) {
  const match = String(status).match(/(\d+)\s*шт/);
  return match ? Number(match[1]) : 1;
}

function palletQtyStepper(productId) {
  const inputId = `pallet-qty-${productId}`;
  return `<div class="qty-stepper qty-stepper--compact" role="group" aria-label="Количество лотов">
        <button class="qty-step" type="button" data-qty-delta="-1" aria-label="Минус один лот">−1</button>
        <label class="visually-hidden" for="${e(inputId)}">Лотов</label>
        <input class="field-input qty-input" id="${e(inputId)}" name="pieces" inputmode="numeric" value="1" maxlength="4" autocomplete="off">
        <button class="qty-step" type="button" data-qty-delta="1" aria-label="Плюс один лот">+1</button>
      </div>`;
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
  const hasMedia = palletMediaItems(dir, pallet).length > 0;
  const mediaButton = hasMedia
    ? `<button type="button" class="btn btn-ghost pallet-open-media" data-pallet-media="${e(pallet.id)}">Фото и видео</button>`
    : "";
  const palletHref = pageHref(dir, palletPageDir(pallet));
  const searchBlob = [pallet.title, pallet.status, ...pallet.composition].join(" ");
  return `<article class="pallet-card" data-pallet-id="${e(pallet.id)}" data-pallet-search="${e(searchBlob)}">
    <header class="pallet-card-head">
      <h2 class="pallet-card-title"><a href="${e(palletHref)}">Паллет «${e(pallet.title)}»</a></h2>
      <p class="pallet-card-status">${e(pallet.status)}</p>
    </header>
    ${palletMediaTeaser(dir, pallet, { href: palletHref })}
    <p class="pallet-card-price">${formatPalletRub(pallet.priceRub)}</p>
    ${unitsLine}
    ${avgLine}
    <ul class="pallet-preview">${previewHtml}${moreHtml}</ul>
    <div class="pallet-card-actions">
      ${mediaButton}
      <button type="button" class="btn btn-ghost pallet-open-composition" data-pallet-open="${e(pallet.id)}">Весь состав</button>
      <form class="add-line pallet-reserve" method="post" data-product="${e(pid)}" data-pallet-max-lots="${e(String(palletMaxLotsFromStatus(pallet.status)))}">
        <div class="product-order-row product-order-row--pallet">
          ${palletQtyStepper(pid)}
          <button class="btn btn-primary" type="submit">В корзину</button>
        </div>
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
  const mediaJson = JSON.stringify(
    pallets
      .map((pallet) => ({
        id: pallet.id,
        title: pallet.title,
        items: palletMediaItems(dir, pallet),
      }))
      .filter((entry) => entry.items.length > 0),
  ).replace(/</g, "\\u003c");
  return `${pageHero({
    dir,
    crumbs: [],
    current: "Паллеты",
    title: "Паллеты",
    showCrumbs: false,
    extra: catalogHubNavMarkup(dir, "pallets"),
  })}
  <section class="section section--pallets"><div class="shell shell--wide">
    <p class="pallet-page-lead">Лотовые паллеты: фиксированный прайс и состав из прайса. Штучный каталог и микс по 100 шт — в разделе «Каталог» и «Бонусы».</p>
    <label class="field pallet-grid-search">
      <span class="visually-hidden">Поиск по паллетам</span>
      <input class="field-input" type="search" id="pallet-grid-search" placeholder="Поиск по названию и составу" autocomplete="off" enterkeyhint="search">
    </label>
    <p class="hint" id="pallet-grid-meta" aria-live="polite"></p>
    <div class="pallet-grid" id="pallet-grid">${cards}</div>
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
  <dialog class="pallet-dialog pallet-media-dialog" id="pallet-media-dialog" aria-labelledby="pallet-media-dialog-title">
    <div class="pallet-dialog-panel pallet-media-panel">
      <header class="pallet-dialog-head">
        <h2 class="pallet-dialog-title" id="pallet-media-dialog-title">Фото и видео паллета</h2>
        <button type="button" class="pallet-dialog-close" id="pallet-media-dialog-close" aria-label="Закрыть">×</button>
      </header>
      <div class="pallet-media-stage-wrap">
        <p class="pallet-media-counter" id="pallet-media-counter" aria-live="polite"></p>
        <div class="pallet-media-stage" id="pallet-media-stage"></div>
        <div class="pallet-media-nav">
          <button type="button" class="btn btn-ghost" id="pallet-media-prev">Назад</button>
          <button type="button" class="btn btn-ghost" id="pallet-media-next">Дальше</button>
        </div>
      </div>
      <ul class="pallet-media-thumbs" id="pallet-media-thumbs" aria-label="Миниатюры"></ul>
    </div>
  </dialog>
  <script type="application/json" id="pallets-composition-data">${compositionJson}</script>
  <script type="application/json" id="pallets-media-data">${mediaJson}</script>`;
}

function catalogBody() {
  const dir = "katalog";
  const cards = allProductCards(dir);
  return `${pageHero({
    dir,
    crumbs: [],
    current: "Мелкий опт",
    title: "Мелкий опт",
    showCrumbs: false,
    extra: catalogHubNavMarkup(dir, "small"),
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

function addToOrderForm(dir, product, { compactMeta = false } = {}) {
  const id = product.id;
  const cartHref = pageHref(dir, "korzina");
  const cabinetHref = `${pageHref(dir, "kabinet")}#order`;
  const bonusHref = pageHref(dir, "bonusy");
  const meta = compactMeta
    ? `<p class="product-order-meta" data-order-status="${e(id)}">
      <span class="product-order-in-cart"><span data-order-count="${e(id)}">0</span> шт в корзине</span>
      <span class="product-order-quicklinks">
        <a href="${e(cartHref)}">Корзина</a>
        <a href="${e(cabinetHref)}">Оформить</a>
        <a href="${e(bonusHref)}">Калькулятор</a>
      </span>
    </p>`
    : `<aside class="product-order-foot" data-order-status="${e(id)}" aria-label="Корзина и оформление">
      <p class="product-order-in-cart"><span data-order-count="${e(id)}">0</span> шт в корзине по этой позиции</p>
      <div class="product-order-actions">
        <a class="btn btn-ghost product-order-btn" href="${e(cartHref)}">Открыть корзину</a>
        <a class="btn btn-ghost product-order-btn product-order-btn--cabinet" href="${e(cabinetHref)}">Оформить в кабинете</a>
      </div>
    </aside>`;
  return `<div class="product-order${compactMeta ? " product-order--flat" : ""}">
    <form class="add-line product-order-form" method="post" data-product="${e(id)}">
      <div class="product-order-row product-order-row--buy">
        <div class="qty-stepper qty-stepper--buy" role="group" aria-label="Количество, штук">
          <button class="qty-step" type="button" data-qty-delta="-${e(String(MIN_ORDER))}" aria-label="Минус ${e(formatNumber(MIN_ORDER))} штук">−${e(String(MIN_ORDER))}</button>
          <label class="visually-hidden" for="add-pieces-${e(id)}">Штук</label>
          <input class="field-input qty-input" id="add-pieces-${e(id)}" name="pieces" inputmode="numeric" value="${e(String(MIN_ORDER))}" maxlength="6" autocomplete="off">
          <button class="qty-step" type="button" data-qty-delta="${e(String(MIN_ORDER))}" aria-label="Плюс ${e(formatNumber(MIN_ORDER))} штук">+${e(String(MIN_ORDER))}</button>
        </div>
        <button class="btn btn-primary product-order-submit" type="submit">В корзину</button>
      </div>
      <div class="product-order-chips" role="group" aria-label="Быстрый выбор количества">
        <button class="product-order-chip" type="button" data-qty-delta="${e(String(MIN_ORDER))}">+${e(String(MIN_ORDER))}</button>
        <button class="product-order-chip" type="button" data-qty-delta="${e(String(MIN_ORDER * 2))}">+${e(String(MIN_ORDER * 2))}</button>
        <button class="product-order-chip" type="button" data-qty-set="50">50 шт</button>
        <button class="product-order-chip" type="button" data-qty-set="100">100 шт</button>
      </div>
      <p class="form-alert" id="add-alert-${e(id)}" role="alert" hidden></p>
    </form>
    ${meta}
  </div>`;
}

function productBoxSaleBanner(product) {
  const row = productRecord(product);
  const pieces = formatNumber(MIN_ORDER);
  const boxTotal = formatNumber(MIN_ORDER * (Number(row.priceNew) || 0));
  return `<div class="product-box-sale" role="note" aria-label="Условия отгрузки боксами">
    <span class="product-box-sale__mark" aria-hidden="true">
      <span class="product-box-sale__box"></span>
      <span class="product-box-sale__qty">×${e(pieces)}</span>
    </span>
    <div class="product-box-sale__text">
      <p class="product-box-sale__title">Только боксами по ${e(pieces)} шт</p>
      <p class="product-box-sale__detail">Минимум в заказе и шаг «+ / −» в корзине: ${e(pieces)} шт. Один бокс от ${e(boxTotal)} ₽ по текущей цене.</p>
    </div>
  </div>`;
}

function productPageBody(product) {
  product = productRecord(product);
  const dir = productPageDir(product);
  return `<section class="section section--product"><div class="shell shell--wide">
    <div class="product-page">
      <div class="product-page__media">${productGalleryMarkup(dir, product)}</div>
      <div class="product-page__buy product-buy">
        <h1 class="product-buy__title">${e(product.name)}</h1>
        ${productPillsHtml(product)}
        <p class="product-buy__lead">${e(product.text)}</p>
        ${productBoxSaleBanner(product)}
        <div class="product-buy__commerce">
          ${productPriceBlockHtml(product)}
          ${addToOrderForm(dir, product, { compactMeta: true })}
        </div>
      </div>
    </div>
  </div></section>
  ${product.imageFront ? productPhotoDialogMarkup() : ""}`;
}

function palletPageDir(pallet) {
  return `pallety-opt/${pallet.id}`;
}

function palletPageBody(pallet) {
  const dir = palletPageDir(pallet);
  const pid = palletProductId(pallet.id);
  const unitsLine = pallet.unitsTotal && pallet.unitLabel
    ? `${formatNumber(pallet.unitsTotal)} ${pallet.unitLabel}`
    : "";
  const compositionJson = JSON.stringify([{ id: pallet.id, title: pallet.title, composition: pallet.composition }]).replace(/</g, "\\u003c");
  const mediaJson = JSON.stringify([{ id: pallet.id, title: pallet.title, items: palletMediaItems(dir, pallet) }]).replace(/</g, "\\u003c");
  const list = pallet.composition.map((line) => `<li>${e(line)}</li>`).join("");
  return `<section class="section section--pallet-detail"><div class="shell shell--wide">
    <div class="pallet-detail">
      <div class="pallet-detail__media">${palletInlineGalleryMarkup(dir, pallet)}</div>
      <div class="pallet-detail__main pallet-buy">
        <div class="pallet-buy__head">
          <h1 class="pallet-detail__title">Паллет «${e(pallet.title)}»</h1>
          <p class="pallet-buy__status"><span class="pallet-buy__status-dot" aria-hidden="true"></span>${e(pallet.status)}</p>
        </div>
        <div class="pallet-buy__price-block" aria-label="Цена лота">
          <p class="pallet-card-price pallet-detail__price">${formatPalletRub(pallet.priceRub)}</p>
          ${unitsLine ? `<p class="pallet-card-units pallet-buy__units">${e(unitsLine)}</p>` : ""}
        </div>
        <section class="pallet-buy__composition" aria-labelledby="pallet-composition-heading">
          <h2 class="pallet-buy__subhead" id="pallet-composition-heading">Состав лота</h2>
          <ul class="pallet-preview pallet-preview--full pallet-buy__list">${list}</ul>
        </section>
        <div class="pallet-buy__order">
          <form class="add-line pallet-reserve pallet-buy__reserve" method="post" data-product="${e(pid)}" data-pallet-max-lots="${e(String(palletMaxLotsFromStatus(pallet.status)))}">
            <div class="product-order-row product-order-row--pallet pallet-buy__qty-row">
              ${palletQtyStepper(pid)}
              <button class="btn btn-primary pallet-buy__submit" type="submit">В корзину</button>
            </div>
            <p class="form-alert pallet-reserve-alert" role="alert" hidden></p>
          </form>
          <a class="btn btn-ghost pallet-buy__cart" href="${e(pageHref(dir, "korzina"))}">Открыть корзину</a>
        </div>
        <p class="hint pallet-buy__note">Лот «как есть»: состав ориентировочный, на штучном стоке другие правила уценки. См. <a href="${e(pageHref(dir, "voprosy-otvety"))}">вопросы и ответы</a>.</p>
      </div>
    </div>
  </div></section>
  <script type="application/json" id="pallets-composition-data">${compositionJson}</script>
  <script type="application/json" id="pallets-media-data">${mediaJson}</script>`;
}

function infoProseSection(blocks) {
  return blocks.map((block) => `<h2 class="info-page-heading">${e(block.title)}</h2><p>${e(block.body)}</p>`).join("");
}

function teamInitials(member) {
  const a = String(member.firstName || "").trim().charAt(0);
  const b = String(member.lastName || "").trim().charAt(0);
  return (a + b).toUpperCase() || "?";
}

function teamBody() {
  const dir = "nasha-komanda";
  const cards = TEAM_MEMBERS.map(
    (member) => `<article class="team-card">
      <div class="team-card__avatar" aria-hidden="true">${e(teamInitials(member))}</div>
      <h2 class="team-card__name">${e(member.firstName)} ${e(member.lastName)}</h2>
      <p class="team-card__role">${e(member.role)}</p>
      <p class="team-card__focus">${e(member.focus)}</p>
    </article>`,
  ).join("");
  return `${pageHero({
    dir,
    crumbs: [],
    current: "Наша команда",
    title: "Наша команда",
    lead: "Кто ведёт заявки, отгрузки и документы по опту.",
  })}
  <section class="section"><div class="shell shell--narrow">
    <div class="auth-demo team-placeholder-banner" role="note">
      <p class="auth-demo-label">Черновик</p>
      <p class="auth-demo-values">${e(TEAM_PLACEHOLDER_NOTE)}</p>
    </div>
    <div class="team-grid">${cards}</div>
    <p class="hint team-page-foot"><a href="${e(pageHref(dir, "kontakty"))}">Контакты и связь с менеджером</a> · <a href="${e(pageHref(dir, "kak-zakazat"))}">Как заказать</a></p>
  </div></section>`;
}

function contactsBody() {
  const dir = "kontakty";
  const tg = SITE_CONTACT.telegramHref
    ? `<li><a href="${e(SITE_CONTACT.telegramHref)}">Telegram</a></li>`
    : "";
  return `${pageHero({
    dir,
    crumbs: [],
    current: "Контакты",
    title: "Контакты",
    lead: SITE_CONTACT.city,
  })}
  <section class="section"><div class="shell shell--narrow">
    <ul class="contact-list">
      <li><a href="${e(SITE_CONTACT.phoneHref)}">${e(SITE_CONTACT.phone)}</a></li>
      <li><a href="mailto:${e(SITE_CONTACT.email)}">${e(SITE_CONTACT.email)}</a></li>
      ${tg}
      <li>${e(SITE_CONTACT.hours)}</li>
    </ul>
    <p class="hint">Реквизиты склада для самовывоза сообщает менеджер в ответе на заявку.</p>
    <p class="hint"><a href="${e(pageHref(dir, "kak-zakazat"))}">Как заказать</a> · <a href="${e(pageHref(dir, "korzina"))}">Корзина</a></p>
  </div></section>`;
}

function deliveryBody() {
  const dir = "dostavka";
  return `${pageHero({
    dir,
    crumbs: [],
    current: "Доставка",
    title: "Доставка и самовывоз",
    lead: `Минимум отгрузки штучного стока: ${formatNumber(MIN_ORDER)} шт.`,
  })}
  ${pageFaqSection(dir, DELIVERY_FAQ, faqFootLink(dir, "voprosy-otvety", "Все вопросы"))}`;
}

function paymentBody() {
  const dir = "oplata";
  return `${pageHero({
    dir,
    crumbs: [],
    current: "Оплата",
    title: "Оплата",
    lead: "Счёт и схема оплаты после подтверждения заявки.",
  })}
  ${pageFaqSection(dir, PAYMENT_FAQ, faqFootLink(dir, "dokumenty", "Реквизиты и документы"))}`;
}

function howToOrderBody() {
  const dir = "kak-zakazat";
  return `${pageHero({
    dir,
    crumbs: [],
    current: "Как заказать",
    title: "Как заказать",
    lead: "От каталога до счёта: четыре шага для оптового покупателя.",
  })}
  <section class="section"><div class="shell shell--narrow">
    ${stepsList(HOW_TO_ORDER_STEPS)}
    <div class="actions">
      <a class="btn btn-primary" href="${e(pageHref(dir, "katalog"))}">Открыть каталог</a>
      <a class="btn btn-ghost" href="${e(pageHref(dir, "korzina"))}">Корзина</a>
    </div>
  </div></section>`;
}

function documentsBody() {
  const dir = "dokumenty";
  return `${pageHero({
    dir,
    crumbs: [],
    current: "Документы",
    title: "Документы",
    lead: "Юридическая информация и реквизиты для счёта.",
  })}
  <section class="section"><div class="shell shell--narrow prose-info">
    ${infoProseSection(DOCUMENTS_SECTIONS)}
    <p class="hint"><a href="${e(pageHref(dir, "politika-konfidentsialnosti"))}">Политика конфиденциальности</a></p>
  </div></section>`;
}

function privacyPolicyBody() {
  const dir = "politika-konfidentsialnosti";
  return `${pageHero({
    dir,
    crumbs: [{ dir: "dokumenty", name: "Документы" }],
    current: "Политика конфиденциальности",
    title: "Политика конфиденциальности",
    lead: "Обработка данных при заявках и в кабинете оптового покупателя. Редакция от 18 декабря 2026 г.",
  })}
  <section class="section"><div class="shell shell--narrow prose-info">
    ${infoProseSection(PRIVACY_POLICY_SECTIONS)}
    <p class="hint"><a href="${e(pageHref(dir, "dannye"))}">Данные заявки в браузере</a> · <a href="${e(pageHref(dir, "kontakty"))}">Контакты</a></p>
  </div></section>`;
}

function cartBody() {
  const dir = "korzina";
  return `${pageHero({
    dir,
    crumbs: [],
    current: "Корзина",
    title: "Корзина",
    lead: "Проверьте объём и правила палеты перед отправкой заявки.",
  })}
  ${cartPageMarkup(dir)}`;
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
    ? `<div class="fold-block"><h2 class="fold-heading">Ближайшие партии</h2>${arrivalList(dir, batch)}</div>`
    : "";
  const faqItems = [...category.faqs, ...pageFaqOrder];
  const relatedBlock = related ? `<ul class="chip-list chip-list--compact">${related}</ul>` : "";
  const batchSection = batchBlock ? `<section class="section section--quiet"><div class="shell shell--narrow">${batchBlock}</div></section>` : "";
  return `${pageHero({
    dir,
    crumbs: [],
    current: category.name,
    title: category.h1,
    showCrumbs: false,
    extra: catalogHubNavMarkup(dir, "small"),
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
    <p class="hint arrival-lead">Предзаказ: в корзину от ${e(formatNumber(MIN_ORDER))} шт (нужен вход в кабинет; без аккаунта откроется регистрация).</p>
    ${arrivalList(dir, arrivals)}
  </div></section>
  ${pageFaqSection(dir, arrivalsFaq)}`;
}

function bonusCalcAsideMarkup() {
  return `<aside class="bonus-calc-aside" aria-label="Ступени бонуса">
    <p class="bonus-calc-aside-title">Бонус со 2-го заказа</p>
    <ul class="bonus-calc-ref">
      <li><span class="bonus-calc-ref-label">5–9 паллет</span><span class="bonus-calc-ref-value">3%</span></li>
      <li><span class="bonus-calc-ref-label">10–19 паллет</span><span class="bonus-calc-ref-value">5%</span></li>
      <li><span class="bonus-calc-ref-label">20–29 паллет</span><span class="bonus-calc-ref-value">7%</span></li>
      <li><span class="bonus-calc-ref-label">от 30 паллет (фура)</span><span class="bonus-calc-ref-value">10%</span></li>
      <li><span class="bonus-calc-ref-label">1 палета каталога</span><span class="bonus-calc-ref-value">${e(formatNumber(PALLET))} шт</span></li>
      <li><span class="bonus-calc-ref-label">Полная фура на складе</span><span class="bonus-calc-ref-value">${e(formatNumber(TRUCK_PALLETS))} пал.</span></li>
    </ul>
    <p class="hint bonus-calc-aside-note">Калькулятор считает по числу палет. Первый заказ: −7%, бонус на нём не начисляется.</p>
  </aside>`;
}

function bonusBody() {
  const dir = "bonusy";
  return `${pageHero({
    dir,
    crumbs: [],
    current: "Бонусы",
    title: "Бонусы и паллеты",
  })}
  <section class="section section--calc section--calc-bonus" id="paleta"><div class="shell shell--calc">
    <h2 class="section-head-title">Калькулятор объёма</h2>
    <div class="bonus-calc-layout">
      ${bonusCalcAsideMarkup()}
      <div class="bonus-calc-main">
        ${calculatorMarkup()}
      </div>
    </div>
    ${faqFootLink(dir, "voprosy-otvety", "Вопросы и ответы")}
  </div></section>
  ${pageFaqSection(dir, bonusRulesFaq())}`;
}

function cabinetBody() {
  const dir = "kabinet";
  return `<p class="shell hint" id="cabinet-auth-gate">Проверяем вход…</p>
  ${cabinetDashboardMarkup(dir)}`;
}

function cabinetLoginBody() {
  const dir = "kabinet/login";
  return `${pageHero({
    dir,
    crumbs: [{ dir: "kabinet", name: "Кабинет" }],
    current: "Вход",
    title: "Вход",
  })}
  ${authLoginSectionMarkup(dir)}`;
}

function cabinetRegisterBody() {
  const dir = "kabinet/register";
  return `${pageHero({
    dir,
    crumbs: [{ dir: "kabinet", name: "Кабинет" }],
    current: "Регистрация",
    title: "Регистрация",
  })}
  ${authRegisterSectionMarkup(dir)}`;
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
      link("katalog", "Каталог"),
      link("pallety-opt", "Паллеты"),
      link("korzina", "Корзина"),
      link("kak-zakazat", "Как заказать"),
      link("aktsii", "Акции"),
      link("postupleniya", "Поступления"),
      link("bonusy", "Бонусы"),
      link("dostavka", "Доставка"),
      link("oplata", "Оплата"),
      link("kontakty", "Контакты"),
      link("nasha-komanda", "Наша команда"),
      link("dokumenty", "Документы"),
      link("politika-konfidentsialnosti", "Политика конфиденциальности"),
      link("dannye", "Данные заявки"),
      link("voprosy-otvety", "Вопросы и ответы"),
      link("kabinet", "Кабинет"),
    ])}
    ${group("Каталог", [
      link("pallety-opt", "Паллеты"),
      link("katalog", "Мелкий опт"),
      ...categories.map((category) => link(`katalog/${category.slug}`, category.name)),
    ])}
    ${group("Клиенты", [link("klienty", "Все типы объектов"), ...clients.map((client) => link(`klienty/${client.slug}`, client.name))])}
  </div></section>`;
}

function notFoundBody() {
  return `<header class="page-hero"><div class="shell">
    <p class="kicker">404</p>
    <h1 class="display">Такой страницы нет</h1>
    ${actions("", [{ dir: "", label: "На главную", primary: true }, { dir: "pallety-opt", label: "Каталог" }, { dir: "karta-sayta", label: "Карта сайта" }], true)}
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
    homeHeader: true,
    body: homeBody(),
    jsonLd: [organization, { "@type": "WebSite", name: SITE_NAME, url: absUrl("/"), inLanguage: "ru-RU" }],
  },
  {
    dir: "katalog",
    title: `Каталог уценённого стока оптом — ${SITE_NAME}`,
    description: `Витрина ${SITE_NAME}: химия, дом, электроника и разное. Фильтры по категории и причине уценки. Опт от 50 штук, палета 100, микс до 8 позиций.`,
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
  category.products.forEach((product) => {
    const fullProduct = productById(product.id);
    pages.push({
      dir: productPageDir(fullProduct),
      title: documentTitle(fullProduct.name),
      description: `${fullProduct.name}. ${fullProduct.pack}. Опт от ${MIN_ORDER} шт, категория «${category.name}».`,
      nav: "catalog",
      canonicalPath: `/${productPageDir(fullProduct)}/`,
      priority: "0.7",
      crumbs: [
        { dir: "katalog", name: "Каталог" },
        { dir: `katalog/${category.slug}`, name: category.name },
      ],
      crumbName: fullProduct.name,
      body: productPageBody(fullProduct),
    });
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
    dir: "korzina",
    title: `Корзина оптового заказа — ${SITE_NAME}`,
    description: `Корзина ${SITE_NAME}: позиции, объём, хвост палеты и переход к заявке в кабинете. Минимум 50 штук, лотовые паллеты отдельной строкой.`,
    nav: "catalog",
    canonicalPath: "/korzina/",
    priority: "0.6",
    robots: "noindex, follow",
    crumbs: [],
    crumbName: "Корзина",
    body: cartBody(),
  },
  {
    dir: "kak-zakazat",
    title: `Как заказать сток оптом: шаги — ${SITE_NAME}`,
    description: "Пошагово: каталог и корзина, проверка объёма, заявка в кабинете и счёт от менеджера. Для отелей, ресторанов и других B2B.",
    nav: null,
    canonicalPath: "/kak-zakazat/",
    priority: "0.7",
    crumbs: [],
    crumbName: "Как заказать",
    body: howToOrderBody(),
  },
  {
    dir: "dostavka",
    title: `Доставка и самовывоз уценённого стока — ${SITE_NAME}`,
    description: "Доставка и самовывоз после заявки: минимум 50 штук, согласование транспорта и сроков. Реквизиты склада в ответе менеджера, не на сайте.",
    nav: null,
    canonicalPath: "/dostavka/",
    priority: "0.6",
    crumbs: [],
    crumbName: "Доставка",
    body: deliveryBody(),
    jsonLd: [faqLd(DELIVERY_FAQ)],
  },
  {
    dir: "oplata",
    title: `Оплата оптовых заказов стока — ${SITE_NAME}`,
    description: "Оплата по счёту после заявки: предоплата, отсрочка или оплата по факту отгрузки по договору. Калькулятор на сайте счёт не заменяет.",
    nav: null,
    canonicalPath: "/oplata/",
    priority: "0.6",
    crumbs: [],
    crumbName: "Оплата",
    body: paymentBody(),
    jsonLd: [faqLd(PAYMENT_FAQ)],
  },
  {
    dir: "kontakty",
    title: `Контакты ${SITE_NAME}: связь с менеджером — ${SITE_NAME}`,
    description: `Телефон, почта и часы работы ${SITE_NAME}. Заявки из каталога и корзины обрабатывает менеджер; адрес склада уточняется после подтверждения объёма.`,
    nav: null,
    canonicalPath: "/kontakty/",
    priority: "0.7",
    crumbs: [],
    crumbName: "Контакты",
    body: contactsBody(),
  },
  {
    dir: "nasha-komanda",
    title: `Наша команда — ${SITE_NAME}`,
    description: `Кто ведёт оптовые заявки, логистику и документы в ${SITE_NAME}. Карточки с ролями; фото и состав команды обновятся по данным компании.`,
    nav: null,
    canonicalPath: "/nasha-komanda/",
    priority: "0.5",
    crumbs: [],
    crumbName: "Наша команда",
    body: teamBody(),
  },
  {
    dir: "dokumenty",
    title: `Документы и реквизиты для опта — ${SITE_NAME}`,
    description: "Реквизиты для счёта, договор поставки и обработка персональных данных в заявке. Типовые документы высылаем после первой заявки компании.",
    nav: null,
    canonicalPath: "/dokumenty/",
    priority: "0.5",
    crumbs: [],
    crumbName: "Документы",
    body: documentsBody(),
  },
  {
    dir: "politika-konfidentsialnosti",
    title: `Политика конфиденциальности — ${SITE_NAME}`,
    description: "Какие персональные данные вы указываете в заявке и кабинете, где они хранятся, кому передаются и как запросить удаление.",
    nav: null,
    canonicalPath: "/politika-konfidentsialnosti/",
    priority: "0.4",
    crumbs: [{ dir: "dokumenty", name: "Документы" }],
    crumbName: "Политика конфиденциальности",
    body: privacyPolicyBody(),
  },
  {
    dir: "pallety-opt",
    title: `Паллеты оптом: лотовые паллеты — ${SITE_NAME}`,
    description:
      "Паллеты «Стандарт», «Премиум», «Микс», бытовая техника, химия Synergetic, одежда, обувь, КГТ и детские лоты. Цена паллета и состав по прайсу, бронь через заявку в кабинете.",
    nav: "catalog",
    canonicalPath: "/pallety-opt/",
    priority: "0.9",
    crumbs: [{ dir: "katalog", name: "Каталог" }],
    crumbName: "Паллеты",
    body: palletsBody(),
  },
);

pallets.forEach((pallet) => {
  pages.push({
    dir: palletPageDir(pallet),
    title: `Паллет «${pallet.title}» оптом — ${SITE_NAME}`,
    description: `Лотовый паллет «${pallet.title}»: ${formatNumber(pallet.priceRub)} ₽. Состав и медиа на странице. Бронь через корзину и заявку в кабинете.`,
    nav: "catalog",
    canonicalPath: `/${palletPageDir(pallet)}/`,
    priority: "0.7",
    crumbs: [
      { dir: "katalog", name: "Каталог" },
      { dir: "pallety-opt", name: "Паллеты" },
    ],
    crumbName: `Паллет «${pallet.title}»`,
    body: palletPageBody(pallet),
  });
});

pages.push(
  {
    dir: "bonusy",
    title: `Мелкий опт и опт: бонусы и палеты — ${SITE_NAME}`,
    description: "Бонусы по паллетам: 5–9 паллет 3%, 10–19 — 5%, 20–29 — 7%, от 30 паллет (фура) — 10%. Первый заказ −7%, без бонуса на нём.",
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
    description: "Кабинет B2B: профиль компании, история отправленных заявок, бонусы и сбор корзины из каталога. Данные хранятся в браузере до подключения CRM.",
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
    description: "Вход для оптовых покупателей: почта и пароль, заявка из корзины и история заказов в личном кабинете на этом устройстве.",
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
  const { moduleScript, homeHeader, ...rest } = page;
  writePage({ ...rest, jsonLd, moduleScript, homeHeader: Boolean(homeHeader) });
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
