import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  arrivals,
  bonusFaq,
  categories,
  clients,
  homeFaq,
  priceOrder,
  promos,
  tiers,
} from "../data/content.js";
import { cabinetBonusTiers } from "../data/cabinetBonuses.js";
import { mockOrders } from "../data/orders.js";
import { formatNumber, MIN_ORDER, PALLET, TRUCK_PALLETS } from "../js/pricing.js";
import {
  absUrl,
  actions,
  breadcrumbLd,
  cabinetDashboardMarkup,
  cabinetOrderMarkup,
  calculatorMarkup,
  demoModeBannerMarkup,
  loginFormMarkup,
  registerFormMarkup,
  e,
  faqList,
  sectionFold,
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

function arrivalItem(dir, arrival) {
  const product = productById(arrival.productId);
  const href = `${pageHref(dir, `katalog/${product.category.slug}`)}#${product.id}`;
  return `<li><time datetime="${e(arrival.iso)}">${e(ruDate(arrival.iso))}</time><strong><a href="${e(href)}">${e(product.name)}</a></strong><span>${e(product.pack)}, ${e(formatNumber(arrival.qty))} шт</span></li>`;
}

function arrivalList(dir, list) {
  return `<ul class="quiet-arrivals">${list.map((item) => arrivalItem(dir, item)).join("")}</ul>`;
}

function orderRules(dir) {
  return `<ul class="order-facts" aria-label="Условия заказа">
    <li><span class="order-facts-label">Минимум</span><strong>${e(formatNumber(MIN_ORDER))} шт</strong></li>
    <li><span class="order-facts-label">Палета</span><strong>${e(formatNumber(PALLET))} шт</strong></li>
    <li><span class="order-facts-label">Фура</span><strong>${e(formatNumber(TRUCK_PALLETS))} пал · ${e(formatNumber(truckPieces))} шт</strong></li>
    <li class="order-facts-link"><a href="${e(pageHref(dir, "bonusy"))}">Бонусы и микс</a></li>
  </ul>`;
}

function productCard(dir, product) {
  return `<article class="product" id="${e(product.id)}">
    <div class="product-layout">
      ${productPhotos(dir, product)}
      <div class="product-main">
        <header class="product-head">
          <p class="kicker">${e(product.pack)}</p>
          <h3 class="product-title" title="${e(product.name)}">${e(product.name)}</h3>
          <p class="product-fit">${e(product.fit)}</p>
        </header>
        <details class="product-more">
          <summary>Описание позиции</summary>
          <p>${e(product.text)}</p>
        </details>
        ${addToOrderForm(dir, product)}
      </div>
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

function homeBody() {
  const catalog = categories.map((category, index) => `<a href="${e(pageHref("", `katalog/${category.slug}`))}"><span>${e(String(index + 1).padStart(2, "0"))}</span><div><h3>${e(category.name)}</h3><p>${e(category.cardText)}</p></div><em>${e(category.short)}</em></a>`).join("");
  const clientCards = clients.map((client) => `<article id="${e(client.slug)}"><h3><a href="${e(pageHref("", `klienty/${client.slug}`))}">${e(client.name)}</a></h3><p>${e(client.cardText)}</p></article>`).join("");
  const promoCards = promos.map((promo) => `<article><p>${e(promo.figure)}</p><h3><a href="${e(pageHref("", "aktsii"))}">${e(promo.title)}</a></h3><span>${e(promo.homeNote)}</span></article>`).join("");
  return `<section class="belizna-hero">
      <p class="ghost" aria-hidden="true">чисто</p>
      <div class="shell belizna-hero-grid">
        <div>
          <p class="kicker">Оптовая бытовая химия</p>
          <h1 class="display">Бытовая химия оптом для объектов</h1>
          <p class="lede">Опт для отелей, кухонь и прачечных. Стирка, посуда, дезинфекция, уборка — от 50 канистр.</p>
          ${actions("", [
            { dir: "katalog", label: "Смотреть группы", primary: true },
            { dir: "klienty", label: "Кому поставляем" },
          ])}
        </div>
        <aside class="quiet-card">
          <p>Условия отгрузки</p>
          <strong>от ${e(formatNumber(MIN_ORDER))} штук</strong>
          <ul>
            <li>Первый заказ после регистрации: −7%, кроме фуры</li>
            <li>Дальше бонусы, а не вторая скидка сверху</li>
            <li>Микс, если на кухне и в номерах нужны разные канистры</li>
          </ul>
          <a class="text-link" href="${e(pageHref("", "bonusy"))}">Как считаются бонусы</a>
        </aside>
      </div>
    </section>
    <section class="section" id="katalog">
      <div class="shell">
        <p class="kicker">Каталог</p>
        <h2>Четыре полки, без лишнего ассортимента</h2>
        <div class="editorial-list">${catalog}</div>
      </div>
    </section>
    <section class="section" id="klienty">
      <div class="shell">
        <p class="kicker">С кем работаем</p>
        <h2>Один поставщик на разные типы объектов</h2>
        <div class="client-columns">${clientCards}</div>
      </div>
    </section>
    <section class="section">
      <div class="shell split">
        <div id="zakaz">
          <p class="kicker">Как устроен заказ</p>
          <h2>Сначала порог, потом бонус</h2>
          ${stepsList(tiers, "short")}
          <a class="text-link" href="${e(pageHref("", "bonusy"))}">Полный порядок скидок</a>
        </div>
        <div id="postupleniya">
          <p class="kicker">Ближайшие партии</p>
          <h2>Чтобы объект не ждал пустую полку</h2>
          ${arrivalList("", arrivals.slice(0, 4))}
          <a class="text-link" href="${e(pageHref("", "postupleniya"))}">Весь план поступлений</a>
        </div>
      </div>
    </section>
    <section class="section" id="aktsii">
      <div class="shell">
        <p class="kicker">Акции</p>
        <h2>Что действует сейчас</h2>
        <div class="promo-band">${promoCards}</div>
      </div>
    </section>
    <section class="section" id="raschet">
      <div class="shell split">
        <div>
          <p class="kicker">Объём до отгрузки</p>
          <h2>Калькулятор палет</h2>
          ${calculatorMarkup()}
        </div>
        <div class="stack-gap">
          ${sectionFold("Частые вопросы о заказе", faqList(homeFaq))}
          ${actions("", [
            { dir: "bonusy", label: "Все правила бонусов" },
            { dir: "kabinet", label: "Открыть кабинет", primary: true },
          ])}
        </div>
      </div>
    </section>`;
}

function catalogBody() {
  const dir = "katalog";
  const list = categories.map((category, index) => `<a href="${e(pageHref(dir, `katalog/${category.slug}`))}"><span>${e(String(index + 1).padStart(2, "0"))}</span><div><h2>${e(category.name)}</h2><p>${e(category.cardText)}</p></div><em>${e(category.short)}</em></a>`).join("");
  return `${pageHero({
    dir,
    crumbs: [],
    current: "Каталог",
    kicker: "Каталог",
    title: "Четыре группы бытовой химии",
    lead: "Четыре группы SKU. Без раздувания хвоста заказа.",
  })}
  <section class="section"><div class="shell">
    <div class="editorial-list">${list}</div>
    ${orderRules(dir)}
    ${actions(dir, [
      { dir: "bonusy", label: "Как собрать заказ" },
      { dir: "postupleniya", label: "Ближайшие партии" },
    ])}
  </div></section>`;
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
  const foldBody = `<ul class="chip-list">${related}</ul>${batchBlock}<div class="faq-compact">${faqList(category.faqs)}</div>`;
  const countNote = category.products.length
    ? `<p class="section-note">${e(formatNumber(category.products.length))} позиций · штука — ${e(category.products[0].unit)}</p>`
    : "";
  return `${pageHero({
    dir,
    crumbs: [{ dir: "katalog", name: "Каталог" }],
    current: category.name,
    kicker: category.kicker,
    title: category.h1,
    lead: category.lead,
    extra: orderRules(dir),
  })}
  <section class="section section--catalog"><div class="shell shell--catalog">
    <div class="section-head">
      <h2>Позиции</h2>
      ${countNote}
    </div>
    <div class="product-grid">${cards}</div>
  </div></section>
  <section class="section section--after"><div class="shell shell--narrow">
    ${sectionFold("Кому подходит и ответы", foldBody)}
    ${actions(dir, [
      { dir: "kabinet", label: "Зарегистрировать компанию", primary: true },
      { dir: "bonusy", label: "Посчитать объём" },
    ])}
  </div></section>`;
}

function clientsBody() {
  const dir = "klienty";
  return `${pageHero({
    dir,
    crumbs: [],
    current: "Клиенты",
    kicker: "С кем работаем",
    title: "Один поставщик на разные объекты",
    lead: "Семь типов B2B-объектов. Розница и частные лица — не наш формат.",
  })}
  <section class="section"><div class="shell">
    <h2>Семь типов объектов</h2>
    <div class="client-columns">${clients.map((client) => `<article id="${e(client.slug)}"><h3><a href="${e(pageHref(dir, `klienty/${client.slug}`))}">${e(client.name)}</a></h3><p>${e(client.lead)}</p></article>`).join("")}</div>
  </div></section>`;
}

function clientBody(client) {
  const dir = `klienty/${client.slug}`;
  const paragraphs = client.paragraphs.map((paragraph) => `<p>${e(paragraph)}</p>`).join("");
  const cats = client.categories.map((slug) => {
    const category = categoryBySlug(slug);
    return `<li><a href="${e(pageHref(dir, `katalog/${category.slug}`))}">${e(category.name)}</a></li>`;
  }).join("");
  return `${pageHero({
    dir,
    crumbs: [{ dir: "klienty", name: "Клиенты" }],
    current: client.name,
    kicker: client.kicker,
    title: client.h1,
    lead: client.lead,
  })}
  <section class="section"><div class="shell shell--narrow">
    <dl class="fact-row fact-row--client">
      <div><strong>Объём</strong><span>${e(client.volume)}</span></div>
    </dl>
    <ul class="chip-list chip-list--spaced">${cats}</ul>
    ${sectionFold("Подробнее для закупки", `<div class="prose prose--tight">${paragraphs}</div>`)}
    ${actions(dir, [
      { dir: "kabinet", label: "Оставить заявку компании", primary: true },
      { dir: "bonusy", label: "Правила мелкого опта и опта" },
    ])}
  </div></section>`;
}

function promosBody() {
  const dir = "aktsii";
  const list = promos.map((promo) => `<article class="promo-card">
      <p class="promo-figure">${e(promo.figure)}</p>
      <div><h2>${e(promo.title)}</h2><p class="promo-card-note">${e(promo.homeNote)}</p>
      <details class="promo-details"><summary>Условия</summary><ul>${promo.points.map((point) => `<li>${e(point)}</li>`).join("")}</ul></details></div>
    </article>`).join("");
  return `${pageHero({
    dir,
    crumbs: [],
    current: "Акции",
    kicker: "Акции",
    title: "Что можно получить к цене",
    lead: "Скидки не складываются стопкой. Сначала действует более узкое условие: договор фуры, квартальная фиксация, затем первый заказ, и только со второго — бонус.",
  })}
  <section class="section"><div class="shell">
    <div class="promo-list">${list}</div>
    ${actions(dir, [{ dir: "kabinet", label: "Зарегистрировать компанию", primary: true }, { dir: "bonusy", label: "Порядок применения" }])}
  </div></section>`;
}

function arrivalsBody() {
  const dir = "postupleniya";
  return `${pageHero({
    dir,
    crumbs: [],
    current: "Поступления",
    kicker: "Ближайшие партии",
    title: "Что приедет на склад",
    lead: "План поставок, не остаток на полке. Приоритет у опта от 500 шт, если заявок больше, чем мест в партии.",
  })}
  <section class="section"><div class="shell">
    <h2>План склада</h2>
    ${arrivalList(dir, arrivals)}
    <p class="hint">Нужная позиция не в плане — напишите в заявке, попросим место в ближайшей машине.</p>
    ${actions(dir, [{ dir: "kabinet", label: "Попросить место в партии", primary: true }, { dir: "katalog", label: "Открыть группы" }])}
  </div></section>`;
}

function bonusBody() {
  const dir = "bonusy";
  return `${pageHero({
    dir,
    crumbs: [],
    current: "Бонусы",
    kicker: "Мелкий опт и опт",
    title: "Сначала порог, потом бонус",
    lead: `От ${formatNumber(MIN_ORDER)} шт. Первый заказ −7%, дальше бонусы — без второй скидки сверху.`,
  })}
  <section class="section"><div class="shell">
    <dl class="fact-row">
      <div><strong>${e(formatNumber(MIN_ORDER))}</strong><span>минимум, штук</span></div>
      <div><strong>${e(formatNumber(PALLET))}</strong><span>штук в палете</span></div>
      <div><strong>${e(formatNumber(TRUCK_PALLETS))}</strong><span>палет в фуре</span></div>
      <div><strong>${e(formatNumber(truckPieces))}</strong><span>штук в фуре</span></div>
    </dl>
  </div></section>
  <section class="section"><div class="shell split">
    <div>
      <p class="kicker">Уровни</p>
      <h2>Чем больше ровный объём, тем другой уровень цены</h2>
      ${stepsList(tiers)}
    </div>
    <div>
      <p class="kicker">Один механизм</p>
      <h2>В каком порядке применяется цена</h2>
      ${stepsList(priceOrder)}
    </div>
  </div></section>
  <section class="section"><div class="shell split">
    <div>
      <p class="kicker">Калькулятор</p>
      <h2>Проверьте штуки до заявки</h2>
      <p class="lede">Без рублёвого прайса — только уровень, −7% на первый заказ и бонус со второго.</p>
      ${calculatorMarkup()}
    </div>
    <div class="stack-gap">
      ${sectionFold("Вопросы по заявке", faqList(bonusFaq))}
    </div>
  </div></section>`;
}

function cabinetBody() {
  const dir = "kabinet";
  return `${demoModeBannerMarkup()}
  <p class="shell hint" id="cabinet-auth-gate">Проверяем вход…</p>
  ${pageHero({
    dir,
    crumbs: [],
    current: "Кабинет",
    kicker: "Личный кабинет",
    title: "Кабинет компании",
    lead: "История заказов, бонусы и заявка из каталога. В демо вход и заказы хранятся только в этом браузере.",
  })}
  <section class="section"><div class="shell split">
    <div class="form-card">
      <h2 id="cabinet-title">Заявка и профиль</h2>
      <p class="lede" id="cabinet-lede">Отправка заявки по-прежнему идёт менеджеру письмом. История заказов — демо до подключения CRM.</p>
      ${cabinetOrderMarkup(dir)}
    </div>
    <div>
      <p class="kicker">Прикидка объёма</p>
      <h2>Калькулятор не меняет заявку</h2>
      <p class="lede">Здесь можно прикинуть штуки, палеты и бонус. Строки заявки он не переписывает.</p>
      ${calculatorMarkup()}
      <a class="text-link" href="${e(pageHref(dir, "bonusy"))}">Полные правила бонусов</a>
    </div>
  </div></section>
  ${cabinetDashboardMarkup(dir, cabinetBonusTiers)}`;
}

function cabinetLoginBody() {
  const dir = "kabinet/login";
  return `${demoModeBannerMarkup()}
  ${pageHero({
    dir: "kabinet",
    crumbs: [{ dir: "kabinet", name: "Кабинет" }],
    current: "Вход",
    kicker: "Личный кабинет",
    title: "Вход для оптовых клиентов",
    lead: "Почта и пароль сохраняются в этом браузере (пароль — только как SHA-256 для демо UI, не для продакшена).",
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
    kicker: "Личный кабинет",
    title: "Регистрация компании",
    lead: "После регистрации первая отгрузка, кроме фуры и квартальной фиксации, идёт со скидкой 7% — по правилам на странице бонусов.",
  })}
  <section class="section"><div class="shell"><div class="form-card">${registerFormMarkup(dir)}</div></div></section>`;
}

function dataBody() {
  const dir = "dannye";
  return `${pageHero({
    dir,
    crumbs: [],
    current: "Данные заявки",
    kicker: "Данные",
    title: "Что происходит с заявкой",
    lead: "Черновик остаётся в браузере. Кнопка «Отправить заявку» передаёт письмо менеджеру и партию не бронирует.",
  })}
  <section class="section"><div class="shell prose">
    <h2>Где лежат поля</h2>
    <p>Кабинет B2B (демо): аккаунты и сессия — ключи <code>chistobaza_*</code>, пароль в хранилище только как SHA-256 для показа UI. Профиль компании, инд. скидка, инд. кэшбэк от 3001 шт и признак «вторая заявка» привязаны к почте (логину).</p>
    <p>История заказов кабинета — по email (<code>chistobaza_orders.v1.*</code>) и записи после «Отправить заявку». Баланс — сумма кэшбэка по выполненным заказам (демо до CRM).</p>
    <p>Текущая заявка — строки с позицией каталога и числом штук, плюс комментарий. Черновик — снимок такой заявки: позиции, штуки, комментарий и дата. Старый черновик мог хранить группу и общее число штук. Черновик менеджеру не виден и партию не бронирует.</p>
    <h2>Как менеджер видит заявку</h2>
    <p>Кнопка «Отправить заявку» отправляет менеджеру название компании, контакты, позиции и расчёт. Письмо приходит таблицей, ответить можно на почту покупателя. Доставку делает сервис FormSubmit.</p>
    <p>Сайт свою копию заявки не хранит. Черновик в браузере менеджеру не виден. Партию письмо не бронирует.</p>
    <h2>Чего на сайте нет</h2>
    <ul>
      <li>Нет cookie аналитики и рекламных пикселей.</li>
      <li>Нет общей базы заявок, пока к сайту не подключён сервер.</li>
      <li>Шрифты запрашиваются у Google Fonts. При открытии страницы браузер обращается к серверам Google.</li>
    </ul>
    <h2>Как стереть</h2>
    <p>В кабинете кнопка «Стереть данные этого браузера» удаляет компанию, текущую заявку и черновики. Тот же эффект даёт очистка данных сайта в настройках браузера.</p>
    <p>Не вводите данные компании, если компьютером пользуются другие люди: хранилище браузера видно на этом устройстве.</p>
    ${actions(dir, [{ dir: "kabinet", label: "Вернуться в кабинет", primary: true }])}
  </div></section>`;
}

function mapBody() {
  const dir = "karta-sayta";
  const group = (title, links) => `<h2>${e(title)}</h2><ul class="map-list">${links.join("")}</ul>`;
  const link = (to, label) => `<li><a href="${e(pageHref(dir, to))}">${e(label)}</a></li>`;
  return `${pageHero({
    dir,
    crumbs: [],
    current: "Карта сайта",
    kicker: "Навигация",
    title: "Все разделы",
    lead: "Каталог, объекты, акции, поступления, бонусы и кабинет.",
  })}
  <section class="section"><div class="shell">
    ${group("Сайт", [
      link("", "Главная"),
      link("aktsii", "Акции"),
      link("postupleniya", "Поступления"),
      link("bonusy", "Бонусы"),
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
    <p class="lede">Проверьте адрес или откройте каталог и карту сайта.</p>
    ${actions("", [{ dir: "", label: "На главную", primary: true }, { dir: "katalog", label: "Каталог" }, { dir: "karta-sayta", label: "Карта сайта" }], true)}
  </div></header>`;
}

const organization = {
  "@type": "Organization",
  name: "Чистобаза",
  url: absUrl("/"),
  description: "Оптовая бытовая химия для отелей, ресторанов, прачечных и производств. Отгрузка от 50 штук.",
};

const pages = [
  {
    dir: "",
    title: "Бытовая химия оптом от 50 штук — Чистобаза",
    description: "Оптовая бытовая химия для отелей, ресторанов, прачечных и производств. От 50 штук, палета 100, в фуре 127 палет. Первый заказ после регистрации −7%, кроме фуры.",
    nav: null,
    canonicalPath: "/",
    priority: "1.0",
    changefreq: "weekly",
    body: homeBody(),
    jsonLd: [organization, { "@type": "WebSite", name: "Чистобаза", url: absUrl("/"), inLanguage: "ru-RU" }],
  },
  {
    dir: "katalog",
    title: "Каталог бытовой химии оптом — Чистобаза",
    description: "Четыре группы оптом: стирка, посуда, дезинфекция и уборка поверхностей. Заказ от 50 штук, палета 100, микс до 8 позиций.",
    nav: "catalog",
    canonicalPath: "/katalog/",
    priority: "0.9",
    crumbs: [],
    crumbName: "Каталог",
    body: catalogBody(),
    jsonLd: [{
      "@type": "ItemList",
      name: "Каталог бытовой химии",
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
            brand: { "@type": "Brand", name: "Чистобаза" },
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
  title: "Поставки бытовой химии для объектов — Чистобаза",
  description: "Поставляем бытовую химию оптом отелям, ресторанам, гостиницам, производствам, химчисткам, прачечным самообслуживания и социальным учреждениям.",
  nav: "clients",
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
    nav: "clients",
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
    title: "Акции на бытовую химию оптом — Чистобаза",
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
    title: "Ближайшие поступления бытовой химии — Чистобаза",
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
    dir: "bonusy",
    title: "Мелкий опт и опт: бонусы и палеты — Чистобаза",
    description: "Мелкий опт от 50 штук, палета 100, опт от 500, фура 127 палет. Скидка 7% только на первый заказ, дальше бонус 1–3% без второй скидки сверху.",
    nav: "bonus",
    canonicalPath: "/bonusy/",
    priority: "0.9",
    crumbs: [],
    crumbName: "Бонусы",
    body: bonusBody(),
    jsonLd: [faqLd(bonusFaq)],
  },
  {
    dir: "kabinet",
    title: "Личный кабинет оптового покупателя — Чистобаза",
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
    title: "Вход в личный кабинет опта — Чистобаза",
    description: "Вход для оптовых покупателей бытовой химии. Демо: demo@chistobaza.ru и пароль demo. Данные сессии только в этом браузере.",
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
    title: "Регистрация в личном кабинете — Чистобаза",
    description: "Регистрация компании для оптовой закупки бытовой химии: ИНН, контакты и пароль для демо-кабинета в браузере до CRM.",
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
    title: "Данные заявки в браузере — Чистобаза",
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
    title: "Карта сайта оптовой бытовой химии — Чистобаза",
    description: "Все разделы сайта: каталог бытовой химии, типы объектов, акции, поступления, бонусная система и кабинет покупателя.",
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
    title: "Страница не найдена — Чистобаза",
    description: "Такой страницы на сайте оптовой бытовой химии нет. Откройте каталог, карту сайта или главную.",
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
