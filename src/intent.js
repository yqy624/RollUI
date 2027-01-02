// A goal is a set of bounded, declarative choices. Never store prompts, credentials,
// image bytes, selectors, model prose or user-supplied style declarations here.
export const roles = {
  nav: "工具栏",
  cards: "卡片",
  grid: "卡片布局",
  table: "表格",
  buttons: "按钮",
  fields: "输入框",
  heading: "标题",
  hero: "首屏",
  split: "分栏",
  copy: "正文",
  links: "链接",
  tags: "标签",
  actions: "操作区",
  title: "标题区",
};
export const areas = Object.keys(roles);
export const styles = [
  "minimal",
  "nature",
  "editorial",
  "glass",
  "retro",
  "dark",
  "brutal",
];
export const RADIUS_STEPS = [0, 4, 6, 8, 12, 16, 24];
export const ARCHETYPE_IDS = ["precision", "editorial", "swiss", "calm"];
export const VARIANCE_MODES = ["style", "split", "editorial"];

export function snapRadius(v) {
  if (typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > 24)
    return null;
  const r = Math.round(v);
  return RADIUS_STEPS.reduce(
    (best, cur) => (Math.abs(cur - r) < Math.abs(best - r) ? cur : best),
    RADIUS_STEPS[0],
  );
}

const groupKey = (key) =>
  typeof key === "string" && /^g[1-9]\d{0,3}$/.test(key);
