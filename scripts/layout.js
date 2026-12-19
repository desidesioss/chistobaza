import path from "node:path";
import { MIN_PASSWORD_LENGTH } from "../js/auth-demo.js";
import { SEGMENTS, VOLUMES } from "../data/options.js";
import { categories, clients } from "../data/content.js";
import { DISCOUNT_REASONS, SHOP_CATEGORIES } from "../data/shop.js";
import {
  SITE_BRAND_LOGO,
  SITE_BRAND_LOGO_ALT,
  SITE_BRAND_LOGO_HEIGHT,
  SITE_BRAND_LOGO_WIDTH,
  SITE_NAME,
  SITE_PARTNER_ORIGIN,
} from "../data/site.js";

const HEADER_NAV = [
  { id: "catalog", dir: "katalog", label: "Каталог" },
  { id: "promos", dir: "aktsii", label: "Акции" },
  { id: "arrivals", dir: "postupleniya", label: "Поступления" },
  { id: "bonus", dir: "bonusy", label: "Бонусы" },
  { id: "faq", dir: "voprosy-otvety", label: "Вопросы и ответы" },
];

const ICON_SEARCH = `<svg class="header-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="11" cy="11" r="7" stroke="currentColor" stroke-width="2"/><path d="M20 20l-3-3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
const ICON_USER = `<svg class="header-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="8" r="4" stroke="currentColor" stroke-width="2"/><path d="M5 20c1.5-3.5 5-5 7-5s5.5 1.5 7 5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;

export function e(value) {
  return String(value).replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[ch]));
}

export function absUrl(pathname) {
  const origin = (process.env.SITE_ORIGIN || "").replace(/\/$/, "");
  return origin ? origin + pathname : pathname;
}

export function pageHref(fromDir, toDir, rootLinks = false) {
  if (rootLinks) return toDir ? `/${toDir}/index.html` : "/index.html";
  const target = toDir ? `${toDir}/index.html` : "index.html";
  const from = fromDir || ".";
  return path.relative(from, target).split(path.sep).join("/");
}

function assetHref(fromDir, file, rootLinks = false) {
  if (rootLinks) return `/${String(file).replace(/^\/+/, "")}`;
  const from = fromDir || ".";
  return path.relative(from, file).split(path.sep).join("/");
}

function navHref(fromDir, item, rootLinks = false) {
  const base = pageHref(fromDir, item.dir, rootLinks);
  return item.hash ? `${base}#${item.hash}` : base;
}

function isCatalogHubDir(pageDir) {
  return pageDir === "katalog" || pageDir === "pallety-opt";
}

function catalogReturnDir(pageDir) {
  if (pageDir === "katalog" || pageDir.startsWith("katalog/")) return "katalog";
  if (pageDir === "pallety-opt" || pageDir.startsWith("pallety-opt/")) return "pallety-opt";
  return "pallety-opt";
}

function navLinks(fromDir, current, rootLinks = false, pageDir = "") {
  const headerCurrent = current === "wholesale" ? "catalog" : current;
  return HEADER_NAV.map((item) => {
    if (item.id === "catalog" && headerCurrent === "catalog" && pageDir && !isCatalogHubDir(pageDir)) {
      const returnDir = catalogReturnDir(pageDir);
      return `<a class="nav-link nav-link--in-catalog" href="${e(pageHref(fromDir, returnDir, rootLinks))}">${e(item.label)}</a>`;
    }
    if (item.id === headerCurrent) {
      return `<span class="nav-link nav-link--current" aria-current="page">${e(item.label)}</span>`;
    }
    return `<a class="nav-link" href="${e(navHref(fromDir, item, rootLinks))}">${e(item.label)}</a>`;
  }).join("");
}

/** Мелкий опт (карточки) vs паллеты — внутри раздела «Каталог». */
export function catalogHubNavMarkup(dir, active, rootLinks = false) {
  const smallHref = pageHref(dir, "katalog", rootLinks);
  const palletsHref = pageHref(dir, "pallety-opt", rootLinks);
  const palletsInner = active === "pallets"
    ? `<span class="catalog-hub-link catalog-hub-link--current" aria-current="page">Паллеты</span>`
    : `<a class="catalog-hub-link" href="${e(palletsHref)}">Паллеты</a>`;
  const smallInner = active === "small"
    ? `<span class="catalog-hub-link catalog-hub-link--current" aria-current="page">Мелкий опт</span>`
    : `<a class="catalog-hub-link" href="${e(smallHref)}">Мелкий опт</a>`;
  return `<nav class="catalog-hub" aria-label="Разделы каталога">${palletsInner}${smallInner}</nav>`;
}

export function crumbsHtml(fromDir, crumbs, current, showCurrent = true) {
  const parts = [`<a href="${e(pageHref(fromDir, ""))}">Главная</a>`];
  crumbs.forEach((crumb) => {
    parts.push(`<a href="${e(pageHref(fromDir, crumb.dir))}">${e(crumb.name)}</a>`);
  });
  if (showCurrent && current) {
    parts.push(`<span aria-current="page">${e(current)}</span>`);
  }
  return `<nav class="crumbs" aria-label="Хлебные крошки">${parts.join(' <span aria-hidden="true">/</span> ')}</nav>`;
}

