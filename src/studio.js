import { archivedFolder } from "./folder.js";
import { t, english } from "./i18n.js";
import { recipe, designTokens } from "./recipe.js";
import {
  createElement,
  Link,
  History,
  Heart,
  Trash2,
  Share2,
  Save,
  FolderOpen,
  Copy,
  X,
  Columns2,
  Check,
} from "lucide";
import {
  snapshot,
  packTheme,
  readTheme,
  restore,
  pack,
  unpack,
  digest,
  encode,
  decode,
  check,
} from "./codec.js";
import { mount } from "./templates.js";
import { ready } from "./library.js";
const $ = (id) => document.getElementById(id);
const add = (parent, tag, txt = "") => {
  const el = document.createElement(tag);
  el.textContent = txt;
  parent.append(el);
  return el;
};
function button(parent, id, label, icon, fn, show = false) {
  const b = add(parent, "button");
  if (id) b.id = id;
  b.title = id ? label : t(label);
  b.setAttribute("aria-label", b.title);
  b.append(createElement(icon, { width: 17, height: 17 }));
  if (show) b.append(label);
  b.onclick = fn;
  return b;
}
export function studio(api) {
  let entries = [],
    sequence = 0,
    selected = 0,
    base,
    signature,
    raw,
    name,
    session = 0,
    filtered = false,
    compareId = null,
    observer;
  const actions = document.querySelector(".actions");
  const shelf = document.createElement("div");
  shelf.id = "shelf";
  shelf.hidden = true;
  $("dock").before(shelf);
  shelf.className = "editing";
  const rail = add(shelf, "div");
  rail.id = "rail";
  const control = add(shelf, "div");
  control.id = "railTools";
  const filter = button(control, "onlyFav", "仅看收藏", Heart, () => {
    filtered = !filtered;
    draw();
  });
  button(control, "hideShelf", "收起历史", X, () => hide());
  const bar = document.createElement("div");
  bar.id = "archiveBar";
  actions.prepend(bar);
  const historyBtn = button(bar, "versions", "历史方案", History, () => {
    if (!shelf.hidden) return hide();
    api.close();
    shelf.hidden = false;
    draw();
  });
  const favorite = button(bar, "favorite", "收藏当前方案", Heart, () => {
    record();
    star(entries.find((e) => e.id === selected));
  });
  button(bar, "share", "搭配码与存档", Share2, open, true);
  const dialog = add(document.body, "dialog");
  dialog.id = "shareDialog";
  const top = add(dialog, "div");
  add(top, "strong", "搭配码与存档");
  button(top, "", "关闭", X, () => dialog.close());
  const tabs = add(dialog, "div");
  tabs.id = "codeTabs";
  const select = add(dialog, "select");
  select.id = "targetGroup";
  select.setAttribute("aria-label", "选择组件");
  const box = add(dialog, "textarea");
  box.id = "code";
  box.spellcheck = false;
  box.placeholder = "粘贴 ROLL4 搭配码";
  const status = add(dialog, "p");
  status.setAttribute("role", "status");
  const footer = add(dialog, "div");
  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = t("已复制");
    } catch {
      const start = box.value.indexOf(text);
      box.focus();
      box.setSelectionRange(start, start + text.length);
      status.textContent = t("已选中，请按 Ctrl / Cmd + C 复制");
    }
  }
  let snippets;
  const copy = button(
    footer,
    "copyCode",
    "复制搭配码",
    Copy,
    () => copyText(box.value),
    true,
  );
  const cssCopy = button(
    footer,
    "copyCss",
    "CSS",
    Copy,
    () => copyText(snippets[0]),
    true,
  );
  const tailwindCopy = button(
    footer,
    "copyTailwind",
    "Tailwind",
    Copy,
    () => copyText(snippets[1]),
    true,
  );
  const link = button(
    footer,
    "copyLink",
    "复制链接",
    Link,
    async () => {
      const url = new URL(location.href);
      url.search = "";
      url.hash = new URLSearchParams({ sample: sample.value, code: box.value });
      try {
        await navigator.clipboard.writeText(url.href);
        status.textContent = t("已复制");
      } catch {
        box.value = url.href;
        box.select();
        status.textContent = t("已选中，请按 Ctrl / Cmd + C 复制");
        link.disabled = true;
      }
    },
    true,
  );
  const sample = add(dialog, "select");
  sample.id = "linkSample";
  sample.setAttribute("aria-label", "样例");
  api.examples.forEach(([label], i) => sample.add(new Option(label, i)));
  dialog.insertBefore(sample, footer);
  const apply = button(footer, "applyCode", "应用", Check, importCode, true);
  apply.className = "primary";
  const files = add(dialog, "div");
  files.id = "files";
  button(files, "saveProject", "下载存档", Save, download, true);
  const input = add(document.body, "input");
  input.type = "file";
  input.accept = ".rollui,.json";
  input.hidden = true;
  input.id = "projectFile";
  button(
    files,
    "loadProject",
    "打开存档",
    FolderOpen,
    () => input.click(),
    true,
  );
  const homeOpen = button(
    document.querySelector("header"),
    "homeOpen",
    "打开存档",
    FolderOpen,
    () => input.click(),
    true,
  );
  homeOpen.className = "landing";
  add(
    dialog,
    "small",
    "私有存档含页面源码、预览依赖和历史记录，请勿公开分享。",
  );
  const shareStar = add(
    dialog,
    "a",
    "⭐ 帮省了 Token？去 GitHub 点颗 Star 支持开源 →",
  );
  shareStar.className = "starCta";
  shareStar.href = "https://github.com/yqy624/RollUI";
  shareStar.target = "_blank";
  shareStar.rel = "noopener noreferrer";
  let kind = "exact",
    request = 0;
  for (const [key, title] of Object.entries({
    exact: "精确码",
    portable: "通用码",
    part: "组件码",
    prompt: "AI 提示词",
    css: "CSS / Tailwind",
    import: "导入",
  })) {
    const b = add(tabs, "button", title);
    b.dataset.tab = key;
    b.onclick = () => switchTab(key);
  }
  function options(role) {
    select.replaceChildren();
    api.groups().forEach((g, i) => {
      if (role ? g.role !== role : !api.state().values[i]) return;
      const el = g.nodes[0];
      select.add(
        new Option(
          t(g.role) +
            " " +
            (i + 1) +
            " · " +
            (el.textContent.trim() || el.placeholder || "").slice(0, 20),
          i,
        ),
      );
    });
  }
  select.onchange = () => {
    if (kind === "part") generate();
  };
  function switchTab(key) {
    kind = key;
    request++;
    for (const b of tabs.children)
      b.classList.toggle("active", b.dataset.tab === key);
    box.readOnly = key !== "import";
    box.value = "";
    status.textContent = "";
    select.hidden = key !== "part";
    copy.hidden = key === "import";
    apply.hidden = key !== "import";
    link.hidden = sample.hidden = !(
      location.protocol.startsWith("http") && ["part", "portable"].includes(key)
    );
    link.disabled = true;
    cssCopy.hidden = tailwindCopy.hidden = key !== "css";
    const caption = t(
      key === "css"
        ? "复制代码"
        : key === "prompt"
          ? "复制提示词"
          : "复制搭配码",
    );
    copy.replaceChildren(
      createElement(Copy, { width: 17, height: 17 }),
      caption,
    );
    copy.title = caption;
    copy.setAttribute("aria-label", caption);
    box.classList.toggle("prompt", key === "prompt" || key === "css");
    if (key === "css") {
      snippets = designTokens(api);
      box.value = snippets.join("\n\n");
      status.textContent = t("页面样式变量和 Tailwind 主题已生成。");
      copy.disabled = false;
      return;
    }
    if (key === "prompt") {
      box.value = recipe(api);
      status.textContent = t("样式配方在本地生成，不含页面正文。");
      copy.disabled = false;
      return;
    }
    if (key === "import") {
      box.focus();
      return;
    }
    if (key === "part") options();
    generate();
  }
  function open() {
    if (!api.state()) return;
    api.close();
    sample.value = Math.max(0, api.sample());
    dialog.showModal();
    switchTab("exact");
  }
  async function generate() {
    const token = ++request;
    copy.disabled = true;
    try {
      const s = api.state(),
        gs = api.groups();
      let data = { kind };
      if (kind === "exact") {
        data.signature = await signature;
        data.state = snapshot(s);
      } else if (kind === "portable") {
        const map = new Map();
        gs.forEach((g, i) => {
          if (s.values[i] && !map.has(g.role))
            map.set(g.role, pack(s.values[i]));
        });
        check(
          map.size ||
            (s.vibe &&
              (s.stage || s.font != null || s.radius != null || s.density)),
          "还没有改动的组件",
        );
        data.styles = [...map];
        if (
          s.vibe &&
          (s.stage || s.font != null || s.radius != null || s.density)
        )
          data.theme = packTheme(s);
      } else {
        check(select.options.length, "还没有改动的组件");
        const i = +select.value;
        data.styles = [[gs[i].role, pack(s.values[i])]];
      }
      const code = await encode(data);
      if (token !== request) return;
      box.value = code;
      copy.disabled = false;
      link.disabled = code.length > 100000;
      status.textContent =
        kind === "exact"
          ? t("适用于同一份原稿，包含锁定状态。")
          : kind === "portable"
            ? english()
              ? data.styles.length + " types, first changed style per type."
              : "共 " + data.styles.length + " 类，每类采用首个已修改的款式。"
            : t("仅包含所选款式。");
    } catch (e) {
      if (token === request) {
        status.textContent = t(e.message);
        box.value = "";
      }
    }
  }
  let inspected = "";
  box.oninput = () => {
    inspected = "";
    select.hidden = true;
    status.textContent = "";
  };
  async function importCode(shared) {
    const auto = typeof shared === "string",
      code = auto ? shared : box.value.trim(),
      id = session;
    try {
      const data = await decode(code);
      if (id !== session) return;
      if (auto)
        check(["portable", "part"].includes(data.kind), "仅支持通用码和组件码");
      check(data && ["exact", "portable", "part"].includes(data.kind));
      if (data.kind === "exact") {
        check(
          data.signature === (await signature),
          "原稿不匹配，请打开相同页面或使用通用码",
        );
        api.restore(restore(data.state, api.list(data.state.single)));
      } else {
        const styles = data.styles;
        check(
          Array.isArray(styles) &&
            (styles.length > 0 ||
              (data.kind === "portable" && data.theme != null)) &&
            styles.length <= 30,
        );
        const gs = api.groups(),
          allowed = api.allowed();
        if (
          !auto &&
          data.kind === "part" &&
          (inspected !== code || select.hidden)
        ) {
          check(styles.length === 1);
          options(styles[0][0]);
          check(select.length, "页面里没有这种组件");
          inspected = code;
          select.hidden = false;
          status.textContent = t("选择目标后再次点击应用。");
          return;
        }
        const s = structuredClone(api.state());
        s.plan = null;
        const applyTheme =
          data.kind === "portable" && data.theme && !s.paletteLocked;
        if (applyTheme) Object.assign(s, readTheme(data.theme));
        const target =
          auto && data.kind === "part"
            ? gs.findIndex((g) => g.role === styles[0][0])
            : +select.value;
        let count = 0,
          matched = new Set();
        gs.forEach((g, i) => {
          if (!allowed.includes(i) || (data.kind === "part" && i !== target))
            return;
          const pair = styles.find((pair) => pair[0] === g.role);
          if (!pair) return;
          check(pair[1]);
          s.values[i] = unpack(g, pair[1]);
          count++;
          matched.add(g.role);
        });
        check(
          count || (applyTheme && !styles.length),
          "没有可替换的同类组件，请检查锁定状态",
        );
        api.restore(s);
        api.message(
          english()
            ? "Applied to " +
                count +
                " groups. Skipped " +
                (styles.length - matched.size) +
                " types."
            : "已应用 " +
                count +
                " 组，跳过 " +
                (styles.length - matched.size) +
                " 类",
        );
      }
      dialog.close();
    } catch (e) {
      const msg = t(
        e.message.length < 60 && /[\u4e00-\u9fff]/.test(e.message)
          ? e.message
          : "无法解析搭配码",
      );
      if (auto) api.message(msg);
      else status.textContent = msg;
    }
  }
  function hide() {
    shelf.hidden = true;
    observer?.disconnect();
    rail.replaceChildren();
    historyBtn.classList.remove("on");
    stopCompare();
  }
  function stopCompare() {
    compareId = null;
    document.getElementById("pairView")?.remove();
  }
  function preview(container, entry, width, onPaint) {
    const f = api.frame();
    f.title = entry.id ? t("方案") + " " + entry.id : t("原稿");
    const docBase = base;
    f.onload = () => {
      if (!f.isConnected || docBase !== base) return;
      const d = f.contentDocument;
      const nodes = d.body.querySelectorAll("*");
      const groups = api.list(entry.data.single).map((g) => ({
        ...g,
        nodes: g.nodes.map((el) => nodes[docBase.index.get(el)]),
      }));
      const previewState = restore(entry.data, groups);
      mount(groups, previewState.values, previewState.stage, previewState);
      onPaint?.(d, groups);
    };
    f.srcdoc = base.html;
    container.append(f);
    f.style.width = width + "px";
    f.style.height =
      Math.ceil((container.clientHeight * width) / container.clientWidth) +
      "px";
    f.style.transform = "scale(" + container.clientWidth / width + ")";
  }
  function pair(entry) {
    stopCompare();
    compareId = entry.id;
    const host = add($("viewport"), "div");
    host.id = "pairView";
    for (const [label, item] of [
      [t("当前"), { data: snapshot(api.state()) }],
      [t("对比") + " · " + entry.id, entry],
    ]) {
      const part = add(host, "div");
      add(part, "strong", label);
      const canvas = add(part, "div");
      preview(canvas, item, api.doc().documentElement.clientWidth);
    }
    button(host, "closePair", t("关闭对比"), X, stopCompare);
  }
  function star(entry) {
    entry.star = !entry.star;
    sync();
    if (entry.star) api.message("已收藏 · 下载存档可跨会话保留");
  }
  function sync() {
    favorite.classList.toggle(
      "on",
      !!entries.find((e) => e.id === selected)?.star,
    );
    if (!shelf.hidden) draw();
  }
  function draw() {
    stopCompare();
    observer?.disconnect();
    rail.replaceChildren();
    historyBtn.classList.add("on");
    filter.classList.toggle("on", filtered);
    observer = new IntersectionObserver(
      (changes) => {
        for (const c of changes) {
          const el = c.target,
            entry = entries.find((e) => e.id === +el.dataset.entry);
          if (c.isIntersecting && entry && !el.firstChild)
            preview(
              el,
              entry,
              Math.max(360, api.doc().documentElement.clientWidth),
            );
          if (!c.isIntersecting) el.replaceChildren();
        }
      },
      { root: rail },
    );
    for (const entry of [...entries].reverse()) {
      if (filtered && !entry.star) continue;
      const item = add(rail, "div");
      item.classList.toggle("current", selected === entry.id);
      const thumb = add(item, "button");
      thumb.dataset.entry = entry.id;
      thumb.title = t("恢复方案") + " " + entry.id;
      thumb.onclick = () => {
        selected = entry.id;
        api.restore(restore(entry.data, api.list(entry.data.single)), false);
        sync();
      };
      observer.observe(thumb);
      const tools = add(item, "div");
      add(tools, "span", entry.id ? "#" + entry.id : t("原稿"));
      button(tools, "", "收藏", Heart, () => star(entry)).classList.toggle(
        "on",
        entry.star,
      );
      button(tools, "", "对比", Columns2, () => pair(entry));
      if (entry.id)
        button(tools, "", "删除", Trash2, () => {
          entries = entries.filter((e) => e !== entry);
          if (selected === entry.id) selected = -1;
          sync();
        });
    }
    if (!rail.children.length) add(rail, "span", t("暂无收藏"));
  }
  function favoriteCandidate(s) {
    const data = snapshot(s);
    let entry = entries.find(
      (e) => JSON.stringify(e.data) === JSON.stringify(data),
    );
    if (!entry) entries.push((entry = { data, id: ++sequence }));
    entry.star = true;
    sync();
  }
  function record() {
    if (!base || !api.state()) return;
    stopCompare();
    const data = snapshot(api.state());
    const old = entries.find((e) => e.id === selected);
    if (!old || JSON.stringify(data) !== JSON.stringify(old.data)) {
      selected = ++sequence;
      entries.push({ data, id: selected, star: false });
      if (entries.filter((e) => e.id && !e.star).length > 30)
        entries.splice(
          entries.findIndex((e) => e.id && !e.star),
          1,
        );
    }
    sync();
  }
  function download() {
    record();
    writeArchive({});
  }
  function writeArchive(overrides) {
    const data = {
      version: 4,
      raw,
      name,
      dependencies: base.dependencies,
      entries,
      selected,
      sequence,
      ...overrides,
    };
    const blob = new Blob([JSON.stringify(data)], { type: "application/json" });
    if (blob.size > 32000000) {
      if (overrides.checkWidth) throw Error("size");
      status.textContent = t("存档过大，请先删除部分历史");
      return;
    }
    const a = document.createElement("a");
    a.download = name.replace(/\.(html?|[jt]sx|vue)$/i, "") + ".rollui";
    a.href = URL.createObjectURL(blob);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }
  input.onchange = () => {
    const file = input.files[0];
    input.value = "";
    if (file) load(file);
  };
  async function load(file) {
    try {
      check(file.size <= 32000000, "存档超过 32 MB");
      const p = JSON.parse(await file.text());
      check(
        p.version === 4 &&
          typeof p.name === "string" &&
          typeof p.raw === "string" &&
          p.raw.length <= 5242880 &&
          Array.isArray(p.entries) &&
          p.entries.length &&
          p.entries[0].id === 0 &&
          Number.isSafeInteger(p.sequence),
      );
      const ids = new Set();
      for (const e of p.entries) {
        check(
          Number.isSafeInteger(e.id) &&
            e.id >= 0 &&
            e.id <= p.sequence &&
            !ids.has(e.id) &&
            typeof e.star === "boolean",
        );
        ids.add(e.id);
      }
      check(ids.has(p.selected));
      const group = archivedFolder(p);
      dialog.close();
      api.load(p, group);
    } catch {
      if (dialog.open) status.textContent = t("存档无效");
      else api.message("存档无效");
    }
  }
  async function start(source, filename, html, p, dependencies) {
    const id = ++session;
    hide();
    filtered = false;
    raw = source;
    name = filename;
    entries = [];
    selected = sequence = 0;
    const nodes = [...api.doc().body.querySelectorAll("*")];
    base = { html, dependencies, index: new Map(nodes.map((n, i) => [n, i])) };
    signature = digest(
      JSON.stringify([
        source,
        api
          .groups()
          .map((g) => [g.role, g.nodes.map((n) => base.index.get(n))]),
      ]),
    );
    entries.push({ id: 0, data: snapshot(api.state()), star: false });
    sync();
    if (p) {
      try {
        await ready;
        if (id !== session) return;
        const lists = [api.list(false), api.list(true)];
        for (const e of p.entries) restore(e.data, lists[+e.data.single]);
        const current = p.entries.find((e) => e.id === p.selected);
        entries = p.entries;
        sequence = p.sequence;
        selected = p.selected;
        api.restore(
          restore(current.data, lists[+current.data.single]),
          false,
          true,
        );
        sync();
        api.message("存档已恢复");
      } catch {
        api.message("页面结构不匹配，已打开原稿");
      }
    }
  }
  return {
    saveReference(s, checkWidth) {
      const items = [entries[0]];
      if (s) items.push({ id: 1, data: snapshot(s), star: true });
      writeArchive({entries:items,selected:items.length-1,sequence:items.length-1,checkWidth});
    },
    favoriteCandidate,
    previewCard: (box, s, w, onPaint) =>
      preview(box, { data: snapshot(s) }, w, onPaint),
    record,
    start,
    load,
    hide,
    stopCompare,
    preview: importCode,
  };
}
