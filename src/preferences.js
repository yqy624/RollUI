// Only bounded, categorical attributes are eligible for feedback or export.
export const traits = {
  style: {
    dark: "极夜暗黑",
    brutal: "新粗野主义",
    editorial: "暖纸杂志",
    minimal: "瑞士极简",
    glass: "柔和现代",
    nature: "森林大地",
    retro: "复古胶片",
  },
  tone: { light: "浅色", dark: "深色" },
  radius: { square: "小圆角", soft: "中圆角", round: "大圆角" },
  density: { compact: "紧凑", balanced: "标准", airy: "舒展" },
  layout: {
    even: "均分布局",
    leading: "首项突出",
    trailing: "尾项突出",
    stack: "纵向堆叠",
    split: "分栏",
    offset: "错落布局",
    original: "原始布局",
  },
};
const scopes = {
  colors: ["style", "tone"],
  layout: ["layout", "density"],
  all: Object.keys(traits),
};
export function layoutOf(role, n) {
  if (n == null) return "original";
  if (role === "卡片布局")
    return [
      "even",
      "leading",
      "trailing",
      "split",
      "trailing",
      "stack",
      "offset",
      "offset",
    ][n];
  if (role === "首屏")
    return [
      "leading",
      "trailing",
      "stack",
      "stack",
      "leading",
      "trailing",
      "even",
    ][n];
  if (role === "分栏")
    return n === 2 || n === 3 ? "stack" : n === 5 ? "leading" : "split";
  if (role === "标题区") return n < 3 ? "stack" : "split";
  return "original";
}
export const densityOf = (gap) =>
  gap <= 10 ? "compact" : gap < 21 ? "balanced" : "airy";
export const radiusOf = (r) => (r < 6 ? "square" : r < 16 ? "soft" : "round");
export function features({ vibe, pal, radius, density, layout }) {
  const paper = pal[1];
  const rgb =
    paper.length === 4
      ? [...paper.slice(1)].map((x) => x + x)
      : paper.slice(1).match(/../g);
  const [r, g, b] = rgb.map((c) => parseInt(c, 16));
  return {
    style: vibe,
    tone: r * 0.2126 + g * 0.7152 + b * 0.0722 < 128 ? "dark" : "light",
    radius: radiusOf(radius),
    density,
    layout,
  };
}
export function rate(previous, attrs, scope, delta) {
  const weights = { ...previous };
  for (const key of scopes[scope]) {
    const value = attrs[key];
    if (!Object.hasOwn(traits[key], value)) continue;
    const id = key + "." + value;
    const amount = Math.max(-10, Math.min(10, (weights[id] || 0) + delta));
    if (amount) weights[id] = amount;
    else delete weights[id];
  }
  return weights;
}
export function score(weights, attrs) {
  return Object.entries(attrs).reduce(
    (sum, [key, value]) => sum + (weights[key + "." + value] || 0),
    0,
  );
}
export function preferences() {
  let weights = {},
    history = [],
    enabled = false;
  return {
    get weights() {
      return weights;
    },
    get enabled() {
      return enabled && !!Object.keys(weights).length;
    },
    get canUndo() {
      return history.length > 0;
    },
    toggle(value) {
      enabled = value;
    },
    vote(attrs, scope, delta) {
      history.push(weights);
      if (history.length > 50) history.shift();
      weights = rate(weights, attrs, scope, delta);
    },
    undo() {
      if (history.length) weights = history.pop();
    },
    reset(next = {}) {
      weights = next;
      history = [];
      enabled = false;
    },
  };
}
export function distance(a, b) {
  return Object.keys(traits).reduce(
    (sum, key) => sum + (a[key] === b[key] ? 0 : key === "layout" ? 2 : 1),
    0,
  );
}

export function profile(name, weights) {
  if (
    typeof name !== "string" ||
    !name.trim() ||
    name.length > 40 ||
    /[\x00-\x1f]/.test(name) ||
    !weights ||
    typeof weights !== "object" ||
    !Object.keys(weights).length
  )
    throw Error("Invalid profile");
  const clean = {};
  for (const [key, value] of Object.entries(weights)) {
    const [type, attr] = key.split(".");
    if (
      key !== type + "." + attr ||
      !Object.hasOwn(traits, type) ||
      !Object.hasOwn(traits[type], attr) ||
      !Number.isInteger(value) ||
      value === 0 ||
      Math.abs(value) > 10
    )
      throw Error("Invalid weight");
    clean[key] = value;
  }
  return {
    kind: "rollui.preferences",
    version: 1,
    name: name.trim(),
    weights: clean,
  };
}
export function readProfile(text) {
  const data = JSON.parse(text);
  if (data?.kind !== "rollui.preferences" || data.version !== 1)
    throw Error("Invalid format");
  return profile(data.name, data.weights);
}
