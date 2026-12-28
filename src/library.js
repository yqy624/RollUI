import { t } from "./i18n.js";
import library from "./library.json";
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
  .then((list) => (sources = list));
const pools = {};
const categories = new Map();
entries.forEach(({ category, type }, i) => {
  const key = type + " · " + category;
  if (!categories.has(key)) categories.set(key, []);
  categories.get(key).push(i);
  if (type === "galaxy") (pools[category] ??= []).push(i);
});
const roles = { 按钮: "Buttons", 卡片: "Cards", 输入框: "Inputs" };
export { ready };
export const choices = (role) => pools[roles[role]] || [];
export const sourceAt = (i) => sources[i];
export const sourceName = (i) =>
  entries[i].path.split("/").pop().replace(".html", "");
export function assetFor(role) {
  const pool = pools[roles[role]];
  return pool && sources.length
    ? pool[Math.floor(Math.random() * pool.length)]
    : null;
}
const cache = new Map();
export function skin(index) {
  if (index == null) return {};
  if (cache.has(index)) return cache.get(index);
  const style = {};
  const sheet = new CSSStyleSheet();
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
      const html = clean(sources[current]).html;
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