export function breadcrumbLd(crumbs, currentName, canonPath) {
  const items = [{ "@type": "ListItem", position: 1, name: "Главная", item: absUrl("/") }];
  crumbs.forEach((crumb, index) => {
    items.push({
      "@type": "ListItem",
      position: index + 2,
      name: crumb.name,
      item: absUrl(`/${crumb.dir}/`),
    });
  });
  items.push({
    "@type": "ListItem",
    position: items.length + 1,
    name: currentName,
    item: absUrl(canonPath),
  });
  return { "@type": "BreadcrumbList", itemListElement: items };
}

export function pageHero({
  dir,
  crumbs,
  current,
  kicker,
  title,
  lead,
  extra = "",
  showHeading = true,
  showCrumbCurrent = true,
  showCrumbs = true,
  compactStrip = false,
}) {
  const kickerHtml = kicker ? `<p class="kicker">${e(kicker)}</p>` : "";
  const leadHtml = lead ? `<p class="lede">${e(lead)}</p>` : "";
  const headingHtml = showHeading ? `<h1 class="display">${e(title)}</h1>` : "";
  const compactClass = compactStrip ? " page-hero--compact-strip" : "";
  const crumbsBlock = showCrumbs ? crumbsHtml(dir, crumbs, current, showCrumbCurrent) : "";
  return `<header class="page-hero${showHeading ? "" : " page-hero--crumbs-only"}${compactClass}"><div class="shell">${crumbsBlock}
    ${extra}
    ${kickerHtml}
    ${headingHtml}
    ${leadHtml}
  </div></header>`;
}

export function actions(dir, items, rootLinks = false) {
  const html = items.map((item) => {
    const href = item.href || pageHref(dir, item.dir, rootLinks);
    const cls = item.primary ? "btn btn-primary" : "btn btn-ghost";
    return `<a class="${cls}" href="${e(href)}">${e(item.label)}</a>`;
  }).join("");
  return `<div class="actions">${html}</div>`;
}

export function faqList(items) {
  return `<div class="faq">${items.map((item) => `<details class="faq-item"><summary>${e(item.q)}</summary><p>${e(item.a)}</p></details>`).join("")}</div>`;
}

export function faqAccordionList(items) {
  return `<div class="faq-accordion">${items.map((item) => `<details class="faq-accordion-item"><summary class="faq-accordion-summary"><span>${e(item.q)}</span></summary><div class="faq-accordion-body"><p>${e(item.a)}</p></div></details>`).join("")}</div>`;
}

export function sectionFold(title, body, open = false) {
  const openAttr = open ? " open" : "";
  return `<details class="section-fold"${openAttr}><summary class="section-fold-summary">${e(title)}</summary><div class="section-fold-body">${body}</div></details>`;
}

export function stepsList(items, textKey = "text") {
  return `<ol class="steps">${items.map((item) => {
    const id = item.anchor ? ` id="${e(item.anchor)}"` : "";
    return `<li${id}><span>${e(item.id)}</span><div><h2 class="steps-item-title">${e(item.title)}</h2><p>${e(item[textKey])}</p></div></li>`;
  }).join("")}</ol>`;
}

export function calculatorMarkup() {
  return `<form class="calc calc-panel" id="calc" method="post">
    <div class="calc-field">
      <label class="calc-label" for="pieces">Паллет в заказе</label>
      <div class="calc-input">
        <button class="calc-step" type="button" data-step="-1" aria-label="Минус одна палета">−1</button>
        <input id="pieces" inputmode="numeric" value="7" autocomplete="off" aria-describedby="calc-result">
        <button class="calc-step" type="button" data-step="1" aria-label="Плюс одна палета">+1</button>
      </div>
    </div>
    <div class="calc-chips" role="group" aria-label="Быстрый выбор">
      <button type="button" data-chip="5">5</button>
      <button type="button" data-chip="10">10</button>
      <button type="button" data-chip="20">20</button>
      <button type="button" data-chip="30">30</button>
    </div>
    <div class="calc-options">
      <label class="checkline"><input type="checkbox" id="mix"> Микс-палета</label>
      <label class="checkline"><input type="checkbox" id="second-order"> Второй заказ и дальше</label>
      <label class="checkline"><input type="checkbox" id="laundry"> Только стирка</label>
    </div>
    <div class="calc-result" id="calc-result" aria-live="polite">
      <p class="calc-result-title" id="calc-title">Расчёт объёма</p>
      <p class="calc-result-detail" id="calc-detail" hidden></p>
      <p class="calc-result-bonus" id="calc-bonus" hidden></p>
      <p class="calc-result-mix" id="calc-mix" hidden></p>
    </div>
    <dl class="calc-metrics">
      <div><dt>Палет</dt><dd id="m-pallets">0</dd></div>
      <div><dt>Хвост</dt><dd id="m-loose">0</dd></div>
      <div><dt>Фур</dt><dd id="m-trucks">0</dd></div>
      <div><dt>Палет сверх</dt><dd id="m-left">0</dd></div>
    </dl>
  </form>`;
}

