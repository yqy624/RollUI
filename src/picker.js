import { t, english } from "./i18n.js";
import {
  createElement,
  ChevronLeft,
  ChevronRight,
  Dices,
  Heart,
  Lock,
  Unlock,
  X,
  LayoutGrid,
  RotateCcw,
} from "lucide";
import { guard } from "./geometry.js";
import { choices, ready, sourceName, provider } from "./library.js";
import { transplant } from "./transplant.js";
function preview(box, el, role, id) {
  const undo = [];
  const check = guard(document, box);
  const full = transplant(el, role, id, undo);
  if (!check()) return full;
  while (undo.length) undo.pop()();
  return false;
}
function sampleTag(role) {
  return {
    按钮: "button",
    输入框: "input",
    卡片: "article",
    标签: "span",
    表格: "table",
  }[role];
}
export function picker({ info, items, change, message }) {
  const make = (tag, parent) => parent.appendChild(document.createElement(tag));
  function icon(b, shape) {
    b.replaceChildren(
      createElement(shape, { width: 17, height: 17, "stroke-width": 1.8 }),
    );
  }
  function btn(parent, label, shape, fn) {
    const b = make("button", parent);
    b.title = label;
    b.setAttribute("aria-label", label);
    b.onclick = fn;
    icon(b, shape);
    return b;
  }
  let selected,
    pg = 0,
    only = false,
    timer,
    loaded = false,
    last = 0;
  const fav = new Set();
  try {
    for (const key of JSON.parse(localStorage.rollFav || "[]")) fav.add(key);
  } catch {}
  const bar = make("div", document.body),
    panel = make("aside", document.body);
  bar.id = "localBar";
  panel.id = "localPanel";
  bar.className = panel.className = "editing";
  bar.hidden = panel.hidden = true;
  const launch = btn(
    document.querySelector(".actions"),
    "局部换装",
    LayoutGrid,
    () => {
      const list = items();
      if (!list.length) return message("未找到可换装的组件");
      selected = list.includes(selected) ? selected : list[0];
      open();
    },
  );
  launch.id = "localLaunch";
  document.querySelector(".actions").prepend(launch);
  const prev = btn(bar, "上一款", ChevronLeft, () => step(-1));
  const count = btn(bar, "打开组件库", LayoutGrid, open);
  const next = btn(bar, "下一款", ChevronRight, () => step(1));
  const dice = btn(bar, "只随机这个组件", Dices, () => step(0));
  const heart = btn(bar, "收藏这款", Heart, like);
  const lock = btn(bar, "锁定或解锁", Lock, () => {
    change(selected);
    position();
  });
  const top = make("div", panel),
    title = make("strong", top);
  btn(top, "关闭", X, clear);
  const targets = make("select", panel);
  targets.setAttribute("aria-label", "目标组件");
  targets.onchange = () => {
    selected = items()[+targets.value];
    selected.scrollIntoView({ block: "center" });
    open();
  };
  const vendor = make("select", panel);
  vendor.id = "sourceFilter";
  vendor.setAttribute("aria-label", "组件来源");
  vendor.onchange = () => {
    pg = 0;
    draw();
  };
  const row = make("div", panel);
  const favorites = btn(row, "只看收藏", Heart, () => {
    only = !only;
    pg = 0;
    draw();
  });
  const shuffle = btn(row, "局部随机", Dices, () => step(0));
  shuffle.append("随机");
  const reset = btn(row, "恢复原始组件", RotateCcw, () => apply(null));
  reset.append("还原");
  const grid = make("section", panel);
  const foot = make("div", panel);
  const left = btn(foot, "上一页", ChevronLeft, () => {
    pg--;
    draw();
  });
  const page = make("input", foot);
  page.type = "number";
  page.min = 1;
  page.setAttribute("aria-label", "页码");
  const total = make("span", foot);
  page.onchange = () => {
    pg = Math.max(0, Math.min(+page.max, Math.floor(+page.value || 1)) - 1);
    draw();
  };
  const right = btn(foot, "下一页", ChevronRight, () => {
    pg++;
    draw();
  });
  ready.then(() => {
    loaded = true;
    position();
  });
  function clear() {
    selected = null;
    panel.hidden = bar.hidden = true;
    grid.replaceChildren();
    clearTimeout(timer);
  }
  function point(node, touch = false) {
    if (!panel.hidden) return;
    clearTimeout(timer);
    if (!info(node)) {
      timer = setTimeout(() => {
        if (!bar.matches(":hover")) clear();
      }, 350);
      return;
    }
    selected = node;
    position();
  }
  function like() {
    const v = info(selected);
    if (v?.source == null) return;
    const k = sourceName(v.source);
    if (fav.has(k)) fav.delete(k);
    else fav.add(k);
    try {
      localStorage.rollFav = JSON.stringify([...fav]);
    } catch {}
    position();
    if (!panel.hidden) draw();
  }
  function position() {
    const v = info(selected);
    if (!v) {
      clear();
      return;
    }
    const ids = choices(v.role),
      idx = ids.indexOf(v.source);
    count.textContent = (idx < 0 ? t(v.role) : idx + 1) + " / " + ids.length;
    heart.disabled = idx < 0;
    heart.classList.toggle("liked", idx >= 0 && fav.has(sourceName(v.source)));
    icon(lock, v.locked ? Lock : Unlock);
    lock.disabled = v.blocked && !v.locked;
    for (const b of [prev, next, dice, shuffle, reset])
      b.disabled = v.blocked || !loaded;
    const box = (
        selected.closest("[data-roll-source]") || selected
      ).getBoundingClientRect(),
      fr = v.frame.getBoundingClientRect();
    bar.hidden = box.bottom < 0 || box.top > fr.height;
    if (!bar.hidden) {
      const atop = box.top >= 46;
      bar.style.top =
        Math.max(
          fr.top,
          Math.min(
            fr.bottom - 42,
            fr.top + (atop ? box.top - 43 : box.bottom + 1),
          ),
        ) + "px";
      bar.style.left =
        Math.max(
          3,
          Math.min(
            fr.right - bar.offsetWidth - 4,
            fr.left + box.left + box.width / 2 - bar.offsetWidth / 2,
          ),
        ) + "px";
    }
    if (!panel.hidden) {
      for (const b of grid.children) {
        b.classList.toggle("picked", +b.dataset.id === v.source);
        b.disabled = v.blocked || b.dataset.empty === "1";
      }
    }
  }
  function apply(source) {
    const v = info(selected);
    if (!v || v.blocked || !loaded) return;
    change(selected, source);
    position();
  }
  function step(dir) {
    const v = info(selected);
    if (!v) return;
    const list = choices(v.role).filter(
        (id) => panel.hidden || !vendor.value || provider(id) === vendor.value,
      ),
      i = list.indexOf(v.source);
    if (!list.length) return;
    let next = dir
      ? i < 0
        ? dir > 0
          ? 0
          : list.length - 1
        : (i + dir + list.length) % list.length
      : (i + 1 + Math.floor(Math.random() * (list.length - 1))) % list.length;
    for (let tries = 0; tries < list.length; tries++) {
      const test = document.createElement(sampleTag(v.role));
      const temp = make("span", document.body);
      temp.style.cssText = "position:fixed;left:-3000px;top:0;opacity:0";
      temp.attachShadow({ mode: "open" }).append(test);
      test.textContent = selected.textContent;
      const ok = preview(temp, test, v.role, list[next]) || test.style.length;
      temp.remove();
      if (ok) break;
      next = (next + (dir || 1) + list.length) % list.length;
    }
    apply(list[next]);
    if (!panel.hidden) {
      only = false;
      pg = Math.floor(next / 8);
      draw();
    }
  }
  bar.onwheel = (e) => {
    e.preventDefault();
    if (Date.now() - last > 150) {
      step(Math.sign(e.deltaY));
      last = Date.now();
    }
  };
  bar.onmouseenter = () => clearTimeout(timer);
  async function open() {
    clearTimeout(timer);
    await ready;
    const v = info(selected);
    if (!v) return;
    targets.replaceChildren();
    items().forEach((el, i) =>
      targets.add(
        new Option(
          i +
            1 +
            " · " +
            (el.textContent.trim().slice(0, 22) ||
              el.placeholder ||
              t(info(el).role)),
          i,
          false,
          el === selected,
        ),
      ),
    );
    vendor.replaceChildren(new Option(t("全部来源"), ""));
    for (const name of new Set(choices(v.role).map(provider)))
      vendor.add(new Option(name, name));
    vendor.hidden = vendor.options.length < 3;
    only = false;
    panel.hidden = false;
    pg = Math.max(0, Math.floor(choices(v.role).indexOf(v.source) / 8));
    draw();
  }
  function draw() {
    const v = info(selected);
    if (!v) return clear();
    const all = choices(v.role),
      list = all.filter(
        (id) =>
          (!vendor.value || provider(id) === vendor.value) &&
          (!only || fav.has(sourceName(id))),
      );
    title.textContent =
      t(v.role) + (english() ? " library · " : "库 · ") + list.length;
    favorites.classList.toggle("liked", only);
    const pages = Math.max(1, Math.ceil(list.length / 8));
    pg = Math.min(pg, pages - 1);
    page.value = pg + 1;
    page.max = pages;
    total.textContent = "/ " + pages;
    left.disabled = !pg;
    right.disabled = pg + 1 >= pages;
    grid.replaceChildren();
    if (!list.length) grid.append(t("暂未收藏"));
    for (const id of list.slice(pg * 8, pg * 8 + 8)) {
      const b = make("button", grid);
      b.dataset.id = id;
      b.title = provider(id) + " · " + sourceName(id);
      const box = make("span", b),
        scope = box.attachShadow({ mode: "open" });
      const el = document.createElement(sampleTag(v.role));
      el.textContent = selected.textContent.trim().slice(0, 28);
      if (v.role === "输入框")
        el.placeholder = selected.placeholder || t("输入框");
      scope.append(el);
      const full = preview(box, el, v.role, id);
      const disabled = !full && !el.style.length;
      b.dataset.empty = disabled ? "1" : "0";
      const label = make("small", b);
      label.textContent =
        provider(id) +
        " #" +
        (all.indexOf(id) + 1) +
        " · " +
        t(full ? "模板" : disabled ? "仅示例" : "样式");
      b.onclick = () => apply(id);
    }
    grid.scrollTop = 0;
    position();
  }
  return {
    clear,
    position,
    point,
    sync() {
      if (!panel.hidden) open();
    },
  };
}
