import { selectionPayload } from "../bin/selection.cjs";
import { english, t } from "./i18n.js";
import { widths } from "./measure.js";
import { digest } from "./codec.js";
import { add, windowFor } from "./handoff.js";
import { validateDesignIR } from "./design-ir.js";

const say = (zh, en) => (english() ? en : zh);
const unknown = () => say("未验证", "Unverified");
export async function loadReview(files, context, notify) {
  try {
    const report = files.find((f) => /review\.json$/i.test(f.name));
    const target = files.find((f) => /^design\.json$/i.test(f.name));
    if (!report || report.size + (target?.size || 0) > 64 * 1024 * 1024)
      throw Error();
    const data = JSON.parse(await report.text());
    if (target) data.design = JSON.parse(await target.text());
    if (context) {
      const { decision } = await import("./decision.js");
      const current = await decision(context);
      if (current.design.selectionId !== data.selectionId) throw Error();
      data.design = current.design;
    }
    await review(data);
  } catch {
    notify(
      say(
        "复核文件无效或选稿不匹配。请核对 design.json 和 review.json。",
        "Invalid review or selection mismatch. Check design.json and review.json.",
      ),
    );
  }
}
function compare(design, data, width) {
  const target = design.views[width].target,
    live = data.views?.[width];
  const actual = live?.values || {};
  const rows = [];
  for (const g of design.groups)
    for (const n of g.instances) {
      const id = n.id,
        diff = [];
      if (!target[id]) throw Error();
      const measured = live?.height === design.height ? actual[id] : null;
      for (const [key, value] of Object.entries(target[id])) {
        const got = measured?.[key];
        if (typeof got !== "string" || got !== value)
          diff.push({
            key,
            expected: value,
            actual: typeof got === "string" ? got : null,
          });
      }
      rows.push({
        id,
        role: g.role,
        locked: n.locked,
        diff,
        missing: !measured || diff.some((d) => d.actual == null),
      });
    }
  return rows;
}
function download(report) {
  const a = document.createElement("a");
  a.download = "feedback-" + report.selectionId + ".json";
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(report, null, 2)], { type: "application/json" }),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

export async function review(data) {
  const { design, selectionId } = data;
  if (
    data.kind !== "rollui.review" ||
    data.version !== 1 ||
    !validateDesignIR(design) ||
    selectionId !== design.selectionId ||
    (await digest(selectionPayload(design))) !== selectionId
  )
    throw Error("selection mismatch");
  const results = Object.fromEntries(
    widths.map((w) => [w, compare(design, data, w)]),
  );
  const issues = Array.isArray(data.issues)
    ? data.issues.filter((s) => typeof s === "string")
    : [];
  const tests = Array.isArray(data.tests)
    ? data.tests.filter((r) => typeof r?.name === "string")
    : [];
  const dialog = windowFor("review", say("落地复核", "Implementation review"));
  add(dialog, "p", say("选稿 ", "Selection ") + selectionId);
  const tabs = add(dialog, "div", null, "reviewWidths");
  const images = add(dialog, "div", null, "reviewImages");
  const stats = add(dialog, "p", null, "reviewStats");
  const list = add(dialog, "div", null, "reviewList");
  function select(width) {
    for (const b of tabs.children)
      b.setAttribute("aria-pressed", b.value === String(width));
    images.replaceChildren();
    for (const [key, label] of [
      ["preview", say("目标稿", "Target")],
      ["actual", say("实际页面", "Actual")],
    ]) {
      const figure = add(images, "figure");
      add(figure, "figcaption", label + " · " + width + "px");
      const url = data.images?.[key + "/" + width + ".png"];
      if (
        typeof url === "string" &&
        /^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/=]+$/.test(url)
      ) {
        const expand = add(figure, "button");
        expand.setAttribute(
          "aria-label",
          say("放大", "Enlarge ") + label + " " + width + "px",
        );
        const img = add(expand, "img");
        expand.onclick = () => {
          const zoom = windowFor("reviewZoom", label + " · " + width + "px");
          zoom.append(img.cloneNode());
        };
        img.alt = label;
        img.src = url;
        img.onerror = () =>
          figure.replaceChildren(document.createTextNode(unknown()));
      } else add(figure, "p", say("无截图", "No screenshot"));
    }
    list.replaceChildren();
    const rows = results[width];
    const missing = rows.filter((r) => r.missing).length;
    const different = rows.filter((r) => !r.missing && r.diff.length).length;
    stats.textContent =
      say("有偏差 ", "Differences ") +
      different +
      " · " +
      unknown() +
      " " +
      missing +
      " · " +
      say("一致 ", "Matched ") +
      rows.filter((r) => !r.diff.length).length;
    const header = add(list, "div");
    for (const title of [
      say("组件与属性", "Component"),
      say("目标值", "Target"),
      say("实测值", "Actual"),
    ])
      add(header, "strong", title);
    for (const row of rows) {
      const group = add(list, "details");
      group.dataset.locked = !!row.locked;
      group.dataset.result = row.missing
        ? "unknown"
        : row.diff.length
          ? "diff"
          : "match";
      const title = add(
        group,
        "summary",
        t(row.role) + " · " + row.id + (row.locked ? " · " + t("已锁定") : ""),
      );
      add(
        title,
        "b",
        row.missing
          ? unknown()
          : row.diff.length
            ? say("偏差 ", "Diff ") + row.diff.length
            : say("一致", "Matched"),
      );
      group.ontoggle = () => {
        if (!group.open || group.childElementCount > 1) return;
        const values = design.views[width].target[row.id];
        const diffs = row.diff.length
          ? row.diff
          : Object.entries(values).map(([key, expected]) => ({
              key,
              expected,
              actual: expected,
            }));
        for (const { key, expected, actual } of diffs) {
          const line = add(group, "div");
          for (const v of [key, expected, actual ?? unknown()])
            add(line, "span", v);
        }
      };
    }
  }
  for (const w of widths) {
    const b = add(tabs, "button", w + "px");
    b.value = w;
    b.onclick = () => select(w);
  }
  select(1440);
  const testBlock = add(dialog, "details");
  add(
    testBlock,
    "summary",
    say("行为测试与未解决项", "Behavior and issues") +
      " · " +
      (tests.length
        ? tests.filter((t) => t.passed === true).length + "/" + tests.length
        : unknown()) +
      " · " +
      issues.length,
  );
  for (const item of tests)
    add(
      testBlock,
      "p",
      item.name +
        " · " +
        (item.passed === true
          ? "PASS"
          : item.passed === false
            ? "FAIL"
            : unknown()),
    );
  for (const issue of issues) add(testBlock, "p", issue);
  const foot = add(dialog, "footer");
  add(
    foot,
    "button",
    say("下载差异反馈", "Download feedback"),
    "feedbackFile",
  ).onclick = () =>
    download({
      kind: "rollui.feedback",
      version: 1,
      selectionId,
      tests,
      issues,
      differences: Object.fromEntries(
        widths.map((w) => [w, results[w].filter((r) => r.diff.length)]),
      ),
    });
  const ok = add(
    foot,
    "button",
    say("接受结果", "Accept result"),
    "acceptReview",
  );
  ok.className = "primary";
  ok.onclick = () => {
    download({
      kind: "rollui.acceptance",
      version: 1,
      selectionId,
      accepted: true,
      issues,
      tests,
    });
    dialog.close();
  };
}
