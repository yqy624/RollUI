import { holdButton } from "./hold.js";
import { nodes, variants, identity } from "./blueprint-layout.js";
import { element, say as s, pageStyle } from "./blueprint-page.js";
import { interact } from "./interaction.js";
import { english } from "./i18n.js";

export function board({
  root,
  stage,
  panel,
  frame,
  design,
  button,
  pick,
  back,
  notice,
}) {
  const grid = element("div", stage);
  grid.className = "bp-grid";
  const names = [
    s("即时反馈", "Instant"),
    s("先确认", "Confirm"),
    s("侧栏详情", "Details"),
    s("操作记录", "Activity"),
  ];
  const rows = [];
  let large = null,
    tapLock = false;
  const mode = element("select", panel);
  mode.id = "bpOutcome";
  mode.setAttribute("aria-label", s("模拟结果", "Demo result"));
  for (const [value, name] of [
    ["auto", s("自动校验", "Validate")],
    ["success", s("模拟成功", "Success")],
    ["fail", s("模拟失败", "Failure")],
    ["timeout", s("模拟超时", "Timeout")],
  ]) {
    element("option", mode, name).value = value;
  }
  const toggle = button(panel, s("点按锁定", "Tap to lock"), () => {
    tapLock = !tapLock;
    toggle.setAttribute("aria-pressed", tapLock);
    toggle.textContent = tapLock
      ? s("恢复交互", "Try controls")
      : s("点按锁定", "Tap to lock");
  });
  function zoom(c) {
    large = large === c ? null : c;
    grid.classList.toggle("large", !!large);
    for (const row of rows) {
      row.card.hidden = !!large && row !== large;
      row.zoom.textContent =
        row === large ? s("缩小", "Back") : s("放大", "Expand");
    }
  }
  function mount(c, option, carry = false) {
    const { i, box, card } = c;
    c.option = option;
    option.variant = i;
    const old = box.querySelector("iframe")?.contentDocument;
    const fields = new Map();
    if (carry && old)
      for (const f of old.querySelectorAll("input,select")) {
        fields.set(
          f.closest("[data-tile]").dataset.tile + ":" + f.dataset.index,
          [f.value, f.checked],
        );
      }
    const iframe = frame();
    iframe.title = "ABCD"[i] + " · " + names[i];
    const labels = () => {
      const locked = nodes(option).filter((n) => n.locked).length;
      c.caption.textContent =
        iframe.title + (locked ? " · " + s("锁 ", "Lock ") + locked : "");
    };
    labels();
    box.replaceChildren(iframe);
    // Start with a blank sandbox. Adopt only RollUI-generated elements, so
    // each frame has its own native controls without copying the source HTML.
    const doc = iframe.contentDocument;
    doc.documentElement.lang = english() ? "en" : "zh-CN";
    const style = doc.createElement("style");
    style.textContent =
      "body{margin:0;overscroll-behavior:contain;font-family:system-ui,sans-serif}" +
      pageStyle +
      '[data-tile]{cursor:pointer}[data-tile]:hover{outline:1px solid #3265d8;outline-offset:-1px}[data-locked]{box-shadow:inset 0 0 0 3px #16886c}[data-locked]:after{content:"";position:absolute;inset:0;pointer-events:none;box-shadow:inset 0 0 0 3px #16886c}';
    doc.head.append(style);
    const { page, parts } = design.render(option, false, true);
    doc.body.append(page);
    function paintLocks(n, locked = false) {
      n.children?.forEach((child) => paintLocks(child, locked || !!n.locked));
      if (!n.children) locks.set(n, locked || !!n.locked);
    }
    const locks = new Map();
    function updateLocks() {
      paintLocks(option);
      for (const [el, n] of parts)
        if (!n.children) el.toggleAttribute("data-locked", locks.get(n));
      labels();
    }
    updateLocks();
    for (const f of doc.querySelectorAll("input,select")) {
      const state = fields.get(
        f.closest("[data-tile]").dataset.tile + ":" + f.dataset.index,
      );
      if (state) {
        f.value = state[0];
        f.checked = state[1];
      }
    }
    interact(doc, box, i, {
      en: english(),
      design: true,
      outcome: () => mode.value,
      tapLock: () => tapLock,
      lock(e) {
        const tile = e
          .composedPath()
          .find((el) => el.hasAttribute?.("data-tile"));
        const n = parts.get(tile);
        if (!n) return;
        const parent = nodes(option).find(
          (p) => p.locked && nodes(p).includes(n),
        );
        if (parent) parent.locked = false;
        else n.locked = true;
        updateLocks();
        notice(
          parent
            ? s("已解锁本格组件", "Unlocked in this design")
            : s(
                "本格已锁定，再抽保留。选这套后保存锁定。",
                "Locked in this design. Choose it to keep the lock.",
              ),
        );
      },
    });
    doc.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && large) zoom(c);
      if (
        e.code === "Space" &&
        !e.target.closest("input,textarea,select,button") &&
        !e.repeat
      ) {
        e.preventDefault();
        redraw();
      }
    });
    card.dataset.ready = "true";
  }
  function reroll(c) {
    if (c.held)
      return notice(
        s("已留住这格，取消后可再抽。", "Release this slot to roll it."),
      );
    const key = (tree) => nodes(tree).map(identity).join("/");
    const taken = new Set(
      rows.filter((other) => other !== c).map((other) => key(other.option)),
    );
    const pool = variants(c.option, 1);
    // Try a bounded number of alternatives, including when a neighbor is pinned.
    if (pool.length && taken.has(key(pool[0])))
      pool.push(...variants(c.option, 3));
    const next = pool.find((option) => !taken.has(key(option))) || pool[0];
    if (next) mount(c, next, true);
    else
      notice(
        s(
          "当前分组没有可换位置，仍可比较四种交互。",
          "Layout fixed. You can still compare interactions.",
        ),
      );
  }
  function redraw() {
    for (const c of rows) if (large ? c === large : !c.held) reroll(c);
  }
  button(panel, s("换一批", "Roll again"), redraw, "bpAgain").className =
    "primary";
  button(panel, s("返回编辑", "Back"), back, "bpBack");
  const options = [root, ...variants(root, 3)];
  for (let i = 0; i < 4; i++) {
    const card = element("div", grid);
    const header = element("div", card);
    header.className = "bp-cardbar";
    const caption = element("strong", header);
    const c = { card, i, caption };
    rows.push(c);
    button(header, s("选这套", "Choose"), () => pick(c.option)).className =
      "bp-choose";
    button(header, s("重置", "Reset"), () => mount(c, c.option));
    button(header, s("再抽", "Roll"), () => reroll(c));
    c.zoom = button(header, s("放大", "Expand"), () => zoom(c));
    holdButton(header, c, () => rows, notice);
    c.box = element("div", card);
    c.box.className = "bp-live";
    mount(c, structuredClone(options[i % options.length]));
  }
  notice(
    s(
      "图钉留住方案，空格继续抽 · 左键交互，右键锁定。仅本地模拟，请用演示密码 demo123。",
      "Click to try, right-click to lock. Use demo123. Local simulation only. Avoid private data.",
    ),
  );
  return redraw;
}
