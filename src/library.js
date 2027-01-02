import { t } from "./i18n.js";
import library from "./library.json";
import { materialId } from "./material-id.js";
import { restraintTier } from "./material-traits.js";
export const sourceId = (i) => materialId(library.entries[i]);
import { utilities } from "./utilities.js";
import { clean } from "./engine.js";
export const license = library.license;
const { entries, archive } = library;
let sources = [];
const ready = new Response(
  new Blob([Uint8Array.from(atob(archive), (c) => c.charCodeAt(0))])
    .stream()
    .pipeThrough(new DecompressionStream("gzip")),
)
  .json()
  .then((list) => {
    sources = list;
    indexUtilities();
    return sources;
  });
const pools = {};
const categories = new Map();
// Map compatible shells only. A full page is still available as a sample.
const categoryRoles = {
  Buttons: "按钮",
  Inputs: "输入框",
  Cards: "卡片",
  buttons: "按钮",
  "button-groups": "按钮",
  badges: "标签",
  inputs: "输入框",
  selects: "输入框",
  cards: "卡片",
  "blog-cards": "卡片",
  "product-cards": "卡片",
  stats: "卡片",
  alerts: "卡片",
  toasts: "卡片",
  testimonials: "卡片",
  "empty-states": "卡片",
  "code-blocks": "卡片",
  pricing: "卡片",
  tables: "表格",
};
const providers = { galaxy: "Galaxy", hyperui: "HyperUI", meraki: "Meraki UI" };
export const provider = (i) => providers[entries[i].type];
export const tailwind = (i) => i != null && entries[i].type !== "galaxy";
entries.forEach(({ category, type }, i) => {
  const key = type + " · " + category;
  if (!categories.has(key)) categories.set(key, []);
  categories.get(key).push(i);
  const role = type === "galaxy" && categoryRoles[category];
  if (role) (pools[role] ??= []).push(i);
});
export { ready };
export const choices = (role) => pools[role] || [];
export const sourceAt = (i) => sources[i];
const tiers = new Map();
export function materialTier(i) {
  if (i == null || !entries[i]) return "clean";
  if (tiers.has(i)) return tiers.get(i);
  const src = sources[i] || "";
  const ext = extracts.get(i);
  const role = ext?.role || categoryRoles[entries[i].category] || "";
  const tier = restraintTier(
    src,
    ext ? { classes: ext.sourceClass } : {},
    role,
  );
  tiers.set(i, tier);
  return tier;
}
export const cleanChoices = (role) =>
  choices(role).filter((i) => materialTier(i) === "clean");
export function restraintStats() {
  let cleanCount = 0,
    fxCount = 0;
  for (let i = 0; i < entries.length; i++) {
    if (materialTier(i) === "fx") fxCount++;
    else cleanCount++;
  }
  const byRole = Object.fromEntries(
    Object.keys(pools).map((role) => [
      role,
      {
        total: choices(role).length,
        clean: cleanChoices(role).length,
        fx: choices(role).length - cleanChoices(role).length,
      },
    ]),
  );
  return { total: entries.length, clean: cleanCount, fx: fxCount, byRole };
}
export const sourceName = (i) => {
  const file = entries[i].path.split("/").pop().replace(".html", "");
  return tailwind(i) ? entries[i].category + "/" + file : file;
};
export function assetFor(role, galaxyOnly = false, allowFx = true) {
  if (!sources.length) return null;
  const all = choices(role);
  const filtered = allowFx
    ? all
    : all.filter((i) => materialTier(i) === "clean");
  const ids = filtered.length ? filtered : all;
  const subset = galaxyOnly
    ? ids.filter((i) => !tailwind(i))
    : Math.random() < 0.3
      ? ids.filter(tailwind)
      : ids;
  const pool = subset.length ? subset : ids;
  return pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
}

