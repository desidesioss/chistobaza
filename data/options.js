export const SEGMENTS = [
  { value: "hotel", label: "Отель" },
  { value: "restaurant", label: "Ресторан" },
  { value: "inn", label: "Гостиница" },
  { value: "factory", label: "Производство" },
  { value: "dryclean", label: "Химчистка" },
  { value: "laundry", label: "Прачечная самообслуживания" },
  { value: "social", label: "Социальное учреждение" },
  { value: "other", label: "Другое" },
];

export const VOLUMES = [
  { value: "small", label: "50–99 штук, мелкий опт" },
  { value: "pallets", label: "1–4 палеты" },
  { value: "wholesale", label: "от 5 палет" },
  { value: "truck", label: "фура, 127 палет" },
  { value: "unsure", label: "пока считаю объём" },
];

/** Публичный контакт менеджера (страницы «О компании», футер). */
export const MANAGER_EMAIL = "igor060601@gmail.com";

/**
 * FormSubmit: подтверждённый ящик или защищённый идентификатор из кабинета FormSubmit.
 * Подставьте сюда значение вместо личной почты в репозитории при необходимости.
 */
export const FORMSUBMIT_INBOX = "igor060601@gmail.com";

export const CATEGORIES = [
  { slug: "sredstva-dlya-stirki", name: "Средства для стирки", short: "Стирка" },
  { slug: "sredstva-dlya-posudy", name: "Средства для посуды", short: "Посуда" },
  { slug: "dezinfitsiruyushchie-sredstva", name: "Дезинфицирующие средства", short: "Дезинфекция" },
  { slug: "uborka-poverhnostey", name: "Средства для уборки поверхностей", short: "Поверхности" },
  { slug: "dom-i-byt", name: "Дом и быт", short: "Дом" },
  { slug: "elektronika", name: "Электроника", short: "Техника" },
  { slug: "raznoe", name: "Разное", short: "Разное" },
];
