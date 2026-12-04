import { clampPercent } from "./bonuses.js";
import { normalizeInn } from "./pricing.js";
import { seedOrdersForDemoUser, writeUserOrders } from "./cabinet-store.js";
import { readJson, writeJson } from "./local-store.js";

export const STORAGE_PREFIX = "chistobaza_";
export const USERS_KEY = `${STORAGE_PREFIX}users.v1`;
export const SESSION_KEY = `${STORAGE_PREFIX}session.v1`;
export const DEMO_EMAIL = "demo@chistobaza.ru";
export const DEMO_PASSWORD = "demo";

export const DEMO_MODE_BANNER_TEXT =
  "Демо-режим: данные только в этом браузере. В проде — вход через сервер/CRM";

function asText(value) {
  return typeof value === "string" ? value : "";
}

export function normalizeEmail(email) {
  return asText(email).trim().toLowerCase();
}

export async function hashPassword(password, digest = globalThis.crypto?.subtle) {
  if (!digest) throw new Error("Web Crypto недоступен");
  const data = new TextEncoder().encode(password);
  const buffer = await digest.digest("SHA-256", data);
  return [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function parseOptionalPercent(value) {
  if (value == null || value === "") return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return clampPercent(n);
}

export function readUsers(storage) {
  const data = readJson(storage, USERS_KEY);
  if (!data || typeof data !== "object" || Array.isArray(data)) return {};
  return data;
}

export function writeUsers(storage, users) {
  return writeJson(storage, USERS_KEY, users);
}

export function readSessionEmail(storage) {
  const data = readJson(storage, SESSION_KEY);
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const email = normalizeEmail(data.email);
  return email || null;
}

export function writeSession(storage, email) {
  const normalized = normalizeEmail(email);
  if (!normalized) return false;
  return writeJson(storage, SESSION_KEY, { email: normalized });
}

export function clearSession(storage) {
  try {
    storage.removeItem(SESSION_KEY);
    return storage.getItem(SESSION_KEY) === null;
  } catch {
    return false;
  }
}

export function userProfile(user) {
  if (!user || typeof user !== "object") return null;
  const email = normalizeEmail(user.email);
  if (!email) return null;
  return {
    email,
    company: asText(user.company).trim(),
    inn: normalizeInn(user.inn),
    person: asText(user.person).trim(),
    phone: asText(user.phone).trim(),
    segment: asText(user.segment),
    volume: asText(user.volume),
    comment: asText(user.comment).trim(),
    registeredAt: asText(user.registeredAt),
    secondOrder: user.secondOrder === true,
    individualDiscountPercent: clampPercent(user.individualDiscountPercent ?? 0),
    customVolumeBonusPercent: parseOptionalPercent(user.customVolumeBonusPercent),
  };
}

export function accountFromProfile(profile) {
  if (!profile) return null;
  const { email: _email, ...account } = profile;
  return account;
}

export function getUser(storage, email) {
  const users = readUsers(storage);
  const profile = userProfile(users[normalizeEmail(email)]);
  return profile;
}

export function getSessionProfile(storage) {
  const email = readSessionEmail(storage);
  if (!email) return null;
  const profile = getUser(storage, email);
  if (!profile) {
    clearSession(storage);
    return null;
  }
  return profile;
}

function registrationShape(fields, { requirePassword = false, password = "" } = {}) {
  const errors = [];
  const company = asText(fields.company).trim();
  const inn = normalizeInn(fields.inn);
  const person = asText(fields.person).trim();
  const phone = asText(fields.phone).trim();
  const email = normalizeEmail(fields.email);
  const segment = asText(fields.segment);
  const volume = asText(fields.volume);
  if (!company) errors.push(["company", "Укажите компанию."]);
  if (!inn || inn.length < 10) errors.push(["inn", "ИНН должен быть 10 или 12 цифр."]);
  if (!person) errors.push(["person", "Укажите контактное лицо."]);
  if (!phone) errors.push(["phone", "Укажите телефон."]);
  if (!email || !email.includes("@")) errors.push(["email", "Укажите рабочую почту."]);
  if (!segment) errors.push(["segment", "Выберите сегмент."]);
  if (!volume) errors.push(["volume", "Выберите ожидаемый объём."]);
  if (requirePassword && password.length < 4) errors.push(["password", "Пароль не короче 4 символов."]);
  return { errors, company, inn, person, phone, email, segment, volume, comment: asText(fields.comment).trim() };
}

export async function registerUser(storage, fields, { hashFn = hashPassword } = {}) {
  const password = asText(fields.password);
  const parsed = registrationShape(fields, { requirePassword: true, password });
  if (parsed.errors.length) return { ok: false, errors: parsed.errors };
  const users = readUsers(storage);
  if (users[parsed.email]) {
    return { ok: false, errors: [["email", "Компания с этой почтой уже зарегистрирована. Войдите."]] };
  }
  const passwordHash = await hashFn(password);
  users[parsed.email] = {
    email: parsed.email,
    passwordHash,
    company: parsed.company,
    inn: parsed.inn,
    person: parsed.person,
    phone: parsed.phone,
    segment: parsed.segment,
    volume: parsed.volume,
    comment: parsed.comment,
    registeredAt: new Date().toISOString(),
    secondOrder: false,
    individualDiscountPercent: 0,
    customVolumeBonusPercent: null,
  };
  if (!writeUsers(storage, users)) {
    return { ok: false, errors: [["form", "Браузер не дал сохранить регистрацию."]] };
  }
  writeSession(storage, parsed.email);
  return { ok: true, email: parsed.email };
}

export async function loginUser(storage, email, password, { hashFn = hashPassword } = {}) {
  const normalized = normalizeEmail(email);
  if (!normalized) return { ok: false, errors: [["email", "Укажите почту."]] };
  if (!password) return { ok: false, errors: [["password", "Укажите пароль."]] };
  const users = readUsers(storage);
  const record = users[normalized];
  if (!record) return { ok: false, errors: [["form", "Неверная почта или пароль."]] };
  const passwordHash = await hashFn(password);
  if (record.passwordHash !== passwordHash) {
    return { ok: false, errors: [["form", "Неверная почта или пароль."]] };
  }
  writeSession(storage, normalized);
  return { ok: true, email: normalized };
}

export function logoutUser(storage) {
  return clearSession(storage);
}

export function updateUserProfile(storage, email, patch) {
  const users = readUsers(storage);
  const key = normalizeEmail(email);
  const current = users[key];
  if (!current) return false;
  users[key] = {
    ...current,
    ...patch,
    email: key,
    individualDiscountPercent: clampPercent(patch.individualDiscountPercent ?? current.individualDiscountPercent ?? 0),
    customVolumeBonusPercent:
      patch.customVolumeBonusPercent === undefined
        ? current.customVolumeBonusPercent
        : parseOptionalPercent(patch.customVolumeBonusPercent),
  };
  return writeUsers(storage, users);
}

export async function seedDemoUserIfNeeded(storage, { hashFn = hashPassword } = {}) {
  const users = readUsers(storage);
  if (Object.keys(users).length > 0) return { seeded: false };
  const email = DEMO_EMAIL;
  const passwordHash = await hashFn(DEMO_PASSWORD);
  users[email] = {
    email,
    passwordHash,
    company: "ООО Демо-Клиент",
    inn: "7707083893",
    person: "Анна Демо",
    phone: "+7 900 000-00-00",
    segment: "hotel",
    volume: "pallets",
    comment: "Тестовый аккаунт для показа кабинета.",
    registeredAt: "2024-08-01T09:00:00.000Z",
    secondOrder: true,
    individualDiscountPercent: 3,
    customVolumeBonusPercent: null,
  };
  if (!writeUsers(storage, users)) return { seeded: false };
  const orders = seedOrdersForDemoUser();
  writeUserOrders(storage, email, orders);
  return { seeded: true };
}