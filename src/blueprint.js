import { propose, partitionWithModel } from "./blueprint-model.js";
import { board } from "./blueprint-board.js";
import { interact } from "./interaction.js";
import { english } from "./i18n.js";
import { modelPanel } from "./model-panel.js";
import { windowFor } from "./handoff.js";
import { intersects } from "./blueprint-fields.js";
import {
  actions,
  behaviors,
  divide,
  identity,
  leafCount,
  nodes,
  rect,
  variants,
  frozen,
} from "./blueprint-layout.js";
import {
  element,
  readDesign,
  say as s,
  pageStyle,
  place,
} from "./blueprint-page.js";
import { serialize } from "./transplant.js";

function button(parent, text, click, id) {
  const b = element("button", parent, text);
  if (id) b.id = id;
  b.onclick = click;
  return b;
}
function shell(title) {
  const dialog = element("dialog", document.body);
  dialog.className = "bp-dialog";
  dialog.setAttribute("aria-label", title);
  const bar = element("div", dialog);
  bar.className = "bp-bar";
  element("strong", bar, title);
  const body = element("div", dialog);
  body.className = "bp-body";
  dialog.onclose = () => dialog.remove();
  return { dialog, bar, body };
}
export function tryPage(doc, frame) {
  if (!doc) return;
  const { dialog, bar, body } = shell(s("交互预览", "Try page"));
  element(
    "span",
    bar,
    s(
      "可输入、勾选和展开。脚本和提交已禁用，关闭后清空。",
      "Try inputs, options and disclosures. No scripts or submission. Closing discards changes.",
    ),
  );
  button(bar, s("关闭", "Close"), () => dialog.close(), "tryClose");
  const f = frame();
  f.title = dialog.getAttribute("aria-label");
  if (doc.defaultView.innerWidth)
    f.style.maxWidth = doc.defaultView.innerWidth + "px";
  f.style.marginInline = "auto";
  f.onload = () => {
    const copy = f.contentDocument;
    body.style.position = "relative";
    interact(copy, body, 0, { en: english() });
    copy.addEventListener(
      "click",
      (e) => {
        if (e.composedPath().some((n) => n.matches?.("button,[type=submit]")))
          bar.querySelector("span").textContent = s(
            "本地模拟，未执行脚本或提交数据。",
            "Local simulation. No scripts or data submission.",
          );
      },
      true,
    );
  };
  f.srcdoc = "<!doctype html>" + serialize(doc);
  body.append(f);
  dialog.showModal();
}

