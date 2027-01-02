import assert from "node:assert/strict";
import { readEdits, edited, declarations, limit } from "../src/local-edit.js";
const a = { index: 3, tag: "button", phone: false, padding: 0 };
const b = { ...a, phone: true, radius: 14 };
assert.equal(readEdits(), undefined);
assert.deepEqual(edited([a], b), [a, b]);
assert.deepEqual(edited([a, b], { index: 3, tag: "button", phone: true }), [a]);
assert.deepEqual(declarations(b), { padding: "0px", "border-radius": "14px" });
assert.equal(declarations({ flow: "wrap" })["flex-wrap"], "wrap");
for (const bad of [
  null,
  {},
  [a, a],
  [null],
  Array.from({ length: limit + 1 }, (_, index) => ({ ...a, index })),
  ...[
    { padding: -1 },
    { gap: 65 },
    { radius: 1.5 },
    { tag: "a{}" },
    { phone: 1 },
    { index: -1 },
    { flow: "url(evil)" },
    { style: "display:none" },
    { padding: "1px" },
  ].map((v) => [{ ...a, ...v }]),
])
  assert.throws(() => readEdits(bad));
console.log("Local edit validation and scope isolation PASS");
