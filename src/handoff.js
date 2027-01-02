import {
  fileList,
  handoffFiles,
  downloadPackage,
  capturePNG,
} from "./delivery.js";
import { widths } from "./measure.js";
import { decision } from "./decision.js";
import { english, t } from "./i18n.js";
const $ = (id) => document.getElementById(id);
const say = (zh, en) => (english() ? en : zh);
export function add(parent, tag, text, id) {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  if (id) el.id = id;
  parent.append(el);
  return el;
}
export function windowFor(id, title) {
  const dialog = add(document.body, "dialog", "", id);
  dialog.className = "handoff";
  const head = add(dialog, "div");
  add(head, "h2", title, id + "Heading");
  dialog.setAttribute("aria-labelledby", id + "Heading");
  const close = add(head, "button", "×");
  close.setAttribute("aria-label", t("关闭"));
  close.onclick = () => dialog.close();
  dialog.onclose = () => dialog.remove();
  dialog.showModal();
  return dialog;
}
function renderChanges(dialog, pack) {
  const { design, changes, constraints } = pack;
  const rows = new Map();
  for (const g of design.groups)
    for (const n of g.instances) rows.set(n.id, { g, n });
  const top = add(dialog, "div", null, "diffCounts");
  const changed = new Set(changes.map((c) => c.id)).size;
  for (const [key, count] of [
    [say("有变化", "Changed"), changed],
    [say("受保护", "Protected"), constraints.locked.length],
    [t("待确认"), constraints.pending.length],
  ])
    add(top, "span", key + " " + count);
  const list = add(dialog, "div", null, "changeList");
  const byId = new Map();
  for (const change of changes) {
    if (!byId.has(change.id)) byId.set(change.id, []);
    byId.get(change.id).push(change);
  }
  for (const [id, { g, n }] of rows) {
    const items = byId.get(id) || [];
    if (!items.length && !n.locked && !n.origin.pending) continue;
    const line = add(list, "details");
    const summary = add(line, "summary", t(g.role) + " · " + id);
    if (n.locked) add(summary, "b", t("已锁定"));
    if (n.origin.pending) add(summary, "b", t("待确认"));
    line.ontoggle = () => {
      if (!line.open || line.childElementCount > 1) return;
      const loc = n.origin;
      if (loc.file)
        add(
          line,
          "p",
          loc.file +
            ":" +
            loc.line +
            ":" +
            loc.column +
            " · " +
            loc.component +
            " #" +
            loc.instance,
        );
      for (const { width, diff } of items) {
        add(line, "strong", width + "px");
        for (const [key, [a, b]] of Object.entries(diff))
          add(line, "div", key + "　" + a + " → " + b);
      }
    };
  }
  if (!list.children.length)
    add(list, "p", say("当前与原稿一致", "No changes from the original"));
  for (const check of design.checks) {
    const count = Object.keys(check.fallback).length;
    if (check.overflow || count)
      add(
        list,
        "p",
        check.width +
          "px · " +
          say("回退 ", "Fallbacks ") +
          count +
          " · " +
          say("溢出 ", "Overflow ") +
          check.overflow +
          "px",
      );
  }
}
export async function openHandoff(context) {
  const dialog = windowFor("handoff", say("设计交接", "Design handoff"));
  const status = add(
    dialog,
    "p",
    say("正在对比三个视口…", "Comparing three viewports…"),
    "handoffStatus",
  );
  status.role = "status";
  try {
    const pack = await decision(context);
    if (!dialog.open) return;
    status.textContent =
      say("原稿 → 当前选稿", "Original → Selected") + " · 390 / 768 / 1440 px";
    renderChanges(dialog, pack);
    controls(dialog, context, pack, status);
  } catch (error) {
    status.textContent = say(
      "无法测量这份页面，请重新打开后再试。",
      "Unable to measure this page. Reopen it and retry.",
    );
    console.error(error);
  }
}

