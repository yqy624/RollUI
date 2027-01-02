import assert from "node:assert/strict";
import { materialTraits } from "../src/material-traits.js";
import {
  preferences,
  score,
  profile,
  readProfile,
} from "../src/preferences.js";
const p = preferences(),
  compact = {
    density: "compact",
    layout: "even",
    tone: "dark",
    style: "dark",
    radius: "round",
  };
const airy = { ...compact, density: "airy" };
assert.equal(p.enabled, false);
p.vote(compact, "colors", 1);
assert.deepEqual(p.weights, { "tone.dark": 1, "style.dark": 1 });
p.vote(airy, "layout", -1);
assert.equal(p.weights["density.airy"], -1);
assert.equal(p.weights["radius.round"], undefined);
p.undo();
p.undo();
assert.deepEqual(p.weights, {});
for (let i = 0; i < 5; i++) p.vote(compact, "layout", 1);
assert(score(p.weights, compact) > score(p.weights, airy));
p.toggle(true);
assert(p.enabled);
for (let i = 0; i < 5; i++) p.undo();
assert.equal(score(p.weights, compact), score(p.weights, airy));
assert.equal(p.enabled, false);
console.log("1.1-B scoped votes, ranking and undo PASS");
assert.deepEqual(
  materialTraits({
    "border-radius": "0.5rem",
    "padding-top": "8px",
    "background-color": "rgb(18, 20, 22)",
    "font-weight": "700",
  }),
  { tone: "dark", radius: "soft", density: "compact", weight: "bold" },
);
assert.deepEqual(materialTraits({}), {});
const file = profile("balanced", { "density.balanced": 3 });
assert.deepEqual(
  readProfile(JSON.stringify({ ...file, raw: "do not retain" })),
  file,
);
for (const invalid of [
  { version: 2 },
  { weights: { "layout.hidden": 1 } },
  { weights: { "style.dark": 11 } },
  { weights: { "style.dark": true } },
  { name: "" },
])
  assert.throws(() => readProfile(JSON.stringify({ ...file, ...invalid })));
