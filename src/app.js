import {
  createElement,
  Monitor,
  Tablet,
  Smartphone,
  Grid2X2,
  SlidersHorizontal,
  Heart,
} from "lucide";
import { designTokens } from "./recipe.js";
import { fonts } from "./theme.js";
import { vibes, vibeOf } from "./engine.js";
import { exportPage } from "./delivery.js";
import { t, english, initLanguage } from "./i18n.js";
import { ready } from "./library.js";
import { brandPalette } from "./theme.js";
import { convert, detect, snippets } from "./code-import.js";
import { clean, scan, palette } from "./engine.js";
import {
  mount as paint,
  degraded,
  unchanged,
  layoutRole,
  createPlan,
  canUse,
  resetDraw,
  notices,
} from "./templates.js";
import { examples } from "./examples.js";
import { studio } from "./studio.js";

import { picker } from "./picker.js";
import { choices } from "./library.js";
import { setupLibrary } from "./library.js";
const $ = (id) => document.getElementById(id);
const paths = {
  code: "m8 6-6 6 6 6m8-12 6 6-6 6M14 3l-4 18",
  close: "M6 6l12 12M18 6 6 18",
  unlock: "M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0 M12 14v3",
  shield: "M12 2 4 5v6q0 7 8 11 8-4 8-11V5z M8 12l3 3 5-6",
  help: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 5 2l-2 2v1 M12 17h.01",
  download: "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
  upload: "M12 16V3m-5 5 5-5 5 5 M4 15v5h16v-5",
  folder: "M2 19V5h7l3 3h10v11z",
  down: "M6 9l6 6 6-6",
  undo: "M8 4 3 9l5 5M3 9h11a6 6 0 0 1 0 12h-3",
  split: "M3 4h18v16H3zM12 2v20",
  lock: "M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3 M12 14v3",
  dice: "M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2 M7 7h.4M17 17h.4M12 12h.4M7 17h.4M17 7h.4",
  arrow: "M5 19 19 5 M6 5h13v13",
};
const icon = (k) =>
  `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${k === "dice" ? 2.3 : 1.8}" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[k]}"/></svg>`;
document
  .querySelectorAll("[data-i]")
  .forEach((i) => (i.innerHTML = icon(i.dataset.i)));
let timer;
function message(s) {
  $("toast").textContent = t(s);
  $("toast").hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => ($("toast").hidden = true), 3200);
}
const modal = document.querySelector("dialog");
function ask(title, content, ok, action) {
  document.querySelector("h2").textContent = t(title);
  $("content").textContent = t(content);
  $("ok").textContent = t(ok || "知道了");
  $("cancel").hidden = !action;
  $("ok").onclick = () => {
    modal.close();
    action?.();
  };
  $("cancel").onclick = () => modal.close();
  modal.showModal();
}
$("help").onclick = () =>
  ask(
    "如何使用 RollUI",
    english()
      ? "1. Drop or paste HTML, JSX, TSX or Vue, or open a sample. All processing stays local.\n\n2. Choose a style or brand color. Lock the palette to keep it across rolls. Press Space to roll. Drag Amount to redraw a share of unlocked groups. Zero restores the start of this round.\n\n3. Click a group to lock it. Use the component picker for individual items.\n\n4. Export a static copy without scripts or external files. Save a project to keep your history."
      : "1. 拖入或粘贴 HTML、JSX、TSX、Vue，或打开示例。文件只在本地处理。\n\n2. 选择流派或品牌主色，锁定配色后抽卡保留色板。混合随机会同时切换组件和布局，也可单独选择。每次点击「换一批」或按空格，都在当前页面上继续修改。比例按当前模式下可改动的组计算。拖回 0% 可恢复本轮起点。\n\n3. 点一下组件锁定同组外观，再点解锁。锁住卡片也会保护内部组件。点底栏「已锁定」可切换到单个元素模式。\n\n4. 导出静态 HTML 副本。脚本、表单提交、外部样式和外部图片不随文件载入。适合自带样式的静态页面。",
  );
function frame() {
  const f = document.createElement("iframe");
  f.setAttribute("sandbox", "allow-same-origin");
  f.referrerPolicy = "no-referrer";
  return f;
}
for (const [name, html] of examples) {
  const b = document.createElement("button");
  b.innerHTML =
    '<span class="thumb"></span><span class="caption">' +
    name +
    "<i>" +
    icon("arrow") +
    "</i></span>";
  const f = frame();
  f.tabIndex = -1;
  f.setAttribute("aria-hidden", "true");
  f.srcdoc = html;
  b.firstChild.append(f);
  new ResizeObserver(([e]) => {
    f.style.transform = "scale(" + e.contentRect.width / 1120 + ")";
  }).observe(b.firstChild);
  b.onclick = () => openPage(html, name + ".html");
  $("samples").append(b);
}
let warnings = [],
  sample = -1;