// Full pages can supply a button, field or decorative surface. Index only the
// class list of a compatible element, never the raw markup, text or links.
const extracts = new Map();
function indexUtilities() {
  const tags = {
    按钮: /^(button|a)$/,
    输入框: /^(input|select|textarea)$/,
    标签: /^(span|small)$/,
    卡片: /^(article|div|section|aside|blockquote|a|pre)$/,
    表格: /^table$/,
  };
  const priority = { buttons: 0, badges: 0, cards: 0, inputs: 0, tables: 0 };
  const rank = (i) =>
    priority[entries[i].category] ??
    (categoryRoles[entries[i].category] ? 1 : 2);
  const ids = entries
    .map((_, i) => i)
    .filter(tailwind)
    .sort((a, b) => rank(a) - rank(b));
  for (const i of ids) {
    const source = sources[i];
    const body = source.split(/<body[^>]*>/i)[1] || "";
    const candidates = Array.from(
      body.matchAll(/<([a-z0-9]+)\b[^>]*?\sclass=["']([^"']+)["']/gi),
      ([, tag, cls]) => ({ tag, cls }),
    );
    let role = categoryRoles[entries[i].category];
    const styled = (c) => /rounded|shadow|bg-|border/.test(c.cls);
    let target;
    if (role) {
      const matches = candidates.filter((c) => tags[role].test(c.tag));
      target = matches.find(styled) || matches[0];
    } else {
      for (const kind of ["按钮", "输入框", "卡片", "标签"]) {
        target = candidates.find((c) => tags[kind].test(c.tag) && styled(c));
        if (target) {
          role = kind;
          break;
        }
      }
    }
    target ??=
      candidates.find(styled) ||
      candidates.find((c) => /text-|p[xy]?-[1-9]|ring-/.test(c.cls));
    if (!target) continue;
    role ??= /^(img|span|svg|small|label)$/.test(target.tag) ? "标签" : "卡片";
    let sourceClass = target.cls;
    if (role === "表格")
      sourceClass +=
        " " + (candidates.find((c) => c.tag === "thead")?.cls || "");
    extracts.set(i, {
      role,
      sourceClass,
      dark: /<html[^>]*class=["'][^"']*\bdark\b/i.test(source),
    });
    (pools[role] ??= []).push(i);
  }
}
const shells = new Map();
export function utilityShell(index) {
  if (shells.has(index)) return shells.get(index);
  if (!extracts.has(index)) return;
  const { role, sourceClass, dark } = extracts.get(index);
  const list = sourceClass.split(/\s+/);
  const classes = new Set(
    [
      ...list,
      ...(dark
        ? list.filter((x) => x.startsWith("dark:")).map((x) => x.slice(5))
        : []),
    ].filter(
      (token) =>
        /^(?:rounded|bg-|border|shadow|font-|text-|p[xytrbl]?-|tracking-)/.test(
          token,
        ) &&
        !/^(?:text-[4-9]xl|text-\[|p[xytrbl]?-(?:[2-9]\d|1[3-9]))/.test(token),
    ),
  );
  if (role === "输入框" || role === "表格" || !classes.size)
    classes.add("border");
  if (![...classes].some((c) => c.startsWith("bg-")))
    classes.add(dark ? "bg-gray-900" : "bg-white");
  const code = utilities(classes, true, true, new Map(), { shadow: true });
  const shell = { role, code, classes: [...classes].join(" "), dark };
  shells.set(index, shell);
  return shell;
}
const cache = new Map();
export function skin(index) {
  if (index == null) return {};
  if (cache.has(index)) return cache.get(index);
  const style = {};
  const sheet = new CSSStyleSheet();
  if (tailwind(index)) {
    const shell = utilityShell(index);
    if (!shell?.code) return {};
    sheet.replaceSync(shell.code);
    for (const rule of sheet.cssRules[0].cssRules) {
      if (!rule.selectorText?.startsWith(".")) continue;
      for (const prop of rule.style)
        if (
          /^(color|background-color|box-shadow|border-.*|font-weight|font-size|padding.*|letter-spacing)$/.test(
            prop,
          )
        )
          style[prop] = rule.style.getPropertyValue(prop);
    }
    cache.set(index, style);
    return style;
  }
  const source = sources[index] || "";
  const block = source.match(/<style[^>]*>([\s\S]*?)<\/style>/i)?.[1];
  if (block) {
    sheet.replaceSync(block);
    for (const rule of sheet.cssRules) {
      if (!rule.selectorText || rule.selectorText.includes(":")) continue;
      for (const prop of rule.style) {
        if (
          !/^(background(-color)?|border(-radius|-color|-width|-style)?|box-shadow|color|font-weight|letter-spacing|text-shadow)$/.test(
            prop,
          )
        )
          continue;
        const v = rule.style.getPropertyValue(prop);
        if (!/url|image|var\(|[<>\\]/i.test(v)) style[prop] = v;
      }
      if (Object.keys(style).length) break;
    }
  }
  cache.set(index, style);
  return style;
}
export function setupLibrary(open, frame, icon) {
  const root = document.createElement("div");
  root.id = "library";
  root.innerHTML =
    '<select aria-label="组件分类"></select><button id="sampleRoll">' +
    icon("dice") +
    '随机示例</button><button id="sampleOpen" hidden>打开编辑</button><div hidden id="examplePreview"><small></small></div>';
  document.querySelector("main").append(root);
  const select = root.querySelector("select"),
    button = root.querySelector("#sampleRoll"),
    edit = root.querySelector("#sampleOpen"),
    preview = root.querySelector("#examplePreview");
  select.add(new Option("全部组件", ""));
  for (const [key, ids] of categories)
    select.add(new Option(key + " (" + ids.length + ")", key));
  let current = -1;
  const f = frame();
  f.title = "组件预览";
  preview.append(f);
  const all = entries.map((_, i) => i);
  async function roll() {
    await ready;
    const pool = categories.get(select.value) || all;
    const next = pool[Math.floor(Math.random() * pool.length)];
    current =
      next === current ? pool[(pool.indexOf(next) + 1) % pool.length] : next;
    const e = entries[current];
    preview.hidden = false;
    preview.querySelector("small").textContent =
      e.type + " · " + e.path.split("/").pop();
    try {
      const html = clean(sources[current], tailwind(current)).html;
      f.srcdoc = html.replace(
        "</head>",
        "<style>body{min-height:85vh;display:grid;place-items:center}</style></head>",
      );
      edit.hidden = false;
    } catch {
      f.srcdoc = t("无法预览此示例");
      edit.hidden = true;
    }
    preview.scrollIntoView({ block: "nearest" });
  }
  button.onclick = select.onchange = roll;
  edit.onclick = () =>
    open(sources[current], entries[current].path.split("/").pop());
}