function optionsHtml(list, valueKey, labelKey) {
  return list.map((item) => `<option value="${e(item[valueKey])}">${e(item[labelKey])}</option>`).join("");
}

const CABINET_TABS = [
  { id: "order", label: "Заявка" },
  { id: "profile", label: "Профиль" },
  { id: "orders", label: "Мои заказы" },
  { id: "pallets", label: "Бронь паллетов" },
  { id: "bonuses", label: "Бонусы" },
];

function cabinetNavMarkup() {
  const tabs = CABINET_TABS.map((tab, index) => (
    `<button class="cabinet-nav-link" type="button" role="tab" id="cabinet-tab-${e(tab.id)}" data-cabinet-tab="${e(tab.id)}" aria-controls="cabinet-panel-${e(tab.id)}" aria-selected="${index === 0 ? "true" : "false"}" tabindex="${index === 0 ? "0" : "-1"}">${e(tab.label)}</button>`
  )).join("");
  return `<nav class="cabinet-nav" aria-label="Разделы кабинета">
    <div class="cabinet-nav-head">
      <span class="cabinet-nav-mark" aria-hidden="true"></span>
      <p class="cabinet-nav-label">Кабинет опта</p>
    </div>
    <div class="cabinet-nav-tabs" role="tablist" aria-orientation="vertical">${tabs}</div>
    <button class="btn btn-ghost cabinet-nav-logout" type="button" id="cabinet-logout">Выйти</button>
  </nav>`;
}

export function cabinetDashboardMarkup(dir) {
  const bonusyHref = pageHref(dir, "bonusy");
  return `<section class="section cabinet-section">
  <h1 class="visually-hidden">Личный кабинет опта</h1>
  <div class="shell cabinet-shell dashboard-section" id="client-dashboard" hidden>
    ${cabinetNavMarkup()}
    <div class="cabinet-main">
      <div class="cabinet-demo-banner auth-demo" role="note">
        <p class="auth-demo-label">Демо-режим</p>
        <p class="auth-demo-values">Личный кабинет хранит профиль и заказы только в этом браузере, на сервер ничего не отправляется кроме заявки менеджеру. Не используйте важные пароли.</p>
      </div>
      <header class="cabinet-welcome" id="cabinet-welcome" hidden>
        <div class="cabinet-welcome-text">
          <p class="cabinet-welcome-kicker">Вы вошли как</p>
          <p class="cabinet-welcome-company" id="cabinet-welcome-company"></p>
        </div>
        <dl class="cabinet-welcome-stats">
          <div><dt>Заказов</dt><dd id="welcome-orders">0</dd></div>
          <div><dt>Бонусный баланс</dt><dd id="welcome-balance">0 ₽</dd></div>
        </dl>
      </header>
      <div class="form-alert cabinet-main-alert" id="dashboard-alert" role="alert" hidden></div>
      <div class="cabinet-panel cabinet-card" id="cabinet-panel-order" data-cabinet-panel="order" role="tabpanel" aria-labelledby="cabinet-tab-order" tabindex="0">
        <h2 class="cabinet-panel-title" id="cabinet-title">Заявка</h2>
        <p class="hint cabinet-panel-lede" id="cabinet-lede" hidden></p>
        <div class="cabinet-order-layout">
          <div class="cabinet-card-inner">${cabinetOrderMarkup()}</div>
          <details class="cabinet-calc-fold calc-aside">
            <summary class="cabinet-calc-fold__summary">Калькулятор объёма</summary>
            <div class="cabinet-calc-fold__body">
              ${calculatorMarkup()}
              <a class="text-link cabinet-calc-fold__link" href="${e(bonusyHref)}">Правила бонусов</a>
            </div>
          </details>
        </div>
      </div>
      <div class="cabinet-panel cabinet-card" id="cabinet-panel-profile" data-cabinet-panel="profile" role="tabpanel" aria-labelledby="cabinet-tab-profile" tabindex="0" hidden>
        <h2 class="cabinet-panel-title">Профиль</h2>
        <div class="account" id="account" hidden></div>
        <h3 class="cabinet-subhead">Скидка и тариф</h3>
        <div class="form-grid dashboard-profile">
          <label class="field">Инд. скидка, %<input class="field-input" id="profile-discount" inputmode="decimal" maxlength="6" autocomplete="off"></label>
          <label class="field">Кэшбэк по договору, %<input class="field-input" id="profile-custom-bonus" inputmode="decimal" maxlength="6" autocomplete="off" placeholder="если отличается"></label>
        </div>
        <button class="btn btn-ghost" type="button" id="save-profile-bonuses">Сохранить скидку и тариф</button>
      </div>
      <div class="cabinet-panel cabinet-card" id="cabinet-panel-orders" data-cabinet-panel="orders" role="tabpanel" aria-labelledby="cabinet-tab-orders" tabindex="0" hidden>
        <h2 class="cabinet-panel-title">Мои заказы</h2>
        <p class="hint" id="orders-empty" hidden>Заказов пока нет. После успешной отправки заявки запись появится здесь. Если письмо не ушло, проверьте интернет или подтверждение почты FormSubmit.</p>
        <div id="orders-history" hidden>
          <div class="table-scroll">
            <table class="orders-table" id="orders-table">
              <thead><tr><th>№</th><th>Дата</th><th>Шт</th><th>Сумма</th><th>Статус</th><th>Повтор</th></tr></thead>
              <tbody></tbody>
            </table>
          </div>
          <div class="orders-cards" id="orders-cards"></div>
        </div>
      </div>
      <div class="cabinet-panel cabinet-card" id="cabinet-panel-pallets" data-cabinet-panel="pallets" role="tabpanel" aria-labelledby="cabinet-tab-pallets" tabindex="0" hidden>
        <h2 class="cabinet-panel-title">Бронь паллетов</h2>
        <p class="hint" id="pallet-reservations-empty" hidden>В корзине нет паллетов. Выберите лот на странице «Паллеты (Опт)» и нажмите «В корзину».</p>
        <div class="pallet-reservations" id="pallet-reservations-list" hidden></div>
      </div>
      <div class="cabinet-panel cabinet-card" id="cabinet-panel-bonuses" data-cabinet-panel="bonuses" role="tabpanel" aria-labelledby="cabinet-tab-bonuses" tabindex="0" hidden>
        <h2 class="cabinet-panel-title">Бонусы</h2>
        <dl class="dashboard-summary cabinet-bonus-summary" id="dashboard-summary" hidden>
          <div><dt>Инд. скидка</dt><dd id="summary-discount">0%</dd></div>
          <div><dt>Бонусный баланс</dt><dd id="summary-balance">0 ₽</dd></div>
          <div><dt>Заказов в истории</dt><dd id="summary-orders">0</dd></div>
          <div><dt>Выполнено</dt><dd id="summary-completed">0</dd></div>
        </dl>
        <h3 class="cabinet-subhead">Начисления</h3>
        <p class="hint" id="bonus-history-empty" hidden>Пока нет начислений.</p>
        <div class="table-scroll" id="bonus-history-wrap" hidden>
          <table class="orders-table" id="bonus-history-table">
            <thead><tr><th>Дата</th><th>Заказ</th><th>Кэшбэк</th></tr></thead>
            <tbody id="bonus-history-body"></tbody>
          </table>
        </div>
        <p class="hint cabinet-bonus-foot"><a href="${e(bonusyHref)}">Калькулятор и правила бонусов</a></p>
      </div>
    </div>
  </div>
</section>`;
}

