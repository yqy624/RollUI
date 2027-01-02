import { comparePairs } from "./pairs.js";
import { localPanel } from "./local-panel.js";
import designSample from "../examples/interaction/sign-in.png";
import { interact } from "./interaction.js";
import {
  createElement,
  Monitor,
  Tablet,
  Smartphone,
  Grid2X2,
  SlidersHorizontal,
} from "lucide";
import { designTokens } from "./recipe.js";
import { fonts } from "./theme.js";
import { originOf, sourceMap, locationLabel } from "./origin.js";
import {
  auditDOM,
  auditSource,
  gradeForScore,
  highlightSlopElements,
} from "./slop-audit.js";
import {
  extractCopyTargets,
  applyOfflineCopyWash,
  applyModelCopyRewrites,
  toggleCopyMode,
  getCopyWashState,
  syncCopyWash,
} from "./copy-deslop.js";
import {
  buildOfflineSourcePatch,
  verifySourceIntegrity,
  computeUnifiedDiff,
  applyStructuredReplacements,
  LARGE_PATCH_BYTE_THRESHOLD,
} from "./source-patch.js";
import { openUIStates } from "./ui-states.js";
import { ARCHETYPES, SLOP_SHOWCASE_HTML } from "./deslop.js";
import { loadReview, review } from "./review.js";
import { originalPage } from "./decision.js";
import {
  openHandoff,
  connectSession,
  windowFor,
  hasHandoffSession,
  writeBackSourcePatch,
} from "./handoff.js";
import { modelPanel, setRelay } from "./model-panel.js";
import { quad } from "./quad.js";
import {
  exportPage,
  guardrailBundle,
  downloadPackage,
  extractDesignContract,
} from "./delivery.js";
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
import { openDesign, tryPage } from "./blueprint.js";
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
      ? "1. Drop HTML, JSX, TSX or Vue, or open a sample. Use Design image to start from a screenshot. Split tiles, configure controls and test them with Try page.\n\n2. Choose a style or brand color. Lock the palette to keep it across rolls. Press Space to roll. Drag Amount to redraw a share of unlocked groups. Zero restores the start of this round.\n\n3. Click to try controls. Right-click to lock or unlock. In 4-Up, pin a slot to keep it when rolling. Choose Remix to keep the palette or layout. Feedback is optional. Enable suggestions in Preferences. Use Design goals for text, reference images or intent files. Compare measures all four designs locally. Model requests require confirmation.\n\n4. Export a static copy without scripts or external files. Save a project to keep your history. Use Export → Design handoff to download a ZIP. Drop review.json to compare results."
      : "1. 拖入 HTML、JSX、TSX、Vue，或打开示例。从截图开始请选「导入设计图」，可分行分列、框选控件，点「交互预览」试用。\n\n2. 选择流派或品牌主色，锁定配色后抽卡保留色板。混合随机会同时切换组件和布局，也可单独选择。每次点击「换一批」或按空格，都在当前页面上继续修改。比例按当前模式下可改动的组计算。拖回 0% 可恢复本轮起点。\n\n3. 左键试用交互，右键锁定，再次右键解锁。锁住卡片也会保护内部组件。点底栏「已锁定」可切换到单个元素模式。四宫格内点图钉留住方案，空格只换其余格。点「再抽」可保留配色或布局。在「设计目标」里输入短句、拖入参考图或导入目标文件。点「评审」可在本机比较四稿。模型请求需单独确认。\n\n4. 导出静态 HTML 副本。脚本、表单提交、外部样式和外部图片不随文件载入。在「导出 → 设计交接」可下载设计包。拖入 review.json 可复核结果。",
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
let original;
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
  revision = 0,
  openSlopOnLoad = false,
  openSlopShowcaseOnLoad = false,
  slopShowcaseMeta = null,
  quadWashedScore = null,
  activeSlopHighlight = null,
  lastSlopReport = null,
  initialSlopRules = [];
