import { add, windowFor } from "./handoff.js";
import { english } from "./i18n.js";
import { mount } from "./templates.js";
import { raster } from "./blueprint-page.js";
import { survey, compareSurveys } from "./checks.js";

const s = (zh, en) => (english() ? en : zh);
const labels = {
  overflow: ["页面横向溢出", "Page overflow"],
  lock: ["保护区域变化", "Protected area changed"],
  covered: ["控件中心被遮挡", "Control center covered"],
  clip: ["内容裁切", "Clipped content"],
  visibility: ["可见性变化", "Visibility changed"],
  target: ["局部调整", "Local edit"],
  uncertain: ["需确认对应元素", "Match needed"],
  new: ["新增", "New"],
  resolved: ["已消除", "Resolved"],
  existing: ["原有", "Existing"],
  unknown: ["未验证", "Unverified"],
  review: ["目标", "Target"],
  expected: ["预期变化", "Expected"],
  unrelated: ["没有可确认的对应控件", "No verified matching controls"],
  unavailable: ["缺少样式或外部资源", "Missing styles or assets"],
};
const label = (k) => s(...labels[k]);
function button(parent, id, text, fn) {
  const b = add(parent, "button", text, id);
  b.onclick = fn;
  return b;
}
function download(name, text) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([text], { type: "text/plain;charset=utf-8" }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

export function comparePairs(api, round) {
  const d = windowFor("pairs", s("前后对照", "Before & after"));
  const local = (title, state) => ({
    title,
    state,
    html: api.page.html,
    warnings: api.warnings,
    local: true,
  });
  const choices = [
    local(s("原稿", "Original")),
    local(s("当前单页", "Current"), api.state),
    ...(round?.cards || []).map((c, i) =>
      local("ABCD"[i] + (c.held ? s(" · 已留住", " · Kept") : ""), c.next),
    ),
  ];
  const held = round?.cards.findIndex((c) => c.held) ?? -1;
  const sides = [
    held >= 0 ? held + 2 : api.page.reference ? 1 : 0,
    round ? (held === 0 ? 3 : 2) : api.page.reference ? 0 : 1,
  ];
  const toolbar = add(d, "div", null, "pairTools");
  const picks = [];
  const pickers = [],
    inputs = [],
    versions = [0, 0];
  const error = add(d, "p", null, "pairError");
  error.setAttribute("role", "alert");
  const main = add(d, "div", null, "pairMain");
  const grid = add(main, "div", null, "pairGrid");
  const side = add(main, "aside", null, "pairReport");
  const settings = add(side, "div", null, "pairSettings");
  const wide = add(settings, "select", null, "pairWide");
  wide.setAttribute("aria-label", s("第二行宽度", "Second row width"));
  for (const w of [1440, 768]) wide.add(new Option("390 + " + w, w));
  wide.value = api.page.checkWidth;
  wide.onchange = draw;
  const syncLabel = add(settings, "label");
  const sync = add(syncLabel, "input", null, "pairSync");
  sync.type = "checkbox";
  syncLabel.append(s("同步滚动", "Sync scroll"));
  const summary = add(side, "p", null, "pairSummary");
  summary.setAttribute("role", "status");
  const stats = add(side, "div", null, "pairStats");
  const results = add(side, "div", null, "pairList");
  const note = add(side, "textarea", null, "pairNote");
  note.maxLength = 800;
  note.rows = 2;
  note.placeholder = s("补充复查要求（可选）", "Add a check (optional)");
  note.setAttribute("aria-label", note.placeholder);
  const actions = add(side, "div", null, "pairActions");
  const save = button(actions, "pairSave", s("存参照", "Save baseline"), () => {
    const item = choices[sides[0]];
    if (
      item.local &&
      confirm(
        s(
          "保存左侧参照为私有 .rollui 存档，包含原始源码及相关资源。请妥善保管。",
          "Save the left reference as a private .rollui file including source and related assets?",
        ),
      )
    ) {
      try {
        api.archive.saveReference(item.state, +wide.value);
      } catch {
        error.textContent = s("存档过大", "Archive too large");
      }
    }
  });
  const exportCheck = button(
    actions,
    "pairExport",
    s("导出复查单", "Save checklist"),
    () => {
      const lines = [
        s("RollUI · 静态复查", "RollUI · Static review"),
        summary.textContent,
        note.value.trim(),
      ];
      for (const item of issues)
        if (!item.ignored && !["resolved", "expected"].includes(item.status))
          lines.push(describe(item));
      lines.push(
        s(
          "在实际应用中复核键盘、提交、失败与重试。未执行真实业务测试。",
          "Check keyboard, submission, failure and retry in the running app. Live behavior untested.",
        ),
      );
      download("rollui-check.txt", lines.filter(Boolean).join("\n"));
    },
  );
  exportCheck.className = "primary";
  add(
    side,
    "small",
    s(
      "仅静态检查 · 点结果定位。真实交互未验证。",
      "Static only · select a finding to locate it. Live behavior untested.",
    ),
  );
  let generation = 0,
    issues = [],
    locate = null;
  const mappings = new Map(),
    expected = new Map();
  const resize = new ResizeObserver((entries) => {
    for (const { target: box } of entries) fit(box);
  });
  d.addEventListener("close", () => {
    generation++;
    resize.disconnect();
  });
  for (const i of [0, 1]) {
    const group = add(toolbar, "div");
    const title = i ? s("新版", "After") : s("参照", "Before");
    add(group, "strong", title);
    const select = add(group, "select", null, "pairPick" + i);
    select.setAttribute("aria-label", title);
    pickers.push(select);
    select.onchange = () => {
      versions[i]++;
      switchTo(i, +select.value);
    };
    const input = add(group, "input", null, "pairFile" + i);
    input.type = "file";
    input.hidden = true;
    input.accept = ".html,.htm,.jsx,.tsx,.vue,.png,.jpg,.jpeg,.webp";
    inputs.push(input);
    input.onchange = () => {
      load(i, input.files[0]);
      input.value = "";
    };
    const b = button(group, "pairImport" + i, s("导入", "Import"), () =>
      input.click(),
    );
    b.title = s(
      "页面或截图，也可拖入对应一列",
      "Page or screenshot. You can also drop onto this column.",
    );
    if (round)
      picks.push(
        button(group, "pairChoose" + i, s("选这套", "Pick"), () => {
          const item = choices[sides[i]];
          if (!item.local || sides[i] < 2) return;
          d.close();
          api.pick(structuredClone(item.state));
        }),
      );
    drops(group, i);
  }
  function updateOptions() {
    pickers.forEach((p, i) => {
      p.replaceChildren();
      choices.forEach((item, k) => p.add(new Option(item.title, k)));
      p.value = sides[i];
    });
  }
  function switchTo(i, key) {
    if (sides[i] === key) return;
    sides[i] = key;
    mappings.clear();
    expected.clear();
    if (!i || choices[key].image) note.value = "";
    updateOptions();
    draw();
  }
  function drops(box, i) {
    box.ondragover = (e) => e.preventDefault();
    box.ondrop = (e) => {
      e.preventDefault();
      e.stopPropagation();
      load(i, e.dataTransfer.files[0]);
    };
  }
  async function load(i, file) {
    if (!file) return;
    const seq = ++versions[i];
    try {
      const item = { title: file.name };
      if (/\.(png|jpe?g|webp)$/i.test(file.name)) {
        item.image = await raster(file);
      } else {
        if (
          !/\.(html?|jsx|tsx|vue)$/i.test(file.name) ||
          file.size > 5242880 ||
          !file.size
        )
          throw Error();
        const text = new TextDecoder("utf-8", { fatal: true }).decode(
          await file.arrayBuffer(),
        );
        const { html, warnings } = api.prepare(text, file.name);
        Object.assign(item, { html, warnings });
      }
      if (!d.open || seq !== versions[i]) return;
      // Recycle unused imports without changing either selected version.
      const at = choices.findIndex(
        (c, k) => c.column === i && !sides.includes(k),
      );
      item.column = i;
      const key = at < 0 ? choices.length : at;
      choices[key] = item;
      switchTo(i, key);
    } catch {
      if (seq === versions[i])
        error.textContent = s(
          "导入失败。请选择有效的 HTML、JSX、TSX、Vue 或截图，已保留原稿。",
          "Invalid page or screenshot. Previous selection kept.",
        );
    }
  }
  function fit(box) {
    const f = box.querySelector("iframe");
    if (!f) return;
    const scale = Math.min(1, box.clientWidth / parseInt(f.style.width));
    if (!scale) return;
    f.style.transform = "scale(" + scale + ")";
    f.style.left =
      (box.clientWidth - parseInt(f.style.width) * scale) / 2 + "px";
    f.style.height = Math.ceil(box.clientHeight / scale) + "px";
  }
  function cell(i, width) {
    const box = add(grid, "section");
    const item = choices[sides[i]];
    add(box, "strong", item.title + " · " + width);
    const area = add(box, "div");
    area.className = "pairView";
    drops(area, i);
    return area;
  }
  function showImages(items) {
    grid.classList.add("images");
    const [a, b] = items.map((x) => x.image);
    const valid = a && b && a.width === b.width && a.height === b.height;
    summary.textContent = valid
      ? s(
          "同尺寸截图 · 点图标记位置。仅供目视核对。",
          "Same size · click to annotate. Visual review only.",
        )
      : a && b
        ? s("截图尺寸不一致 · 未验证", "Image sizes differ · unverified")
        : s(
            "请在另一侧导入截图 · 未验证",
            "Import the other screenshot · unverified",
          );
    for (const [i, img] of [a, b].entries()) {
      const area = cell(i, img ? img.width + " × " + img.height : "—");
      if (!img) {
        button(area, "", s("选择截图", "Choose screenshot"), () =>
          inputs[i].click(),
        );
        continue;
      }
      const holder = add(area, "div");
      holder.className = "pairImage";
      const canvas = add(holder, "canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      canvas.getContext("2d").drawImage(img, 0, 0);
      canvas.onclick = (e) => {
        const x = Math.round((e.offsetX * img.width) / canvas.clientWidth),
          y = Math.round((e.offsetY * img.height) / canvas.clientHeight);
        const mark = add(holder, "i");
        mark.style.left = (x * 100) / img.width + "%";
        mark.style.top = (y * 100) / img.height + "%";
        const annotation =
          (i ? s("新版", "After") : s("参照", "Before")) +
          " (" +
          x +
          ", " +
          y +
          ") ";
        note.value = (note.value + "\n" + annotation).trimStart().slice(0, 800);
        note.focus();
      };
    }
  }
  function view(item, i, w, token) {
    const box = cell(i, w + "px");
    const f = api.frame();
    f.title = item.title + " · " + w + "px";
    f.style.width = w + "px";
    const loaded = new Promise((resolve) => {
      f.onload = () => resolve();
      f.srcdoc = item.html;
      box.append(f);
      fit(box);
      resize.observe(box);
    });
    return loaded.then(() => {
      if (!d.open || token !== generation) return;
      const doc = f.contentDocument,
        nodes = doc.body.querySelectorAll("*");
      const local = api.groups.map((g) => ({
        ...g,
        nodes: g.nodes.map((n) => nodes[api.page.index.get(n)]),
      }));
      const state = item.state;
      if (state) mount(local, state.values, state.stage, state);
      add(
        doc.head,
        "style",
        "*{animation:none!important;transition:none!important;scroll-behavior:auto!important}",
      );
      drops(doc, i);
      doc.addEventListener(
        "click",
        (e) => {
          e.preventDefault();
          if (!locate || i !== 1 || locate.width !== w) return;
          const row = locate.right.records.find(
            (r) => r.el === e.target || r.el.contains(e.target),
          );
          if (row) {
            mappings.set(w + ":" + locate.a.index, row.index);
            draw();
          }
        },
        true,
      );
      doc.addEventListener("submit", (e) => e.preventDefault());
      return { doc, nodes, f };
    });
  }
  function describe(r) {
    return [
      r.width + "px",
      label(r.status),
      label(r.kind),
      r.a || r.b ? (r.a || r.b).tag + " #" + ((r.a || r.b).index + 1) : "",
      r.delta,
    ]
      .filter(Boolean)
      .join(" · ");
  }
  function focus(r) {
    for (const [row, view] of [
      [r.a, r.left],
      [r.b, r.right],
    ]) {
      if (!row && r.kind !== "overflow") continue;
      const el = row?.el || view.doc.scrollingElement;
      if (row) el.scrollIntoView({ block: "center", inline: "center" });
      else el.scrollLeft = el.scrollWidth;
      el.animate(
        [
          { outline: "3px solid #ff542b", outlineOffset: "-3px" },
          { outline: "3px solid transparent", outlineOffset: "-3px" },
        ],
        { duration: 1800 },
      );
    }
  }
  function report() {
    results.replaceChildren();
    const pending = issues.filter(
      (r) => !r.ignored && !["resolved", "review"].includes(r.status),
    );
    summary.textContent =
      s("待核对 ", "Review ") +
      pending.length +
      s(" 项 · 首屏抽查遮挡", " items · first-screen occlusion sample");
    if (!issues.length)
      summary.textContent = s(
        "未检出溢出等风险 · 仅静态抽查",
        "No findings in static sample",
      );
    for (const r of issues) {
      const row = add(results, "div");
      row.dataset.kind = r.kind;
      row.dataset.status = r.status;
      const b = button(row, "", describe(r), () => focus(r));
      b.className = "pairLocate";
      if (r.kind === "uncertain" && r.a) {
        button(row, "", s("指定", "Match"), () => {
          locate = r;
          focus(r);
          error.textContent = s(
            "请在新版 " + r.width + "px 点对应控件。",
            "Select its counterpart in the " + r.width + "px after view.",
          );
        });
      } else if (["new", "existing"].includes(r.status)) {
        const reason = expected.get(r.key) || "";
        r.ignored = !!reason;
        if (reason) row.title = reason;
        const accept = button(
          row,
          "",
          reason ? s("撤回", "Undo") : s("预期", "Expected"),
          () => {
            if (reason) expected.delete(r.key);
            else {
              const why = prompt(
                s("记录本次预期变化的原因", "Why is this change expected?"),
              )?.trim();
              if (!why) return;
              expected.set(r.key, why.slice(0, 240));
            }
            r.ignored = expected.has(r.key);
            report();
          },
        );
        accept.setAttribute("aria-pressed", !!reason);
      }
    }
  }
  async function draw() {
    const token = ++generation;
    locate = null;
    issues = [];
    resize.disconnect();
    error.textContent = "";
    grid.replaceChildren();
    stats.replaceChildren();
    results.replaceChildren();
    grid.classList.remove("images");
    const items = sides.map((k) => choices[k]);
    const images = items.some((x) => x.image);
    exportCheck.disabled = false;
    save.hidden = !items[0].local;
    picks.forEach((b, i) => (b.hidden = !items[i].local || sides[i] < 2));
    wide.disabled = sync.disabled = images;
    if (images) return showImages(items);
    summary.textContent = s("本地测量中…", "Measuring locally…");
    exportCheck.disabled = true;
    try {
      const widths = [390, +wide.value];
      const views = await Promise.all(
        widths.flatMap((w) => items.map((item, i) => view(item, i, w, token))),
      );
      if (!d.open || token !== generation) return;
      const same = items.every((item) => item.local);
      const locks = items.map(
        (item) =>
          item.state?.locks.flatMap((j) =>
            api.groups[j].nodes.map((n) => api.page.index.get(n)),
          ) || [],
      );
      const tags = new Set();
      for (const item of items) {
        for (const e of item.state?.edits || []) tags.add(e.tag);
        for (const k of item.state?.locks || [])
          for (const n of api.groups[k].nodes) tags.add(n.localName);
      }
      for (const [index, width] of widths.entries()) {
        const [left, right] = views
          .slice(index * 2, index * 2 + 2)
          .map(({ doc, nodes }, i) => {
            const ids = (items[i].state?.edits || [])
              .filter((e) => !e.phone || width <= 640)
              .map((e) => e.index);
            return survey(
              doc,
              nodes,
              same ? locks.flat() : locks[i],
              ids,
              tags,
            );
          });
        const heights = [left, right].map(
          (v) => v.doc.documentElement.scrollHeight,
        );
        add(
          stats,
          "div",
          width +
            "px · " +
            s("页面高度 ", "Page height ") +
            heights.join(" → ") +
            "px",
        );
        let scrolling = false;
        for (const [from, to] of [
          [left, right],
          [right, left],
        ])
          from.doc.addEventListener("scroll", () => {
            if (!sync.checked || scrolling) return;
            scrolling = true;
            const a = from.doc.scrollingElement,
              b = to.doc.scrollingElement;
            b.scrollTop =
              (a.scrollTop / Math.max(1, a.scrollHeight - a.clientHeight)) *
              (b.scrollHeight - b.clientHeight);
            requestAnimationFrame(() => (scrolling = false));
          });
        const manual = new Map();
        for (const a of left.records)
          if (mappings.has(width + ":" + a.index))
            manual.set(a.index, mappings.get(width + ":" + a.index));
        const rows = compareSurveys(left, right, same, manual);
        if (
          !same &&
          (!left.records.some((r) => r.visible) ||
            !right.records.some((r) => r.visible))
        )
          rows.push({ kind: "unrelated", status: "unknown" });
        if (
          items.some((x) =>
            x.warnings.some((v) =>
              /缺少外部样式|外部资源可能缺失|外部图片未载入/.test(v),
            ),
          )
        )
          rows.push({ kind: "unavailable", status: "unknown" });
        for (const r of rows) {
          const key = JSON.stringify([
            width,
            r.kind,
            r.status,
            r.a?.index,
            r.b?.index,
            r.delta,
          ]);
          issues.push({
            ...r,
            left,
            right,
            width,
            key,
            ignored: expected.has(key),
          });
        }
      }
      issues.sort(
        (a, b) => Number(b.kind === "target") - Number(a.kind === "target"),
      );
      report();
      exportCheck.disabled = false;
    } catch {
      if (d.open && token === generation)
        summary.textContent = s(
          "无法比较 · 未验证",
          "Comparison unavailable · unverified",
        );
    }
  }
  updateOptions();
  draw();
}