export function cabinetOrderMarkup() {
  return `<div class="request cabinet-request" id="order">
    <h3 class="visually-hidden" id="order-heading" tabindex="-1">Заявка</h3>
    <div class="form-alert" id="order-alert" role="alert" hidden></div>
    <div class="cabinet-request-grid">
      <div class="cabinet-request-main">
        <h3 class="cabinet-request-subhead">Состав заявки</h3>
        <ul class="order-lines" id="order-lines"></ul>
        <label class="field cabinet-request-comment" for="order-comment">Комментарий<textarea class="field-input" id="order-comment" rows="2" maxlength="1000" placeholder="Срок, склад, особые условия"></textarea></label>
      </div>
      <aside class="cabinet-request-aside" aria-label="Итог и отправка">
        <div class="calc-result cabinet-order-summary" id="order-quote" aria-live="polite">
          <p class="calc-result-title" id="order-title">Итого по заявке</p>
          <p class="calc-result-detail" id="order-detail" hidden></p>
          <p class="calc-result-mix hint cabinet-order-metrics" id="order-metrics" hidden></p>
          <p class="calc-result-bonus" id="order-bonus" hidden></p>
          <p class="calc-result-mix hint" id="order-mix" hidden></p>
        </div>
        <p class="hint" id="order-status"></p>
        <div class="cabinet-order-actions">
          <button class="btn btn-primary" type="button" id="send-order">Отправить заявку</button>
          <button class="btn btn-ghost" type="button" id="save-draft">Сохранить черновик</button>
          <button class="btn btn-ghost" type="button" id="copy-order">Скопировать заявку</button>
        </div>
        <p class="hint cabinet-order-storage">Корзина и черновики в этом браузере. «Отправить» уходит менеджеру письмом, партию не бронирует.</p>
        <p class="hint cabinet-order-mode" id="second-order-note" hidden>Режим «второй заказ»: бонус вместо скидки 7%. Только для расчёта в браузере.</p>
        <button class="btn btn-ghost btn-compact" type="button" id="toggle-second" hidden>Режим второго заказа</button>
        <details class="cabinet-drafts-fold">
          <summary>Черновики</summary>
          <ul class="drafts" id="drafts"></ul>
        </details>
      </aside>
    </div>
  </div>`;
}

