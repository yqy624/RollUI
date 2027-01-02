import assert from "node:assert/strict";
import {
  DESIGN_IR_KIND,
  DESIGN_IR_VERSION,
  createDesignIR,
  migrateDesignIR,
  redactDesignIR,
  validateDesignIR,
} from "../src/design-ir.js";

const ir = createDesignIR({
  page: { name: "dashboard.html", sample: 0, sourceDigest: "private" },
  groups: [
    { role: "导航", nodes: [{}, {}], dark: true },
    { role: "卡片布局", count: 3 },
  ],
  state: {
    mode: "mix",
    single: false,
    pct: 80,
    vibe: "all",
    locks: [0],
    values: [{ source: "private-component" }, null],
  },
  tokens: { ink: "#111111", paper: "#ffffff" },
  intent: { avoid: ["gradient"] },
  checks: [{ kind: "overflow", passed: true }],
  history: [{ id: 1 }],
});

assert.equal(ir.kind, DESIGN_IR_KIND);
assert.equal(ir.version, DESIGN_IR_VERSION);
assert.equal(ir.groups[0].count, 2);
assert.equal(ir.design.theme.tokens.ink, "#111111");
assert.equal(validateDesignIR(ir), true);
assert.equal(Object.hasOwn(ir.groups[0], "nodes"), false);

const migrated = migrateDesignIR({ ...ir, version: undefined });
assert.equal(migrated.version, DESIGN_IR_VERSION);
assert.throws(() => migrateDesignIR({ kind: DESIGN_IR_KIND, version: 99 }));

const redacted = redactDesignIR(ir);
assert.equal(redacted.page.sourceDigest, "");
assert.deepEqual(redacted.history, []);
assert.equal(redacted.design.values[0].source, undefined);
assert.equal(ir.design.values[0].source, "private-component");

const invalid = structuredClone(ir);
invalid.design.locks = [99];
assert.equal(validateDesignIR(invalid), false);

console.log("Design IR PASS");
