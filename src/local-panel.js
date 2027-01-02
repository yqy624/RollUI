import { add, windowFor } from "./handoff.js";
import { english, t } from "./i18n.js";
import { originOf } from "./origin.js";
import { guard } from "./geometry.js";
import { mount } from "./templates.js";
import { widths } from "./measure.js";
import {
  applyEdits,
  declarations,
  edited,
  fields,
  limit,
} from "./local-edit.js";

const say = (zh, en) => (english() ? en : zh);
function button(parent, id, label, action) {
  const b = add(parent, "button", label, id);
  b.onclick = action;
  return b;
}
// Describe structural position without exporting identifiers or page text.
function structuralPath(node) {
  const path = [];
  for (let n = node; n && n !== n.ownerDocument.body; n = n.parentElement) {
    if (
      !/^[a-z]+[1-6]?$/.test(n.localName) ||
      n.hasAttribute("data-rui-part") ||
      n.hasAttribute("data-roll-source")
    )
      return "";
    let position = 1;
    for (
      let prev = n.previousElementSibling;
      prev;
      prev = prev.previousElementSibling
    )
      if (prev.localName === n.localName) position++;
    path.unshift(n.localName + ":nth-of-type(" + position + ")");
  }
  return path.join(" > ");
}

function brief({ label, origin, phone, note, patch, locked, path, evidence }) {
  const dialog = windowFor("editBrief", say("修改说明", "Edit brief"));
  const location = origin
    ? say(
        "第 " + origin.line + " 行，第 " + origin.column + " 列",
        "Line " + origin.line + ", column " + origin.column,
      )
    : "";
  const changes = Object.entries(declarations(patch))
    .map(([key, value]) => key + " = " + value)
    .join(", ");
  const text = add(dialog, "textarea", null, "briefText");
  text.setAttribute("aria-label", say("可编辑的说明", "Editable brief"));
  text.value = [
    say("只修改指定实例", "Edit only this instance") + " · " + label,
    [
      location,
      !origin || origin.pending
        ? say(
            "先确认对应元素，勿批量替换共享组件",
            "Verify the instance before editing any shared component",
          )
        : "",
    ]
      .filter(Boolean)
      .join(" · "),
    path &&
      say(
        "静态预览位置（回原工程核对）",
        "Static preview path (confirm in source)",
      ) +
        " · " +
        path,
    phone
      ? say(
          "仅手机宽度（≤640px）。保留大于 640px 的原布局。",
          "Only at widths ≤640px. Preserve wider layouts.",
        )
      : say(
          "适用所有宽度。保留已有的响应式行为。",
          "All widths. Preserve responsive behavior.",
        ),
    note.trim(),
    changes && say("建议局部样式", "Suggested local styles") + " · " + changes,
    say(
      "保留其他区域的样式、内容顺序、事件和数据绑定。",
      "Preserve unrelated styles, content order, events and data bindings.",
    ),
    ...evidence,
    locked.length
      ? say("保护区域", "Keep unchanged") +
        " · " +
        locked.slice(0, 12).join(", ") +
        (locked.length > 12 ? " …" : "")
      : "",
    say(
      "复查 390、768、1440px 的溢出、遮挡和锁定区域。请在真实应用中验证操作，注明未测项。",
      "Review overflow, occlusion and protected regions at 390, 768 and 1440px. Verify actions in the running app and list untested cases.",
    ),
  ]
    .filter(Boolean)
    .join("\n");
  const status = add(
    dialog,
    "p",
    say(
      "发送前请检查自填信息。仅在本地生成。",
      "Review your notes before sharing. Generated locally.",
    ),
  );
  const actions = add(dialog, "footer");
  button(actions, "saveBrief", say("下载文本", "Save text"), () => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([text.value], { type: "text/plain;charset=utf-8" }),
    );
    link.download = "rollui-edit.txt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  });
  button(actions, "copyBrief", say("复制说明", "Copy brief"), async () => {
    try {
      await navigator.clipboard.writeText(text.value);
      status.textContent = say("已复制", "Copied");
    } catch {
      text.focus();
      text.select();
      status.textContent = say(
        "已选中，请手动复制",
        "Selected. Copy manually.",
      );
    }
  }).className = "primary";
}