const PASSWORD_TOGGLE_BUTTON = `<button class="field-password-toggle" type="button" data-password-toggle aria-label="Показать пароль" aria-pressed="false">
  <svg class="field-password-icon field-password-icon--show" width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="2"/></svg>
  <svg class="field-password-icon field-password-icon--hide" width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3 3l18 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M9.9 9.9A3 3 0 0114.1 14M6.7 6.7C4.6 8.1 3 10 3 10s3.5 7 10 7c1.3 0 2.5-.3 3.6-.9M17 6.8C19.2 8.2 21 10 21 10s-1.2 2.4-3 4.2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
</button>`;

function passwordInputMarkup(name, autocomplete, { minLength = 0 } = {}) {
  const minAttr = minLength > 0 ? ` minlength="${minLength}"` : "";
  return `<span class="field-password"><input class="field-input field-input--password" name="${e(name)}" type="password" autocomplete="${e(autocomplete)}" maxlength="64"${minAttr} aria-required="true">${PASSWORD_TOGGLE_BUTTON}</span>`;
}

export function registerFormMarkup(dir) {
  return `<form class="register" id="register-form" method="post" novalidate>
    <p class="hint preorder-hint" id="preorder-hint" role="status" hidden></p>
    <div class="form-alert" id="form-alert" role="alert" hidden></div>
    <div class="form-grid">
      <label class="field" data-field="company">Компания<input class="field-input" name="company" autocomplete="organization" maxlength="200" aria-required="true"></label>
      <label class="field" data-field="inn">ИНН<input class="field-input" name="inn" inputmode="numeric" maxlength="16" aria-required="true"></label>
      <label class="field" data-field="person">Контактное лицо<input class="field-input" name="person" autocomplete="name" maxlength="120" aria-required="true"></label>
      <label class="field" data-field="phone">Телефон<input class="field-input" name="phone" inputmode="tel" autocomplete="tel" maxlength="20" aria-required="true"></label>
      <label class="field" data-field="email">Почта (логин)<input class="field-input" name="email" type="email" autocomplete="email" maxlength="120" aria-required="true"></label>
      <label class="field" data-field="password">Пароль${passwordInputMarkup("password", "new-password", { minLength: MIN_PASSWORD_LENGTH })}</label>
      <label class="field" data-field="passwordConfirm">Повтор пароля${passwordInputMarkup("passwordConfirm", "new-password", { minLength: MIN_PASSWORD_LENGTH })}</label>
      <label class="field" data-field="segment">Кто заказывает
        <select class="field-input" name="segment" aria-required="true">
          <option value="">Выберите сегмент</option>
          ${optionsHtml(SEGMENTS, "value", "label")}
        </select>
      </label>
      <label class="field" data-field="volume">Ожидаемый объём
        <select class="field-input" name="volume" aria-required="true">
          <option value="">Выберите объём</option>
          ${optionsHtml(VOLUMES, "value", "label")}
        </select>
      </label>
      <label class="field field-wide" data-field="comment">Комментарий, если нужен<textarea class="field-input" name="comment" rows="3" maxlength="1000"></textarea></label>
    </div>
    <label class="checkline"><input type="checkbox" name="consent" aria-required="true"><span>Согласен сохранить профиль и пароль (хэш) в этом браузере для входа в кабинет и с <a href="${e(pageHref(dir, "politika-konfidentsialnosti"))}">политикой конфиденциальности</a>.</span></label>
    <p class="hint">Черновик заявки из каталога по-прежнему в отдельных ключах localStorage — см. <a href="${e(pageHref(dir, "dannye"))}">данные заявки</a>.</p>
    <button class="btn btn-primary" type="submit">Зарегистрировать и войти</button>
    <p class="hint">Уже есть аккаунт? <a href="${e(pageHref(dir, "kabinet/login"))}">Войти</a></p>
  </form>`;
}

export function loginFormMarkup(dir) {
  return `<form class="register auth-form" id="login-form" method="post" novalidate>
    <p class="hint preorder-hint" id="preorder-hint" role="status" hidden></p>
    <div class="form-alert" id="form-alert" role="alert" hidden></div>
    <div class="form-grid auth-form-grid">
      <label class="field" data-field="email">Почта<input class="field-input" name="email" type="email" autocomplete="username" maxlength="120" aria-required="true"></label>
      <label class="field" data-field="password">Пароль${passwordInputMarkup("password", "current-password")}</label>
    </div>
    <button class="btn btn-primary auth-form-submit" type="submit">Войти в кабинет</button>
    <p class="hint auth-form-foot">Нет аккаунта? <a href="${e(pageHref(dir, "kabinet/register"))}">Регистрация компании</a></p>
  </form>`;
}

