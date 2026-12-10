import ExcelJS from "exceljs";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "docs");
const outPath = join(outDir, "smeta-chistobaza-kp.xlsx");

mkdirSync(outDir, { recursive: true });

const C = {
  brand: "FF14211C",
  brandSoft: "FF2D4A3E",
  headerText: "FFFFFFFF",
  bg: "FFF8FAF9",
  card: "FFEEF4F1",
  line: "FFD5DED9",
  text: "FF1A1A1A",
  muted: "FF5C6B65",
  total: "FFDCE8E2",
  white: "FFFFFFFF",
};

const FONT = { name: "Calibri", size: 11 };

function borderThin() {
  return {
    top: { style: "thin", color: { argb: C.line } },
    left: { style: "thin", color: { argb: C.line } },
    bottom: { style: "thin", color: { argb: C.line } },
    right: { style: "thin", color: { argb: C.line } },
  };
}

function colWidths(sheet, widths) {
  widths.forEach((w, i) => {
    sheet.getColumn(i + 1).width = w;
  });
}

function mergeTitle(sheet, row, colTo, text) {
  sheet.mergeCells(row, 1, row, colTo);
  const cell = sheet.getCell(row, 1);
  cell.value = text;
  cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: C.brand } };
  cell.font = { name: "Calibri", size: 18, bold: true, color: { argb: C.headerText } };
  cell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  sheet.getRow(row).height = 32;
}

function mergeSubtitle(sheet, row, colTo, text) {
  sheet.mergeCells(row, 1, row, colTo);
  const cell = sheet.getCell(row, 1);
  cell.value = text;
  cell.font = { name: "Calibri", size: 10, italic: true, color: { argb: C.muted } };
  cell.alignment = { vertical: "middle", horizontal: "left", indent: 1, wrapText: true };
  sheet.getRow(row).height = 20;
}

function sectionTitle(sheet, row, colTo, text) {
  sheet.mergeCells(row, 1, row, colTo);
  const cell = sheet.getCell(row, 1);
  cell.value = text;
  cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: C.card } };
  cell.font = { name: "Calibri", size: 12, bold: true, color: { argb: C.brand } };
  cell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  sheet.getRow(row).height = 24;
}

function noteBox(sheet, row, colTo, text, rowSpan = 2) {
  sheet.mergeCells(row, 1, row + rowSpan, colTo);
  const cell = sheet.getCell(row, 1);
  cell.value = text;
  cell.font = { ...FONT, size: 10, color: { argb: C.text } };
  cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: C.bg } };
  cell.alignment = { wrapText: true, vertical: "top", horizontal: "left", indent: 1 };
  cell.border = borderThin();
  sheet.getRow(row).height = 18 * (rowSpan + 1);
}

/** Таблица «ключ — значение» в двух колонках A и B */
function writePairs(sheet, startRow, headers, rows, { colTo = 2, totalRowIndex = -1 } = {}) {
  const paintHeader = (c1, c2, label) => {
    sheet.mergeCells(startRow, c1, startRow, c2);
    const cell = sheet.getCell(startRow, c1);
    cell.value = label;
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: C.brandSoft } };
    cell.font = { ...FONT, bold: true, color: { argb: C.headerText } };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = borderThin();
  };

  if (headers.length === 2) {
    paintHeader(1, 1, headers[0]);
    paintHeader(2, colTo, headers[1]);
  } else {
    headers.forEach((h, i) => {
      const cell = sheet.getRow(startRow).getCell(i + 1);
      cell.value = h;
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: C.brandSoft } };
      cell.font = { ...FONT, bold: true, color: { argb: C.headerText } };
      cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
      cell.border = borderThin();
    });
  }
  sheet.getRow(startRow).height = 28;

  rows.forEach((rowData, ri) => {
    const r = startRow + 1 + ri;
    const isTotal = ri === totalRowIndex;
    const bg = isTotal ? C.total : ri % 2 === 0 ? C.white : C.bg;

    if (rowData.length === 2 && colTo > 2) {
      const left = sheet.getCell(r, 1);
      left.value = rowData[0];
      left.font = { ...FONT, bold: isTotal, color: { argb: C.text } };
      left.fill = { type: "pattern", pattern: "solid", fgColor: { argb: bg } };
      left.alignment = { vertical: "middle", horizontal: "left", wrapText: true, indent: 1 };
      left.border = borderThin();

      sheet.mergeCells(r, 2, r, colTo);
      const right = sheet.getCell(r, 2);
      right.value = rowData[1];
      right.font = { ...FONT, bold: isTotal, color: { argb: C.text } };
      right.fill = { type: "pattern", pattern: "solid", fgColor: { argb: bg } };
      right.alignment = { vertical: "middle", horizontal: "left", wrapText: true, indent: 1 };
      right.border = borderThin();
    } else {
      rowData.forEach((val, ci) => {
        const cell = sheet.getRow(r).getCell(ci + 1);
        cell.value = val;
        cell.font = { ...FONT, bold: isTotal, color: { argb: C.text } };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: bg } };
        cell.alignment = {
          vertical: "middle",
          horizontal: ci === 0 ? "center" : "left",
          wrapText: true,
          indent: ci === 0 ? 0 : 1,
        };
        cell.border = borderThin();
      });
    }

    const len = String(rowData[1] ?? rowData.join("")).length;
    sheet.getRow(r).height = len > 60 ? 44 : len > 35 ? 32 : 22;
  });

  return startRow + rows.length;
}