export function localPanel({ page, groups, state, frame }, startWidth, commit) {
  const dialog = windowFor("localEdit", say("只改这里", "Edit area"));
  const layout = add(dialog, "div", null, "editLayout");
  const left = add(layout, "div", null, "editCanvas");
  const toolbar = add(left, "div", null, "editWidths");
  const canvas = add(left, "div", null, "editPreview");
  const side = add(layout, "div", null, "editControls");
  const targets = add(side, "div", null, "editTargets");
  const select = add(targets, "select", null, "editTarget");
  select.setAttribute("aria-label", say("目标元素", "Target element"));
  const up = button(targets, "editParent", say("选父级", "Parent"), () =>
    choose(parentIndex()),
  );
  const info = add(side, "small", null, "editOrigin");
  const scope = add(side, "label", null, "editScope");
  const phone = add(scope, "input", null, "editPhone");
  phone.type = "checkbox";
  phone.checked = startWidth === 390;
  scope.append(say("仅手机端 · ≤640px", "Phones only · ≤640px"));
  const panel = add(side, "fieldset", null, "editFields");
  const presets = add(panel, "div", null, "editOptions");
  const inputs = {};
  for (const [key, title] of [
    ["padding", say("内边距", "Padding")],
    ["gap", say("间距", "Gap")],
    ["radius", say("圆角", "Radius")],
  ]) {
    const l = add(panel, "label", title + " · px");
    const input = add(l, "input", null, "edit-" + key);
    input.type = "number";
    input.min = 0;
    input.max = 64;
    input.placeholder = say("原值", "Auto");
    input.oninput = refresh;
    inputs[key] = input;
  }
  const reset = button(
    panel,
    "resetArea",
    say("还原此范围", "Reset scope"),
    () => fill({}),
  );
  const status = add(side, "p", null, "editStatus");
  status.setAttribute("role", "status");
  const note = add(side, "textarea", null, "editNote");
  note.rows = 2;
  note.maxLength = 600;
  note.placeholder = say(
    "补充问题和期望（可选）",
    "Describe the issue and desired result (optional)",
  );
  note.setAttribute("aria-label", note.placeholder);
  const actions = add(side, "div", null, "editActions");
  const explain = button(
    actions,
    "makeBrief",
    say("修改说明", "Edit brief"),
    () => {
      brief({
        label: label(index),
        path: structuralPath(original[index]),
        evidence,
        origin: originOf.get(original[index]),
        phone: phone.checked,
        note: note.value,
        patch: read(),
        locked: locked.map((n) => label(page.index.get(n))),
      });
    },
  );
  const apply = button(actions, "applyArea", say("应用到页面", "Apply"), () => {
    if (!dialog.open || apply.disabled) return;
    dialog.close();
    commit(draft);
  });
  apply.className = "primary";
  const original = [...page.index.keys()];
  const locked = state.locks.flatMap((i) => groups[i].nodes);
  const roles = new Map(
    groups.flatMap((g) => g.nodes.map((n) => [n, t(g.role)])),
  );
  const valid = new Set();
  const views = new Map();
  const evidence = [];
  let width = startWidth,
    index = -1,
    flow,
    draft,
    blocked = false;
  function label(i) {
    const n = original[i];
    return [roles.get(n), n.localName + " · #" + (i + 1)]
      .filter(Boolean)
      .join(" · ");
  }
  const parentIndex = () => {
    for (let p = original[index]?.parentElement; p; p = p.parentElement) {
      const k = page.index.get(p);
      if (valid.has(k)) return k;
    }
    return -1;
  };
  select.add(
    new Option(say("在预览中点选区域", "Pick an area in preview"), "-1"),
  );
  for (const [i, n] of original.entries()) {
    if (
      n.namespaceURI !== "http://www.w3.org/1999/xhtml" ||
      n.matches(
        "script,style,link,meta,br,option,template,[hidden],input[type=hidden]",
      )
    )
      continue;
    valid.add(i);
    select.add(new Option(label(i), i));
  }
  select.onchange = () => choose(+select.value);
  function choose(i) {
    if (i === index && index >= 0) return;
    if (i !== index) note.value = "";
    index = i;
    select.value = String(i);
    up.disabled = parentIndex() < 0;
    const n = original[i],
      origin = originOf.get(n);
    blocked = !n || locked.some((el) => el.contains(n) || n.contains(el));
    info.textContent = !n
      ? say(
          "点选模式 · 关闭后恢复左键交互",
          "Selection mode · close to interact",
        )
      : [
          origin
            ? say("源码第 " + origin.line + " 行", "Source line " + origin.line)
            : "",
          !origin || origin.pending ? t("待确认") : "",
        ]
          .filter(Boolean)
          .join(" · ");
    const box =
      n?.matches(
        "div,section,nav,header,footer,aside,main,article,form,fieldset,ul,ol",
      ) && n.childElementCount > 0;
    inputs.gap.parentElement.hidden = !box;
    presets.replaceChildren();
    const options = box
      ? [
          [say("紧凑", "Compact"), { padding: 8, gap: 8 }],
          [say("宽松", "Airy"), { padding: 20, gap: 20 }],
          [say("自动换行", "Wrap"), { flow: "wrap", gap: 8 }],
          [say("纵向排列", "Stack"), { flow: "stack", gap: 12 }],
        ]
      : [
          [say("紧凑", "Compact"), { padding: 6, radius: 4 }],
          [say("柔和", "Soft"), { padding: 10, radius: 12 }],
          [say("方正", "Square"), { padding: 12, radius: 0 }],
          [say("圆润", "Round"), { padding: 12, radius: 32 }],
        ];
    for (const [title, props] of options) {
      const b = button(presets, "", title, () => fill(props));
      b.dataset.choice = JSON.stringify(props);
    }
    panel.disabled = blocked;
    note.disabled = !n;
    for (const view of views.values()) {
      view.marked?.removeAttribute("data-edit-pick");
      view.marked = view.nodes[i];
      view.marked?.setAttribute("data-edit-pick", "");
    }
    load();
    focusTarget();
  }
  function load() {
    fill(
      state.edits?.find(
        (r) => r.index === index && r.phone === phone.checked,
      ) || {},
    );
  }
  phone.onchange = () => {
    const previous = state.edits?.find(
      (r) => r.index === index && r.phone !== phone.checked,
    );
    const changed =
      index >= 0 && fields.some((k) => read()[k] !== previous?.[k]);
    if (phone.checked) show(390);
    if (changed) refresh();
    else load();
  };
  function read() {
    const patch = {
      index,
      tag: original[index].localName,
      phone: phone.checked,
    };
    if (flow) patch.flow = flow;
    for (const [key, input] of Object.entries(inputs))
      if (input.value !== "") patch[key] = input.valueAsNumber;
    return patch;
  }
  function fill(values) {
    flow = values.flow;
    for (const [k, input] of Object.entries(inputs))
      input.value = values[k] ?? "";
    refresh();
  }
  const beforeLabel = say("看改前", "Before");
  const compare = button(toolbar, "areaBefore", beforeLabel, () => {
    if (compare.getAttribute("aria-pressed") === "true") {
      refresh();
    } else {
      compare.setAttribute("aria-pressed", "true");
      compare.textContent = say("回改后", "After");
      for (const view of views.values()) {
        view.reset();
        view.reset = applyEdits(view.doc, view.nodes, state.edits);
      }
      explain.disabled = apply.disabled = true;
      status.textContent = say(
        "正在看本次修改前的页面。",
        "Showing the page before this edit.",
      );
    }
    focusTarget();
  });
  function refresh() {
    compare.setAttribute("aria-pressed", "false");
    compare.textContent = beforeLabel;
    compare.disabled = true;
    apply.disabled = explain.disabled = true;
    status.classList.remove("risk");
    for (const view of views.values()) view.reset?.();
    const old = state.edits || [];
    draft = old;
    const checks = new Map();
    for (const view of views.values()) {
      view.reset = applyEdits(view.doc, view.nodes, old);
      if (!blocked && (!phone.checked || view.width === 390))
        checks.set(view, guard(view.doc));
    }
    if (index < 0 || views.size !== widths.length) {
      status.textContent = say(
        "先选元素，再试四种改法。",
        "Pick an element to try four variations.",
      );
      return;
    }
    if (blocked) {
      status.classList.add("risk");
      status.textContent = say(
        "此区域涉及锁定组件，请先在主页面解锁。",
        "This area includes or belongs to a locked component.",
      );
      return;
    }
    if (Object.values(inputs).some((input) => !input.validity.valid)) {
      status.textContent = say(
        "请输入 0 到 64 的整数。",
        "Use whole numbers from 0 to 64.",
      );
      return;
    }
    const patch = read();
    const current = old.find(
      (r) => r.index === index && r.phone === phone.checked,
    );
    for (const b of presets.children) {
      const choice = JSON.parse(b.dataset.choice);
      b.setAttribute(
        "aria-pressed",
        fields.every((k) => patch[k] === choice[k]),
      );
    }
    reset.disabled = !fields.some((k) => patch[k] != null);
    explain.disabled = false;
    try {
      draft = edited(old, patch);
    } catch {
      status.textContent = say(
        "已达到 " + limit + " 项上限，请先还原其他调整。",
        "Edit limit reached. Reset another edit first.",
      );
      return;
    }
    evidence.length = 0;
    const risks = [];
    let visible = false;
    for (const [view, check] of checks) {
      const overflow = () =>
        Math.max(
          0,
          view.doc.documentElement.scrollWidth -
            view.doc.documentElement.clientWidth,
        );
      const before = overflow();
      view.reset();
      view.reset = applyEdits(view.doc, view.nodes, draft);
      const el = view.nodes[index];
      if (el?.getClientRects().length) visible = true;
      const after = overflow();
      if (before || after)
        evidence.push(
          view.width +
            "px · " +
            say("静态预览横向溢出", "Static preview horizontal overflow") +
            " " +
            before +
            " → " +
            after +
            "px",
        );
      if (check()) risks.push(view.width);
    }
    evidence.sort((a, b) => parseInt(a) - parseInt(b));
    const saved = fields.every((k) => patch[k] === current?.[k]);
    compare.disabled = saved;
    apply.disabled = saved || !visible || risks.length > 0;
    status.classList.toggle("risk", risks.length > 0);
    if (risks.length) explain.disabled = true;
    status.textContent = risks.length
      ? risks.join(" / ") +
        say("px 出现布局风险，已暂停应用。", "px · layout risk. Apply blocked.")
      : !visible
        ? say("目标在适用宽度不可见。", "Target hidden at selected widths.")
        : phone.checked && width > 640
          ? say(
              "当前宽度保留原样，切到 390 查看。",
              "Unchanged here. Switch to 390 to preview.",
            )
          : saved
            ? say("选择预设或输入数值。", "Choose a preset or enter values.")
            : say(
                "未发现新增溢出或重叠 · 仅静态检查",
                "No new overflow or overlap detected · static check",
              );
    if (
      !risks.length &&
      !saved &&
      evidence.length &&
      (!phone.checked || width <= 640)
    )
      status.textContent = evidence.join(" · ");
  }
  function focusTarget() {
    views
      .get(width)
      ?.nodes[index]?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
  function show(w) {
    width = w;
    for (const b of toolbar.querySelectorAll("button[value]"))
      b.setAttribute("aria-pressed", +b.value === w);
    for (const view of views.values())
      view.f.style.visibility = view.width === w ? "visible" : "hidden";
    fit();
    focusTarget();
  }
  function fit() {
    for (const { f, width: w } of views.values()) {
      const scale = Math.min(1, canvas.clientWidth / w);
      f.style.height = Math.ceil(canvas.clientHeight / scale) + "px";
      f.style.transform = "scale(" + scale + ")";
      f.style.left = Math.max(0, (canvas.clientWidth - w * scale) / 2) + "px";
    }
  }
  const resize = new ResizeObserver(fit);
  resize.observe(canvas);
  dialog.addEventListener("close", () => resize.disconnect());
  choose(-1);
  select.disabled = true;
  for (const w of widths) {
    const b = button(toolbar, "", w + " px", () => {
      show(w);
      refresh();
    });
    b.value = w;
    toolbar.append(compare);
    const f = frame();
    f.title = say("点选预览", "Selection preview") + " " + w;
    f.style.width = w + "px";
    f.style.height = "900px";
    f.style.visibility = "hidden";
    f.onload = () => {
      if (!dialog.open) return;
      const doc = f.contentDocument;
      const nodes = doc.body.querySelectorAll("*");
      const local = groups.map((g) => ({
        ...g,
        nodes: g.nodes.map((n) => nodes[page.index.get(n)]),
      }));
      mount(local, state.values, state.stage, { ...state, edits: undefined });
      add(
        doc.head,
        "style",
        "*{transition:none!important;animation:none!important;cursor:crosshair!important} [data-edit-pick]{outline:3px solid #ff572d!important;outline-offset:-2px!important}",
      );
      doc.addEventListener(
        "click",
        (e) => {
          e.preventDefault();
          e.stopImmediatePropagation();
          if (select.disabled) return;
          for (const n of e.composedPath()) {
            const i = Array.prototype.indexOf.call(
              nodes,
              n.shadowRoot ? n.firstElementChild : n,
            );
            if (valid.has(i)) {
              choose(i);
              break;
            }
          }
        },
        true,
      );
      doc.addEventListener("contextmenu", (e) => e.preventDefault());
      doc.addEventListener("submit", (e) => e.preventDefault());
      views.set(w, { doc, nodes, width: w, f });
      if (views.size === widths.length) {
        select.disabled = false;
        show(width);
        choose(-1);
      }
    };
    f.srcdoc = page.html;
    canvas.append(f);
  }
}
