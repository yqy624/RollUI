import { modelPanel } from "./model-panel.js";
import { referencePanel } from "./reference.js";
import { english, t } from "./i18n.js";
import { add, windowFor } from "./handoff.js";
import {
  roles,
  styles,
  RADIUS_STEPS,
  ARCHETYPE_IDS,
  VARIANCE_MODES,
  snapRadius,
  normalize,
  inScope,
  lockedBase,
  parseText,
} from "./intent.js";
const say = (zh, en) => (english() ? en : zh);
const labels = {
  nav: ["导航", "Navigation"],
  all: ["整个页面", "Whole page"],
  layout: ["布局", "Layout"],
  components: ["组件", "Components"],
  colors: ["配色", "Colors"],
  compact: ["紧凑", "Compact"],
  balanced: ["均衡", "Balanced"],
  airy: ["宽松", "Airy"],
  soft: ["轻阴影", "Soft"],
  none: ["无阴影", "None"],
  minimal: ["极简", "Minimal"],
  nature: ["自然", "Nature"],
  editorial: ["杂志 / 人文", "Editorial"],
  glass: ["玻璃", "Glass"],
  retro: ["复古", "Retro"],
  dark: ["暗色", "Dark"],
  brutal: ["粗野", "Brutal"],
  muted: ["降低饱和度", "Mute colors"],
  precision: ["精密工业风", "Precision SaaS"],
  swiss: ["瑞士网格风", "Swiss Grid"],
  calm: ["温润生产力风", "Calm Workspace"],
  style: ["仅洗质感", "Style only"],
  split: ["主次分栏", "Asymmetric split"],
  deslop: ["启用去 AI 味洗净", "Enable Anti-AI-Slop"],
  stripEmoji: ["净除装饰 Emoji", "Strip chrome emojis"],
  unboxCards: ["去卡片套娃与毛玻璃", "Unbox card soup & blur"],
  allowFx: ["允许特效组件 (FX)", "Allow FX components"],
};
const name = (k) => (labels[k] ? say(...labels[k]) : t(roles[k] || String(k)));

function mentionsAntiSlop(text = "") {
  return /ai\s*味|slop|deslop|渐变|gradient|emoji|套娃|毛玻璃|blur|工业|瑞士|人文|温润|precision|swiss|editorial|calm|病灶|洗/i.test(
    text,
  );
}

