import assert from "node:assert/strict";
import {
  analyze,
  rect,
  divide,
  variants,
  restoreTree,
  identity,
} from "../src/blueprint-layout.js";
const width = 600,
  height = 300,
  data = new Uint8ClampedArray(width * height * 4).fill(255);
for (let y = 15; y < 285; y++)
  for (let x = 15; x < 585; x++) {
    if (y % 100 < 15 || y % 100 >= 85 || x % 200 < 15 || x % 200 >= 185)
      continue;
    data[(y * width + x) * 4] = 0;
  }
const tree = analyze({ width, height, data });
assert.equal(tree.children.length, 3);
assert.deepEqual(
  tree.children.map((n) => n.children.length),
  [3, 3, 3],
);
tree.children[1].children[0].locked = true;
for (const copy of variants(tree)) {
  assert.equal(identity(copy.children[1].children[0]), "13-113-174-74");
  assert.deepEqual(restoreTree(copy, width, height), copy);
  assert.notDeepEqual(copy, tree);
}
const pair = rect(0, 0, 360, 420);
divide(pair, "x", [123]);
const swapped = variants(pair);
assert.equal(swapped.length, 1);
assert.equal(swapped[0].children[0].w, 237);
pair.children[0].locked = true;
assert.equal(variants(pair).length, 0);
pair.children[0].w++;
assert.throws(() => restoreTree(pair, 360, 420));
console.log(
  "PASS design partitions, grouped moves, locks and project validation",
);