function authIntroMarkup({ kicker, title, lead, points }) {
  const items = points.map((point) => `<li>${e(point)}</li>`).join("");
  return `<div class="auth-intro">
    <p class="auth-intro-kicker">${e(kicker)}</p>
    <h2 class="auth-intro-title">${e(title)}</h2>
    <p class="auth-intro-lead">${e(lead)}</p>
    <ul class="auth-intro-list">${items}</ul>
  </div>`;
}

export function authLoginSectionMarkup(dir) {
  const intro = authIntroMarkup({
    kicker: "Оптовый кабинет",
    title: "Заявки и история в одном месте",
    lead: "Проверьте объём, отправьте заявку менеджеру и следите за бонусами после отгрузки.",
    points: [
      "Корзина и заявка считают палеты и хвост",
      "Профиль компании и история заказов",
      "Вход сохраняется на этом устройстве",
    ],
  });
  return `<section class="section section--auth">
    <div class="shell shell--auth">
      <div class="auth-layout">
        ${intro}
        <div class="auth-card">${loginFormMarkup(dir)}</div>
      </div>
    </div>
  </section>`;
}

export function authRegisterSectionMarkup(dir) {
  const intro = authIntroMarkup({
    kicker: "Регистрация B2B",
    title: "Профиль для оптовых заявок",
    lead: "Укажите компанию и контакты. Аккаунт сохранится в этом браузере на этом устройстве.",
    points: [
      "ИНН и сегмент помогают менеджеру быстрее ответить",
      "Черновик заявки из каталога сохраняется отдельно",
      "Пароль хранится как хэш в localStorage на этом устройстве",
    ],
  });
  return `<section class="section section--auth section--auth-register">
    <div class="shell shell--auth">
      <div class="auth-layout">
        ${intro}
        <div class="auth-card auth-card--wide">${registerFormMarkup(dir)}</div>
      </div>
    </div>
  </section>`;
}

function filterOptions(items) {
  return items.map((item) => `<option value="${e(item.id)}">${e(item.label)}</option>`).join("");
}

export function catalogToolbarMarkup() {
  const sortOptions = [
    { id: "default", label: "По умолчанию" },
    { id: "price-asc", label: "Цена: по возрастанию" },
    { id: "price-desc", label: "Цена: по убыванию" },
    { id: "discount-desc", label: "Скидка: сначала больше" },
    { id: "stock-desc", label: "Остаток: сначала больше" },
  ];
  const sortHtml = sortOptions.map((item) => `<option value="${e(item.id)}">${e(item.label)}</option>`).join("");
  return `<div class="catalog-toolbar" id="catalog-toolbar">
    <div class="catalog-filters-bar">
    <label class="catalog-filter-select">
      <span class="visually-hidden">Категория</span>
      <select class="field-input catalog-filter-input" id="shop-category-select" aria-label="Категория">${filterOptions(SHOP_CATEGORIES)}</select>
    </label>
    <label class="catalog-filter-select">
      <span class="visually-hidden">Уценка</span>
      <select class="field-input catalog-filter-input" id="shop-reason-select" aria-label="Причина уценки">${filterOptions(DISCOUNT_REASONS)}</select>
    </label>
    <label class="catalog-filter-select">
      <span class="visually-hidden">Сортировка</span>
      <select class="field-input catalog-filter-input" id="shop-sort-select" aria-label="Сортировка">${sortHtml}</select>
    </label>
    <label class="checkline catalog-filter-instock">
      <input type="checkbox" id="shop-instock-only"> Только в наличии
    </label>
    </div>
    <p class="catalog-filter-meta" id="catalog-filter-meta" aria-live="polite" hidden></p>
  </div>`;
}

function header(dir, navId, rootLinks = false, { home = false } = {}) {
  const links = navLinks(dir, navId, rootLinks, dir);
  const logoSrc = assetHref(dir, SITE_BRAND_LOGO, rootLinks);
  const cartHref = pageHref(dir, "korzina", rootLinks);
  const contactsHref = pageHref(dir, "kontakty", rootLinks);
  const cabinetHref = pageHref(dir, "kabinet", rootLinks);
  const catalogSearchAction = pageHref(dir, "katalog", rootLinks);
  const headerClass = home ? "site-header site-header--home" : "site-header";
  const mainClass = home ? "shell header-main header-main--home" : "shell header-main";
  const logoClass = home ? "logo logo-img logo-img--compact" : "logo logo-img";
  const navClass = home ? "header-nav shell header-nav--home" : "header-nav shell";
  const navBlock = `<nav class="${navClass}" aria-label="Разделы магазина">${links}</nav>`;
  return `<header class="${headerClass}">
    <div class="${mainClass}">
      <a class="${logoClass}" href="${e(pageHref(dir, "", rootLinks))}">
        <img src="${e(logoSrc)}" alt="${e(SITE_BRAND_LOGO_ALT)}" width="${SITE_BRAND_LOGO_WIDTH}" height="${SITE_BRAND_LOGO_HEIGHT}" decoding="async" fetchpriority="high">
      </a>
      <form class="header-search" role="search" action="${e(catalogSearchAction)}" method="get">
        <span class="header-search-icon">${ICON_SEARCH}</span>
        <label class="visually-hidden" for="catalog-search">Поиск по каталогу</label>
        <input class="header-search-input" id="catalog-search" type="search" name="q" placeholder="Поиск по каталогу" autocomplete="off" enterkeyhint="search">
      </form>
      <div class="header-actions">
        <a class="header-contacts header-suppliers" href="${e(SITE_PARTNER_ORIGIN)}">Поставщикам</a>
        <a class="header-contacts" href="${e(contactsHref)}">Контакты</a>
        <a class="header-cabinet" href="${e(cabinetHref)}">${ICON_USER}<span>Кабинет</span></a>
        <a class="header-cart btn btn-primary" href="${e(cartHref)}" id="header-cart">
          <span>Корзина</span>
          <span class="header-cart-count" id="header-cart-count" aria-label="Штук в корзине">0</span>
        </a>
      </div>
    </div>
    ${navBlock}
  </header>`;
}

