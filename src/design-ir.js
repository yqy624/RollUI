// Stable, model-agnostic representation of a RollUI design session.
export const DESIGN_IR_KIND = "rollui.design";
export const DESIGN_IR_VERSION = 1;

const isObject = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);

function copy(value) {
  if (value === undefined) return undefined;
  return JSON.parse(JSON.stringify(value));
}

function text(value, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

function groupOf(group, index) {
  return {
    id: text(group?.id, `group-${index + 1}`),
    role: text(group?.role, "未知组件"),
    count: Number.isInteger(group?.count)
      ? Math.max(0, group.count)
      : Array.isArray(group?.nodes)
        ? group.nodes.length
        : 0,
    dark: !!group?.dark,
    source: text(group?.source),
  };
}

function themeOf(state = {}, tokens) {
  const theme = {
    vibe: state.vibe,
    palette: state.stage,
    font: state.font,
    radius: state.radius,
    density: state.density,
    brand: state.brand,
    paletteLocked: !!state.paletteLocked,
  };
  if (isObject(tokens)) theme.tokens = copy(tokens);
  return theme;
}

/**
 * Build an IR without retaining DOM nodes, iframe documents, or source HTML.
 * Callers can pass the existing runtime state and group metadata directly.
 */
export function createDesignIR({
  page = {},
  groups = [],
  state = {},
  tokens,
  intent = null,
  checks = [],
  history = [],
} = {}) {
  return {
    kind: DESIGN_IR_KIND,
    version: DESIGN_IR_VERSION,
    page: {
      name: text(page.name, "RollUI page"),
      sample: Number.isInteger(page.sample) ? page.sample : null,
      sourceDigest: text(page.sourceDigest),
    },
    design: {
      theme: themeOf(state, tokens),
      layoutMode: text(state.mode, "mix"),
      single: !!state.single,
      pct: Number.isInteger(state.pct) ? state.pct : 80,
      locks: Array.isArray(state.locks) ? state.locks.slice() : [],
      values: copy(Array.isArray(state.values) ? state.values : []),
      intent: intent == null ? null : copy(intent),
    },
    groups: groups.map(groupOf),
    checks: copy(Array.isArray(checks) ? checks : []),
    history: copy(Array.isArray(history) ? history : []),
  };
}

function validIndexList(list, size) {
  return (
    Array.isArray(list) &&
    list.every((value) => Number.isInteger(value) && value >= 0 && value < size)
  );
}

/** Validate only the stable contract. Runtime style values remain engine-owned. */
export function validateDesignIR(value) {
  if (!isObject(value)) return false;
  if (value.kind !== DESIGN_IR_KIND || value.version !== DESIGN_IR_VERSION)
    return false;
  if (!isObject(value.page) || !isObject(value.design)) return false;
  if (!Array.isArray(value.groups) || !Array.isArray(value.design.values))
    return false;
  if (value.design.values.length !== value.groups.length) return false;
  if (!validIndexList(value.design.locks, value.groups.length)) return false;
  if (
    !Number.isInteger(value.design.pct) ||
    value.design.pct < 0 ||
    value.design.pct > 100
  )
    return false;
  const ids = new Set();
  for (const group of value.groups) {
    if (!isObject(group) || !group.id || ids.has(group.id)) return false;
    if (typeof group.role !== "string" || !Number.isInteger(group.count))
      return false;
    ids.add(group.id);
  }
  const handoff =
    typeof value.selectionId === "string" &&
    isObject(value.views) &&
    value.groups.every(
      (g) => Array.isArray(g.instances) && g.instances.length === g.count,
    );
  return (
    Array.isArray(value.checks) &&
    (Array.isArray(value.history) || (handoff && value.history === undefined))
  );
}

/** Migrate future callers' plain objects into the current versioned shape. */
export function migrateDesignIR(value) {
  if (!isObject(value)) throw Error("Design IR must be an object");
  if (value.kind === DESIGN_IR_KIND && value.version === DESIGN_IR_VERSION) {
    if (!validateDesignIR(value)) throw Error("Invalid Design IR");
    return copy(value);
  }
  if (value.kind === DESIGN_IR_KIND && value.version == null) {
    const next = { ...value, version: DESIGN_IR_VERSION };
    if (!validateDesignIR(next)) throw Error("Invalid Design IR");
    return copy(next);
  }
  throw Error("Unsupported Design IR version");
}

/** Return a shareable IR with source identifiers and history removed. */
export function redactDesignIR(value) {
  const ir = migrateDesignIR(value);
  const result = copy(ir);
  result.page.sourceDigest = "";
  delete result.page.name;
  delete result.page.projectDigest;
  delete result.selectionId;
  for (const group of result.groups)
    for (const node of group.instances || []) {
      if (node.origin) {
        delete node.origin.file;
        delete node.origin.component;
      }
    }
  result.history = [];
  result.design.values = result.design.values.map((item) => {
    if (!isObject(item)) return item;
    const next = { ...item };
    delete next.source;
    delete next.asset;
    return next;
  });
  return result;
}
