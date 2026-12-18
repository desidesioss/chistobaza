import assert from "node:assert/strict";
import { createHash, webcrypto } from "node:crypto";
import test from "node:test";
import {
  USERS_KEY,
  hashPassword,
  loginUser,
  readSessionEmail,
  registerUser,
} from "./auth-demo.js";

function memoryStorage() {
  const map = new Map();
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
    removeItem(key) {
      map.delete(key);
    },
  };
}

async function nodeHash(password) {
  return createHash("sha256").update(password).digest("hex");
}

test("hashPassword SHA-256 (Web Crypto)", async () => {
  const hex = await hashPassword("demo", webcrypto.subtle);
  assert.equal(hex.length, 64);
  assert.equal(hex, await nodeHash("demo"));
});

test("регистрация и вход", async () => {
  const storage = memoryStorage();
  const reg = await registerUser(
    storage,
  {
    company: "ООО Тест",
    inn: "7707083893",
    person: "Иван",
    phone: "+7 900 111-22-33",
    email: "test@example.com",
    segment: "hotel",
    volume: "small",
    comment: "",
    password: "secretxx",
  },
    { hashFn: nodeHash },
  );
  assert.equal(reg.ok, true);
  assert.equal(readSessionEmail(storage), "test@example.com");
  storage.setItem(USERS_KEY, storage.getItem(USERS_KEY));
  const bad = await loginUser(storage, "test@example.com", "wrong", { hashFn: nodeHash });
  assert.equal(bad.ok, false);
  const ok = await loginUser(storage, "test@example.com", "secretxx", { hashFn: nodeHash });
  assert.equal(ok.ok, true);
});