export function inScope(key, g, i) {
  return key === "all" || key === "g" + (i + 1) || roles[key] === g.role;
}
export function normalize(input, groups) {
  if (
    !input ||
    typeof input !== "object" ||
    Array.isArray(input) ||
    input.kind !== "rollui.intent" ||
    input.version !== 1
  )
    throw Error("intent.json v1");
  const goal = {
      kind: "rollui.intent",
      version: 1,
      target: "all",
      preserve: [],
      avoid: [],
    },
    ignored = [];
  const region = (k) =>
    typeof k === "string" &&
    (areas.includes(k) || groupKey(k)) &&
    (!groups || groups.some((g, i) => inScope(k, g, i)));
  const enums = {
    layoutFrom: [..."ABCD"],
    colorsFrom: [..."ABCD"],
    density: ["compact", "balanced", "airy"],
    vibe: styles,
    rows: [1, 2, 3],
    shadow: ["none", "soft"],
    muted: [true],
    deslop: [true, false],
    archetype: ARCHETYPE_IDS,
    stripEmoji: [true, false],
    unboxCards: [true, false],
    variance: VARIANCE_MODES,
    allowFx: [true, false],
  };
  let blocked = false;
  for (const [key, v] of Object.entries(input)) {
    if (key === "kind" || key === "version") continue;
    if (key === "radius") {
      const snapped = snapRadius(v);
      if (snapped != null) goal.radius = snapped;
      else ignored.push("radius");
      continue;
    }
    if (key === "reference") {
      const pct = (n) => Number.isInteger(n) && n >= 0 && n <= 100;
      const refRad = snapRadius(v?.radius);
      if (
        !v ||
        !Array.isArray(v.palette) ||
        v.palette.length !== 5 ||
        !v.palette.every(
          (c) => typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c),
        ) ||
        ![v.light, v.colors, v.layout, v.components].every(pct) ||
        ![1, 2, 3, 4].includes(v.columns) ||
        refRad == null
      ) {
        ignored.push(key);
        continue;
      }
      const { palette, light, colors, layout, components, columns } = v;
      goal.reference = {
        palette,
        light,
        colors,
        layout,
        components,
        columns,
        radius: refRad,
      };
      if (["compact", "balanced", "airy"].includes(v.density))
        goal.reference.density = v.density;
      if (["flat", "layered"].includes(v.hierarchy))
        goal.reference.hierarchy = v.hierarchy;
    } else if (key === "target") {
      if (v === "all" || region(v)) goal.target = v;
      else {
        ignored.push("target");
        blocked = true;
      }
    } else if (key === "preserve" || key === "avoid") {
      if (!Array.isArray(v)) {
        ignored.push(key);
        continue;
      }
      for (const item of v) {
        if (
          key === "preserve"
            ? region(item)
            : ["colors", "layout", "components"].includes(item)
        ) {
          if (!goal[key].includes(item)) goal[key].push(item);
        } else
          ignored.push(
            key + " · " + (typeof item === "string" ? item.slice(0, 32) : "?"),
          );
      }
    } else if (Object.hasOwn(enums, key) && enums[key].includes(v))
      goal[key] = v;
    else ignored.push(key.slice(0, 36));
  }
  return { goal, ignored, blocked };
}
export function lockedBase(state, groups, goal) {
  const base = {
    ...state,
    values: state.values.slice(),
    locks: state.locks.slice(),
    pins: { ...state.pins },
    plan: null,
    intent: goal,
  };
  groups.forEach((g, i) => {
    if (
      !base.locks.includes(i) &&
      goal.preserve.some((key) => inScope(key, g, i))
    ) {
      base.locks.push(i);
      base.pins[i] = state.stage
        ? { pal: state.stage, vibe: state.vibe }
        : null;
    }
  });
  if (
    goal.vibe &&
    goal.target === "all" &&
    !base.paletteLocked &&
    !base.brand &&
    !goal.avoid.includes("colors")
  )
    base.vibe = goal.vibe;
  if (goal.deslop != null) base.deslop = goal.deslop;
  if (goal.archetype) {
    base.deslop = true;
    base.archetype = goal.archetype;
  }
  if (goal.stripEmoji != null) base.stripEmoji = goal.stripEmoji;
  if (goal.unboxCards != null) base.unboxCards = goal.unboxCards;
  if (goal.variance) {
    base.deslop = true;
    base.variance = goal.variance;
  }
  if (goal.allowFx != null) base.allowFx = goal.allowFx;
  if (goal.radius != null && (goal.deslop || goal.archetype))
    base.radius = goal.radius;
  if (goal.density && (goal.deslop || goal.archetype))
    base.density = goal.density;
  return base;
}
export function goalPool(goal, pool, groups, isLayout) {
  if (!goal) return pool;
  if (
    goal.reference &&
    !goal.rows &&
    !goal.density &&
    !goal.vibe &&
    !goal.shadow &&
    goal.radius == null &&
    !goal.muted &&
    !goal.deslop &&
    !goal.archetype
  )
    return [];
  return pool.filter(
    (i) =>
      inScope(goal.target, groups[i], i) &&
      !(goal.layoutFrom && isLayout(groups[i].role)) &&
      !goal.avoid.includes(isLayout(groups[i].role) ? "layout" : "components"),
  );
}
// Apply spacing to the designated subtree only. An existing lock always wins.
export function applyDetails(groups, state, css) {
  const goal = state.intent;
  const ref = goal?.reference;
  if (
    !goal ||
    !(
      ref?.layout ||
      ref?.components ||
      goal.radius != null ||
      goal.shadow ||
      goal.density ||
      goal.rows
    )
  )
    return;
  const protectedSet = new Set(state.locks.flatMap((i) => groups[i].nodes));
  const nodes = new Set();
  const grids = new Set(
    groups.filter((g) => g.role === "卡片布局").flatMap((g) => g.nodes),
  );
  const protectedParents = new Set();
  for (const el of protectedSet)
    for (let p = el.parentElement; p; p = p.parentElement)
      protectedParents.add(p);
  for (const [i, g] of groups.entries())
    if (inScope(goal.target, g, i)) for (const el of g.nodes) nodes.add(el);
  const gap = { compact: 8, balanced: 16, airy: 24 }[goal.density];
  function walk(el, selected) {
    if (protectedSet.has(el)) return;
    selected = selected || nodes.has(el);
    if (selected && !protectedParents.has(el)) {
      const rules = {};
      if (
        ref?.layout &&
        grids.has(el) &&
        !goal.avoid.includes("layout") &&
        !goal.layoutFrom
      ) {
        const width = el.clientWidth;
        const columns = Math.max(
          1,
          Math.min(ref.columns, el.children.length, Math.floor(width / 210)),
        );
        const previous = el.ownerDocument.defaultView
          .getComputedStyle(el)
          .gridTemplateColumns.split(" ").length;
        rules.display = "grid";
        rules["grid-template-columns"] =
          "repeat(" +
          Math.max(
            1,
            Math.round(previous + ((columns - previous) * ref.layout) / 100),
          ) +
          ",minmax(0,1fr))";
        const targetGap =
          { airy: 24, balanced: 16, compact: 8 }[ref.density] || 12;
        rules.gap =
          Math.round(18 + ((targetGap - 18) * ref.layout) / 100) + "px";
      }
      if (gap && el.matches("section,article,form,nav,header,div,ul,.card") && el.dataset.ruiLayout !== "hairline")
        rules.gap = gap + "px";
      if (gap && el.matches("article,.card,button,td,th,input,select"))
        rules["padding-block"] = Math.round(gap * 0.65) + "px";
      if (goal.rows && el.matches("td,th")) rules["padding-block"] = "4px";
      if (
        el.matches("article,.card,button,nav,input,select,table,aside,.panel")
      ) {
        if (ref?.components && !goal.avoid.includes("components")) {
          if (ref.hierarchy)
            rules["box-shadow"] =
              ref.hierarchy === "flat"
                ? "none"
                : "0 3px 12px rgba(0,0,0," + ref.components / 700 + ")";
          const old =
            parseFloat(
              el.ownerDocument.defaultView.getComputedStyle(el).borderRadius,
            ) || 0;
          rules["border-radius"] =
            Math.round(old + ((ref.radius - old) * ref.components) / 100) +
            "px";
        }
        if (goal.radius != null) rules["border-radius"] = goal.radius + "px";
        if (goal.shadow)
          rules["box-shadow"] =
            goal.shadow === "none" ? "none" : "0 2px 6px #0001";
      }
      if (Object.keys(rules).length) css(el, rules);
    }
    for (const child of el.children) walk(child, selected);
  }
  if (groups.length)
    walk(groups[0].nodes[0].ownerDocument.body, goal.target === "all");
}

