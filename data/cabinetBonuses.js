/** Ступени кэшбэка по объёму одного заказа (после первого выполненного). */
export const cabinetBonusTiers = [
  { label: "0–100 шт", percent: 2, note: "со второго выполненного заказа" },
  { label: "101–300 шт", percent: 3, note: "" },
  { label: "301–500 шт", percent: 5, note: "" },
  { label: "501–1000 шт", percent: 7, note: "" },
  { label: "1001–3000 шт", percent: 10, note: "" },
  { label: "от 3001 шт", percent: null, note: "инд. тариф в профиле кабинета" },
];