let grouped = [],
  groups = [],
  doc,
  file,
  state,
  history = [],
  compare = false,
  hover = -1,
  layer,
  currentFrame,
  revision = 0;
const active = () => document.body.classList.contains("edit");
function leave(fn) {
  if (
    active() &&
    (state?.font != null ||
      state?.radius != null ||
      state?.density ||
      state?.stage ||
      state?.values.some(Boolean) ||
      state?.locks.length)
  )
    ask("离开当前页面？", "尚未导出的搭配将会丢失。", "继续", fn);
  else fn();
}
$("home").onclick = () =>
  leave(() => {
    revision++;
    folder = null;
    singleView();
    archive.hide();
    tools.clear();
    $("toast").hidden = true;
    document.body.classList.remove("edit");
    $("viewport").replaceChildren();
    doc = null;
    groups = [];
    grouped = [];
    state = null;
    currentFrame = null;
    history = [];
  });
import { readFolder, pages, assemble } from "./folder.js";
let folder;
const menu = $("projectMenu");
$("drop").onclick = () => $("picker").click();
$("chooseFolder").onclick = (e) => {
  e.stopPropagation();
  $("folderPicker").click();
};
$("folderPicker").onchange = (e) => {
  const files = Array.from(e.target.files);
  e.target.value = "";
  if (files.length) loadFolder(files);
};
async function loadFolder(files, entries) {
  try {
    startFolder(await readFolder(files, entries));
  } catch {
    message("未找到可预览的页面");
  }
}
function startFolder(files) {
  const paths = pages(files);
  if (!paths.length) return message("未找到可预览的页面");
  switchPage({ files: new Map(files), paths }, paths[0]);
}
function switchPage(group, path) {
  leave(() => openPage(group.files.get(path), path, null, null, null, group));
}
$("change").onclick = () => {
  if (!folder) return $("picker").click();
  if (menu.matches(":popover-open")) return menu.hidePopover();
  const list = document.createElement("section");
  menu.replaceChildren(list);
  function button(parent, text, click) {
    const b = document.createElement("button");
    b.textContent = text;
    b.onclick = () => {
      menu.hidePopover();
      click();
    };
    parent.append(b);
    return b;
  }
  for (const path of folder.paths) {
    const b = button(list, path, () => switchPage(folder, path));
    if (path === file) b.setAttribute("aria-current", "page");
  }
  button(menu, t("更换文件…"), () => $("picker").click());
  button(menu, t("更换文件夹…"), () => $("folderPicker").click());
  const rect = $("change").getBoundingClientRect();
  menu.style.top = rect.bottom + "px";
  menu.showPopover();
  menu.style.left =
    Math.max(4, Math.min(rect.left, innerWidth - menu.offsetWidth - 6)) + "px";
  menu.querySelector("[aria-current]")?.focus();
};
const paste = $("pasteDialog");
const sourceCode = $("sourceCode");
const fileError = "请选择不超过 5 MB 的非空 HTML、JSX、TSX 或 Vue 文件";
$("paste").onclick = $("pasteEdit").onclick = (e) => {
  e.stopPropagation();
  $("pasteStatus").textContent = t("仅提取静态模板，不执行脚本。最大 5 MB。");
  paste.showModal();
  sourceCode.focus();
};
$("codeExample").onchange = (e) => {
  if (e.target.value) sourceCode.value = snippets[e.target.value];
  e.target.value = "";
  sourceCode.focus();
};
$("clipboard").onclick = async () => {
  try {
    sourceCode.value = await navigator.clipboard.readText();
  } catch {
    $("pasteStatus").textContent = t("请按 Ctrl / Cmd + V 粘贴");
  }
  sourceCode.focus();
};
$("cancelPaste").onclick = $("closePaste").onclick = () => paste.close();
$("importCode").onclick = () => {
  const raw = sourceCode.value;
  if (!raw.trim() || new Blob([raw]).size > 5242880) {
    $("pasteStatus").textContent = t(fileError);
    return;
  }
  const name = "RollUI." + detect(raw);
  let result;
  try {
    result = prepare(raw, name);
  } catch (e) {
    $("pasteStatus").textContent = t(e.message);
    return;
  }
  paste.close();
  leave(() => openPage(raw, name, null, null, result));
};
function importFile(f) {
  if (!f) return;
  if (/\.rollui$/i.test(f.name)) return archive.load(f);
  if (!/\.(html?|[jt]sx|vue)$/i.test(f.name) || f.size > 5242880 || !f.size)
    return message(fileError);
  leave(async () => {
    try {
      const text = new TextDecoder("utf-8", { fatal: true }).decode(
        await f.arrayBuffer(),
      );
      openPage(text, f.name);
    } catch {
      message("请使用 UTF-8 编码的文件");
    }
  });
}
$("picker").onchange = (e) => {
  importFile(e.target.files[0]);
  e.target.value = "";
};
window.ondragover = (e) => {
  e.preventDefault();
  if (!document.querySelector("dialog[open]")) $("drag").hidden = false;
};
window.ondragleave = (e) => {
  if (!e.relatedTarget) $("drag").hidden = true;
};
window.ondrop = (e) => {
  e.preventDefault();
  $("drag").hidden = true;
  if (document.querySelector("dialog[open]")) return;
  const { items, files } = e.dataTransfer;
  const entries = Array.from(items || [], (i) => i.webkitGetAsEntry?.()).filter(
    Boolean,
  );
  if (entries.some((e) => e.isDirectory) || files.length > 1)
    loadFolder([...files], entries);
  else importFile(files[0]);
};
setupLibrary(openPage, frame, icon);
function prepare(raw, name, group) {
  const resources = group && assemble(group.files, name);
  const { html, warning } = resources || convert(raw, name);
  const result = clean(html, !!warning, resources);
  if (warning) result.warnings.unshift(warning);
  return result;
}
function openPage(raw, name, project, linkCode, result, group) {
  tools.clear();
  try {
    result ??= prepare(raw, name, group);
    folder = group;
  } catch (e) {
    return message(e.message);
  }
  singleView();
  setDevice(0);
  const id = ++revision,
    f = frame();
  archive.hide();
  f.title = t("页面预览，单击组件锁定");
  sample = examples.findIndex((e) => e[1] === raw);
  warnings = result.warnings;
  file = name;
  $("name").textContent = name;
  $("warning").textContent = result.warnings.length
    ? t("静态预览") + " · " + warnings.map(t).join(" · ")
    : "";
  $("list").hidden = true;
  document.body.classList.add("edit");
  compare = false;
  hover = -1;
  history = [];
  state = null;
  $("mode").value = "mix";
  doc = null;
  f.onload = () => {
    if (id !== revision) return;
    doc = f.contentDocument;
    currentFrame = f;
    resetDraw();
    moving = picking = false;
    grouped = scan(doc);
    groups = grouped;
    state = {
      single: false,
      vibe: "all",
      pins: {},
      values: groups.map(() => null),
      locks: [],
      pct: 80,
      mode: "mix",
      plan: null,
    };
    layer = document.createElement("div");
    layer.style.cssText =
      "position:absolute;inset:0;pointer-events:none;overflow:hidden;border-radius:14px";
    $("viewport").append(layer);
    const indexes = new Map(),
      singles = new Map();
    let item = 0;
    groups.forEach((g, i) =>
      g.nodes.forEach((n) => {
        indexes.set(n, i);
        singles.set(n, item++);
      }),
    );
    function target(e) {
      return (
        e
          .composedPath()
          .map((n) => (state.single ? singles : indexes).get(n))
          .find((i) => i !== undefined) ?? -1
      );
    }
    const localTarget = (e) =>
      e
        .composedPath()
        .flatMap((n) => [n, n.shadowRoot ? n.firstElementChild : null])
        .find((n) => singles.has(n));
    doc.addEventListener("pointermove", (e) => {
      if (!compare && e.pointerType !== "touch") tools.point(localTarget(e));
      const i = target(e);
      if (i !== hover) {
        hover = i;
        outline();
      }
    });
    f.onmouseleave = () => {
      hover = -1;
      outline();
    };
    doc.addEventListener(
      "click",
      (e) => {
        e.preventDefault();
        $("list").hidden = true;
        const n = localTarget(e);
        if (n && e.pointerType === "touch" && !compare) {
          tools.point(n, true);
          return;
        }
        const i = n ? (state.single ? singles : indexes).get(n) : target(e);
        if (i >= 0 && !compare) toggle(i);
      },
      true,
    );
    doc.addEventListener("beforeinput", (e) => e.preventDefault());
    doc.addEventListener("submit", (e) => e.preventDefault());
    doc.addEventListener("keydown", keys);
    doc.addEventListener("scroll", schedule, true);
    let resizeFrame;
    doc.defaultView.addEventListener("resize", () => {
      cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(() => {
        if (currentFrame !== f || !state) return;
        if (!compare) paint(groups, state.values, state.stage, state);
        schedule();
      });
    });
    update();
    if (groups.length === 1 && groups[0].nodes.length > 1) {
      groups = splitGroups();
      state.single = true;
      state.values = groups.map(() => null);
      update();
    }
    archive.start(raw, name, result.html, project);
    if (linkCode)
      ready.then(() => {
        if (id === revision) archive.preview(linkCode);
      });
    if (!groups.length)
      ask(
        "未识别到可换装的组件",
        "请尝试带有标题、按钮、卡片等内容的静态 HTML。依赖脚本生成内容的页面请先另存为静态页面。",
        "选择其他文件",
        () => $("picker").click(),
      );
  };
  f.srcdoc = result.html;
  $("viewport").replaceChildren(f);
}
let raf;
function schedule() {
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(outline);
}
function outline() {
  if (!state) return;
  tools.position();
  layer.replaceChildren();
  if (compare) return;
  const height = currentFrame.clientHeight,
    width = currentFrame.clientWidth;
  for (const i of new Set([...state.locks, hover])) {
    if (i < 0) continue;
    let labeled = false;
    for (const node of groups[i].nodes) {
      const r = (
        node.closest("[data-roll-source]") || node
      ).getBoundingClientRect();
      if (r.bottom < 0 || r.top > height || r.right < 0 || r.left > width)
        continue;
      const locked = state.locks.includes(i),
        c = locked ? "#166859" : "#f35525";
      const box = document.createElement("div");
      box.style.cssText = `position:absolute;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;outline:2px solid ${c};border-radius:5px;background:${c}0e`;
      layer.append(box);
      if (
        !labeled &&
        (!locked || hover === i) &&
        !choices(groups[i].role).length
      ) {
        const label = document.createElement("span");
        label.style.cssText = `position:absolute;left:${Math.max(2, Math.min(width - 142, r.left))}px;top:${Math.max(1, r.top > 26 ? r.top - 24 : r.top)}px;background:${c};color:white;border-radius:5px;font-size:12px;padding:3px 7px`;
        label.textContent =
          t(locked ? "已锁定" : "点击锁定") +
          " · " +
          t(groups[i].role) +
          " × " +
          groups[i].nodes.length;
        layer.append(label);
        labeled = true;
      }
    }
  }
}
function eligible(local = false) {
  const protectedNodes = new Set();
  for (const i of state.locks)
    for (const n of groups[i].nodes) {
      protectedNodes.add(n);
      for (const child of n.querySelectorAll("*")) protectedNodes.add(child);
      for (let p = n.parentElement; p; p = p.parentElement)
        protectedNodes.add(p);
    }
  return groups
    .map((_, i) => i)
    .filter((i) => local || canUse(state.mode, groups[i].role))
    .filter((i) => groups[i].nodes.every((n) => !protectedNodes.has(n)));
}
function splitGroups() {
  return grouped.flatMap((g) =>
    g.nodes.map((node, j) => ({
      role: g.role,
      dark: g.dark,
      nodes: [node],
      original: [g.original[j]],
    })),
  );
}
function switchMode() {
  const single = !state.single;
  const offsets = [];
  let count = 0;
  for (const g of grouped) {
    offsets.push(count);
    count += g.nodes.length;
  }
  function change() {
    save();
    const indices = single
      ? grouped.flatMap((g, i) => g.nodes.map(() => i))
      : offsets;
    const locks = indices.flatMap((i, k) =>
      state.locks.includes(i) ? [k] : [],
    );
    state = {
      ...state,
      single,
      pins: Object.fromEntries(locks.map((i) => [i, state.pins[indices[i]]])),
      values: indices.map((i) => state.values[i]),
      pct: state.pct,
      plan: null,
      locks,
    };
    groups = single ? splitGroups() : grouped;
    hover = -1;
    update();
    $("list").hidden = true;
    message(single ? "已切换为单个元素，可逐个锁定" : "已恢复同类分组");
  }
  if (!single)
    ask(
      "合并同类元素？",
      "每组将采用第一个元素的外观和锁定状态，可随时撤销。",
      "合并",
      change,
    );
  else change();
}
function amount(n) {
  return state.pct && n ? Math.max(1, Math.round((n * state.pct) / 100)) : 0;
}
function save() {
  history.push(structuredClone(state));
  if (history.length > 30) history.shift();
}
const archive = studio({
  frame,
  message,
  sample: () => sample,
  examples,
  doc: () => doc,
  state: () => state,
  groups: () => groups,
  list: (single) => (single ? splitGroups() : grouped),
  allowed: () => eligible(true),
  close: () => {
    tools.clear();
    if (compare) {
      update(false);
      $("toast").hidden = true;
    }
  },
  load: (p) => leave(() => openPage(p.raw, p.name, p)),
  restore(next, record = true, initial = false) {
    singleView();
    if (!initial) save();
    state = next;
    groups = state.single ? splitGroups() : grouped;
    hover = -1;
    tools.clear();
    update(record);
  },
});
const tools = picker({
  items: () => groups.flatMap((g) => (choices(g.role).length ? g.nodes : [])),
  info(node) {
    if (!state || compare || !active()) return;
    const i = groups.findIndex((g) => g.nodes.includes(node));
    if (i < 0 || !choices(groups[i].role).length) return;
    const v = state.values[i];
    return {
      role: groups[i].role,
      locked: state.locks.includes(i),
      blocked: !eligible(true).includes(i),
      source: v?.local ? v.source : null,
      frame: currentFrame,
    };
  },
  change(node, source) {
    save();
    if (!state.single) {
      const indices = groups.flatMap((g, i) => g.nodes.map(() => i));
      state.values = indices.map((i) => state.values[i]);
      state.locks = indices.flatMap((i, k) =>
        state.locks.includes(i) ? [k] : [],
      );
      state.pins = Object.fromEntries(
        state.locks.map((i) => [i, state.pins[indices[i]]]),
      );
      groups = splitGroups();
      state.single = true;
    }
    const i = groups.findIndex((g) => g.nodes.includes(node));
    if (source === undefined) flipLock(i);
    else state.values[i] = source == null ? null : { local: true, source };
    hover = -1;
    state.plan = null;
    update();
  },
  message,
});
function flipLock(i) {
  if (state.locks.includes(i)) {
    state.locks = state.locks.filter((n) => n !== i);
    delete state.pins[i];
  } else {
    state.locks.push(i);
    state.pins[i] = state.stage
      ? { pal: state.stage, vibe: state.vibe || "all" }
      : null;
  }
}
function toggle(i) {
  save();
  state.plan = null;
  flipLock(i);
  update();
}
function showPalette() {
  $("vibe").value = state.vibe || "all";
  $("brand").value = state.brand || state.stage?.[2] || "#f45326";
  $("clearBrand").hidden = !state.brand;
  const lock = $("lockPalette");
  lock.setAttribute("aria-pressed", !!state.paletteLocked);
  lock.title = t(state.paletteLocked ? "解锁配色" : "锁定配色");
  lock.setAttribute("aria-label", lock.title);
  lock.firstElementChild.innerHTML = icon(
    state.paletteLocked ? "lock" : "unlock",
  );
  $("swatches").replaceChildren(
    ...(state.stage || []).map((c) => {
      const chip = document.createElement("b");
      chip.style.background = c;
      return chip;
    }),
  );
}
function recolor() {
  state.vibe ??= "all";
  state.stage = state.brand
    ? brandPalette(state.brand, state.vibe)
    : palette(state.vibe, state.stage);
  state.plan = null;
  update();
}
$("vibe").onchange = (e) => {
  if (!state) return;
  save();
  state.vibe = e.target.value;
  recolor();
  e.target.blur();
};
$("lockPalette").onclick = (e) => {
  if (!state) return;
  save();
  state.paletteLocked = !state.paletteLocked;
  state.plan = null;
  update();
  if (e.detail) e.currentTarget.blur();
};
let picking = false;
$("brand").oninput = (e) => {
  if (!state) return;
  if (!picking) save();
  picking = true;
  state.brand = e.target.value;
  recolor();
};
$("brand").onchange = (e) => {
  if (state && e.target.value !== state.brand) $("brand").oninput(e);
  picking = false;
  archive.record();
};
$("clearBrand").onclick = () => {
  if (!state) return;
  save();
  state.brand = undefined;
  recolor();
};
function plan(slider = false) {
  state.vibe ??= "all";
  const old = slider && state.plan ? state.plan.base : state.values;
  state.plan = {
    stage: slider && state.plan ? state.plan.stage : state.stage,
    base: old.slice(),
    items: createPlan(groups, eligible(), state),
  };
}
$("mode").onchange = (e) => {
  if (!state) return;
  save();
  state.mode = e.target.value;
  state.plan = null;
  update();
  if (!eligible().length) message("当前模式没有可重组的区域，请换个模式或解锁");
};
function applyPlan(next) {
  const { base, items } = next.plan;
  next.values = base.slice();
  next.stage = next.plan.stage;
  if (
    !next.paletteLocked &&
    !next.brand &&
    amount(items.length) &&
    ["mix", "visual"].includes(next.mode)
  )
    next.stage = items[0][1].pal;
  for (const [i, style] of items.slice(0, amount(items.length)))
    next.values[i] = style;
}
function render() {
  applyPlan(state);
  update();
}
function update(record = true) {
  compare = false;
  $("compare").classList.remove("active");
  $("compare").setAttribute("aria-pressed", "false");
  paint(groups, state.values, state.stage, state);
  const n = eligible().length,
    k = amount(n);
  $("pct").textContent = state.pct + "%";
  $("range").value = state.pct;
  $("mode").value = state.mode;
  showPalette();
  $("nlock").textContent = t("已锁定") + " " + state.locks.length;
  $("stats").textContent = english()
    ? groups.length +
      (state.single ? " items" : " groups") +
      " · " +
      (n
        ? (state.plan ? "Changed " : "Next roll ") +
          k +
          " / " +
          n +
          " · Click to lock"
        : t("没有可改动的组"))
    : groups.length +
      (state.single ? " 个元素" : " 组组件") +
      "　·　" +
      (n
        ? (state.plan ? "本轮已改 " : "下轮将改 ") +
          k +
          " / " +
          n +
          (state.single ? " 个" : " 组") +
          "　·　点击组件锁定"
        : "没有可改动的组");
  if (state.plan) {
    let layouts = 0,
      skins = 0;
    for (const [i, v] of state.plan.items.slice(0, k)) {
      const g = groups[i];
      for (const el of g.nodes) {
        if (unchanged.has(el)) continue;
        if (layoutRole(g.role) && v.mode !== "visual" && !degraded.has(el))
          layouts++;
        else skins++;
      }
    }
    $("stats").textContent = english()
      ? groups.length +
        (state.single ? " items" : " groups") +
        " · Layout changes " +
        layouts +
        " · Restyled " +
        skins
      : groups.length +
        (state.single ? " 个元素" : " 组组件") +
        " · " +
        layouts +
        " 处布局换位 + " +
        skins +
        " 处组件换肤";
  }
  $("undo").disabled = !history.length;
  $("roll").disabled = !k;
  $("range").disabled = !n;
  $("export").disabled = !groups.length;
  schedule();
  if (!$("list").hidden) showLocks();
  if (!$("quad").hidden) drawQuad();
  if (record && !moving && !picking && state) archive.record();
}
function roll() {
  if (!state || $("roll").disabled) return;
  if (!$("quad").hidden) return drawQuad();
  hover = -1;
  save();
  plan();
  render();
}
$("roll").onclick = roll;
let moving = false;
$("range").oninput = (e) => {
  if (!state) return;
  if (!moving) save();
  moving = true;
  state.pct = +e.target.value;
  if (!$("quad").hidden) {
    state.plan = null;
    update(false);
    return;
  }
  if (state.pct) plan(true);
  else if (!state.plan)
    state.plan = { stage: state.stage, base: state.values.slice(), items: [] };
  render();
};
$("range").onchange = () => {
  moving = false;
  archive.record();
};
$("undo").onclick = () => {
  if (history.length) {
    state = history.pop();
    groups = state.single ? splitGroups() : grouped;
    hover = -1;
    update();
    tools.sync();
  }
};
$("compare").onclick = () => {
  archive.stopCompare();
  if (!state) return;
  compare = !compare;
  $("compare").classList.toggle("active", compare);
  $("compare").setAttribute("aria-pressed", compare);
  paint(
    groups,
    compare ? [] : state.values,
    compare ? null : state.stage,
    compare ? undefined : state,
  );
  outline();
  if (compare) message("正在查看原稿 · 再点一次返回");
  else $("toast").hidden = true;
};
function showLocks() {
  const mode = document.createElement("button");
  mode.textContent = t(
    state.single ? "单个元素 · 改为同类分组" : "同类分组 · 改为单个元素",
  );
  mode.style.color = "#dc481b";
  mode.onclick = switchMode;
  $("list").replaceChildren(mode);
  for (let i = 0; i < groups.length; i++) {
    const b = document.createElement("button"),
      g = groups[i];
    const locked = state.locks.includes(i);
    b.textContent =
      t(g.role) +
      " " +
      (i + 1) +
      " × " +
      g.nodes.length +
      " · " +
      t(locked ? "解锁" : "锁定");
    b.style.color = locked ? "#167361" : "";
    b.onmouseenter = () => {
      hover = i;
      outline();
    };
    b.onmouseleave = () => {
      hover = -1;
      outline();
    };
    b.onclick = () => {
      hover = -1;
      toggle(i);
    };
    $("list").append(b);
  }
}
$("locks").onclick = () => {
  $("list").hidden = !$("list").hidden;
  showLocks();
};
document.addEventListener("click", (e) => {
  if (!e.target.closest("#locks,#list")) $("list").hidden = true;
});
function keys(e) {
  if ($("shareDialog").open || paste.open) return;
  if (e.key === "Escape") archive.stopCompare();
  if (e.key === "Escape") tools.clear();
  if (
    e.target.matches?.("#localPanel input,#localPanel button,#localBar button")
  )
    return;
  if (!state || modal.open || e.repeat) return;
  if (e.code === "Space" && !e.altKey && !e.metaKey && !e.ctrlKey) {
    if (
      e.target.ownerDocument === document &&
      e.target.matches("button:focus-visible") &&
      e.target.id !== "roll"
    )
      return;
    e.preventDefault();
    roll();
  }
  if (e.key === "z" && (e.ctrlKey || e.metaKey)) {
    e.preventDefault();
    $("undo").click();
  }
  if (e.key === "Escape") $("list").hidden = true;
}
document.addEventListener("keydown", keys);