function download(filename, data, type) {
  const link = element("a");
  link.href = URL.createObjectURL(new Blob([data], { type }));
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
export async function openDesign(file, frame, message, sample = false) {
  let design;
  try {
    design = await readDesign(file);
  } catch (e) {
    return message(
      e.message === "size"
        ? s(
            "图片限 12 MB、1600 万像素，单边不超过 16384 像素",
            "Image limit 12 MB, 16 MP and 16384 px per edge",
          )
        : s(
            "无法读取设计图，请使用 PNG、JPG、WebP 或有效的设计图存档",
            "Choose a PNG, JPEG, WebP or a valid design project",
          ),
    );
  }
  if (document.querySelector("dialog[open]")) return;
  const { source, original } = design;
  const base = file.name.replace(/(\.rollui-design\.json|\.[^.]+)$/i, "");
  const { dialog, bar, body } = shell(s("设计图", "Design image"));
  dialog.id = "blueprint";
  element("style", dialog, pageStyle);
  const meta = element("span", bar);
  const history = [];
  let root = design.tree,
    selected = nodes(root).find((n) => !n.children);
  let redraw;
  let mode = "edit",
    tool = "",
    dirty = false,
    parts,
    index = 0;
  const stage = element("div", body);
  stage.className = "bp-stage";
  const panel = element("div", body);
  panel.className = "bp-panel";
  const status = element("div", dialog);
  status.className = "bp-status";
  status.setAttribute("role", "status");
  const notice = (text) => (status.textContent = text);
  const undo = button(bar, s("撤销", "Undo"), back, "bpUndo");
  const scale = button(
    bar,
    "1:1",
    () => {
      const full = stage.classList.toggle("bp-full");
      scale.setAttribute("aria-pressed", full);
      if (mode === "edit")
        stage
          .querySelector(".bp-picked")
          ?.scrollIntoView({ block: "nearest", inline: "nearest" });
    },
    "bpSize",
  );
  scale.setAttribute("aria-pressed", "false");
  scale.title = s("切换原始像素尺寸", "Toggle actual pixels");
  stage.style.setProperty("--bp-width", source.width + "px");
  const compare = button(
    bar,
    s("看原图", "Original"),
    () => view(mode === "original" ? "edit" : "original"),
    "bpOriginal",
  );
  const preview = button(
    bar,
    s("交互预览", "Try page"),
    () => view(mode === "preview" ? "edit" : "preview"),
    "bpPreview",
  );
  const save = button(
    bar,
    s("保存工程", "Save project"),
    async () => {
      const saved = root;
      const json = await design.save(saved);
      download(base + ".rollui-design.json", json, "application/json");
      if (saved === root) dirty = false;
    },
    "bpSave",
  );
  const out = button(
    bar,
    s("导出 HTML", "Export HTML"),
    () => download(base + ".html", design.html(root), "text/html"),
    "bpExport",
  );
  out.className = "primary";
  const demo = button(
    bar,
    s("导出演示", "Export demo"),
    () =>
      download(base + ".demo.html", design.html(root, true, true), "text/html"),
    "bpDemo",
  );
  const close = () => {
    if (
      !dirty ||
      confirm(
        s(
          "关闭后将丢失未保存的设计图修改。继续吗？",
          "Discard unsaved design edits?",
        ),
      )
    )
      dialog.close();
  };
  button(bar, s("关闭", "Close"), close, "bpClose");
  dialog.oncancel = (e) => {
    e.preventDefault();
    if (mode !== "edit" || tool) view("edit");
    else close();
  };
  dialog.onkeydown = (e) => {
    if (e.target.matches("input,select,textarea,.bp-control")) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
      e.preventDefault();
      back();
    } else if (
      e.key === " " &&
      (mode === "edit" || mode === "quad") &&
      !e.target.matches("button:focus-visible")
    ) {
      e.preventDefault();
      if (mode === "quad") redraw?.();
      else roll(false);
    } else if (
      e.key.startsWith("Arrow") &&
      mode === "edit" &&
      stage.contains(e.target)
    ) {
      e.preventDefault();
      move(e.key.slice(5));
    }
  };
  function back() {
    if (!history.length) return;
    const prev = history.pop();
    root = prev.root;
    selected = prev.selected;
    dirty = true;
    view("edit");
  }
  function change(apply, focus = selected) {
    history.push({ root, selected });
    if (history.length > 40) history.shift();
    const copy = structuredClone(root);
    const find = (n) => nodes(copy).find((p) => identity(p) === identity(n));
    const next = apply(find) || copy;
    selected =
      nodes(next).find((n) => identity(n) === identity(focus)) ||
      nodes(next).find((n) => !n.children);
    root = next;
    dirty = true;
    view("edit");
  }
  function parent(n) {
    return nodes(root).find((p) => p.children?.includes(n));
  }
  function ancestors(n) {
    const all = [];
    while (n) {
      all.push(n);
      n = parent(n);
    }
    return all;
  }
  function step(direction) {
    const horizontal = ["Left", "Right"].includes(direction);
    const n = ancestors(selected).find(
      (n) => parent(n)?.axis === (horizontal ? "x" : "y"),
    );
    if (!n || frozen(n) || ancestors(n).some((a) => a.locked)) return;
    const list = parent(n).children,
      i = list.indexOf(n),
      j = i + (["Left", "Up"].includes(direction) ? -1 : 1);
    if (list[j] && !frozen(list[j])) return { p: parent(n), i, j };
  }
  function move(direction) {
    const pair = step(direction);
    if (!pair) return;
    const { p, i, j } = pair;
    change((find) => {
      const list = find(p).children;
      [list[i], list[j]] = [list[j], list[i]];
    });
    stage.focus({ preventScroll: true });
    stage.querySelector(".bp-picked")?.scrollIntoView({ block: "nearest" });
  }
  function roll(multi) {
    if (multi) {
      view("quad");
      return (redraw = board({
        root,
        stage,
        panel,
        frame,
        design,
        button,
        notice,
        pick: (option) => change(() => option),
        back: () => view("edit"),
      }));
    }
    const next = variants(root, 1)[0];
    if (next) change(() => next);
    else
      notice(
        s(
          "没有可交换的同组组件。请先分割或解锁。",
          "Split or unlock a group first.",
        ),
      );
  }
  function select(n, idx = 0) {
    index = n.controls?.[idx] ? idx : 0;
    stage.dataset.tool = "";
    for (const el of stage.querySelectorAll(".bp-current"))
      el.classList.remove("bp-current");
    for (const [el, part] of parts) {
      if (part === n)
        el.querySelector(
          ':scope > [data-index="' + index + '"]',
        )?.classList.add("bp-current");
    }
    selected = n;
    tool = "";
    for (const [el, part] of parts)
      el.classList.toggle("bp-picked", part === n);
    settings();
  }
  function recognize(n, a) {
    const area = a?.box || rect(0, 0, n.w, n.h);
    const d = windowFor(
      "bpRecognize",
      s("识别所选文字或控件", "Read selected text or control"),
    );
    element(
      "p",
      d,
      s(
        "只选择一段文字或一个控件。请勿发送含隐私的区域。勾选支持图片和发送裁剪图后，核对预览再发送。",
        "Select a single label or control. Avoid sensitive content. Enable vision and attach the crop, then check the preview.",
      ),
    );
    const host = element("div", d);
    host.id = "modelPanel";
    const result = element("div", d);
    modelPanel(
      d,
      host,
      (attach) => ({
        mode: "transcribe",
        data: { width: area.w, height: area.h },
        image: attach ? design.crop(n, area) : null,
      }),
      (raw) => {
        if (
          !["heading", "text", "input", "button"].includes(raw.type) ||
          typeof raw.label !== "string" ||
          !raw.label.trim() ||
          raw.label.length > 240
        )
          throw Error("invalid");
        const draft = design.action(n, raw.type, area);
        draft.label = raw.label;
        for (const key of ["fill", "color"])
          if (typeof raw[key] === "string" && /^#[a-f0-9]{6}$/i.test(raw[key]))
            draft[key] = raw[key];
        if (Number.isFinite(raw.size))
          draft.size = Math.min(200, Math.max(8, Math.round(raw.size)));
        if (raw.type !== "input")
          draft.size = Math.max(
            8,
            Math.floor(design.fitText(draft, draft.label)),
          );
        result.replaceChildren();
        element(
          "pre",
          result,
          draft.type + " · " + draft.label + " · " + draft.size + " px",
        );
        const applyReadBtn = button(
          result,
          s("应用到所选区域", "Apply to selection"),
          () => {
            d.close();
            change((find) => {
              const leaf = find(n);
              leaf.controls ??= [];
              leaf.controls[index] = draft;
            });
          },
          "bpApply",
        );
        applyReadBtn.className = "primary";
        applyReadBtn.scrollIntoView?.({ behavior: "smooth", block: "nearest" });
      },
    );
    d.addEventListener("input", () => result.replaceChildren());
    d.querySelector("#previewRequest").addEventListener("click", () =>
      result.replaceChildren(),
    );
  }
  function settings() {
    panel.replaceChildren();
    const n = selected;
    const path = ancestors(n);
    const blocked = path.slice(1).some((a) => a.locked);
    const row = () => {
      const r = element("div", panel);
      r.className = "bp-row";
      return r;
    };
    const group = row();
    button(
      group,
      s("随机重排", "Shuffle"),
      () => roll(false),
      "bpRoll",
    );
    button(group, s("四宫格", "4-Up"), () => roll(true), "bpQuad").className="primary";
    const label = element(
      "strong",
      panel,
      (n.children ? s("组合", "Group") : s("组件", "Component")) +
        " · " +
        n.w +
        " × " +
        n.h,
    );
    label.title = s("原图坐标 ", "Source position ") + n.x + ", " + n.y;
    const arrows = row();
    ["Left", "Right", "Up", "Down"].forEach((d, i) => {
      const b = button(
        arrows,
        ["←", "→", "↑", "↓"][i],
        () => move(d),
        "bp" + d,
      );
      b.title = s(
        ["左移", "右移", "整行上移", "整行下移"][i],
        ["Move left", "Move right", "Row up", "Row down"][i],
      );
      b.setAttribute("aria-label", b.title);
      b.disabled = !step(d);
    });
    const controls = row();
    button(
      controls,
      n.locked ? s("解锁", "Unlock") : s("锁定", "Lock"),
      () =>
        change((find) => {
          find(n).locked = !n.locked;
        }),
      "bpLock",
    ).disabled = blocked;
    button(
      controls,
      s("选上层", "Parent"),
      () => select(parent(n)),
      "bpParent",
    ).disabled = !parent(n);
    if (!n.children) {
      const cuts = row();
      for (const axis of ["x", "y"]) {
        const b = button(
          cuts,
          axis === "x" ? s("分列", "Split columns") : s("分行", "Split rows"),
          () => setTool(axis),
          "bpSplit" + axis,
        );
        b.disabled =
          blocked || n.locked || path.length >= 13 || leafCount(root) >= 128;
      }
      element("strong", panel, s("内容与交互", "Content & actions"));
      const controls = n.controls || [];
      const a = controls[index];
      if (controls.length > 1) {
        const selector = element("select", panel);
        selector.id = "bpRegion";
        selector.setAttribute("aria-label", s("选择区域", "Select region"));
        controls.forEach(
          (item, i) =>
            (element(
              "option",
              selector,
              i +
                1 +
                " · " +
                (item.label || item.type) +
                " (" +
                item.box.w +
                " × " +
                item.box.h +
                ")",
            ).value = i),
        );
        selector.value = index;
        selector.onchange = () => select(n, +selector.value);
      }
      const options = element("select", panel);
      options.id = "bpAction";
      options.setAttribute("aria-label", s("组件类型", "Component type"));
      const names = [
        s("原图 · 静态", "Original · static"),
        s("点击放大", "Enlarge"),
        s("点击弹出说明", "Show note"),
        s("点击切换选中", "Toggle"),
        s("输入框", "Text input"),
        s("标题", "Heading"),
        s("正文", "Paragraph"),
        s("文字按钮", "Text button"),
        s("密码框", "Password"),
        s("按钮 · 保持原图", "Image button"),
        s("下拉选择", "Dropdown"),
      ];
      ["", ...actions].forEach(
        (value, i) => (element("option", options, names[i]).value = value),
      );
      const el = Array.from(parts)
        .find(([, part]) => part === n)?.[0]
        ?.querySelector('[data-index="' + index + '"]');
      const activeType =
        a?.detected && el?.matches("button")
          ? "hotspot"
          : el?.type === "password"
            ? "password"
            : a?.type;
      options.value = activeType || "";
      if (controls.length > 1)
        options.options[0].textContent = s("移除此区域", "Remove region");
      options.onchange = () =>
        change((find) => {
          const part = find(n);
          part.controls ??= [];
          if (!options.value) part.controls.splice(index, 1);
          else
            part.controls[index] = {
              ...(a || design.action(n, options.value)),
              type: options.value,
              detected: false,
              behavior: "auto",
            };
        });
      if (a) {
        const input = element("input", panel);
        input.id = "bpLabel";
        input.value = a.label;
        input.maxLength = 240;
        input.placeholder = s("文字或控件名称", "Text or control label");
        input.setAttribute("aria-label", input.placeholder);
        const update = (k, v) =>
          change((find) => {
            find(n).controls[index][k] = v;
          });
        input.onchange = () => update("label", input.value);
        if (["button", "hotspot"].includes(activeType)) {
          const behavior = element("select", panel);
          behavior.id = "bpBehavior";
          behavior.setAttribute("aria-label", s("点击行为", "On click"));
          const labels = [
            "自动判断",
            "登录",
            "提交",
            "保存",
            "搜索",
            "切换开关",
            "加入购物车",
            "展开菜单",
            "切换标签",
            "删除确认",
            "显示详情", "重置","刷新","移动","分享","新建","关闭",
          ];
          behaviors.forEach(
            (v, i) => (element("option", behavior, s(labels[i], v)).value = v),
          );
          behavior.value = el?.dataset.act || a.behavior || "auto";
          behavior.onchange = () =>
            change((find) => {
              Object.assign(find(n).controls[index], {
                type: activeType,
                behavior: behavior.value,
                detected: false,
              });
            });
        }
        if (["button", "hotspot", "select"].includes(activeType)) {
          const detail = element("input", panel);
          detail.id = "bpDetail";
          detail.placeholder =
            a.behavior === "menu"
              ? s("菜单项用 | 隔开", "Menu items separated by |")
              : a.type === "select"
                ? s("选项用 | 隔开", "Options separated by |")
                : s("点击后的反馈文字", "Feedback message");
          detail.setAttribute("aria-label", detail.placeholder);
          detail.maxLength = 240;
          detail.value = a.detail;
          detail.onchange = () => update("detail", detail.value);
        }
        if (["heading", "button", "text"].includes(a.type)) {
          const style = row();
          for (const [k, title] of [
            ["color", s("字色", "Ink")],
            ["fill", s("底色", "Fill")],
            ["size", s("字号", "Font size")],
          ]) {
            const wrap = element("label", style, title);
            const picker = element("input", wrap);
            picker.type = k === "size" ? "number" : "color";
            picker.min = 8;
            picker.max = 200;
            picker.value = a[k];
            picker.onchange = () =>
              update(
                k,
                k === "size"
                  ? Math.max(8, Math.min(200, Math.round(+picker.value)))
                  : picker.value,
              );
          }
        }
        const area = row();
        button(area, s("框选区域", "Draw area"), () => setTool("box"), "bpBox");
        if (controls.length === 1)
          button(area, s("整个组件", "Full tile"), () =>
            update("box", rect(0, 0, n.w, n.h)),
          );
      }
      if (controls.length < 20)
        button(
          panel,
          s("＋ 框选新控件", "+ Draw control"),
          () => setTool("new"),
          "bpAdd",
        );
      button(
        panel,
        s("识别文字 · 可选模型", "Read text · optional model"),
        () => recognize(n, a),
        "bpRead",
      );
    } else {
      button(
        panel,
        s("合并为原图区域", "Merge to source"),
        () => {
          if (
            !confirm(
              s(
                "合并会还原这一组的原图，移除组内交互。继续吗？",
                "Restore this group to the source image and remove its actions?",
              ),
            )
          )
            return;
          change((find) => {
            delete find(n).children;
            delete find(n).axis;
            delete find(n).gaps;
          });
        },
        "bpMerge",
      ).disabled = !!frozen(n) || blocked;
    }
    button(
      panel,
      s("视觉模型自动分区 & 提取护栏", "Vision partition & guardrails"),
      () => partitionWithModel(root, design, change),
      "bpPartitionBtn",
    );
    button(
      panel,
      s("还原控件与交互 · 可选模型", "Restore controls · optional model"),
      () => propose(root, design, change),
      "bpPlanBtn",
    );
    button(
      panel,
      s("恢复初始排版", "Reset to original"),
      () => change(() => structuredClone(original)),
      "bpReset",
    );
    notice(
      s(
        "左键试用，右键锁定。虚线框是推测控件，可在侧栏修改。仅本地模拟，请勿输入真实信息。",
        "Move across a group or shift a row vertically. Click a dashed control to edit it. Complex artwork stays as images.",
      ),
    );
  }
  function setTool(name) {
    tool = tool === name ? "" : name;
    stage.dataset.tool = tool;
    if (!tool) return settings();
    stage.querySelector(".bp-picked")?.scrollIntoView({ block: "nearest" });
    notice(
      ["box", "new"].includes(tool)
        ? s(
            "在选中组件内拖出交互区域。按 Esc 取消。",
            "Drag inside the selected tile. Esc cancels.",
          )
        : s(
            "在选中组件内点击分割位置。请避开控件，避免移除交互。",
            "Click the cut position in the selected tile. Avoid cutting through a control.",
          ),
    );
  }
  function bind(el, n) {
    el.classList.add("bp-leaf");
    el.tabIndex = 0;
    el.setAttribute("role", "button");
    el.setAttribute(
      "aria-label",
      n.controls?.[0]?.label || s("选择组件 ", "Select tile ") + identity(n),
    );
    el.onkeydown = (e) => {
      if (e.target === el && e.key === "Enter") {
        e.preventDefault();
        select(n);
      }
    };
    if (n.controls?.length) el.classList.add("bp-active");
    if (ancestors(n).some((a) => a.locked)) el.classList.add("bp-locked");
    let start, overlay;
    function point(e) {
      const r = el.getBoundingClientRect();
      return [
        Math.max(
          0,
          Math.min(n.w, Math.round(((e.clientX - r.left) * n.w) / r.width)),
        ),
        Math.max(
          0,
          Math.min(n.h, Math.round(((e.clientY - r.top) * n.h) / r.height)),
        ),
      ];
    }
    function area(e) {
      const [x, y] = point(e),
        [a, b] = start;
      return rect(
        Math.min(x, a),
        Math.min(y, b),
        Math.abs(a - x),
        Math.abs(b - y),
      );
    }
    el.oncontextmenu = (e) => {
      e.preventDefault();
      const item = ancestors(n).find((p) => p.locked) || n;
      change((find) => {
        find(item).locked = !item.locked;
      }, n);
    };
    el.onpointerdown = (e) => {
      if (e.button !== 0) return;
      if (!["box", "new"].includes(tool) || selected !== n) return;
      el.setPointerCapture(e.pointerId);
      start = point(e);
      overlay = element("div", el);
      overlay.className = "bp-area";
    };
    el.onpointermove = (e) => {
      if (start) place(overlay, n, area(e));
    };
    el.onpointercancel = () => {
      start = null;
      overlay?.remove();
    };
    el.onpointerup = (e) => {
      if (!start) return;
      const b = area(e);
      el.onpointercancel();
      if (b.w < 4 || b.h < 4) return;
      if (
        n.controls?.some(
          (a, i) => (tool === "new" || index !== i) && intersects(a.box, b),
        )
      )
        return notice(
          s(
            "控件不能重叠，请重新框选。",
            "Controls cannot overlap. Draw another area.",
          ),
        );
      change((find) => {
        const leaf = find(n);
        leaf.controls ??= [];
        if (tool === "new") {
          index = leaf.controls.length;
          leaf.controls.push(design.action(n, "note", b));
        } else leaf.controls[index].box = b;
      });
    };
    el.onclick = (e) => {
      if (!tool) {
        const [x, y] = point(e);
        const i = n.controls?.findIndex(
          ({ box: b }) =>
            x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h,
        );
        return select(n, i);
      }
      if (selected !== n || ["box", "new"].includes(tool)) return;
      const horizontal = tool === "x";
      const v = point(e)[horizontal ? 0 : 1];
      if (v < 4 || v > (horizontal ? n.w : n.h) - 4) return;
      if (
        n.controls?.some(
          ({ box: b }) => b[tool] < v && v < b[tool] + (horizontal ? b.w : b.h),
        )
      )
        return notice(
          s(
            "分割线穿过控件。请先缩小或移除该控件。",
            "Cut crosses a control. Resize or remove it first.",
          ),
        );
      change((find) => {
        divide(find(n), tool, [n[tool] + v]);
      });
    };
  }
  function view(next) {
    mode = next;
    redraw = null;
    tool = "";
    stage.dataset.tool = "";
    design.prune(root);
    meta.textContent =
      source.width +
      " × " +
      source.height +
      " · " +
      leafCount(root) +
      s(" 个组件", " tiles");
    undo.disabled = !history.length;
    scale.disabled = mode === "preview" || mode === "quad";
    compare.textContent =
      mode === "original" ? s("返回编辑", "Back") : s("看原图", "Original");
    preview.textContent =
      mode === "preview" ? s("返回编辑", "Back") : s("交互预览", "Try page");
    for (const b of [save, out, demo, preview, compare])
      b.disabled = mode === "quad";
    body.dataset.mode = mode;
    stage.replaceChildren();
    panel.replaceChildren();
    parts = null;
    for (const el of [save, out, demo, preview, compare, scale, undo])
      el.hidden = mode === "quad";
    if (mode === "original") {
      stage.append(source);
      notice(s("原图对照 · 未应用重排和交互", "Source image without edits"));
    } else if (mode === "preview") {
      const iframe = frame();
      iframe.title = s("交互预览", "Try page");
      iframe.onload = () =>
        interact(iframe.contentDocument, stage, root.variant || 0, {
          en: english(),
          design: true,
          lock(e) {
            const tile = e
              .composedPath()
              .find((el) => el.hasAttribute?.("data-tile"));
            const target = nodes(root).find(
              (n) => identity(n) === tile?.dataset.tile,
            );
            if (!target) return;
            const item = ancestors(target).find((p) => p.locked) || target;
            change((find) => {
              find(item).locked = !item.locked;
            }, target);
          },
        });
      iframe.srcdoc = design.html(root, true);
      stage.append(iframe);
      notice(
        s(
          "仅本地模拟。登录请用演示密码 demo123，请勿输入真实信息。",
          "Try the controls. Input is discarded when leaving preview.",
        ),
      );
    } else if (mode === "edit") {
      const result = design.render(root, false, true);
      parts = result.parts;
      stage.append(result.page);
      interact(result.page, stage, root.variant || 0, {
        design: true,
        en: english(),
        disabled: () => !!tool,
        editor: true,
      });
      for (const [el, n] of parts) if (!n.children) bind(el, n);
      select(selected, index);
    }
  }
  stage.tabIndex = -1;
  view("edit");
  dialog.showModal();
  if (sample) roll(true);
  stage.focus();
}