function controls(dialog, context, pack, status) {
  const files = add(dialog, "p", null, "packageList");
  function option(key, title) {
    const label = add(dialog, "label");
    const input = add(label, "input", null, key);
    input.type = "checkbox";
    label.append(title);
    return input;
  }
  const paths = option(
    "includePaths",
    say("附相对路径和组件名", "Include relative paths and component names"),
  );
  const shots = option(
    "includeShots",
    say(
      "附三张首屏截图，可能含业务内容",
      "Include three viewport screenshots, possibly with private content",
    ),
  );
  const list = () =>
    (files.textContent = [
      ...fileList,
      ...(shots.checked ? widths.map((w) => "preview/" + w + ".png") : []),
    ].join(" · "));
  shots.onchange = list;
  list();
  const actions = add(dialog, "footer");
  const save = add(
    actions,
    "button",
    say("下载设计包", "Download ZIP"),
    "saveHandoff",
  );
  save.className = "primary";
  async function prepare() {
    const images = {};
    if (shots.checked) {
      status.textContent = say("正在生成本地截图…", "Rendering locally…");
      const other = await decision(context, async (d, w) => {
        images["preview/" + w + ".png"] = await capturePNG(d, w);
      });
      if (other.design.selectionId !== pack.design.selectionId)
        throw Error("changed");
    }
    return handoffFiles(pack, paths.checked, images);
  }
  async function deliver(send) {
    const inputs = dialog.querySelectorAll("input,footer button");
    for (const b of inputs) b.disabled = true;
    try {
      const files = await prepare();
      if (!dialog.open) return;
      await send(files, pack.design.selectionId);
      status.textContent =
        say("已生成设计包", "Package ready") + " · " + pack.design.selectionId;
    } catch (e) {
      status.textContent =
        e.userMessage ||
        say(
          "生成失败，请取消截图或重新打开交接。",
          "Could not prepare files. Retry without images or reopen handoff.",
        );
    } finally {
      for (const b of inputs) b.disabled = false;
    }
  }
  save.onclick = () => deliver(downloadPackage);
  if (session) {
    save.className = "";
    const cancel = add(
      actions,
      "button",
      say("取消会话", "Cancel session"),
      "cancelSession",
    );
    const confirm = add(
      actions,
      "button",
      say("确认并交接", "Confirm handoff"),
      "confirmHandoff",
    );
    confirm.className = "primary";
    confirm.onclick = () =>
      deliver(async (files, id) => {
        await dispatch("confirm", files, id);
        confirm.remove();
        cancel.remove();
      });
    cancel.onclick = async () => {
      try {
        await dispatch("cancelled");
        dialog.close();
      } catch {
        status.textContent = say("会话已结束", "Session ended");
      }
    };
  }
}

let session;
export const hasHandoffSession = () => !!session;
export async function writeBackSourcePatch(fileOrOpts, maybePatchedSource) {
  const isObj = typeof fileOrOpts === "object" && fileOrOpts !== null;
  const file = isObj ? fileOrOpts.file : fileOrOpts;
  const patchedSource = isObj ? fileOrOpts.patchedSource : maybePatchedSource;
  const tokensCss = isObj ? fileOrOpts.tokensCss : undefined;
  const current = session;
  if (!current || current.sending) throw Error("no_session");
  current.sending = true;
  try {
    const res = await fetch(current.endpoint + "patch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        file,
        patchedSource,
        ...(tokensCss ? { tokensCss } : {}),
      }),
    });
    const body = await res.json();
    if (!res.ok) throw Error(body?.status || "patch_failed");
    return body;
  } finally {
    current.sending = false;
  }
}
export function connectSession({ key, id }) {
  if (
    !["127.0.0.1", "localhost", "[::1]"].includes(location.hostname) ||
    !key
  )
    return;
  const endpoint = "/session/" + key + "/";
  session = { id, key, endpoint };
  if (typeof window !== "undefined") {
    window.__ROLLUI_SESSION__ = Object.freeze({ id, key, endpoint });
  }
  window.addEventListener(
    "pagehide",
    () => {
      if (session && !session.sending)
        navigator.sendBeacon(endpoint + "closed", "");
    },
    { once: true },
  );
}
async function dispatch(action, files, selectionId) {
  const current = session;
  if (!current || current.sending) throw Error();
  current.sending = true;
  try {
    const res = await fetch(current.endpoint + action, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ files, selectionId }),
    });
    const { status } = await res.json();
    if (!res.ok) {
      const e = Error(status);
      e.userMessage = ["stale", "mismatch"].includes(status)
        ? say(
            "原稿已变更或不属于此会话，请重新启动交接。",
            "Source changed or mismatched. Start another session.",
          )
        : say("交接请求无效或已处理。", "Invalid or completed handoff.");
      if (status === "stale") {
        session = null;
        if (typeof window !== "undefined") delete window.__ROLLUI_SESSION__;
      }
      throw e;
    }
    session = null;
    if (typeof window !== "undefined") delete window.__ROLLUI_SESSION__;
  } finally {
    current.sending = false;
  }
}