function writeGrid(sheet, startRow, headers, rows, { moneyCols = [], totalRowIndex = -1, freeze = true } = {}) {
  const headerRow = sheet.getRow(startRow);
  headers.forEach((h, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = h;
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: C.brandSoft } };
    cell.font = { ...FONT, bold: true, color: { argb: C.headerText } };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = borderThin();
  });
  headerRow.height = 30;

  rows.forEach((rowData, ri) => {
    const row = sheet.getRow(startRow + 1 + ri);
    const isTotal = ri === totalRowIndex;
    const bg = isTotal ? C.total : ri % 2 === 0 ? C.white : C.bg;
    rowData.forEach((val, ci) => {
      const cell = row.getCell(ci + 1);
      cell.value = val;
      cell.font = { ...FONT, bold: isTotal, color: { argb: C.text } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: bg } };
      cell.alignment = {
        vertical: "middle",
        horizontal: ci === 0 ? "center" : "left",
        wrapText: true,
        indent: ci === 0 ? 0 : 1,
      };
      cell.border = borderThin();
      if (moneyCols.includes(ci) && typeof val === "number") {
        cell.numFmt = '# ##0 "₽"';
        cell.alignment.horizontal = "right";
      }
    });
    const maxLen = Math.max(...rowData.map((v) => String(v ?? "").length));
    row.height = maxLen > 55 ? 40 : maxLen > 30 ? 28 : 22;
  });

  if (freeze) {
    sheet.views = [{ state: "frozen", ySplit: startRow, showGridLines: true }];
  }
  return startRow + rows.length;
}

