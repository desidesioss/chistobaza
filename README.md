# ЧистоБаза (статический сайт)

Сборка: `npm run build`. Проверки: `npm test`, `npm run check`. Локально: `npm start`.

## Портал поставщиков (отдельный сайт)

Портал поставщиков: репозиторий [desidesioss/partner-stoklot](https://github.com/desidesioss/partner-stoklot), сайт [GitHub Pages](https://desidesioss.github.io/partner-stoklot/). Витрина: [desidesioss/chistobaza](https://github.com/desidesioss/chistobaza) → [Pages](https://desidesioss.github.io/chistobaza/). URL в `data/site.js` (`SITE_PARTNER_ORIGIN`, `SITE_STORE_ORIGIN`).

## Бренд СТОКЛОТ (визуальные токены)

Логотип: `brand/stoklot-logo-mark.jpg` (шапка и hero). Исходный полный баннер: `brand/stoklot-logo.jpg`. Токены в `css/site.css` (`:root`): `--brand-black` (#0a0a0a), `--brand-yellow` (#ffcc00), `--accent` / `--accent-ink` для CTA, `--header-*` для тёмной шапки. Константы пути и слогана: `data/site.js` (`SITE_BRAND_LOGO`, `SITE_BRAND_TAGLINE`).

## Личный кабинет (демо B2B)

**Демо-вход:** `demo@chistobaza.ru` / `demo` (подсказка на странице входа и в этом README).

- **Вход / регистрация:** `/kabinet/login/`, `/kabinet/register/` — пользователи и сессия в `localStorage` с префиксом `chistobaza_` (`js/auth-demo.js`). Пароль хранится как **SHA-256** (Web Crypto): это только показ UI в демо, не безопасность.
- **Кабинет** `/kabinet/` — только после входа; баннер: «Демо-режим: данные только в этом браузере…»
- **Заказы по email:** `chistobaza_orders.v1.<email>` (`js/cabinet-store.js`). При первом запуске, если список пользователей пуст, создаётся демо-клиент «ООО Демо-Клиент» (инд. скидка 3%) и 4 заказа в истории; сид не пересоздаётся, если аккаунт уже есть.
- **Черновик заявки из каталога** не трогаем: `belizna.order.v1`, `belizna.requests.v1` (`js/local-store.js`).
- Отправка заявки менеджеру — FormSubmit, как раньше; в историю кабинета попадает запись после успешной отправки.
- **CRM:** заменить источник заказов в `js/cabinet-store.js` и авторизацию в `js/auth-demo.js`.
- **Кэшбэк** — от суммы после инд. скидки (`js/bonuses.js`). Баланс — сумма `cashbackRub` по статусу «выполнен».

### Правила кэшбэка (кабинет)

1. Первый **выполненный** заказ: 10% при ≥ 50 шт, иначе 0% и подсказка.
2. Далее по объёму одного заказа: 0–100 → 2%; 101–300 → 3%; 301–500 → 5%; 501–1000 → 7%; 1001–3000 → 10%; от 3001 → `customVolumeBonusPercent` или «уточните у менеджера».

Калькулятор палет на странице кабинета — `js/pricing.js`; блок «Калькулятор кэшбэка» — `js/bonuses.js`.

### Сценарий показа заказчику

1. Открыть `/kabinet/login/`, войти `demo@chistobaza.ru` / `demo`.
2. Показать профиль, сводку (скидка 3%, баланс по выполненным), историю из 4 заказов.
3. «Добавить демо-заказ» → новая строка; «Отметить следующий как выполненный» → пересчёт кэшбэка и баланса.
4. Калькулятор кэшбэка и таблицу ступеней; при желании — заявку из каталога и отправку менеджеру.
5. Регистрация второй компании на `/kabinet/register/` — отдельный аккаунт и своя история заказов.