import assert from "node:assert/strict";
import test from "node:test";

function normalizeSearch(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

test("поиск по каталогу нормализует пробелы и регистр", () => {
  assert.equal(normalizeSearch("  Synergetic   GEL "), "synergetic gel");
  assert.equal(normalizeSearch(""), "");
});