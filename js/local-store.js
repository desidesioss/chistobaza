export const ORDER_KEY = "belizna.order.v1";
export const DRAFTS_KEY = "belizna.requests.v1";

export function storageGet(storage, key) {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

export function storageSet(storage, key, value) {
  try {
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function storageRemove(storage, key) {
  try {
    storage.removeItem(key);
    return storage.getItem(key) === null;
  } catch {
    return false;
  }
}

export function readJson(storage, key) {
  const raw = storageGet(storage, key);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    storageRemove(storage, key);
    return null;
  }
}

export function writeJson(storage, key, value) {
  let json;
  try {
    json = JSON.stringify(value);
  } catch {
    return false;
  }
  return storageSet(storage, key, json);
}

function asText(value) {
  return typeof value === "string" ? value : "";
}

function mergeLines(lines) {
  const merged = [];
  if (!Array.isArray(lines)) return merged;
  for (const line of lines) {
    if (!line || typeof line.productId !== "string") continue;
    const productId = line.productId.trim();
    if (!productId || productId.length > 80) continue;
    if (!Number.isInteger(line.pieces) || line.pieces < 1 || line.pieces > 999999) continue;
    const found = merged.find((item) => item.productId === productId);
    if (found) found.pieces = Math.min(999999, found.pieces + line.pieces);
    else merged.push({ productId, pieces: line.pieces });
  }
  return merged;
}

export function readOrder(storage) {
  const data = readJson(storage, ORDER_KEY);
  if (!data || typeof data !== "object" || Array.isArray(data)) return { lines: [], comment: "" };
  return {
    lines: mergeLines(data.lines),
    comment: asText(data.comment).slice(0, 1000),
  };
}

export function writeOrder(storage, order) {
  return writeJson(storage, ORDER_KEY, {
    lines: order.lines.map((line) => ({ productId: line.productId, pieces: line.pieces })),
    comment: asText(order.comment).slice(0, 1000),
  });
}

function isLineList(lines) {
  return (
    Array.isArray(lines)
    && lines.length > 0
    && lines.every((line) => (
      line
      && typeof line.productId === "string"
      && line.productId.length > 0
      && line.productId.length <= 80
      && Number.isInteger(line.pieces)
      && line.pieces >= 1
      && line.pieces <= 999999
    ))
  );
}

export function readDrafts(storage) {
  const data = readJson(storage, DRAFTS_KEY);
  if (!Array.isArray(data)) return [];
  return data.filter((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return false;
    if (typeof item.id !== "string" || !item.id) return false;
    if (item.comment != null && typeof item.comment !== "string") return false;
    if (item.title != null && typeof item.title !== "string") return false;
    if (Array.isArray(item.lines)) return isLineList(item.lines);
    if (!Number.isInteger(item.pieces) || item.pieces < 0 || item.pieces > 999999) return false;
    if (item.category != null && typeof item.category !== "string") return false;
    return true;
  });
}

export function writeDrafts(storage, drafts) {
  return writeJson(storage, DRAFTS_KEY, drafts);
}

export function browserStorage() {
  return typeof localStorage !== "undefined" ? localStorage : null;
}