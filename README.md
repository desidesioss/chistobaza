# ЧистоБаза (статический сайт)

Сборка: `npm run build`. Проверки: `npm test`, `npm run check`. Локально: `npm start`.

## Портал поставщиков (отдельный сайт)

Портал поставщиков: репозиторий [desidesioss/partner-stoklot](https://github.com/desidesioss/partner-stoklot), сайт [GitHub Pages](https://desidesioss.github.io/partner-stoklot/). Витрина: [desidesioss/chistobaza](https://github.com/desidesioss/chistobaza) → [Pages](https://desidesioss.github.io/chistobaza/). URL в `data/site.js` (`SITE_PARTNER_ORIGIN`, `SITE_STORE_ORIGIN`).

## Бренд СТОКЛОТ (визуальные токены)

Логотип: `brand/stoklot-logo-mark.jpg` (шапка и hero). Исходный полный баннер: `brand/stoklot-logo.jpg`. Токены в `css/site.css` (`:root`): `--brand-black` (#0a0a0a), `--brand-yellow` (#ffcc00), `--accent` / `--accent-ink` для CTA, `--header-*` для тёмной шапки. Константы пути и слогана: `data/site.js` (`SITE_BRAND_LOGO`, `SITE_BRAND_TAGLINE`).

## Личный кабинет (локальный, без сервера)

- **Регистрация / вход:** `/kabinet/register/`, `/kabinet/login/` — пользователи и сессия в `localStorage` с префиксом `chistobaza_` (`js/auth-demo.js`). Пароль хранится как **SHA-256** (Web Crypto): для закрытого пилота на своём устройстве, не замена серверной авторизации.
- **Кабинет** `/kabinet/` — только после входа; напоминание: данные только в этом браузере.
- **Заказы по email:** `chistobaza_orders.v1.<email>` (`js/cabinet-store.js`). История пополняется после успешной отправки заявки с сайта.
- **Черновик заявки из каталога** не трогаем: `belizna.order.v1`, `belizna.requests.v1` (`js/local-store.js`).
- Отправка заявки менеджеру — FormSubmit, как раньше; в историю кабинета попадает запись после успешной отправки.
- **CRM:** заменить источник заказов в `js/cabinet-store.js` и авторизацию в `js/auth-demo.js`.
- **Кэшбэк** — от суммы после инд. скидки (`js/bonuses.js`). Баланс — сумма `cashbackRub` по статусу «выполнен».

### Правила кэшбэка (кабинет)

1. Первый **выполненный** заказ: 10% при ≥ 50 шт, иначе 0% и подсказка.
2. Далее по объёму одного заказа: 0–100 → 2%; 101–300 → 3%; 301–500 → 5%; 501–1000 → 7%; 1001–3000 → 10%; от 3001 → `customVolumeBonusPercent` или «уточните у менеджера».

Калькулятор палет на странице кабинета — `js/pricing.js`; блок «Калькулятор кэшбэка» — `js/bonuses.js`.

### Свой аккаунт

1. Открыть `/kabinet/register/`, заполнить компанию и пароль.
2. Собрать заявку из каталога, отправить менеджеру из кабинета.
3. Если в браузере остались старые демо-данные, очистить данные сайта или ключи `chistobaza_*` в localStorage.