export function parseText(text, target = "all") {
  const line = text.trim(),
    o = {};
  if (
    /导航.{0,6}(别动|不动|保留|锁定|不变)|(?:保留|锁定|不改).{0,4}导航|(?:keep|lock|preserve).{0,8}nav/i.test(
      line,
    )
  )
    o.preserve = ["nav"];
  const rows = line.match(
    /(?:多|增加).{0,3}?([一二两三123])行|([1-3]) (?:extra|more) (?:data )?rows?/i,
  );
  if (rows)
    o.rows =
      { 一: 1, 二: 2, 两: 2, 三: 3 }[rows[1]] || Number(rows[1] || rows[2]);
  else if (/(?:extra|more|another) (?:data )?row/i.test(line)) o.rows = 1;
  if (/克制|低饱和|restrained|understated/i.test(line))
    Object.assign(o, { muted: true, shadow: "soft", radius: 8 });
  if (/保留输入框|输入框.{0,4}(不动|不变)|keep (?:the )?fields/i.test(line))
    o.preserve = [...(o.preserve || []), "fields"];
  if (/紧凑|密一点|高密|compact|tighter/i.test(line)) o.density = "compact";
  if (/宽松|留白|舒展|airy|roomy/i.test(line)) o.density = "airy";
  if (/无阴影|去掉阴影|阴影去掉|no shadow/i.test(line)) o.shadow = "none";
  if (/极简|简约|minimal/i.test(line)) o.vibe = "minimal";
  if (/暗色|深色|dark/i.test(line)) o.vibe = "dark";

  // 2.4 Anti-AI-Slop natural language directives (ZH & EN)
  if (
    /去\s*ai\s*味|洗[掉净]\s*ai\s*味|反\s*ai\s*味|去掉?(?:蓝紫|紫粉|霓虹)?渐变|移除(?:蓝紫|紫粉|霓虹)?渐变|\b(?:de-?slop|anti-?slop|remove (?:purple |neon |blue-purple )?gradients?|no (?:purple |neon )?gradients?)\b/i.test(
      line,
    )
  ) {
    o.deslop = true;
  }
  if (
    /去掉?\s*emoji|净除\s*emoji|移除\s*emoji|不要\s*emoji|\b(?:strip|remove|no)\s*emojis?\b/i.test(
      line,
    )
  ) {
    o.deslop = true;
    o.stripEmoji = true;
  }
  if (
    /拆掉?卡片套娃|去掉?卡片套娃|去套娃|去掉?毛玻璃|移除毛玻璃|\b(?:unbox(?:\s+cards?)?|no\s+card(?:-in-card)?\s+soup|remove\s+(?:backdrop[- ])?blur|no\s+glassmorphism)\b/i.test(
      line,
    )
  ) {
    o.deslop = true;
    o.unboxCards = true;
  }
  if (/精密工业|工业风|工业微圆角|\bprecision(?:\s+saas)?\b|\blinear\s*风/i.test(line)) {
    o.deslop = true;
    o.archetype = "precision";
  } else if (/纸感人文|人文风|\beditorial\s+craft\b/i.test(line)) {
    o.deslop = true;
    o.archetype = "editorial";
  } else if (/瑞士网格|瑞士线框|\bswiss\s+(?:grid|wire)/i.test(line)) {
    o.deslop = true;
    o.archetype = "swiss";
  } else if (/温润生产力|温润(?:风|现代)|\bcalm\s+workspace\b/i.test(line)) {
    o.deslop = true;
    o.archetype = "calm";
  }
  if (/仅洗质感|\bstyle[- ]only\b/i.test(line)) {
    o.deslop = true;
    o.variance = "style";
  } else if (/主次分栏|\basymmetric\s+split\b/i.test(line)) {
    o.deslop = true;
    o.variance = "split";
  } else if (/杂志重排|\beditorial\s+bento\b/i.test(line)) {
    o.deslop = true;
    o.variance = "editorial";
  }
  if (/允许(?:创意)?特效|开启\s*fx|\ballow\s*fx\b/i.test(line)) o.allowFx = true;
  else if (/禁止特效|关闭\s*fx|\bno\s*fx\b/i.test(line)) o.allowFx = false;

  const radius =
    line.match(
      /(?:圆角|radius)\s*(?:改为|设为|改成|:|=)?\s*(\d{1,2})\s*(?:px)?(?!\d)/i,
    ) ||
    line.match(
      /(?<!\d)(\d{1,2})\s*px\s*(?:的)?(?:工业|瑞士|温润|微)?(?:圆角|直角|线框|radius)/i,
    );
  if (radius) {
    const snapped = snapRadius(+radius[1]);
    if (snapped != null) o.radius = snapped;
  } else if (/直角|零圆角|\b0\s*px\b/i.test(line) && o.deslop) {
    o.radius = 0;
  }

  for (const [k, re] of [
    [
      "layoutFrom",
      /([A-D])\s*(?:的)?(?:布局|排版|layout)|layout (?:from |of )?([A-D])\b/i,
    ],
    [
      "colorsFrom",
      /([A-D])\s*(?:的)?(?:颜色|色彩|配色|palette|colors?)|(?:palette|colors?) (?:from |of )?([A-D])\b/i,
    ],
  ]) {
    const m = line.match(re);
    if (m) o[k] = (m[1] || m[2]).toUpperCase();
  }
  if (/(?:只(?!洗)|only(?!\s+style)|这组)/i.test(line)) {
    if (target !== "all") o.target = target;
    else
      for (const [k, re] of [
        ["cards", /(?<!子|套娃)卡片|cards?/i],
        ["table", /表格|table/i],
        ["buttons", /按钮|button/i],
        ["fields", /输入框|field/i],
        ["nav", /导航|nav/i],
      ]) {
        if (re.test(line)) {
          o.target = k;
          break;
        }
      }
    // Keep unrelated layout and colors. Explore finishes only inside the
    // requested scope, with explicit radius/shadow applied last.
    if (
      o.target &&
      !o.deslop &&
      (o.density || o.rows || o.radius != null || o.shadow)
    )
      o.avoid = ["layout", "colors"];
  }
  return Object.keys(o).length ? o : null;
}