export function goalPanel(api, round, apply) {
  const groups = api.groups(),
    state = api.state();
  const d = windowFor("goals", say("设计目标", "Design goals"));
  const area = Object.keys(roles).filter((k) =>
    groups.some((g, i) => inScope(k, g, i)),
  );
  const locations = groups.map((g, i) => "g" + (i + 1));
  const label = (k) =>
    locations.includes(k)
      ? k + " · " + t(groups[Number(k.slice(1)) - 1].role)
      : name(k);
  const btn = (parent, id, txt, cb) => {
    const b = add(parent, "button", txt, id);
    b.onclick = cb;
    return b;
  };
  const textRow = add(d, "div", null, "goalText");
  const prompt = add(textRow, "textarea", null, "goalPrompt");
  prompt.maxLength = 1000;
  prompt.rows = 2;
  prompt.placeholder = say(
    "去 AI 味，去掉蓝紫渐变和 Emoji，改成 6px 圆角工业风，导航别动",
    "Remove purple gradients & emojis, 6px Precision SaaS style, keep nav",
  );
  prompt.setAttribute("aria-label", say("一句话目标", "Describe your goal"));
  btn(textRow, "parseGoal", say("本地解析", "Parse offline"), () => {
    const current = read();
    if (
      current.reference &&
      /只.{0,12}(配色|颜色|色彩)|(?:colors?|palette) only/i.test(prompt.value)
    ) {
      receive({
        ...current,
        reference: {
          ...current.reference,
          colors: current.reference.colors || 100,
          layout: 0,
          components: 0,
        },
      });
      return;
    }
    const o = parseText(prompt.value, fields.target.value);
    if (!o) {
      unmatched = true;
      warnings = [
        say("暂未识别，请手动设置条件", "No match. Set conditions manually"),
      ];
      refresh();
      return;
    }
    for (const key of ["preserve", "avoid"])
      if (o[key]) o[key] = [...new Set([...current[key], ...o[key]])];
    receive({ ...current, ...o });
  });
  const model = add(d, "div", null, "modelPanel");
  model.hidden = true;
  const toggle = btn(
    textRow,
    "modelToggle",
    say("模型解析", "Use model"),
    () => {
      model.hidden = !model.hidden;
      toggle.setAttribute("aria-expanded", String(!model.hidden));
    },
  );
  toggle.setAttribute("aria-controls", model.id);
  toggle.setAttribute("aria-expanded", "false");
  const files = add(d, "div", null, "goalFiles");
  const load = add(files, "input", null, "goalFile");
  load.type = "file";
  load.accept = ".json";
  load.hidden = true;
  btn(files, "goalImport", say("导入目标", "Import goals"), () => load.click());
  btn(files, "goalSave", say("下载目标", "Download goals"), () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(read(), null, 2)], { type: "application/json" }),
    );
    a.download = "intent.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  });
  btn(files, "goalReset", say("清空", "Clear"), () => {
    prompt.value = "";
    fill({});
    reset = true;
    refresh();
  });
  const form = add(d, "div", null, "goalFields"),
    fields = {};
  function select(key, title, values, auto = true) {
    const l = add(form, "label", title);
    const s = add(l, "select", null, "goal-" + key);
    fields[key] = s;
    if (auto) s.add(new Option(say("自动", "Auto"), ""));
    for (const v of values)
      s.add(
        new Option(
          key === "archetype" && v === "editorial"
            ? say("纸感人文风", "Editorial Craft")
            : key === "variance" && v === "editorial"
              ? say("杂志重排", "Editorial Bento")
              : label(v),
          v,
        ),
      );
    return s;
  }
  select(
    "target",
    say("目标区域", "Target"),
    ["all", ...area, ...locations],
    false,
  );
  select("vibe", say("风格", "Style"), styles);
  select("archetype", say("去 AI 味流派", "De-Slop archetype"), ARCHETYPE_IDS);
  select("density", say("间距", "Spacing"), ["compact", "balanced", "airy"]);
  select("radius", say("圆角 px", "Radius px"), RADIUS_STEPS);
  select("shadow", say("阴影", "Shadow"), ["soft", "none"]);
  select("variance", say("版式破格度", "Layout variance"), VARIANCE_MODES);
  select("rows", say("首屏增加行数", "Extra visible rows"), [1, 2, 3]);
  select("layoutFrom", say("沿用布局", "Layout from"), [..."ABCD"]);
  select("colorsFrom", say("沿用配色", "Colors from"), [..."ABCD"]);
  const boxes = {};
  function checks(key, title, values) {
    const group = add(d, "div");
    group.className = "goalChecks";
    add(group, "strong", title);
    boxes[key] = values.map((v) => {
      const l = add(group, "label"),
        c = add(l, "input");
      c.type = "checkbox";
      c.value = v;
      c.name = key;
      l.append(label(v));
      return c;
    });
  }
  checks("preserve", say("保留", "Preserve"), area);
  const perGroup = add(d, "details");
  add(perGroup, "summary", say("指定保留组", "Preserve specific groups"));
  const regionList = add(perGroup, "div");
  regionList.className = "goalChecks";
  perGroup.ontoggle = () => {
    if (perGroup.open) renderRegions();
  };
  let pinned = [];
  function renderRegions() {
    if (regionList.children.length) return;
    for (const k of locations) {
      const l = add(regionList, "label");
      const c = add(l, "input");
      c.type = "checkbox";
      c.value = k;
      c.checked = pinned.includes(k);
      l.append(label(k));
      boxes.preserve.push(c);
    }
  }
  checks("avoid", say("不改", "Freeze"), ["colors", "layout", "components"]);
  checks("muted", say("配色", "Color"), ["muted"]);
  const deslopFlags = {};
  {
    const group = add(d, "div");
    group.className = "goalChecks";
    add(group, "strong", say("反 AI 味净化", "Anti-Slop"));
    for (const key of ["deslop", "stripEmoji", "unboxCards", "allowFx"]) {
      const l = add(group, "label"),
        c = add(l, "input", null, "goal-" + key);
      c.type = "checkbox";
      c.name = "deslopOpt";
      c.value = key;
      l.append(name(key));
      deslopFlags[key] = c;
    }
  }

  const extra = add(d, "div", null, "goalExtra");
  const reference = referencePanel(d, extra, () => {
    unmatched = false;
    reset = false;
    refresh();
  });
  modelPanel(
    d,
    model,
    (attach) => {
      const text = prompt.value.trim();
      const audit = api.auditSummary?.();
      const includeAudit =
        !!audit &&
        (audit.score >= 15 ||
          state.deslop ||
          state.archetype ||
          mentionsAntiSlop(text));
      return {
        data: {
          target: fields.target.value,
          text,
          ...(includeAudit
            ? {
                auditSummary: {
                  score: audit.score,
                  grade: audit.grade,
                  rules: audit.rules,
                  areas: area,
                },
              }
            : {}),
        },
        image: attach ? reference.image() : null,
      };
    },
    (answer, payload) => {
      const { visual, ...proposal } = answer;
      const current = read(),
        r = current.reference;
      if (!Object.keys(proposal).length && !visual) throw Error();
      const normalized = normalize(
        { ...proposal, kind: "rollui.intent", version: 1 },
        groups,
      );
      const { goal, ignored } = normalized;
      if (
        !visual &&
        !Object.keys(proposal).some(
          (k) =>
            k !== "kind" &&
            k !== "version" &&
            Object.hasOwn(goal, k) &&
            !ignored.includes(k),
        )
      ) {
        warnings = ignored;
        blocked = true;
        refresh();
        throw Error("No allowed changes");
      }
      const { text, target } = payload.data;
      const explicit = parseText(text, target);
      for (const k of ["layoutFrom", "colorsFrom", "rows"]) {
        if (goal[k] == null || explicit?.[k] != null) continue;
        const requested =
          k === "rows"
            ? /行数|[多增加]\S{0,5}行|\brows?\b/i.test(text)
            : new RegExp("(^|[^a-z])" + goal[k] + "([^a-z]|$)", "i").test(text);
        if (!requested) {
          delete goal[k];
          ignored.push(k);
        }
      }
      if (explicit?.target && explicit.target !== "all") {
        goal.preserve = goal.preserve.filter(
          (k) =>
            current.preserve.includes(k) || explicit.preserve?.includes(k),
        );
      }
      if (explicit?.target || explicit?.vibe || explicit?.deslop || explicit?.archetype) {
        const mentions = {
          colors: /配色|颜色|色彩|调色板|palette|colou?r/i,
          layout: /布局|排版|结构|layout|structure/i,
          components: /组件|控件|component|control/i,
        };
        goal.avoid = goal.avoid.filter((k) => {
          if (mentions[k].test(text) || explicit.avoid?.includes(k))
            return true;
          ignored.push(name(k));
          return false;
        });
      }
      if (explicit) {
        for (const [k, v] of Object.entries(explicit)) {
          if (k === "preserve" || k === "avoid")
            goal[k] = [...new Set([...goal[k], ...v])];
          else if (
            [
              "rows",
              "layoutFrom",
              "colorsFrom",
              "target",
              "vibe",
              "density",
              "radius",
              "shadow",
              "deslop",
              "archetype",
              "stripEmoji",
              "unboxCards",
              "variance",
              "allowFx",
            ].includes(k)
          ) {
            if (goal[k] != null && goal[k] !== v)
              ignored.push(say("按原文保留 ", "Using explicit ") + k);
            goal[k] = v;
          }
        }
      }
      if (goal.reference) {
        delete goal.reference;
        ignored.push("reference");
      }
      if (visual && payload.image && r) {
        if ([1, 2, 3, 4].includes(visual.columns)) r.columns = visual.columns;
        else if (visual.columns != null) ignored.push("visual.columns");
        const vr = snapRadius(visual.radius);
        if (vr != null) r.radius = vr;
        else if (visual.radius != null) ignored.push("visual.radius");
        if (["compact", "balanced", "airy"].includes(visual.density))
          r.density = visual.density;
        if (["flat", "layered"].includes(visual.hierarchy))
          r.hierarchy = visual.hierarchy;
      }
      if (current.target !== "all" && goal.target !== current.target) {
        if (goal.target !== "all") ignored.push("target");
        goal.target = current.target;
      }
      for (const k of ["preserve", "avoid"])
        goal[k] = [...new Set([...current[k], ...goal[k]])];
      const checked = normalize({ ...current, ...goal }, groups);
      fill(
        checked.goal,
        [...ignored, ...checked.ignored],
        normalized.blocked || checked.blocked,
        true,
      );
    },
  );
  const summary = add(d, "div", null, "goalSummary");
  summary.role = "status";
  const foot = add(d, "footer");
  btn(foot, "goalCancel", t("取消"), () => d.close());
  const submit = btn(
    foot,
    "goalApply",
    say("确认并生成", "Apply & roll"),
    () => {
      const goal = read();
      d.close();
      apply(reset ? null : goal);
    },
  );
  submit.className = "primary";
  let warnings = [],
    unmatched = false,
    blocked = false,
    reset = false;
  function read() {
    const o = { kind: "rollui.intent", version: 1 };
    for (const [key, s] of Object.entries(fields))
      if (s.value)
        o[key] = ["radius", "rows"].includes(key) ? Number(s.value) : s.value;
    for (const [key, list] of Object.entries(boxes)) {
      const vs = list.filter((c) => c.checked).map((c) => c.value);
      if (key !== "muted") o[key] = vs;
      else if (vs.length) o.muted = true;
    }
    for (const [key, box] of Object.entries(deslopFlags)) {
      if (box.checked) o[key] = true;
    }
    const r = reference.read();
    if (r && (r.colors || r.layout || r.components)) o.reference = r;
    return normalize(o, groups).goal;
  }
  function fill(o, issues = [], invalid = false, keep = false) {
    unmatched = false;
    reference.set(o.reference, keep);
    reset = false;
    blocked = invalid;
    warnings = issues;
    for (const [key, s] of Object.entries(fields))
      s.value = o[key] ?? (key === "target" ? "all" : "");
    pinned = o.preserve || [];
    if (pinned.some((k) => locations.includes(k))) renderRegions();
    for (const [key, list] of Object.entries(boxes))
      for (const c of list)
        c.checked = key === "muted" ? !!o.muted : !!o[key]?.includes(c.value);
    for (const [key, box] of Object.entries(deslopFlags))
      box.checked = !!o[key];
    refresh();
  }
  function refresh() {
    const goal = read(),
      base = lockedBase(state, groups, goal);
    const notes = [...warnings];
    if (
      goal.preserve.length &&
      goal.target !== "all" &&
      goal.preserve.includes(goal.target)
    )
      notes.push(say("目标受保护", "Target protected"));
    const eligible = api.eligible(false, base);
    const allowed = eligible.filter((i) => inScope(goal.target, groups[i], i));
    if (!allowed.length)
      notes.push(
        say("目标已锁定或没有可用区域", "Locked or unavailable target"),
      );
    if (
      goal.rows &&
      !groups.some(
        (g, i) =>
          allowed.includes(i) &&
          g.nodes.some(
            (n) => n.matches("table") || n.querySelector("tbody tr"),
          ),
      )
    )
      notes.push(
        say("未识别数据行，请选择表格区域", "No rows detected. Select a table"),
      );
    if (
      (goal.vibe || goal.muted) &&
      (base.paletteLocked ||
        base.brand ||
        goal.target !== "all" ||
        goal.avoid.includes("colors"))
    )
      notes.push(say("保留原配色", "Palette protected"));
    summary.replaceChildren();
    const changes = [
      goal.deslop && "deslop",
      goal.archetype,
      goal.vibe,
      goal.density,
      goal.variance,
      goal.shadow,
      goal.muted && "muted",
      goal.stripEmoji && "stripEmoji",
      goal.unboxCards && "unboxCards",
      goal.allowFx && "allowFx",
    ]
      .filter(Boolean)
      .map(name);
    if (goal.reference) {
      const r = goal.reference;
      if (r.hierarchy || r.density)
        changes.push(
          say("视觉估计 ", "Visual estimate ") +
            [
              r.columns + say(" 列", " columns"),
              r.density && name(r.density),
              r.hierarchy === "flat"
                ? say("扁平", "Flat")
                : r.hierarchy === "layered"
                  ? say("分层", "Layered")
                  : "",
              r.radius + "px",
            ]
              .filter(Boolean)
              .join(" · "),
        );
      for (const k of ["colors", "layout", "components"])
        if (r[k]) changes.push(name(k) + " " + r[k] + "%");
      if (
        r.colors &&
        (goal.colorsFrom ||
          goal.target !== "all" ||
          goal.avoid.includes("colors") ||
          base.brand ||
          base.paletteLocked)
      )
        notes.push(say("参考配色受限", "Reference colors ignored"));
      if (r.layout && !allowed.some((i) => groups[i].role === "卡片布局"))
        notes.push(say("无可调卡片栅格", "No available card grid"));
    }
    if (goal.radius != null) changes.push(goal.radius + "px");
    if (goal.layoutFrom) changes.push(name("layout") + " " + goal.layoutFrom);
    if (goal.colorsFrom) changes.push(name("colors") + " " + goal.colorsFrom);
    if (
      goal.colorsFrom &&
      (goal.target !== "all" ||
        goal.avoid.includes("colors") ||
        base.paletteLocked ||
        base.brand)
    )
      notes.push(say("配色引用受限", "Palette reference ignored"));
    if (goal.layoutFrom && goal.avoid.includes("layout"))
      notes.push(say("布局引用受限", "Layout reference ignored"));
    if (goal.rows) changes.push("+" + goal.rows + say(" 行", " rows"));
    add(
      summary,
      "div",
      reset
        ? say("移除本轮目标", "Clear this round’s goals")
        : say("将改变 · ", "Change · ") +
            [label(goal.target), ...changes].join(" / "),
    );
    add(
      summary,
      "div",
      say("将保留 · ", "Keep · ") +
        [...goal.preserve, ...goal.avoid]
          .map(label)
          .concat([base.locks.length + say(" 组锁定", " locked")])
          .join(" / "),
    );
    if (
      goal.reference?.colors &&
      !goal.rows &&
      !goal.density &&
      !goal.vibe &&
      !goal.shadow &&
      goal.radius == null &&
      !goal.muted &&
      !goal.deslop &&
      !goal.archetype &&
      goal.target === "all" &&
      !base.paletteLocked &&
      !base.brand &&
      !goal.colorsFrom &&
      !goal.avoid.includes("colors")
    ) {
      add(
        summary,
        "div",
        say(
          "A 使用设定的配色强度，B–D 依次减弱。",
          "A uses the selected color strength. B–D blend progressively less.",
        ),
      );
    }
    if (notes.length)
      add(
        summary,
        "p",
        say("忽略或受限 · ", "Ignored or limited · ") + notes.join(" / "),
      );
    submit.disabled = unmatched || (!reset && (blocked || !allowed.length));
  }
  function receive(input, keep = true) {
    const { goal, ignored, blocked } = normalize(input, groups);
    fill(goal, ignored, blocked, keep);
  }
  async function importIntent(f) {
    try {
      if (!f || f.size > 65536) throw Error();
      receive(JSON.parse(await f.text()), false);
    } catch {
      warnings = [say("文件格式无效", "Invalid intent file")];
      blocked = true;
      refresh();
    } finally {
      load.value = "";
    }
  }
  load.onchange = () => importIntent(load.files[0]);
  const dropImage = d.ondrop;
  d.ondrop = (e) => {
    const f = e.dataTransfer.files[0];
    if (!/\.json$/i.test(f?.name)) return dropImage(e);
    e.preventDefault();
    e.stopPropagation();
    importIntent(f);
  };
  d.onchange = (e) => {
    if (
      e.target === load ||
      e.target.closest("#modelPanel") ||
      e.target === prompt
    )
      return;
    if (e.target === fields.target) blocked = false;
    if (unmatched) {
      unmatched = false;
      warnings = [];
    }
    reset = false;
    refresh();
  };
  fill(round?.goal || state.intent || {});
}