function footerInlineLink(dir, to, label, rootLinks = false) {
  return `<a href="${e(pageHref(dir, to, rootLinks))}">${e(label)}</a>`;
}

function footer(dir, rootLinks = false) {
  const catalog = [
    `<li><a href="${e(pageHref(dir, "pallety-opt", rootLinks))}">Паллеты</a></li>`,
    `<li><a href="${e(pageHref(dir, "katalog", rootLinks))}">Мелкий опт</a></li>`,
    `<li><a href="${e(pageHref(dir, "katalog", rootLinks))}">Разделы каталога</a></li>`,
  ].join("");
  const footerMore = [
    footerInlineLink(dir, "dostavka", "Доставка", rootLinks),
    footerInlineLink(dir, "oplata", "Оплата", rootLinks),
    footerInlineLink(dir, "dokumenty", "Документы", rootLinks),
    footerInlineLink(dir, "politika-konfidentsialnosti", "Политика", rootLinks),
    footerInlineLink(dir, "karta-sayta", "Карта сайта", rootLinks),
  ].join('<span class="footer-inline-sep" aria-hidden="true">·</span>');
  return `<footer class="site-footer">
    <div class="shell footer-grid">
      <div class="footer-brand">
        <a class="logo logo-img logo-img--footer" href="${e(pageHref(dir, "", rootLinks))}">
          <img src="${e(assetHref(dir, SITE_BRAND_LOGO, rootLinks))}" alt="${e(SITE_BRAND_LOGO_ALT)}" width="240" height="${Math.round((240 * SITE_BRAND_LOGO_HEIGHT) / SITE_BRAND_LOGO_WIDTH)}" loading="lazy" decoding="async">
        </a>
        <p class="hint footer-lede"><a href="${e(pageHref(dir, "kak-zakazat", rootLinks))}">Как заказать</a><span class="footer-inline-sep" aria-hidden="true">·</span><a href="${e(pageHref(dir, "korzina", rootLinks))}">Корзина</a></p>
      </div>
      <nav class="footer-nav" aria-label="Каталог">
        <p class="kicker">Каталог</p>
        <ul>${catalog}</ul>
      </nav>
      <nav class="footer-nav" aria-label="Компаниям">
        <p class="kicker">Компаниям</p>
        <ul>
          <li><a href="${e(SITE_PARTNER_ORIGIN)}">Поставщикам</a></li>
          <li><a href="${e(pageHref(dir, "nasha-komanda", rootLinks))}">Наша команда</a></li>
          <li><a href="${e(pageHref(dir, "kontakty", rootLinks))}">Контакты</a></li>
        </ul>
      </nav>
      <nav class="footer-nav footer-nav--service" aria-label="Сервис">
        <p class="kicker">Сервис</p>
        <ul class="footer-nav-list footer-nav-list--split">
          <li><a href="${e(pageHref(dir, "klienty", rootLinks))}">Типы объектов</a></li>
          <li><a href="${e(pageHref(dir, "postupleniya", rootLinks))}">Поступления</a></li>
          <li><a href="${e(pageHref(dir, "aktsii", rootLinks))}">Акции</a></li>
          <li><a href="${e(pageHref(dir, "bonusy", rootLinks))}">Бонусы</a></li>
          <li><a href="${e(pageHref(dir, "voprosy-otvety", rootLinks))}">Вопросы и ответы</a></li>
          <li><a href="${e(pageHref(dir, "kabinet", rootLinks))}">Кабинет</a></li>
        </ul>
      </nav>
      <p class="footer-inline-links">${footerMore}</p>
    </div>
  </footer>`;
}

export function mobileCartBarMarkup(dir, rootLinks = false) {
  const cartHref = pageHref(dir, "korzina", rootLinks);
  return `<h2 class="visually-hidden" id="mobile-cart-label">Корзина</h2>
  <div class="mobile-cart-bar" aria-labelledby="mobile-cart-label">
    <a class="mobile-cart-bar-link btn btn-primary" href="${e(cartHref)}" id="mobile-cart-link">
      <span>Корзина</span>
      <span class="header-cart-count" id="mobile-cart-count" aria-label="Штук в корзине">0</span>
    </a>
  </div>`;
}

