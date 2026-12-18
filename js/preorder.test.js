import assert from "node:assert/strict";
import test from "node:test";
import { kabinetRootUrl } from "./cabinet-url.js";

test("kabinetRootUrl из register/login и без хвостового слэша", () => {
  const base = "https://example.test/kabinet/register/index.html";
  assert.equal(
    kabinetRootUrl("index.html", base).href,
    "https://example.test/kabinet/index.html",
  );
  assert.equal(
    kabinetRootUrl("login/index.html", base).href,
    "https://example.test/kabinet/login/index.html",
  );
  assert.equal(
    kabinetRootUrl("login/index.html", "https://example.test/kabinet").href,
    "https://example.test/kabinet/login/index.html",
  );
});