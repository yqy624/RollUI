import { add, windowFor } from "./handoff.js";
import { english, t } from "./i18n.js";
import { roles, inScope, normalize } from "./intent.js";
import { mount, layoutRole, degraded, unchanged } from "./templates.js";
import { contrast } from "./theme.js";
import { modelPanel } from "./model-panel.js";
const say = (zh, en) => (english() ? en : zh);
const unknown = () => say("未验证", "Unverified");
function solid(value) {
  const match = value.match(/^rgb\((\d+), (\d+), (\d+)\)$/);
  return match
    ? "#" +
        match
          .slice(1)
          .map((v) => Number(v).toString(16).padStart(2, "0"))
          .join("")
    : null;
}
function sampleContrast(el, view) {
  const ink = solid(view.getComputedStyle(el).color);
  if (!ink) return;
  let bg;
  for (let node = el; node; node = node.parentElement) {
    const style = view.getComputedStyle(node);
    if (style.opacity !== "1" || style.backgroundImage !== "none") return;
    if (style.backgroundColor === "rgba(0, 0, 0, 0)") continue;
    bg = solid(style.backgroundColor);
    if (!bg) return;
    break;
  }
  return contrast(ink, bg || "#ffffff");
}
function metrics(doc, groups, target, locks) {
  const view = doc.defaultView,
    style = (el) => view.getComputedStyle(el);
  const scoped = groups
    .filter((g, i) => inScope(target, g, i))
    .flatMap((g) => g.nodes);
  const included = (el) =>
    target === "all" || scoped.some((n) => n.contains(el));
  function visible(el) {
    const b = el.getBoundingClientRect();
    if (
      !b.width ||
      !b.height ||
      b.top < 0 ||
      b.bottom > view.innerHeight ||
      b.left < 0 ||
      b.right > view.innerWidth
    )
      return false;
    if (
      !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    )
      return false;
    for (let p = el.parentElement; p && p !== doc.body; p = p.parentElement) {
      const s = style(p);
      if (s.overflowY !== "visible" || s.overflowX !== "visible") {
        const r = p.getBoundingClientRect();
        if (
          b.top < r.top ||
          b.bottom > r.bottom ||
          b.left < r.left ||
          b.right > r.right
        )
          return false;
      }
    }
    return true;
  }
  const rows = [...doc.querySelectorAll("tbody tr,[role=row]")].filter(
    (el) => included(el) && !el.querySelector("th,[role=columnheader]"),
  );
  const gaps = [],
    ratios = [],
    layout = [],
    protectedStyle = [];
  let count = 0,
    fallback = 0;
  for (const [i, g] of groups.entries())
    for (const el of g.nodes) {
      const c = style(el);
      if (locks.includes(i)) {
        const signature = [el, ...el.querySelectorAll("*")].map((n) => {
          const css = style(n);
          return [
            n.localName,
            css.display,
            css.color,
            css.backgroundColor,
            css.padding,
            css.borderRadius,
            css.gap,
            css.fontFamily,
            css.fontSize,
            css.boxShadow,
            css.width,
            css.height,
          ];
        });
        protectedStyle.push(JSON.stringify(signature));
      }
      if (!included(el)) continue;
      if (degraded.has(el) || unchanged.has(el)) fallback++;
      if (layoutRole(g.role))
        layout.push([
          c.display,
          c.gridTemplateColumns,
          c.flexDirection,
          c.order,
          c.justifyContent,
          Math.round(el.offsetLeft),
          Math.round(el.offsetTop),
        ]);
      if (!visible(el)) continue;
      count++;
      const gap = parseFloat(c.rowGap);
      if (Number.isFinite(gap)) gaps.push(gap);
      if (ratios.length < 40 && el.textContent.trim() && !el.children.length) {
        const ratio = sampleContrast(el, view);
        if (ratio) ratios.push(ratio);
      }
    }
  return {
    rows: rows.length ? rows.filter(visible).length : null,
    visibleComponents: count,
    gap: gaps.length
      ? Math.round(gaps.reduce((a, b) => a + b) / gaps.length)
      : null,
    overflow: Math.max(0, doc.documentElement.scrollWidth - view.innerWidth),
    contrast: ratios.length ? +Math.min(...ratios).toFixed(2) : null,
    samples: ratios.length,
    layout,
    protectedStyle,
    fallback,
  };
}
// Use one isolated viewport at a time. The live board and its undo entries
// are never repainted during measurement.
async function measure(api, states, goal, width, height, alive) {
  const page = api.page(),
    groups = api.groups(),
    locks = states[0].locks;
  const result = [];
  for (const state of [null, api.state(), ...states]) {
    if (!alive()) return;
    const f = api.frame();
    f.tabIndex = -1;
    f.setAttribute("aria-hidden", "true");
    f.style.cssText =
      "position:fixed;left:-18000px;top:0;border:none;pointer-events:none;width:" +
      width +
      "px;height:" +
      height +
      "px";
    try {
      await new Promise((resolve) => {
        f.onload = resolve;
        f.srcdoc = page.html;
        document.body.append(f);
      });
      const doc = f.contentDocument,
        nodes = doc.body.querySelectorAll("*");
      const local = groups.map((g) => ({
        ...g,
        nodes: g.nodes.map((n) => nodes[page.index.get(n)]),
      }));
      if (state) mount(local, state.values, state.stage, state);
      result.push(metrics(doc, local, goal?.target || "all", locks));
    } finally {
      f.remove();
    }
  }
  const [original, current, ...candidates] = result;
  const values = [original, ...candidates].map(
    ({ layout, protectedStyle, ...m }, i) => ({
      ...m,
      layoutChanges: layout.length
        ? layout.filter(
            (v, j) => JSON.stringify(v) !== JSON.stringify(original.layout[j]),
          ).length
        : null,
      lockChanges:
        i && protectedStyle.length
          ? protectedStyle.filter((s, k) => s !== current.protectedStyle[k])
              .length
          : null,
    }),
  );
  return {
    width,
    height,
    baseline: values[0],
    cards: Object.fromEntries(values.slice(1).map((v, i) => ["ABCD"[i], v])),
  };
}
export function evaluateRound(api, round, edit) {
  const d = windowFor("evaluate", say("四稿评审", "Compare designs"));
  const goal = round.goal || api.state().intent;
  const frame = document.querySelector("#quad iframe");
  const width = frame.clientWidth || 1440,
    height = frame.clientHeight || 900;
  const header = add(
    d,
    "p",
    say("本地实测 · ", "Measured locally · ") +
      (goal?.target && goal.target !== "all"
        ? t(roles[goal.target] || goal.target)
        : say("整页", "Page")),
  );
  const compare = add(header, "button", say("前后对照", "Before & after"), "openPairs");
  compare.onclick = () => { d.close(); api.openPairs(round); };
  const tabs = add(d, "div", null, "evalWidths");
  const report = add(d, "div", null, "evalReport");
  let seq = 0;
  function offer(parent, text, o, region) {
    const b = add(parent, "button", text);
    b.onclick = () => {
      d.close();
      edit({
        ...goal,
        ...o,
        target: region || goal?.target || "all",
        preserve: [
          ...new Set([...(goal?.preserve || []), ...(o.preserve || [])]),
        ],
        avoid: [...new Set([...(goal?.avoid || []), ...(o.avoid || [])])],
      });
    };
  }
  async function run(w, h) {
    const token = ++seq;
    const alive = () => d.open && token === seq;
    d.dispatchEvent(new Event("change"));
    for (const b of tabs.children)
      b.setAttribute("aria-pressed", b.value === w + "x" + h);
    report.textContent = say("正在测量…", "Measuring…");
    try {
      const data = await measure(
        api,
        round.cards.map((c) => c.next),
        goal,
        w,
        h,
        alive,
      );
      if (!data || !alive()) return;
      report.replaceChildren();
      const rows = [data.baseline, ...Object.values(data.cards)];
      const table = add(report, "table", null, "evalTable");
      function line(label, values) {
        const tr = add(table, "tr");
        add(tr, "th", label);
        for (const value of values) {
          const td = add(tr, "td", value == null ? unknown() : String(value));
          if (value === null) td.className = "unverified";
        }
      }
      line(w + " × " + h, [t("原稿"), ..."ABCD"]);
      for (const [key, zh, en] of [
        ["visibleComponents", "可见组件", "Visible components"],
        ["rows", "完整数据行", "Full rows"],
        ["gap", "平均行距 px", "Mean gap px"],
        ["overflow", "横向溢出 px", "Overflow px"],
        ["contrast", "最低对比度", "Min. contrast"],
        ["layoutChanges", "布局变化", "Layout changes"],
        ["lockChanges", "锁定项偏差", "Lock differences"],
        ["fallback", "回退数", "Fallbacks"],
      ])
        line(
          say(zh, en),
          rows.map((m) => m[key]),
        );
      if (goal?.rows)
        line(
          say("增加 ", "Add ") +
            goal.rows +
            say(" 行", goal.rows === 1 ? " row" : " rows"),
          rows.map((r, i) =>
            !i
              ? "—"
              : r.rows != null && rows[0].rows != null
                ? r.rows - rows[0].rows >= goal.rows
                  ? "✓"
                  : "×"
                : null,
          ),
        );
      add(
        report,
        "p",
        say(
          "按相同视口统计完整可见元素。对比度仅抽测纯色文字，锁定项与当前选稿比较。",
          "Same viewport, fully visible items. Solid text contrast is sampled. Locks are compared with the current design.",
        ),
      );
      add(report, "strong", say("下一轮条件", "Next round"));
      const actions = add(report, "div", null, "evalActions");
      for (const card of Object.keys(data.cards)) {
        const item = add(actions, "div");
        offer(item, card + say(" · 沿用布局", " · Keep layout"), {
          layoutFrom: card,
        });
        offer(
          item,
          say("沿用配色", "Keep colors"),
          { colorsFrom: card },
          "all",
        );
      }
      if (rows[0].rows != null)
        offer(
          actions,
          say("表格 · 收紧间距", "Table · Tighten spacing"),
          { density: "compact", rows: goal?.rows || 1 },
          "table",
        );
      const panel = add(report, "div");
      const ideas = add(report, "div", null, "modelIdeas");
      // This endpoint needs the goal and measured facts, not the extracted
      // palette or any other information about the reference image.
      const reviewGoal = { target: "all", ...goal };
      delete reviewGoal.reference;
      modelPanel(
        d,
        panel,
        () => ({
          mode: "review",
          locale: english() ? "English" : "Chinese",
          data: { goal: reviewGoal, measurements: data },
        }),
        (output) => {
          if (!alive() || !Array.isArray(output.suggestions)) throw Error();
          ideas.replaceChildren();
          add(
            ideas,
            "strong",
            say("模型建议 · 未经验证", "Model suggestions · Unverified"),
          );
          for (const item of output.suggestions.slice(0, 4)) {
            if (
              !item ||
              ![..."ABCD"].includes(item.card) ||
              typeof item.reason !== "string" ||
              !item.goal
            )
              continue;
            const r = normalize(
              {
                ...item.goal,
                kind: "rollui.intent",
                version: 1,
                target: item.region,
              },
              api.groups(),
            );
            if (r.blocked) continue;
            if(r.goal.rows && !(data.cards[item.card].rows>0)){
              delete r.goal.rows;
              r.ignored.push("rows");
            }
            if (r.goal.reference) {
              delete r.goal.reference;
              r.ignored.push("reference");
            }
            const change =
              Object.keys(r.goal).some(
                (k) =>
                  !["kind", "version", "target", "preserve", "avoid"].includes(
                    k,
                  ),
              ) ||
              r.goal.preserve.length ||
              r.goal.avoid.length;
            if (!change) continue;
            if (r.ignored.length)
              add(
                ideas,
                "p",
                say("已忽略 · ", "Ignored · ") + r.ignored.join(", "),
              );
            const tag =
              item.card +
              " · " +
              (item.region === "all"
                ? say("整页", "Page")
                : t(roles[item.region] || item.region));
            const actual = data.cards[item.card];
            const report = add(
              ideas,
              "div",
              tag + " · " + say("本地实测", "Measured locally"),
            );
            report.className = "suggestionFacts";
            add(
              report,
              "div",
              [
                say("完整数据行 ", "Full rows ") + (actual.rows ?? unknown()),
                say("可见组件 ", "Visible components ") +
                  actual.visibleComponents,
                say("溢出 ", "Overflow ") + actual.overflow + "px",
                say("最低对比度 ", "Min. contrast ") +
                  (actual.contrast ?? unknown()),
              ].join(" · "),
            );
            // Use only the local measurements for numbers, even if a model
            // repeats a plausible but incorrect measurement in its prose.
            const advice = item.reason.trim();
            if (advice && !/\p{N}/u.test(advice))
              add(
                ideas,
                "p",
                say("建议 · ", "Suggestion · ") + advice.slice(0, 240),
              );
            else
              add(
                ideas,
                "p",
                say(
                  "已省略模型给出的数字，请核对调整条件。",
                  "Model figures omitted. Check the proposed changes.",
                ),
              );

            offer(
              ideas,
              say("查看建议条件", "Review suggestion"),
              r.goal,
              item.region,
            );
          }
          if (ideas.children.length === 1)
            add(
              ideas,
              "p",
              say(
                "无适用建议，未知区域或参数已忽略",
                "No usable suggestions. Unsupported regions or settings were ignored.",
              ),
            );
          ideas.scrollIntoView?.({ behavior: "smooth", block: "nearest" });
        },
        true,
      );
    } catch {
      if (alive()) report.textContent = unknown();
    }
  }
  for (const [w, h, label] of [
    [width, height, say("当前", "Current")],
    ...[390, 768, 1440].map((w) => [w, 900, w + "px"]),
  ]) {
    const b = add(tabs, "button", label);
    b.value = w + "x" + h;
    b.onclick = () => run(w, h);
  }
  run(width, height);
}