export function cartPageMarkup(dir) {
  const cabinetHref = `${pageHref(dir, "kabinet")}#order`;
  const catalogHref = pageHref(dir, "katalog");
  const howHref = pageHref(dir, "kak-zakazat");
  const bonusHref = pageHref(dir, "bonusy");
  return `<section class="section section--cart">
    <div class="shell shell--cart cart-shell">
      <p class="hint cart-lede">Корзина хранится в браузере. Отправка заявки менеджеру — в <a href="${e(cabinetHref)}">кабинете</a>.</p>
      <div class="cart-layout">
        <div class="cart-main">
          <div class="cart-panel" id="cart-panel">
            <div class="cart-panel-head">
              <h2 class="cart-panel-title">Позиции</h2>
              <span class="cart-panel-meta" id="cart-items-meta" aria-live="polite"></span>
            </div>
            <ul class="cart-lines" id="cart-lines"></ul>
          </div>
        </div>
        <aside class="cart-aside" aria-labelledby="cart-aside-label">
          <h2 class="visually-hidden" id="cart-aside-label">Итог и действия</h2>
          <div class="calc-result cart-quote" id="cart-quote" aria-live="polite">
            <p class="calc-result-title" id="cart-quote-title">Корзина пуста</p>
            <p class="calc-result-detail" id="cart-quote-detail" hidden></p>
            <p class="calc-result-mix" id="cart-quote-metrics" hidden></p>
            <p class="calc-result-mix" id="cart-quote-mix" hidden></p>
          </div>
          <div class="cart-sum" id="cart-sum" hidden>
            <span class="cart-sum-label">Ориентир по витрине</span>
            <strong class="cart-sum-value" id="cart-sum-value"></strong>
            <span class="cart-sum-note">Без скидок и бонусов</span>
          </div>
          <nav class="cart-actions" aria-label="Действия с корзиной">
            <a class="btn btn-primary" href="${e(cabinetHref)}" id="cart-checkout">Оформить в кабинете</a>
            <button class="btn btn-ghost" type="button" id="cart-copy-order">Скопировать состав</button>
            <a class="btn btn-ghost" href="${e(catalogHref)}">В каталог</a>
            <a class="btn btn-ghost" href="${e(howHref)}">Как заказать</a>
          </nav>
          <p class="hint cart-aside-links"><a href="${e(bonusHref)}">Бонусы и палеты</a> · <a href="${e(howHref)}#step-cart">Проверка корзины</a></p>
        </aside>
      </div>
    </div>
  </section>`;
}

export function renderPage({
  dir = "",
  title,
  description,
  nav = null,
  robots = "index, follow",
  canonicalPath,
  body,
  jsonLd = [],
  rootLinks = false,
  moduleScript = "js/site.js",
  homeHeader = false,
}) {
  const canon = absUrl(canonicalPath);
  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        name: title,
        description,
        inLanguage: "ru-RU",
        url: canon,
      },
      ...jsonLd,
    ],
  };
  const ld = JSON.stringify(graph).replace(/</g, "\\u003c");
  const cssHref = assetHref(dir, "css/site.css", rootLinks);
  const logoPreload = homeHeader
    ? `  <link rel="preload" href="${e(assetHref(dir, SITE_BRAND_LOGO, rootLinks))}" as="image" fetchpriority="high">\n`
    : "";
  return `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${e(title)}</title>
  <meta name="description" content="${e(description)}">
  <meta name="robots" content="${e(robots)}">
  <meta name="theme-color" content="#0a0a0a">
  <meta name="view-transition" content="same-origin">
  <link rel="canonical" href="${e(canon)}">
  <meta property="og:title" content="${e(title)}">
  <meta property="og:description" content="${e(description)}">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="ru_RU">
  <meta property="og:url" content="${e(canon)}">
  <meta name="twitter:card" content="summary">
  <link rel="icon" href="${e(assetHref(dir, "favicon.svg", rootLinks))}" type="image/svg+xml">
${logoPreload}  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;600;700;800&display=swap" rel="stylesheet">
  <link rel="preload" href="${e(cssHref)}" as="style">
  <link rel="stylesheet" href="${e(cssHref)}">
  <script type="application/ld+json">${ld}</script>
</head>
<body>
  <a class="skip" href="#content">К содержанию</a>
  ${header(dir, nav, rootLinks, { home: homeHeader })}
  <main id="content">
    <noscript><p class="shell hint">Калькулятор и кабинет нужен JavaScript.</p></noscript>
    ${body}
  </main>
  ${footer(dir, rootLinks)}
  ${mobileCartBarMarkup(dir, rootLinks)}
  <script type="module" src="${e(assetHref(dir, moduleScript, rootLinks))}"></script>
</body>
</html>
`;
}