const active = () => document.body.classList.contains("edit");
function syncSlopWashBanner() {
  const banner = $("slopWashBanner");
  if (!banner) return;
  if (!slopShowcaseMeta || !state || !doc) {
    banner.hidden = true;
    banner.replaceChildren();
    return;
  }
  banner.hidden = false;
  const en = english();
  const inQuad = !board.hidden;
  const curScore = (lastSlopReport || auditDOM(doc, { originOf })).score;
  banner.replaceChildren();
  const pill = document.createElement("span");
  pill.className = "washBannerPill";
  pill.textContent = inQuad
    ? en
      ? `Original ${slopShowcaseMeta.score}/100 Heavy AI-Slop → Washed to ≤10 across 4 archetypes`
      : `原稿 ${slopShowcaseMeta.score}/100 重度 AI 味 → 已洗至 ≤10 分（4 套人类克制流派）`
    : compare
      ? en
        ? `Viewing Original (${slopShowcaseMeta.score}/100 Heavy AI-Slop)`
        : `正在对比高 AI 味原稿（${slopShowcaseMeta.score}/100 重度 AI 味）`
      : en
        ? `Original ${slopShowcaseMeta.score}/100 Heavy AI-Slop → Current ${curScore}/100 Clean`
        : `原稿 ${slopShowcaseMeta.score}/100 重度 AI 味 → 当前 ${curScore}/100`;
  const actions = document.createElement("div");
  actions.className = "washBannerActions";
  const inspectBtn = document.createElement("button");
  inspectBtn.type = "button";
  inspectBtn.id = "bannerToggleSlop";
  inspectBtn.textContent = en
    ? `Audit details (${slopShowcaseMeta.count})`
    : `病灶详情 (${slopShowcaseMeta.count})`;
  inspectBtn.onclick = () => {
    if (!$("slopPanel").hidden) closeSlopPanel();
    else openSlopDrawer();
  };
  const origBtn = document.createElement("button");
  origBtn.type = "button";
  origBtn.id = "bannerCompareOrig";
  origBtn.textContent = inQuad
    ? en
      ? "View original"
      : "看原稿"
    : en
      ? "Back to De-Slop 4-Up"
      : "返回四宫格对比";
  origBtn.onclick = () => {
    if (!board.hidden) {
      singleView();
      update(false);
      if (!compare) $("compare").click();
      syncSlopWashBanner();
    } else {
      if (compare) update(false);
      state.deslop = true;
      grid.drawDeslop(state);
      syncSlopWashBanner();
    }
  };
  actions.append(inspectBtn, origBtn);
  banner.append(pill, actions);
}
function closeSlopPanel() {
  activeSlopHighlight = null;
  const panel = $("slopPanel");
  if (panel) panel.hidden = true;
  $("slopBtn")?.setAttribute("aria-expanded", "false");
  if (state) schedule();
}
function leave(fn) {
  if (
    active() &&
    (state?.font != null ||
      state?.radius != null ||
      state?.density ||
      state?.deslop ||
      state?.variance ||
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
    slopShowcaseMeta = null;
    quadWashedScore = null;
    closeSlopPanel();
    syncSlopWashBanner();
    singleView();
    archive.hide();
    tools.clear();
    $("toast").hidden = true;
    document.body.classList.remove("edit");
    $("viewport").replaceChildren();
    doc = null;
    original = null;
    groups = [];
    grouped = [];
    state = null;
    currentFrame = null;
    history = [];
  });
import { readFolder, pages, assemble } from "./folder.js";
let folder;
const menu = $("projectMenu");
$("editArea").onclick = () => {
  if (!state || !groups.length) return;
  archive.hide();
  tools.clear();
  if (compare) update(false);
  const width = Number($("viewport").style.width.replace("px", "")) ||
    (currentFrame.clientWidth <= 640 ? 390 : 1440);
  const id = revision;
  localPanel(context(), width, (edits) => {
    if (revision !== id) return;
    save();
    state.edits = edits;
    state.plan = null;
    update();
    if (edits.some(e=>e.phone) && width > 640)
      message(english() ? "Applied. Switch to 390 to check phone edits." : "已应用，可切到 390 查看手机端调整");
  });
};
$("tryPage").onclick = () => tryPage(doc, frame);
$("statesBtn").onclick = () => {
  if (!doc || !state) return;
  tools.clear();
  closeSlopPanel();
  if (compare) update(false);
  openUIStates({ doc, state, groups });
};
$("slopSample").onclick = () => {
  openSlopShowcaseOnLoad = true;
  openPage(SLOP_SHOWCASE_HTML, "AI-Slop-Sample.html");
};
$("designSample").onclick = () =>
  openDesign(
    new File([designSample], "sign-in.png", { type: "image/png" }),
    frame,
    message,
    true,
  );
$("chooseDesign").onclick = (e) => {
  e.stopPropagation();
  $("designFile").click();
};
$("designFile").onchange = (e) => {
  const f = e.target.files[0];
  e.target.value = "";
  if (f) openDesign(f, frame, message);
};
document.addEventListener("paste", (e) => {
  if (
    document.querySelector("dialog[open]") ||
    e.target.closest("input,textarea,select,[contenteditable]")
  )
    return;
  const file = Array.from(e.clipboardData?.files || []).find((f) =>
    /^image\/(png|jpeg|webp)$/.test(f.type),
  );
  if (file) {
    e.preventDefault();
    openDesign(file, frame, message);
  }
});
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
async function loadFolder(files, entries, handles=[]) {
  try {
    startFolder(await readFolder(files, entries,await Promise.all(handles)));
  } catch {
    if(entries?.some(e=>e.isDirectory))
      ask("浏览器无法读取拖入的文件夹","请用文件夹选择器打开同一目录。","选择文件夹",()=>$("folderPicker").click());
    else message("未找到可预览的页面");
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
function context() {
  return state
    ? { page: original, groups, state: structuredClone(state), frame }
    : null;
}
function importFile(f) {
  if (!f) return;
  if (/\.(png|jpe?g|webp|rollui-design\.json)$/i.test(f.name))
    return openDesign(f, frame, message);
  if (/review\.json$/i.test(f.name)) return loadReview([f], context(), message);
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
  if ([...files].some((f) => /review\.json$/i.test(f.name)))
    return loadReview([...files], context(), message);
  const entries = Array.from(items || [], (i) => i.webkitGetAsEntry?.()).filter(
    Boolean,
  );
  if (entries.some((e) => e.isDirectory) || files.length > 1)
    loadFolder([...files], entries,Array.from(items||[],i=>i.getAsFileSystemHandle?.().catch(()=>null)));
  else importFile(files[0]);
};
setupLibrary(openPage, frame, icon);
function prepare(raw, name, group) {
  const origin = sourceMap();
  const resources = group && assemble(group.files, name, origin);
  const { html, warning } = resources || convert(raw, name, { origin });
  const result = clean(html, !!warning, resources, origin, name);
  result.origin = origin;
  result.dependencies = resources?.dependencies();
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
  f.title = t("页面预览，左键交互，右键锁定");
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
    result.origin.bind(doc);
    const cleanHTML = result.html.replace(
      new RegExp(" " + result.origin.attr + '="[0-9]+"', "g"),
      "",
    );
    original = originalPage(doc, cleanHTML, raw, name, group);
    original.checkWidth = project?.checkWidth === 768 ? 768 : 1440;
    original.reference = [768,1440].includes(project?.checkWidth);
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
    function groupAt(e) {
      const n = localTarget(e);
      return n ? (state.single ? singles : indexes).get(n) : target(e);
    }
    doc.addEventListener(
      "click",
      (e) => {
        $("list").hidden = true;
        const i = groupAt(e);
        if (i >= 0 && !compare)
          $("stats").textContent = locationLabel(
            localTarget(e) ||
              e.composedPath().find((el) => groups[i].nodes.includes(el)),
          );
      },
      true,
    );
    interact(doc, $("viewport"), 0, {
      en: english(),
      disabled: () => compare,
      lock(e) {
        const i = groupAt(e);
        if (i >= 0 && !compare) {
          toggle(i);
          $("stats").textContent = locationLabel(
            localTarget(e) ||
              e.composedPath().find((el) => groups[i].nodes.includes(el)),
          );
        }
      },
    });
    doc.addEventListener("keydown", keys);
    doc.addEventListener("scroll", schedule, true);
    let resizeFrame;
    doc.defaultView.addEventListener("resize", () => {
      cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(() => {
        if (currentFrame !== f || !state) return;
        if (!compare) {
          paint(groups, state.values, state.stage, state);
          syncCopyWash(doc);
        }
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
    archive.start(raw, name, cleanHTML, project, result.dependencies);
    if (linkCode)
      ready.then(() => {
        if (id === revision) archive.preview(linkCode);
      });
    const initAudit = lastSlopReport || auditDOM(doc, { originOf });
    initialSlopRules = initAudit.findings.map((x) => x.rule);
    if (openSlopShowcaseOnLoad) {
      openSlopShowcaseOnLoad = false;
      openSlopOnLoad = false;
      closeSlopPanel();
      quadWashedScore = null;
      slopShowcaseMeta = {
        score: initAudit.score,
        count: initAudit.findings.length,
      };
      state.deslop = true;
      state.washCopy = true;
      grid.drawDeslop(state);
      syncSlopBadge();
      syncSlopWashBanner();
    } else if (openSlopOnLoad) {
      openSlopOnLoad = false;
      quadWashedScore = null;
      slopShowcaseMeta = null;
      syncSlopWashBanner();
      openSlopDrawer();
    } else {
      quadWashedScore = null;
      slopShowcaseMeta = null;
      syncSlopWashBanner();
      closeSlopPanel();
    }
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
  if (activeSlopHighlight && !$("slopPanel").hidden && board.hidden) {
    const drawn = highlightSlopElements(
      doc,
      layer,
      activeSlopHighlight.elements,
      activeSlopHighlight.label,
    );
    if (drawn) return;
  }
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
          t(locked ? "已锁定" : "右键锁定") +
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
function eligible(local = false, source = state) {
  const protectedNodes = new Set();
  for (const i of source.locks)
    for (const n of groups[i].nodes) {
      protectedNodes.add(n);
      for (const child of n.querySelectorAll("*")) protectedNodes.add(child);
      for (let p = n.parentElement; p; p = p.parentElement)
        protectedNodes.add(p);
    }
  return groups
    .map((_, i) => i)
    .filter((i) => local || canUse(source.mode, groups[i].role))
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
function save(copyRound = false) {
  history.push({
    state: structuredClone(state),
    round: copyRound ? structuredClone(grid.current()) : grid.current(),
  });
  // Bound the number of retained style objects on very large imports.
  if (grid.current()) {
    const limit = Math.max(
      2,
      Math.floor(24000 / Math.max(1, groups.length * 4)),
    );
    if (history.length > limit) history.splice(0, history.length - limit);
  }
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
  load: (p, group) =>
    leave(() => openPage(p.raw, p.name, p, null, null, group)),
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
function update(record = true, savedRound) {
  compare = false;
  $("compare").classList.remove("active");
  $("compare").setAttribute("aria-pressed", "false");
  paint(groups, state.values, state.stage, state);
  syncCopyWash(doc);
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
          " · Right-click to lock"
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
          "　·　左键交互，右键锁定"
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
  refreshSlopAudit();
  syncSlopWashBanner();
  schedule();
  if (!$("list").hidden) showLocks();
  if (savedRound) grid.show(savedRound);
  else if (!board.hidden) {
    if (moving) grid.changeAmount();
    else grid.refresh();
  }
  if (record && !moving && !picking && state) archive.record();
}
function roll() {
  if (!state || $("roll").disabled) return;
  activeSlopHighlight = null;
  if (!board.hidden) return grid.reroll();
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
    const last = history.pop();
    state = last.state;
    if (!last.round && !board.hidden) singleView();
    groups = state.single ? splitGroups() : grouped;
    hover = -1;
    update(true, last.round);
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
  if (!compare) syncCopyWash(doc);
  refreshSlopAudit();
  syncSlopWashBanner();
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
    b.title = g.nodes.slice(0, 8).map(locationLabel).join("\n");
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
  if (
    e
      .composedPath()
      .some(
        (n) =>
          n.ownerDocument !== document &&
          n.matches?.(
            "input,textarea,select,button,summary,[role=button],[contenteditable=true]",
          ),
      )
  )
    return;
  if (document.querySelector("dialog[open], #remixMenu:popover-open")) return;
  if (e.key === "Escape") archive.stopCompare();
  if (e.key === "Escape") tools.clear();
  if (e.key === "Escape" && !$("slopPanel").hidden) closeSlopPanel();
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
  $("evalBtn").textContent = english() ? "Compare" : "评审";
  $("goalsBtn").textContent = english() ? "Design goals" : "设计目标";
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
  $("slopLabel").textContent = t("去 AI 味");
  syncSlopWashBanner();
  if (!$("slopPanel").hidden) renderSlopPanel();
}
function syncSlopBadge() {
  const badge = $("slopBadge");
  if (!badge || !doc || !state) return;
  const inDeslopQuad = !board.hidden && !!grid.current()?.deslop && !compare;
  if (inDeslopQuad) {
    const origScore = slopShowcaseMeta?.score ?? lastSlopReport?.score ?? 0;
    const measured = quadWashedScore;
    const displayScore = measured != null ? measured : 0;
    const grade = gradeForScore(displayScore);
    badge.dataset.grade = grade.id;
    badge.textContent =
      origScore > displayScore
        ? `${origScore} → ${measured != null ? displayScore : "≤10"}`
        : String(displayScore);
    $("slopBtn").title =
      t("AI 味体检") +
      " · " +
      (origScore > displayScore
        ? `${origScore} → ${displayScore}/100`
        : `${displayScore}/100`) +
      " · " +
      (english() ? grade.en : grade.zh);
    return;
  }
  const report = lastSlopReport || auditDOM(doc, { originOf });
  badge.textContent = String(report.score);
  badge.dataset.grade = report.grade.id;
  $("slopBtn").title =
    t("AI 味体检") +
    " · " +
    report.score +
    "/100 · " +
    (english() ? report.grade.en : report.grade.zh);
}
function refreshSlopAudit() {
  if (!doc || !state) return;
  lastSlopReport = auditDOM(doc, { originOf });
  syncSlopBadge();
  if (!$("slopPanel").hidden) renderSlopPanel();
}
function renderSlopPanel() {
  const panel = $("slopPanel");
  if (!panel || !state || !doc) return;
  const report = lastSlopReport || auditDOM(doc, { originOf });
  lastSlopReport = report;
  const en = english();
  panel.replaceChildren();
  const add = (parent, tag, text, cls) => {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    if (cls) el.className = cls;
    parent.append(el);
    return el;
  };
  const head = add(panel, "div", "", "slopHead");
  add(head, "strong", t("AI 味体检"));
  const close = add(head, "button", "×");
  close.id = "closeSlopPanel";
  close.setAttribute("aria-label", t("关闭"));
  close.onclick = closeSlopPanel;

  const scoreRow = add(panel, "div", "", "slopScoreRow");
  scoreRow.dataset.grade = report.grade.id;
  add(scoreRow, "b", report.score + " / 100");
  add(scoreRow, "span", en ? report.grade.en : report.grade.zh);

  const list = add(panel, "div");
  list.id = "slopFindings";
  if (!report.findings.length) {
    add(list, "small", t("未检出明显 AI 模板病灶，版式与用色克制干净。"));
  } else {
    add(list, "small", t("点击病灶在画布高亮定位"));
    for (const f of report.findings) {
      const btn = add(list, "button", "", "slopItem");
      btn.type = "button";
      btn.dataset.rule = f.rule;
      const top = add(btn, "span", "", "slopItemTop");
      add(top, "span", en ? f.titleEn : f.titleZh);
      add(top, "em", "+" + f.points);
      add(btn, "small", en ? f.evidenceEn : f.evidenceZh);
      const loc = f.locations?.[0];
      if (loc) {
        add(
          btn,
          "small",
          (loc.line ? (loc.file || file) + ":" + loc.line + " · " : "") +
            loc.selector,
        );
      }
      btn.onclick = () => {
        if (!board.hidden) {
          singleView();
          update(false);
        }
        if (compare) update(false);
        activeSlopHighlight = {
          elements: f.elements,
          label: (en ? f.titleEn : f.titleZh) + " (+" + f.points + ")",
        };
        f.elements[0]?.scrollIntoView({ block: "center", inline: "nearest" });
        outline();
      };
    }
  }

  const checks = add(panel, "div", "", "slopChecks");
  for (const [id, key, def, labelKey] of [
    ["toggleStripEmoji", "stripEmoji", true, "净除标题/控件装饰 Emoji"],
    ["toggleUnboxCards", "unboxCards", true, "去卡片套娃与毛玻璃"],
    ["toggleAllowFx", "allowFx", false, "允许创意特效组件 (FX)"],
  ]) {
    const lab = add(checks, "label");
    const box = add(lab, "input");
    box.type = "checkbox";
    box.id = id;
    box.checked = state[key] === undefined ? def : !!state[key];
    box.onchange = () => {
      save(!board.hidden);
      if (key === "allowFx") state.allowFx = box.checked || undefined;
      else state[key] = box.checked ? undefined : false;
      if (state.deslop || !board.hidden) update();
    };
    lab.append(t(labelKey));
  }

  // Stage 5.1: Copy De-Slop (0-Token Offline Clean + Optional LLM Rewrite + 1-Click Toggle)
  const copyBar = add(panel, "div", "", "slopCopyBar");
  const copyState = getCopyWashState(doc);
  const washOfflineBtn = add(copyBar, "button", t("文案微洗 (0 Token)"));
  washOfflineBtn.type = "button";
  washOfflineBtn.id = "washCopyOfflineBtn";
  washOfflineBtn.onclick = () => {
    if (!board.hidden) {
      singleView();
      update(false);
    }
    if (compare) update(false);
    const changed = applyOfflineCopyWash(doc);
    refreshSlopAudit();
    syncSlopWashBanner();
    message(
      changed
        ? "已洗净页面油腻口号与感叹号轰炸"
        : "当前页面未检出可离线微洗的口癖句",
    );
  };

  const washModelBtn = add(copyBar, "button", t("文案去油 (可选模型)"));
  washModelBtn.type = "button";
  washModelBtn.id = "washCopyModelBtn";
  washModelBtn.onclick = () => openCopyDeslopDialog();

  if (copyState.hasWashed) {
    const toggleCopyBtn = add(copyBar, "button", t("原文案 ⇄ 去油文案"));
    toggleCopyBtn.type = "button";
    toggleCopyBtn.id = "toggleCopyModeBtn";
    toggleCopyBtn.dataset.copyMode = copyState.mode;
    toggleCopyBtn.onclick = () => {
      const nextMode = toggleCopyMode(doc);
      refreshSlopAudit();
      syncSlopWashBanner();
      message(
        nextMode === "washed" ? "已切换至去油克制文案" : "已切回原始文案",
      );
    };
  }

  const actions = add(panel, "div", "", "slopActions");
  const cleanOne = add(actions, "button", t("洗净当前页"));
  cleanOne.id = "washCurrentPage";
  cleanOne.type = "button";
  cleanOne.onclick = () => {
    activeSlopHighlight = null;
    save();
    if (!board.hidden) singleView();
    state.deslop = true;
    state.archetype = state.archetype || "calm";
    if (!state.paletteLocked && !state.brand) {
      state.vibe = "minimal";
      state.stage = ARCHETYPES[3].palettes[0];
    }
    plan();
    render();
    message("已洗净当前页面 AI 模板味");
  };
  const goQuad = add(actions, "button", t("一键去 AI 味四宫格"), "primary");
  goQuad.id = "startDeslopQuad";
  goQuad.type = "button";
  goQuad.onclick = () => {
    closeSlopPanel();
    archive.hide();
    tools.clear();
    if (compare) update(false);
    save(!board.hidden);
    state.deslop = true;
    grid.drawDeslop(state);
    syncSlopWashBanner();
    message("已开启去 AI 味四宫格 · A 工业 / B 人文 / C 瑞士 / D 温润");
  };
}
function openCopyDeslopDialog() {
  if (!doc || !state) return;
  if (!board.hidden) {
    singleView();
    update(false);
  }
  if (compare) update(false);
  const en = english();
  const targets = extractCopyTargets(doc);
  const d = windowFor(
    "copyDeslopDialog",
    en
      ? "De-Slop Page Copy · Linear / Stripe / Vercel Tone"
      : "AI 营销文案一键去油 · 改写为克制工程师产品文案",
  );
  const desc = document.createElement("p");
  desc.textContent = en
    ? `Extracted ${targets.length} headline, button, and card text nodes. Optional model rewrites marketing hype into concrete, restrained product copy with 1-click lossless toggle.`
    : `已提取当前页面 ${targets.length} 处标题、按钮与卡片简介短句。确认后由可选模型批量改写为具体、克制、零形容词堆砌的产品文案，并支持一键切回原文案。`;
  d.append(desc);
  const host = document.createElement("div");
  host.id = "modelPanel";
  host.dataset.noImage = "true";
  d.append(host);
  modelPanel(
    d,
    host,
    () => ({
      mode: "copy",
      locale: en ? "en" : "zh-CN",
      data: {
        language: en ? "en" : "zh-CN",
        items: targets.map(({ i, role, text, buzzwords }) => ({
          i,
          role,
          text,
          ...(buzzwords.length ? { buzzwords } : {}),
        })),
      },
    }),
    (raw) => {
      if (!Array.isArray(raw?.items) || !raw.items.length) throw Error("copy");
      const count = applyModelCopyRewrites(doc, raw.items);
      if (!count) throw Error("copy");
      d.close();
      refreshSlopAudit();
      syncSlopWashBanner();
      message(
        en
          ? `Rewrote ${count} copy items — toggle anytime in De-Slop drawer`
          : `已去油改写 ${count} 处页面文案（可在体检抽屉一键切换原文案）`,
      );
    },
  );
}
function openSlopDrawer() {
  if (!state || !doc) return;
  archive.hide();
  tools.clear();
  $("slopPanel").hidden = false;
  $("slopBtn").setAttribute("aria-expanded", "true");
  refreshSlopAudit();
}
$("slopBtn").onclick = () => {
  if (!state || !doc) return;
  if (!$("slopPanel").hidden) closeSlopPanel();
  else openSlopDrawer();
};
function openPairs(round) {
  comparePairs({ ...context(), prepare, archive, warnings, pick: pickCandidate }, round);
}
const grid = quad({
  openPairs,
  frame,
  keys,
  page: () => original,
  state: () => state,
  groups: () => groups,
  eligible,
  amount,
  labels,
  archive,
  originalPalette,
  save,
  canUndo: () => !!history.length,
  pick: pickCandidate,
  beforeGoal() {
    archive.hide();
    tools.clear();
    closeSlopPanel();
    if (compare) update(false);
  },
  auditSummary() {
    if (!doc) return null;
    const r = lastSlopReport || auditDOM(doc, { originOf });
    return {
      score: r.score,
      grade: r.grade.id,
      rules: r.findings.map((x) => x.rule),
    };
  },
  onCardPainted(index, cardDoc, activeRound) {
    if (!activeRound?.deslop || !cardDoc?.body) return;
    try {
      const r = auditDOM(cardDoc);
      if (index === 0 || quadWashedScore == null || r.score < quadWashedScore) {
        quadWashedScore = r.score;
      }
      syncSlopBadge();
    } catch {}
  },
});
function pickCandidate(next) {
  save();
  state = next;
  singleView();
  update();
}
function singleView() {
  quadWashedScore = null;
  grid.close();
  if (doc && state) syncSlopBadge();
}
function originalPalette() {
  const colors = designTokens({ state: () => state, doc: () => doc })[0].match(
    /#[0-9a-f]{6}/gi,
  );
  return colors?.length >= 5
    ? colors.slice(0, 5)
    : ["#222222", "#ffffff", "#aaaaaa", "#eeeeee", "#666666"];
}
$("quadToggle").onclick = () => {
  if (!state) return;
  $("quadToggle").blur();
  if (!board.hidden) {
    singleView();
    update(false);
    return;
  }
  archive.hide();
  tools.clear();
  if (compare) update(false);
  grid.draw();
};
$("tuneBtn").onclick = () => {
  if (!state) return;
  tools.clear();
  closeSlopPanel();
  if (compare) update(false);
  ask("微调", "", "完成");
  let saved = false;
  const commitSave = () => {
    if (!saved) {
      save(!board.hidden);
      saved = true;
    }
  };
  const applyLive = (varianceChanged = false) => {
    if (!board.hidden) {
      const current = grid.current();
      if (current) {
        for (const card of current.cards) {
          if (card.held) continue;
          card.next = {
            ...card.next,
            font: state.font,
            radius: state.radius,
            density: state.density,
            ...(state.variance ? { variance: state.variance, deslop: true } : {}),
          };
        }
        if (varianceChanged) {
          if (current.deslop || state.variance) {
            state.deslop = true;
            grid.draw(
              { ...state, deslop: true },
              { ...current.keep, deslop: true },
              current.goal,
              true,
            );
            return;
          }
          grid.refresh();
          return;
        }
        grid.show(current, false);
        return;
      }
    }
    if (varianceChanged && state.variance) {
      state.deslop = true;
      state.mode = state.variance === "style" ? "visual" : "mix";
      if (!state.stage && !state.paletteLocked) {
        state.vibe = state.variance === "editorial" ? "editorial" : "minimal";
        state.stage =
          state.variance === "editorial"
            ? ARCHETYPES[1].palettes[0]
            : ARCHETYPES[0].palettes[2];
      }
      state.archetype =
        state.variance === "editorial"
          ? "editorial"
          : state.archetype || "precision";
      plan();
      render();
      return;
    }
    update();
  };

  const stack = document.createElement("div");
  stack.className = "knobStack";
  const selects = {};
  const knobButtons = { density: [], edge: [], variance: [] };

  const syncKnobs = () => {
    for (const b of knobButtons.density)
      b.setAttribute("aria-pressed", String(state.density === b.dataset.val));
    for (const b of knobButtons.edge)
      b.setAttribute(
        "aria-pressed",
        String(state.radius != null && String(state.radius) === b.dataset.val),
      );
    for (const b of knobButtons.variance)
      b.setAttribute("aria-pressed", String(state.variance === b.dataset.val));
    if (selects.density) selects.density.value = state.density ?? "";
    if (selects.radius) selects.radius.value = state.radius ?? "";
    if (selects.font) selects.font.value = state.font ?? "";
  };

  const buildKnob = (id, key, titleKey, opts, onPick) => {
    const block = document.createElement("div");
    block.className = "knobBlock";
    const head = document.createElement("div");
    head.className = "knobTitle";
    head.textContent = t(titleKey);
    const track = document.createElement("div");
    track.className = "knobTrack";
    track.id = id;
    for (const [val, labelKey] of opts) {
      const b = document.createElement("button");
      b.type = "button";
      b.dataset.val = String(val);
      b.textContent = t(labelKey);
      b.onclick = () => {
        commitSave();
        onPick(val);
        syncKnobs();
      };
      knobButtons[key].push(b);
      track.append(b);
    }
    block.append(head, track);
    stack.append(block);
  };

  buildKnob(
    "knobDensity",
    "density",
    "信息密度",
    [
      ["airy", "舒展留白"],
      ["balanced", "均衡"],
      ["compact", "高密紧凑"],
    ],
    (val) => {
      if (state.intent) {
        state.intent = { ...state.intent };
        delete state.intent.density;
        delete state.intent.rows;
      }
      state.density = state.density === val ? undefined : val;
      applyLive(false);
    },
  );
  buildKnob(
    "knobEdge",
    "edge",
    "边角与质感",
    [
      [0, "0px 瑞士线框"],
      [6, "6px 工业微圆角"],
      [12, "12px 温润现代"],
    ],
    (val) => {
      if (state.intent) {
        state.intent = { ...state.intent };
        delete state.intent.radius;
        if (state.intent.reference)
          state.intent.reference = { ...state.intent.reference, components: 0 };
      }
      state.radius = state.radius === val ? undefined : val;
      if (state.radius != null) state.deslop = true;
      applyLive(false);
    },
  );
  buildKnob(
    "knobVariance",
    "variance",
    "版式破格度",
    [
      ["style", "仅洗质感"],
      ["split", "主次分栏"],
      ["editorial", "杂志重排"],
    ],
    (val) => {
      state.variance = state.variance === val ? undefined : val;
      applyLive(true);
    },
  );

  const fine = document.createElement("details");
  fine.className = "fineOverrides";
  fine.open = true;
  const sum = document.createElement("summary");
  sum.textContent = t("细节参数");
  fine.append(sum);

  for (const [key, title, values] of [
    ["font", "字体", fonts],
    ["radius", "圆角", [0, 6, 8, 12, 16, 24]],
    ["density", "间距", ["紧凑", "标准", "舒展"]],
  ]) {
    const label = document.createElement("label"),
      select = document.createElement("select");
    select.id = key;
    selects[key] = select;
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
      commitSave();
      if (state.intent && (key === "density" || key === "radius")) {
        state.intent = { ...state.intent };
        delete state.intent[key];
        if (key === "density") delete state.intent.rows;
        if (key === "radius" && state.intent.reference)
          state.intent.reference = { ...state.intent.reference, components: 0 };
      }
      state[key] =
        select.value === ""
          ? undefined
          : key === "density"
            ? select.value
            : +select.value;
      syncKnobs();
      applyLive(false);
    };
    label.append(t(title), select);
    fine.append(label);
  }
  stack.append(fine);
  $("content").append(stack);
  syncKnobs();
};
$("export").onclick = () => {
  if (!state) return;
  tools.clear();
  const formats = [
    ["html", t("静态网页") + " (.rollui.html)"],
    ["tsx", t("静态视觉快照 (.rollui.tsx，不含原脚本逻辑)")],
    ["vue", t("静态视觉快照 (.rollui.vue，不含原脚本逻辑)")],
    ["md", t("设计规范") + " (DESIGN.md)"],
    ["png", t("对比分享海报") + " (.rollui-card.png)"],
  ];
  const list = document.createElement("div");
  list.id = "formats";
  ask("导出", "", "下载副本", () => {
    paint(groups, state.values, state.stage, state);
    syncCopyWash(doc);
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
      else syncCopyWash(doc);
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
  starLink.textContent = t("帮省了 Token？去 GitHub 点颗 Star 支持开源 →");
  const handoff = document.createElement("button");
  handoff.id = "openHandoff";
  handoff.textContent = english() ? "Design handoff…" : "设计交接…";
  handoff.onclick = () => {
    modal.close();
    openHandoff(context());
  };
  const reviewInput = document.createElement("input");
  reviewInput.type = "file";
  reviewInput.accept = ".json";
  reviewInput.multiple = true;
  reviewInput.hidden = true;
  reviewInput.onchange = () => {
    modal.close();
    loadReview([...reviewInput.files], context(), message);
  };
  const check = document.createElement("button");
  check.textContent = english() ? "Open review…" : "打开复核…";
  check.id = "openReview";
  check.onclick = () => reviewInput.click();
  const pair = document.createElement("button");
  pair.id = "singlePair";
  pair.textContent = english() ? "Before & after…" : "前后对照…";
  pair.onclick = () => { modal.close(); openPairs(); };

  const tabs = document.createElement("div");
  tabs.id = "exportTabs";
  const tabFiles = document.createElement("button");
  tabFiles.type = "button";
  tabFiles.dataset.exportTab = "files";
  tabFiles.className = "active";
  tabFiles.textContent = t("导出代码与页面");
  const tabGuard = document.createElement("button");
  tabGuard.type = "button";
  tabGuard.id = "guardrailsTab";
  tabGuard.dataset.exportTab = "guardrails";
  tabGuard.textContent = t("导出反 AI 味工程护栏 (Cursor / Claude / Codex)");
  const tabPatch = document.createElement("button");
  tabPatch.type = "button";
  tabPatch.id = "sourcePatchTab";
  tabPatch.dataset.exportTab = "patch";
  tabPatch.textContent = t("无损回写原工程源码 (保留 Hooks / 事件)");
  tabs.append(tabFiles, tabGuard, tabPatch);

  const filesPane = document.createElement("div");
  filesPane.id = "filesPane";
  filesPane.append(list, handoff, pair, check, reviewInput, starLink);

  const guardPane = document.createElement("div");
  guardPane.id = "guardrailsPane";
  guardPane.hidden = true;
  let guardBuilt = false;

  const patchPane = document.createElement("div");
  patchPane.id = "sourcePatchPane";
  patchPane.hidden = true;
  let patchBuilt = false;

  const downloadAction = $("ok").onclick;
  const switchExportTab = (mode) => {
    const isFiles = mode === "files";
    const isGuard = mode === "guardrails";
    const isPatch = mode === "patch";
    tabFiles.classList.toggle("active", isFiles);
    tabGuard.classList.toggle("active", isGuard);
    tabPatch.classList.toggle("active", isPatch);
    filesPane.hidden = !isFiles;
    guardPane.hidden = !isGuard;
    patchPane.hidden = !isPatch;
    $("cancel").hidden = !isFiles;
    $("ok").textContent = t(isFiles ? "下载副本" : "完成");
    $("ok").onclick = isFiles ? downloadAction : () => modal.close();
    if (isGuard && !guardBuilt) {
      guardBuilt = true;
      paint(groups, state.values, state.stage, state);
      syncCopyWash(doc);
      const currentRules = new Set(
        auditDOM(doc, { originOf }).findings.map((x) => x.rule),
      );
      const removed = initialSlopRules.filter((r) => !currentRules.has(r));
      const bundle = guardrailBundle(doc, state, groups, removed);
      if (compare) paint(groups, []);
      else syncCopyWash(doc);
      const fileTabs = document.createElement("div");
      fileTabs.id = "guardFileTabs";
      const preview = document.createElement("textarea");
      preview.id = "guardrailPreview";
      preview.readOnly = true;
      preview.spellcheck = false;
      const status = document.createElement("div");
      status.id = "guardrailStatus";
      status.setAttribute("role", "status");
      const names = Object.keys(bundle);
      let activeFile = names[0];
      const selectFile = (fname) => {
        activeFile = fname;
        preview.value = bundle[fname];
        status.textContent = "";
        for (const b of fileTabs.children)
          b.classList.toggle("active", b.dataset.guardFile === fname);
      };
      for (const fname of names) {
        const b = document.createElement("button");
        b.type = "button";
        b.dataset.guardFile = fname;
        b.textContent = fname.split("/").pop();
        b.title = fname;
        b.onclick = () => selectFile(fname);
        fileTabs.append(b);
      }
      const actions = document.createElement("div");
      actions.className = "guardActions";
      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.id = "copyGuardrailFile";
      copyBtn.textContent = t("复制当前文件");
      copyBtn.onclick = async () => {
        try {
          await navigator.clipboard.writeText(bundle[activeFile]);
          status.textContent = t("已复制") + " · " + activeFile;
        } catch {
          preview.focus();
          preview.select();
          status.textContent = t("已选中，请按 Ctrl / Cmd + C 复制");
        }
      };
      const zipBtn = document.createElement("button");
      zipBtn.type = "button";
      zipBtn.id = "downloadGuardrailZip";
      zipBtn.className = "primary";
      zipBtn.textContent = t("打包下载护栏包 (.zip)");
      zipBtn.onclick = () => {
        downloadPackage(bundle, "anti-slop-guardrails");
        status.textContent = t("已打包下载反 AI 味工程护栏包");
      };
      actions.append(copyBtn, zipBtn);
      guardPane.append(fileTabs, preview, status, actions);
      selectFile(names[0]);
    }
    if (isPatch && !patchBuilt) {
      patchBuilt = true;
      buildSourcePatchTab(patchPane);
    }
  };
  tabFiles.onclick = () => switchExportTab("files");
  tabGuard.onclick = () => switchExportTab("guardrails");
  tabPatch.onclick = () => switchExportTab("patch");
  $("content").append(tabs, filesPane, guardPane, patchPane);
};

function stripCodeFence(src = "") {
  const s = String(src).trim();
  const fenced = s.match(/^```[a-zA-Z0-9_-]*\s*\n([\s\S]*?)\n?```$/);
  return (fenced ? fenced[1].trimEnd() : s) + "\n";
}

function buildSourcePatchTab(container) {
  const en = english();
  paint(groups, state.values, state.stage, state);
  syncCopyWash(doc);
  const currentRules = new Set(
    auditDOM(doc, { originOf }).findings.map((x) => x.rule),
  );
  const removed = initialSlopRules.filter((r) => !currentRules.has(r));
  const contract = extractDesignContract(doc, state, groups, removed);
  if (compare) paint(groups, []);
  else syncCopyWash(doc);

  const rawSource = folder?.files?.get?.(file) ?? original?.raw ?? "";
  const offlineBundle = buildOfflineSourcePatch({
    rawSource,
    fileName: file || "page.tsx",
    rawSpec: {
      en,
      archetype: contract.archetype.id,
      styleName: en ? contract.archetype.en : contract.archetype.zh,
      palette: contract.palette,
      radiusPx: contract.radiusPx,
      density: contract.density,
      spacePx: contract.spacePx,
      variance: contract.variance,
      fontHeading: contract.fontHeading,
      fontBody: contract.fontBody,
      fontMono: contract.fontMono,
      lockedRegions: contract.lockedRegions,
      removedSlop: contract.removedSlop,
      allowFx: contract.allowFx,
      stripEmoji: contract.stripEmoji,
      unboxCards: contract.unboxCards,
    },
    groups,
    state,
    originOf,
  });

  const add = (parent, tag, text, cls) => {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    if (cls) el.className = cls;
    parent.append(el);
    return el;
  };

  // Mode A: 0-Token Offline Source Upgrade Checklist
  const modeABox = add(container, "div", "", "patchSection");
  add(
    modeABox,
    "strong",
    en
      ? `Mode A · 0-Token Offline Line-by-Line Upgrade Checklist (${file})`
      : `模式 A · 100% 纯离线逐行样式升级对照单（${file}，0 大模型立即可用）`,
  );
  const fp = offlineBundle.fingerprint;
  add(
    modeABox,
    "small",
    en
      ? `Detected ${fp.hooksTotal} Hooks/Reactivity, ${fp.eventsTotal} Event handlers, ${fp.loopsTotal} Loops — 0 logic lines touched.`
      : `已扫描原文件逻辑指纹：${fp.hooksTotal} 处状态 Hooks/响应式 · ${fp.eventsTotal} 处交互事件 · ${fp.loopsTotal} 处列表循环。`,
  );

  const offlineTabs = add(modeABox, "div", "", "patchSubTabs");
  const offlineArea = add(modeABox, "textarea", "", "offlinePatchArea");
  offlineArea.id = "offlinePatchPreview";
  offlineArea.readOnly = true;
  offlineArea.spellcheck = false;
  let activeOfflineFile = "SOURCE_PATCH.md";
  for (const fname of ["SOURCE_PATCH.md", "tokens.css"]) {
    const b = add(offlineTabs, "button", fname);
    b.type = "button";
    b.dataset.offlineFile = fname;
    if (fname === activeOfflineFile) b.className = "active";
    b.onclick = () => {
      activeOfflineFile = fname;
      offlineArea.value = offlineBundle[fname];
      for (const c of offlineTabs.children)
        c.classList.toggle("active", c.dataset.offlineFile === fname);
    };
  }
  offlineArea.value = offlineBundle[activeOfflineFile];

  const offlineActions = add(modeABox, "div", "", "guardActions");
  const copyOfflineBtn = add(
    offlineActions,
    "button",
    en ? "Copy Checklist" : "复制升级对照单",
  );
  copyOfflineBtn.type = "button";
  copyOfflineBtn.id = "copyOfflinePatch";
  const dlOfflineZip = add(
    offlineActions,
    "button",
    en ? "Download SOURCE_PATCH.zip" : "下载离线补丁包 (.zip)",
  );
  dlOfflineZip.type = "button";
  dlOfflineZip.id = "downloadOfflinePatchZip";
  const offlineStatus = add(modeABox, "div", "", "guardrailStatus");
  copyOfflineBtn.onclick = async () => {
    try {
      await navigator.clipboard.writeText(offlineBundle[activeOfflineFile]);
      offlineStatus.textContent = t("已复制") + " · " + activeOfflineFile;
    } catch {
      offlineArea.focus();
      offlineArea.select();
    }
  };
  dlOfflineZip.onclick = () => {
    downloadPackage(
      {
        "SOURCE_PATCH.md": offlineBundle["SOURCE_PATCH.md"],
        "tokens.css": offlineBundle["tokens.css"],
      },
      "rollui-source-patch",
    );
    offlineStatus.textContent = en
      ? "Downloaded SOURCE_PATCH.md + tokens.css"
      : "已打包下载 SOURCE_PATCH.md + tokens.css";
  };

  // Mode B: Optional LLM 100% Logic-Preserving Source Rewrite + Safety Verifier + Unified Diff
  const modeBBox = add(container, "div", "", "patchSection");
  add(
    modeBBox,
    "strong",
    en
      ? "Mode B · Optional Model Lossless Source Rewrite + Safety Verifier + Unified Diff"
      : "模式 B · 可选大模型 100% 保逻辑无损源码重写 + 静态安全卫士 + Unified Diff",
  );

  const byteLen = new Blob([rawSource]).size;
  const isLargeFile = byteLen > LARGE_PATCH_BYTE_THRESHOLD;
  if (isLargeFile) {
    add(
      modeBBox,
      "small",
      en
        ? `Large file (${Math.round(byteLen / 1024)} KB > 14 KB): Structured Patch Mode enabled automatically — model emits compact find/replace JSON applied deterministically in browser (zero truncation, 100% logic safe).`
        : `大文件（${Math.round(byteLen / 1024)} KB > 14 KB）：已自动启用免截断结构化补丁模式 — 模型仅返回精简样式/文案替换 JSON，本地确定性替换，零截断且物理 100% 保留全部业务逻辑。`,
    );
  }
  if (byteLen > 131072) {
    add(
      modeBBox,
      "small",
      en
        ? `Note: Source exceeds 128 KB (${Math.round(byteLen / 1024)} KB); split into smaller components for LLM rewrite or use Mode A checklist above.`
        : `提示：当前源码超过 128 KB（${Math.round(byteLen / 1024)} KB），建议拆分子组件后再用模型重写，或直接使用上方模式 A 对照单。`,
    );
  }

  const washOptLabel = add(modeBBox, "label", "", "patchCheckLabel");
  const washOptBox = add(washOptLabel, "input");
  washOptBox.type = "checkbox";
  washOptBox.id = "patchWashCopy";
  washOptBox.checked = true;
  washOptLabel.append(
    en
      ? "Also de-slop marketing buzzwords & decorative UI emojis in JSX/template literals"
      : "同步洗净源码中的 AI 营销油腻文案与装饰 Emoji",
  );

  const modelHost = add(modeBBox, "div");
  modelHost.id = "modelPanel";
  modelHost.dataset.noImage = "true";

  const resultZone = add(modeBBox, "div", "", "patchResultZone");
  resultZone.id = "patchResultZone";

  modelPanel(
    modal,
    modelHost,
    () => ({
      mode: "patch",
      locale: en ? "en" : "zh-CN",
      data: {
        fileName: file || "page.tsx",
        patchMode: isLargeFile ? "replacements" : "full",
        source: rawSource.slice(0, 131072),
        washCopy: washOptBox.checked,
        contract: {
          archetype: contract.archetype.id,
          styleName: en ? contract.archetype.en : contract.archetype.zh,
          tokens: contract.tokens,
          radiusPx: contract.radiusPx,
          density: contract.density,
          spacePx: contract.spacePx,
          stripEmoji: contract.stripEmoji,
          unboxCards: contract.unboxCards,
          lockedRegions: contract.lockedRegions,
        },
      },
    }),
    (raw) => {
      let patchedSource = "";
      let appliedSummary = "";
      if (Array.isArray(raw?.replacements) && raw.replacements.length) {
        const applied = applyStructuredReplacements(rawSource, raw.replacements);
        if (!applied.appliedCount) throw Error("patch");
        patchedSource = applied.patchedSource;
        appliedSummary = en
          ? `Structured patch applied ${applied.appliedCount}/${applied.totalCount} exact replacement(s).`
          : `结构化补丁已本地确定性应用 ${applied.appliedCount}/${applied.totalCount} 处精确替换。`;
      } else if (
        typeof raw?.patchedSource === "string" &&
        raw.patchedSource.trim()
      ) {
        patchedSource = stripCodeFence(raw.patchedSource);
      } else {
        throw Error("patch");
      }
      const verify = verifySourceIntegrity(rawSource, patchedSource);
      const diff = computeUnifiedDiff(rawSource, patchedSource, file || "page.tsx");
      const origAudit = auditSource(rawSource, file || "page.tsx");
      const patchedAudit = auditSource(patchedSource, file || "page.tsx");
      resultZone.replaceChildren();

      const badgeRow = add(resultZone, "div", "", "patchBadgeRow");
      const badge = add(badgeRow, "div", "", "patchVerifyBadge");
      badge.id = "patchVerifyBadge";
      badge.dataset.verified = String(verify.ok);
      if (verify.ok) {
        badge.textContent = en
          ? `✓ Safety Verifier Passed: 100% preserved ${verify.hooksKept} Hooks/Reactivity, ${verify.eventsKept} Event handlers & ${verify.loopsKept} Loops`
          : `✓ 源码完整性卫士通过：已 100% 保留 ${verify.hooksKept} 处状态 Hooks 与 ${verify.eventsKept} 处交互事件（${verify.loopsKept} 处列表循环）`;
      } else {
        badge.textContent = en
          ? `✕ Safety Verifier Blocked Overwrite: Missing/invalid constructs [${verify.missing.join(", ")}]`
          : `✕ 静态安全卫士拦截：检测到丢失原逻辑或语法残缺 [${verify.missing.join(", ")}]，已禁止覆盖原文件！`;
      }

      const auditPill = add(badgeRow, "div", "", "patchAuditDelta");
      auditPill.id = "patchAuditDelta";
      auditPill.dataset.beforeScore = String(origAudit.score);
      auditPill.dataset.afterScore = String(patchedAudit.score);
      auditPill.dataset.grade = patchedAudit.grade.id;
      auditPill.textContent = en
        ? `AI-Slop Audit: ${origAudit.score} → ${patchedAudit.score}`
        : `AI 味体检分：原 ${origAudit.score} 分 → 现 ${patchedAudit.score} 分`;

      const summaryParts = [
        typeof raw.summary === "string" ? raw.summary.trim() : "",
        appliedSummary,
      ].filter(Boolean);
      if (summaryParts.length) {
        add(resultZone, "small", summaryParts.join(" · "), "patchSummaryText");
      }

      const viewToggleBar = add(resultZone, "div", "", "patchSubTabs");
      const btnDiff = add(viewToggleBar, "button", "Unified Diff", "active");
      btnDiff.type = "button";
      btnDiff.id = "showPatchDiffBtn";
      const btnFull = add(
        viewToggleBar,
        "button",
        en ? "Full Patched Source" : "完整新源码",
      );
      btnFull.type = "button";
      btnFull.id = "showPatchFullBtn";

      const diffView = add(resultZone, "div", "", "patchDiffView");
      diffView.id = "patchDiffView";
      for (const line of diff.lines) {
        const row = add(diffView, "div", line.text, "diffLine diff-" + line.kind);
        if (line.newLine || line.oldLine) {
          row.dataset.line = String(line.newLine || line.oldLine);
        }
      }

      const fullArea = add(resultZone, "textarea", "", "offlinePatchArea");
      fullArea.id = "patchedSourceArea";
      fullArea.readOnly = true;
      fullArea.spellcheck = false;
      fullArea.hidden = true;
      fullArea.value = patchedSource;

      btnDiff.onclick = () => {
        btnDiff.classList.add("active");
        btnFull.classList.remove("active");
        diffView.hidden = false;
        fullArea.hidden = true;
      };
      btnFull.onclick = () => {
        btnFull.classList.add("active");
        btnDiff.classList.remove("active");
        diffView.hidden = true;
        fullArea.hidden = false;
      };

      const patchStatus = add(resultZone, "div", "", "guardrailStatus");
      patchStatus.id = "patchActionStatus";
      patchStatus.setAttribute("role", "status");

      const patchActions = add(resultZone, "div", "", "guardActions");
      const copyPatchedBtn = add(
        patchActions,
        "button",
        en ? "Copy Patched Source" : "复制新源码",
      );
      copyPatchedBtn.type = "button";
      copyPatchedBtn.id = "copyPatchedSource";
      copyPatchedBtn.onclick = async () => {
        try {
          await navigator.clipboard.writeText(patchedSource);
          patchStatus.textContent = t("已复制") + " · " + (file || "page.tsx");
        } catch {
          fullArea.hidden = false;
          fullArea.focus();
          fullArea.select();
        }
      };

      const baseName = (file || "page.tsx").split("/").pop();
      const dlPatchedBtn = add(
        patchActions,
        "button",
        en ? `Download ${baseName}` : `下载同名源码 (${baseName})`,
        hasHandoffSession() ? "" : "primary",
      );
      dlPatchedBtn.type = "button";
      dlPatchedBtn.id = "downloadPatchedSource";
      dlPatchedBtn.disabled = !verify.ok;
      dlPatchedBtn.onclick = () => {
        if (!verify.ok) return;
        const a = document.createElement("a");
        a.href = URL.createObjectURL(
          new Blob([patchedSource], { type: "text/plain;charset=utf-8" }),
        );
        a.download = baseName;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 30000);
        patchStatus.textContent = (en ? "Downloaded " : "已下载 ") + baseName;
      };

      if (hasHandoffSession()) {
        const writeBackBtn = add(
          patchActions,
          "button",
          en
            ? "Write Back to Local File (.rollui.bak)"
            : "写回本地工程文件 (自动生成 .rollui.bak 备份)",
          "primary",
        );
        writeBackBtn.type = "button";
        writeBackBtn.id = "writeBackPatchedSource";
        writeBackBtn.disabled = !verify.ok;
        writeBackBtn.onclick = async () => {
          if (!verify.ok) return;
          writeBackBtn.disabled = true;
          try {
            const needsTokens = patchedSource.includes("var(--rui-");
            const res = await writeBackSourcePatch({
              file,
              patchedSource,
              ...(needsTokens ? { tokensCss: offlineBundle["tokens.css"] } : {}),
            });
            const tokensHint = res.tokensFile
              ? en
                ? ` · Also wrote ${res.tokensFile} (add @import "./rollui-tokens.css"; to your root stylesheet)`
                : ` · 已同步落盘 ${res.tokensFile}（请在入口样式引入 @import "./rollui-tokens.css";）`
              : "";
            patchStatus.textContent =
              (en
                ? `Wrote ${res.file} (backup saved to ${res.backup})`
                : `已安全写回 ${res.file}（原文件已自动备份至 ${res.backup}）`) +
              tokensHint;
          } catch (err) {
            patchStatus.textContent =
              (en ? "Write-back failed: " : "写回失败：") +
              (err?.message || "error");
            writeBackBtn.disabled = false;
          }
        };
      }

      badge.scrollIntoView?.({ behavior: "smooth", block: "nearest" });
    },
  );
}
labels();
initLanguage(() => {
  labels();
  $("toast").hidden = true;
  if (active() && state) {
    currentFrame.title = t("页面预览，左键交互，右键锁定");
    $("warning").textContent = warnings.length
      ? t("静态预览") + " · " + warnings.map(t).join(" · ")
      : "";
    tools.clear();
    archive.hide();
    const original = compare;
    update(false, grid.current());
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
  const {
    raw,
    name,
    files,
    handoff, modelUrl,
    review: report,
  } = JSON.parse(boot.textContent);
  if(modelUrl)setRelay(modelUrl);
  if (handoff) connectSession(handoff);
  boot.remove();
  if (report)
    review(report).catch(() =>
      message(english() ? "Invalid review" : "复核文件无效"),
    );
  else if (files) startFolder(files);
  else if(raw) openPage(raw, name);
  else loadPreview();
} else loadPreview();