const board = $("quad");
const devices = [
  ["桌面", Monitor, 0],
  ["平板", Tablet, 768],
  ["手机", Smartphone, 390],
];
function setDevice(index) {
  $("viewport").style.width = index ? devices[index][2] + "px" : "100%";
  [...$("devices").children].forEach((b, i) =>
    b.setAttribute("aria-pressed", index === i),
  );
}
function labels() {
  devices.forEach(([label, image, width], i) => {
    const b = $("devices").children[i] || document.createElement("button");
    b.title = t(label) + " " + (width ? width + "px" : "100%");
    b.setAttribute("aria-label", b.title);
    b.replaceChildren(createElement(image), width || "100%");
    b.onclick = () => setDevice(i);
    if (!b.parentNode) $("devices").append(b);
  });
  $("quadToggle").replaceChildren(
    createElement(Grid2X2),
    t(board.hidden ? "四宫格" : "单页"),
  );
  $("quadToggle").setAttribute("aria-pressed", !board.hidden);
  $("tuneBtn").replaceChildren(createElement(SlidersHorizontal), t("微调"));
}
const fit = new ResizeObserver((entries) => {
  for (const { target, contentRect: r } of entries) {
    const f = target.firstChild;
    if (!f || !r.width) continue;
    const scale = r.width / parseFloat(f.style.width);
    f.style.transform = "scale(" + scale + ")";
    f.style.height = Math.ceil(r.height / scale) + "px";
  }
});
function singleView() {
  fit.disconnect();
  board.replaceChildren();
  board.hidden = true;
  $("stage").classList.remove("multi");
  labels();
}
function originalPalette() {
  const colors = designTokens({ state: () => state, doc: () => doc })[0].match(
    /#[0-9a-f]{6}/gi,
  );
  return colors?.length >= 5
    ? colors.slice(0, 5)
    : ["#222222", "#ffffff", "#aaaaaa", "#eeeeee", "#666666"];
}
function drawQuad() {
  fit.disconnect();
  board.replaceChildren();
  const pool = eligible(),
    families = vibes.slice(1),
    seen = new Set();
  for (const letter of "ABCD") {
    const next = structuredClone(state);
    if (amount(pool.length)) {
      if (next.vibe === "all" || !next.vibe)
        next.vibe = families.splice(
          Math.floor(Math.random() * families.length),
          1,
        )[0];
      for (let attempt = 0; attempt < 16; attempt++) {
        next.plan = {
          base: state.values.slice(),
          stage: state.stage,
          items: createPlan(groups, pool, { ...state, vibe: next.vibe }),
        };
        applyPlan(next);
        const key = JSON.stringify(next.values);
        if (!seen.has(key)) {
          seen.add(key);
          break;
        }
      }
    }
    const card = document.createElement("section"),
      bar = document.createElement("div"),
      box = document.createElement("div");
    board.append(card);
    card.append(bar, box);
    const pal =
      next.paletteLocked && !next.stage
        ? originalPalette()
        : next.stage ||
          next.values.find((v) => v?.pal)?.pal ||
          originalPalette();
    const name = next.vibe && next.vibe !== "all" ? next.vibe : vibeOf(pal);
    const title = document.createElement("strong");
    title.textContent =
      letter +
      "  " +
      $("vibe").querySelector('[value="' + name + '"]').textContent;
    bar.append(title);
    for (const color of pal) {
      const chip = document.createElement("i");
      chip.style.background = color;
      bar.append(chip);
    }
    const star = document.createElement("button"),
      pick = document.createElement("button");
    star.title = t("收藏");
    star.setAttribute("aria-label", star.title);
    star.append(createElement(Heart));
    star.onclick = () => {
      archive.favoriteCandidate(next);
      star.setAttribute("aria-pressed", "true");
      star.blur();
    };
    pick.textContent = t("选这套精修");
    pick.className = "pick";
    pick.onclick = () => {
      save();
      state = next;
      singleView();
      update();
    };
    bar.append(star, pick);
    archive.previewCard(
      box,
      next,
      Math.max(960, ($("stage").clientWidth * 0.96) | 0),
    );
    fit.observe(box);
  }
}
$("quadToggle").onclick = () => {
  if (!state) return;
  $("quadToggle").blur();
  if (!board.hidden) return singleView();
  archive.hide();
  tools.clear();
  if (compare) update(false);
  board.hidden = false;
  $("stage").classList.add("multi");
  labels();
  drawQuad();
};
$("tuneBtn").onclick = () => {
  if (!state) return;
  tools.clear();
  if (compare) update(false);
  ask("微调", "", "完成");
  let saved = false;
  for (const [key, title, values] of [
    ["font", "字体", fonts],
    ["radius", "圆角", [0, 8, 16, 24]],
    ["density", "间距", ["紧凑", "标准", "舒展"]],
  ]) {
    const label = document.createElement("label"),
      select = document.createElement("select");
    select.id = key;
    select.add(new Option(t("跟随方案"), ""));
    values.forEach((v, i) => {
      const option = new Option(
        key === "font"
          ? v.split(",")[0].replaceAll('"', "")
          : key === "density"
            ? t(v)
            : v + "px",
        key === "density"
          ? ["compact", "balanced", "airy"][i]
          : key === "font"
            ? i
            : v,
      );
      if (key === "font") option.style.fontFamily = v;
      select.add(option);
    });
    select.value = state[key] ?? "";
    select.onchange = () => {
      if (!saved) save();
      saved = true;
      state[key] =
        select.value === ""
          ? undefined
          : key === "density"
            ? select.value
            : +select.value;
      update();
    };
    label.append(t(title), select);
    $("content").append(label);
  }
};
$("export").onclick = () => {
  if (!state) return;
  tools.clear();
  const formats = [
    ["html", t("静态网页") + " (.rollui.html)"],
    ["tsx", "React (.rollui.tsx)"],
    ["vue", "Vue 3 (.rollui.vue)"],
    ["md", t("设计规范") + " (DESIGN.md)"],
    ["png", t("对比分享海报") + " (.rollui-card.png)"],
  ];
  const list = document.createElement("div");
  list.id = "formats";
  ask("导出", "", "下载副本", () => {
    paint(groups, state.values, state.stage, state);
    try {
      exportPage(
        list.querySelector(":checked").value,
        file,
        doc,
        state,
        groups,
        notices,
        paint,
      );
    } finally {
      if (compare) paint(groups, []);
    }
  });
  formats.forEach(([key, name], i) => {
    const label = document.createElement("label"),
      input = document.createElement("input");
    input.type = "radio";
    input.name = "format";
    input.value = key;
    input.checked = !i;
    label.append(input, name);
    list.append(label);
  });
  const starLink = document.createElement("a");
  starLink.className = "starCta";
  starLink.href = "https://github.com/yqy624/RollUI";
  starLink.target = "_blank";
  starLink.rel = "noopener noreferrer";
  starLink.textContent = t("⭐ 帮省了 Token？去 GitHub 点颗 Star 支持开源 →");
  $("content").append(list, starLink);
};
labels();
initLanguage(() => {
  labels();
  $("toast").hidden = true;
  if (active() && state) {
    currentFrame.title = t("页面预览，单击组件锁定");
    $("warning").textContent = warnings.length
      ? t("静态预览") + " · " + warnings.map(t).join(" · ")
      : "";
    tools.clear();
    archive.hide();
    const original = compare;
    update(false);
    if (original) $("compare").click();
  }
});
function loadPreview() {
  const params = new URLSearchParams(location.hash.slice(1));
  if (!params.has("sample") && !params.has("code")) return;
  const n = params.get("sample"),
    code = params.get("code");
  if (
    !/^[0-9]$/.test(n) ||
    !examples[n] ||
    !/^ROLL4-[\w-]+$/.test(code) ||
    code.length > 100000
  )
    return message("分享链接无效");
  const [name, html] = examples[n];
  leave(() => openPage(html, name + ".html", null, code));
}
window.addEventListener("hashchange", loadPreview);
const boot = $("boot");
if (boot) {
  const { raw, name, files } = JSON.parse(boot.textContent);
  boot.remove();
  if (files) startFolder(files);
  else openPage(raw, name);
} else loadPreview();
