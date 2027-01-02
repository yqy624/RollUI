import assert from "node:assert/strict";
import fs from "node:fs";
import { materialId } from "../src/material-id.js";
const { entries } = JSON.parse(fs.readFileSync("src/library.json"));
const reversed = new Map(
  [...entries].reverse().map((e) => [materialId(e), e.path]),
);
assert.equal(reversed.size, entries.length);
for (const e of entries) assert.equal(reversed.get(materialId(e)), e.path);
console.log("Stable built-in IDs after reordering PASS", entries.length);
