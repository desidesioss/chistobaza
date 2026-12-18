function positionText(line, index) {
  const pack = line.pack ? `, ${line.pack}` : "";
  const arrival = line.arrival ? `. Партия: ${line.arrival}` : "";
  const qty = line.quantityLabel || `${line.pieces} шт.`;
  return `${index + 1}. ${line.name}${pack} — ${qty}${arrival}`;
}

/** Убирает теги и экранирует HTML для писем с шаблоном table (FormSubmit). */
export function sanitizeMailField(value) {
  const text = String(value ?? "")
    .replace(/<[^>]*>/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
  return text;
}

function sanitizeUserLine(line) {
  return {
    name: sanitizeMailField(line.name),
    pack: sanitizeMailField(line.pack),
    pieces: sanitizeMailField(line.pieces),
    quantityLabel: line.quantityLabel ? sanitizeMailField(line.quantityLabel) : "",
    arrival: sanitizeMailField(line.arrival),
  };
}

export function buildOrderPlainText({ account, lines, comment, summary }) {
  const submission = buildOrderSubmission({ account, lines, comment, summary });
  const blocks = [
    submission.subject,
    "",
    ...Object.entries(submission.fields).map(([key, value]) => `${key}: ${value}`),
  ];
  return blocks.join("\n").trim();
}

function assertNever(value) {
  throw new Error("Неизвестный вариант: " + value);
}

export function buildOrderSubmission({ account, lines, comment, summary }) {
  const company = sanitizeMailField(account.company);
  const headline = summary.headline ? sanitizeMailField(summary.headline) : "";
  const subject = headline
    ? `Заявка «Чистобаза» — ${company} — ${headline}`
    : `Заявка «Чистобаза» — ${company}`;
  const calculation = account.secondOrder ? "Вторая заявка и дальше" : "Первая заявка";
  const safeLines = lines.map(sanitizeUserLine);
  const safeComment = sanitizeMailField(comment);
  const safeAccountComment = sanitizeMailField(account.comment);
  return {
    subject,
    fields: {
      Компания: company,
      ИНН: sanitizeMailField(account.inn),
      Контакт: sanitizeMailField(account.person),
      Телефон: sanitizeMailField(account.phone),
      Почта: sanitizeMailField(account.email),
      "Кто заказывает": sanitizeMailField(account.segment),
      "Ожидаемый объём": sanitizeMailField(account.volume),
      Расчёт: calculation,
      "Комментарий компании": safeAccountComment || "Нет",
      Позиции: safeLines.map(positionText).join("\n"),
      Итог: [summary.title, summary.detail, summary.metrics]
        .filter(Boolean)
        .map(sanitizeMailField)
        .join("\n"),
      Условия:
        [summary.bonus, summary.mix].filter(Boolean).map(sanitizeMailField).join("\n") ||
        "Без дополнительной пометки",
      "Комментарий к заявке": safeComment || "Нет",
    },
  };
}

export function submissionResult(payload) {
  const message = payload && typeof payload.message === "string" ? payload.message : "";
  const success = payload && (payload.success === true || payload.success === "true");
  const kind = success ? "sent" : /activat/i.test(message) ? "confirm" : "failed";
  switch (kind) {
    case "sent":
      return { kind, message: "Заявка отправлена. Менеджер получит письмо на почту. Партию это не бронирует." };
    case "confirm":
      return {
        kind,
        message:
          "На почту менеджера ушло письмо со ссылкой. Откройте его и подтвердите адрес, иначе заявки не дойдут. Проверьте и папку «Спам».",
      };
    case "failed":
      return { kind, message: "Письмо не ушло. Проверьте интернет и попробуйте ещё раз." };
    default:
      return assertNever(kind);
  }
}