async function build() {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Чистобаза";
  wb.created = new Date();

  const KP_COLS = 6;
  const kp = wb.addWorksheet("КП для заказчика", {
    properties: { tabColor: { argb: C.brand } },
    pageSetup: { orientation: "portrait", fitToPage: true, fitToWidth: 1 },
  });
  colWidths(kp, [28, 22, 22, 22, 22, 22]);

  mergeTitle(kp, 1, KP_COLS, "Чистобаза — коммерческое предложение");
  mergeSubtitle(
    kp,
    2,
    KP_COLS,
    "Опт уценённого стока (B2B)  ·  RetailCRM + МойСклад  ·  Сайт — отдельный договор  ·  Декабрь 2026",
  );

  sectionTitle(kp, 4, KP_COLS, "Главные цифры");
  writePairs(kp, 5, ["Показатель", "Значение"], [
    ["Ежемесячно платит заказчик", "~22 000 ₽ — CRM, склад, сервер, проверка ИНН"],
    ["Первый год (без сайта)", "280 000 – 320 000 ₽ — подписки и настройка связки"],
    ["Срок до запуска", "4–6 недель — если товары уже заведены на складе"],
  ], { colTo: KP_COLS });

  sectionTitle(kp, 10, KP_COLS, "Что покупает компания");
  writePairs(
    kp,
    11,
    ["Система", "Зачем нужна"],
    [
      ["МойСклад", "Остатки, партии, срок годности, оптовые цены, отгрузки"],
      ["RetailCRM", "Заявки с сайта, клиенты с ИНН, статусы заказа, бонусы"],
      ["Связка CRM ↔ склад", "Заказ уходит на склад автоматически, без двойного ввода"],
      ["Сервер API", "Безопасная связь сайта с CRM (пароли и ключи не в браузере)"],
      ["DaData", "Подстановка названия и адреса компании по ИНН при регистрации"],
    ],
    { colTo: KP_COLS },
  );

  sectionTitle(kp, 18, KP_COLS, "Короткие ответы на вопросы");
  writePairs(
    kp,
    19,
    ["Вопрос", "Ответ"],
    [
      ["Сколько в месяц?", "Около 22 000 ₽ (лицензии + сервер)"],
      ["Сколько разово?", "Часто 0–40 000 ₽, если связку настраиваем сами, без интегратора"],
      ["Что не входит?", "Сайт, фото каталога, 1С, ЭДО, доставка — отдельно"],
    ],
    { colTo: KP_COLS },
  );

  sectionTitle(kp, 24, KP_COLS, "Важно");
  noteBox(
    kp,
    25,
    KP_COLS,
    "• Подписки оформляются на юрлицо заказчика.\n" +
      "• Тарифы сверять на retailcrm.ru/prices и moysklad.ru/subscription.\n" +
      "• Точная сумма зависит от числа менеджеров и заказов в месяц.",
    2,
  );

  // —— Ежемесячно ——
  const mo = wb.addWorksheet("Ежемесячные расходы", {
    properties: { tabColor: { argb: "FF3D6B5A" } },
    pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1 },
  });
  colWidths(mo, [6, 28, 36, 14, 16, 32]);

  mergeTitle(mo, 1, 6, "Ежемесячные расходы");
  mergeSubtitle(mo, 2, 6, "Платит заказчик  ·  старт: 3 менеджера, один склад");

  writeGrid(
    mo,
    4,
    ["№", "Услуга", "Назначение", "₽ / мес", "Оплата", "Комментарий"],
    [
      [1, "RetailCRM «Профессиональный»", "Заказы, клиенты, API, лояльность", 14900, "Месяц / год −10%", "3 пользователя, до 600 заказов/мес"],
      [2, "МойСклад «Проф»", "Партии, цены, отгрузки", 3280, "Год −20%", "~39 360 ₽ при оплате за год"],
      [3, "DaData", "Проверка ИНН", 1170, "~14 000 ₽ / год", "Тариф «Лёгкий»"],
      [4, "Сервер (VPS)", "API сайт ↔ CRM", 2500, "Ежемесячно", ""],
      [5, "Домен + SSL", "Адрес сайта", 250, "~3 000 ₽ / год", "Если ещё не оплачен"],
      ["", "ИТОГО", "", 21880, "", "≈ 22 000 ₽ / мес"],
    ],
    { moneyCols: [3], totalRowIndex: 5 },
  );

  sectionTitle(mo, 12, 6, "Доплаты при росте");
  writeGrid(
    mo,
    13,
    ["Условие", "Доплата", "Когда нужно", "", "", ""],
    [
      ["Ещё менеджер в RetailCRM", "+3 200 ₽ / мес", "Больше 3 пользователей"],
      ["Больше 600 заказов / мес", "3 ₽ за заказ", "Высокий поток заявок"],
      ["Ещё сотрудник в МойСклад", "+700 ₽ / мес", "Сверх лимита тарифа"],
    ],
    { freeze: false },
  );

  // —— Разово ——
  const once = wb.addWorksheet("Разово и 1-й год", {
    properties: { tabColor: { argb: "FF5A8A74" } },
    pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1 },
  });
  colWidths(once, [6, 32, 18, 16, 10, 36]);

  mergeTitle(once, 1, 6, "Разовые работы и первый год");

  sectionTitle(once, 3, 6, "Разово (без сайта)");
  writeGrid(once, 4, ["№", "Работа", "Кто", "Сумма", "Нужно", "Пояснение"], [
    [1, "Связка RetailCRM ↔ МойСклад", "Разработчик", "0 – 15 000", "Да", "Готовый модуль в маркетплейсе"],
    [2, "Настройка МойСклад", "Разработчик + заказчик", "0 – 80 000", "Да", "Товары, партии, цены"],
    [3, "Настройка RetailCRM", "Разработчик", "0 – 50 000", "Да", "Статусы, поля ИНН"],
    [4, "Backend API", "Разработчик", "80 000 – 150 000", "Да", "Строка в договоре на разработку"],
    [5, "Обучение менеджеров", "Разработчик", "0 – 30 000", "Желательно", "1–2 встречи"],
    [6, "Оферта и ПДн", "Юрист", "0 – 30 000", "Да", "Тексты на сайте"],
  ]);

  sectionTitle(once, 12, 6, "Первый год — сценарии");
  writeGrid(
    once,
    13,
    ["Статья", "Эконом", "Стандарт", "С запасом", "", ""],
    [
      ["Подписки + сервер (12 мес.)", 240000, 265000, 300000],
      ["Настройка и связка", 10000, 40000, 85000],
      ["API (отдельная оплата)", 0, 100000, 150000],
      ["Сайт", "договор", "договор", "договор"],
      ["ИТОГО без сайта", 250000, 405000, 535000],
      ["ИТОГО если API внутри договора на сайт", 250000, 305000, 385000],
    ],
    { moneyCols: [1, 2, 3], totalRowIndex: 4, freeze: false },
  );
  noteBox(
    once,
    20,
    6,
    "Если API делает разработчик сайта в рамках основного договора, заказчик чаще платит только подписки и 10–40 тыс. ₽ разово за настройку связки.",
    1,
  );

  // —— План ——
  const plan = wb.addWorksheet("План запуска", {
    properties: { tabColor: { argb: "FF7BA392" } },
    pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1 },
  });
  colWidths(plan, [8, 12, 18, 48, 26]);

  mergeTitle(plan, 1, 5, "План запуска");
  writeGrid(plan, 3, ["Шаг", "Срок", "Кто", "Что сделать", "Результат"], [
    ["0", "1 день", "Заказчик", "Аккаунты МойСклад и RetailCRM на своё юрлицо", "Есть доступы"],
    ["1", "3–5 дней", "Разработчик", "Склад: товары, партии, цены, остатки", "Склад готов"],
    ["2", "2–3 дня", "Разработчик", "CRM: статусы, поля B2B, API-ключ", "Заказ вводится в CRM"],
    ["3", "1–2 дня", "Разработчик", "Модуль обмена CRM ↔ склад", "Заказ попадает в МС"],
    ["4", "5–10 дней", "Разработчик", "API: регистрация, заявки, кабинет", "Сайт без демо-режима"],
    ["5", "3–5 дней", "Разработчик", "Подключить сайт к API", "ЛК с реальными заказами"],
    ["6", "2–3 дня", "Все", "Тест с менеджером до отгрузки", "Можно принимать клиентов"],
  ]);

  // —— Справка ——
  const ref = wb.addWorksheet("Справка", {
    properties: { tabColor: { argb: C.muted } },
    pageSetup: { fitToPage: true, fitToWidth: 1 },
  });
  colWidths(ref, [24, 56, 12]);

  mergeTitle(ref, 1, 3, "Справка");

  sectionTitle(ref, 3, 3, "Роли");
  let next = writePairs(
    ref,
    4,
    ["Роль", "Задачи", "Платит?"],
    [
      ["Заказчик", "Подписки, товары, модерация клиентов", "Да"],
      ["Менеджер", "Заявки в RetailCRM, счета", "Нет"],
      ["Склад", "Отгрузки в МойСклад", "Нет"],
      ["Бухгалтерия", "Счета, оплата", "Нет"],
      ["Разработчик", "Сайт, API, настройка CRM и склада", "По договору"],
    ],
    { colTo: 2 },
  );
  sectionTitle(ref, next + 2, 3, "Не входит в смету");
  next = writePairs(
    ref,
    next + 3,
    ["Пункт", "Почему отдельно"],
    [
      ["Сайт и дизайн", "Отдельный договор"],
      ["Фото каталога", "Контент заказчика"],
      ["1С и ЭДО", "По мере роста"],
      ["Онлайн-оплата", "Опт по счёту"],
    ],
    { colTo: 3 },
  );
  sectionTitle(ref, next + 2, 3, "Путь заказа");
  writePairs(
    ref,
    next + 3,
    ["Шаг", "Описание"],
    [
      ["1", "Клиент на сайте → заявка на сервер"],
      ["2", "Сервер проверяет ИНН (DaData) и создаёт заказ в RetailCRM"],
      ["3", "Менеджер согласует → заказ уходит в МойСклад"],
      ["4", "Склад отгружает → статус в CRM → клиент видит в личном кабинете"],
    ],
    { colTo: 3 },
  );

  try {
    await wb.xlsx.writeFile(outPath);
    console.log("Written:", outPath);
  } catch (err) {
    if (err && err.code === "EBUSY") {
      const alt = join(outDir, "smeta-chistobaza-kp-nova.xlsx");
      await wb.xlsx.writeFile(alt);
      console.log("Закройте Excel. Written:", alt);
      return;
    }
    throw err;
  }
}

build().catch((err) => {
  console.error(err);
  process.exit(1);
});