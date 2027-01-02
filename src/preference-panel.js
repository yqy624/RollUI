import { createElement, Settings2, ThumbsUp, ThumbsDown } from "lucide";
import { t } from "./i18n.js";
import { traits, preferences, profile, readProfile } from "./preferences.js";

const $ = (id) => document.getElementById(id);
function add(parent, tag, text) {
  const el = document.createElement(tag);
  if (text) el.textContent = t(text);
  parent.append(el);
  return el;
}
export function preferencePanel() {
  const prefs = preferences(),
    trigger = $("preferences"),
    dialog = $("prefsPanel");
  function label() {
    trigger.replaceChildren(
      createElement(Settings2),
      t(prefs.enabled ? "按偏好推荐" : "偏好"),
    );
    trigger.classList.toggle("on", prefs.enabled);
  }
  function refresh() {
    label();
    const summary = $("prefSummary");
    summary.replaceChildren();
    const entries = Object.entries(prefs.weights).sort(
      (a, b) => Math.abs(b[1]) - Math.abs(a[1]),
    );
    for (const [id, value] of entries) {
      const [type, key] = id.split(".");
      const chip = add(summary, "span", traits[type][key]);
      chip.append(" " + (value > 0 ? "+" : "") + value);
      chip.classList.toggle("less", value < 0);
    }
    if (!entries.length)
      summary.textContent = t(
        "在卡片的「再抽」里标记喜欢或少来这种。收藏不影响偏好。",
      );
    $("prefSave").disabled = $("prefDownload").disabled = !entries.length;
    $("recommend").disabled = !entries.length;
    $("recommend").checked = prefs.enabled;
    $("undoVote").disabled = !prefs.canUndo;
    $("resetVotes").disabled = !entries.length && !prefs.canUndo;
  }
  const storageKey = "rollui.preferences.v1",
    name = $("prefName");
  const status = (msg) => ($("prefStatus").textContent = t(msg));
  let saved;
  function savedLabel() {
    $("prefSaved").hidden = !saved;
    $("prefSaved").firstChild.textContent = saved?.name || "";
  }
  function apply(data) {
    name.value = data.name;
    prefs.reset(data.weights);
    prefs.toggle(true);
    refresh();
    status("已应用，下一轮生效");
  }
  function serialize() {
    return JSON.stringify(
      profile(name.value.trim() || t("我的风格"), prefs.weights),
    );
  }
  $("prefSave").onclick = () => {
    try {
      const text = serialize();
      localStorage.setItem(storageKey, text);
      saved = readProfile(text);
      savedLabel();
      status("已保存到本机");
    } catch {
      status("无法保存到本机，请下载文件");
    }
  };
  $("prefLoad").onclick = () => apply(saved);
  $("prefDelete").onclick = () => {
    try {
      localStorage.removeItem(storageKey);
      saved = null;
      savedLabel();
      status("已删除本机副本");
    } catch {
      status("本机存储不可用");
    }
  };
  $("prefDownload").onclick = () => {
    const a = document.createElement("a");
    a.download = "RollUI.preferences.json";
    a.href = URL.createObjectURL(
      new Blob([serialize()], { type: "application/json" }),
    );
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  };
  $("prefImport").onclick = () => $("prefInput").click();
  $("prefInput").onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    e.target.value = "";
    try {
      if (f.size > 8192) throw Error();
      const data = readProfile(await f.text());
      if (dialog.open) apply(data);
    } catch {
      status("风格文件无效，原偏好已保留");
    }
  };
  trigger.onclick = () => {
    status("");
    saved = null;
    try {
      const text = localStorage.getItem(storageKey);
      if (text) saved = readProfile(text);
    } catch {
      status("本机存储不可用，可下载或导入文件");
    }
    savedLabel();
    refresh();
    dialog.showModal();
  };
  function close() {
    dialog.close();
    trigger.blur();
  }
  $("prefsDone").onclick = close;
  dialog.oncancel = (e) => {
    e.preventDefault();
    close();
  };
  $("recommend").onchange = (e) => {
    prefs.toggle(e.target.checked);
    label();
  };
  $("undoVote").onclick = () => {
    prefs.undo();
    refresh();
  };
  $("resetVotes").onclick = () => {
    prefs.reset();
    name.value = "";
    refresh();
    status("已清空本次反馈，本机副本不变");
  };
  function feedback(menu, card) {
    const box = add(menu, "div");
    box.className = "vote";
    const scope = add(box, "select");
    scope.setAttribute("aria-label", t("反馈范围"));
    for (const [key, title] of [
      ["all", "整套方案"],
      ["colors", "只看配色"],
      ["layout", "只看布局"],
    ])
      scope.add(new Option(t(title), key));
    for (const [dir, text, icon] of [
      [1, "喜欢", ThumbsUp],
      [-1, "少来这种", ThumbsDown],
    ]) {
      const b = add(box, "button", text);
      b.dataset.vote = dir;
      b.prepend(createElement(icon, { width: 15, height: 15 }));
      b.onclick = () => {
        prefs.vote(card.attrs, scope.value, dir);
        menu.hidePopover();
        label();
        $("stats").textContent = t(
          prefs.enabled
            ? "已记录，下一轮生效"
            : "已记录，可在偏好中开启推荐或撤销",
        );
      };
    }
  }
  return { prefs, feedback, label };
}
