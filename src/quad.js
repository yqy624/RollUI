import { holdButton } from "./hold.js";
import { interact } from "./interaction.js";
import { english } from "./i18n.js";
import { evaluateRound } from "./evaluation.js";
import { blendPalette, legible } from "./reference.js";
import { goalPanel } from "./goal-panel.js";
import { goalPool, lockedBase, inScope } from "./intent.js";
import { archetypeMeta, generateDeslopRound } from "./deslop.js";
import { ChevronDown, Heart, X, createElement } from "lucide";
import { preferencePanel } from "./preference-panel.js";
import {
  features,
  layoutOf,
  densityOf,
  score,
  distance,
} from "./preferences.js";
import { skin } from "./library.js";
import { materialTraits } from "./material-traits.js";
import { tokens } from "./theme.js";
import { t } from "./i18n.js";
import { vibes, vibeOf } from "./engine.js";
import { createPlan, layoutRole, degraded, unchanged } from "./templates.js";

const $ = (id) => document.getElementById(id);
const directions = {
  similar: "类似这套",
  colors: "保留配色",
  layout: "保留布局",
  deslop: "去 AI 味 4 流派",
};
function button(parent, text, click, icon) {
  const b = document.createElement("button");
  if (text) b.append(t(text));
  if (icon) b.append(createElement(icon));
  b.onclick = click;
  parent.append(b);
  return b;
}

// A round never mutates the committed editor state. Keep plans separate from
// candidate values so temporary constraints never leak into a pick or archive.
function candidate(base, groups, pool, count, keep, vibe) {
  const next = { ...base, vibe, values: base.values.slice(), plan: null };
  if (!count) return next;
  const goal = base.intent;
  const scope = goal && goal.target !== "all";
  const fixed =
    scope ||
    goal?.avoid.includes("colors") ||
    goal?.colorsFrom ||
    goal?.reference;
  if (fixed) next.vibe = base.vibe;
  const mode = keep.layout ? "visual" : base.mode;

  if (keep.similar && base.mode === "mix") {
    const details = pool.filter((i) => !layoutRole(groups[i].role));
    if (details.length) pool = details;
  }
  const plan = createPlan(groups, pool, {
    ...next,
    mode,
    paletteLocked: fixed || base.paletteLocked || keep.colors,
  });
  if (
    !fixed &&
    !keep.colors &&
    !base.paletteLocked &&
    !base.brand &&
    ["mix", "visual"].includes(mode)
  )
    next.stage = plan[0][1].pal;
  if (
    goal?.muted &&
    !fixed &&
    !base.paletteLocked &&
    !base.brand &&
    next.stage
  ) {
    next.stage = legible(
      next.stage.map((c) => {
        const channels = c
          .slice(1)
          .match(/../g)
          .map((v) => parseInt(v, 16));
        const avg = channels.reduce((a, b) => a + b) / 3;
        return (
          "#" +
          channels
            .map((n) =>
              Math.round(0.5 * n + 0.5 * avg)
                .toString(16)
                .padStart(2, "0"),
            )
            .join("")
        );
      }),
    );
  }
  const items = plan.slice(0, keep.similar ? Math.min(count, 2) : count);
  next.plan = { base: base.values, stage: base.stage, items };
  for (const [i, style] of items) next.values[i] = style;
  return next;
}

function generate(base, groups, pool, count, keep, prefs, previous) {
  if (count && prefs.enabled)
    return recommend(base, groups, pool, count, keep, prefs.weights);
  const kept = previous?.filter((c) => c.held) || [];
  const families = vibes
      .slice(1)
      .filter((v) => !kept.some((c) => c.next.vibe === v)),
    seen = new Set(kept.map((c) => JSON.stringify(c.next.values))),
    cards = [];
  for (let i = 0; i < 4; i++) {
    if (previous?.[i]?.held) {
      // Tuning below can write to the draft. Leave the held card untouched.
      cards.push({ next: { ...previous[i].next } });
      continue;
    }
    let vibe = base.vibe || "all";
    if (vibe === "all" && count)
      vibe = families.splice(Math.floor(Math.random() * families.length), 1)[0];
    for (let attempt = 0; attempt < 8; attempt++) {
      const next = candidate(base, groups, pool, count, keep, vibe);
      const key = JSON.stringify(next.values);
      if (!seen.has(key) || !count || attempt === 7) {
        seen.add(key);
        cards.push({ next });
        break;
      }
    }
  }
  return { base, keep, cards, count };
}

// Component metadata only breaks ties. It cannot override page-level feedback.
function materialScore(next, weights) {
  let sum = 0,
    count = 0;
  const seen = new Set();
  for (const value of next.values) {
    if (
      value?.source == null ||
      seen.has(value.source) ||
      value.mode === "visual"
    )
      continue;
    seen.add(value.source);
    const tags = materialTraits(skin(value.source));
    sum += score(weights, tags);
    count++;
    if (count >= 5) break;
  }
  return count ? sum / count : 0;
}

// Rank lightweight plans only. Render four frames, never a hidden second board.
function recommend(base, groups, pool, count, keep, weights) {
  const samples = [];
  const any = !base.vibe || base.vibe === "all";
  const families = vibes.slice(1);
  // Shuffle ties so a layout-only preference does not bias the palette.
  for (let i = families.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [families[i], families[j]] = [families[j], families[i]];
  }
  for (let n = 0; n < (pool.length > 150 ? 7 : 14); n++) {
    const vibe = any ? families[n % families.length] : base.vibe;
    const next = candidate(base, groups, pool, count, keep, vibe);
    // A manual override or a locked subtree always wins over density suggestions.
    if (
      !base.intent &&
      !base.density &&
      !base.locks.length &&
      !keep.layout &&
      !keep.similar &&
      base.mode === "mix"
    ) {
      const choices = ["compact", "balanced", "airy"];
      if (choices.some((key) => weights["density." + key]))
        next.density = choices[Math.floor(Math.random() * choices.length)];
    }
    const pal = next.stage || next.values.find((v) => v?.pal)?.pal;
    const attrs = attributes(next, groups, pal, vibe);
    samples.push({
      next,
      attrs,
      score: score(weights, attrs),
      material: materialScore(next, weights),
      pal,
    });
  }
  samples.sort((a, b) => b.score - a.score || b.material - a.material);
  const best = samples.shift();
  best.note = "偏好匹配";
  const ref = Object.keys(keep).length
    ? { ...base, vibe: best.next.vibe }
    : best.next;
  const small = candidate(
    ref,
    groups,
    pool,
    count,
    { ...keep, similar: true, colors: true },
    ref.vibe,
  );
  const cards = [best, { next: small, note: "细节微调" }];
  const structural = pool.filter((i) => layoutRole(groups[i].role));
  const changeLayout =
    structural.length &&
    !keep.layout &&
    !keep.similar &&
    base.mode !== "visual";
  const subset = changeLayout ? structural : pool;
  const alt = candidate(
    ref,
    groups,
    subset,
    count,
    { ...keep, colors: true },
    ref.vibe,
  );
  cards.push({ next: alt, note: changeLayout ? "换个布局" : "组件变化" });
  const seen = cards.map(({ next }) =>
    attributes(next, groups, next.stage || best.pal, next.vibe),
  );
  const novelty = (s) =>
    Math.min(...seen.map((attrs) => distance(s.attrs, attrs)));
  samples.sort((a, b) => novelty(b) - novelty(a));
  cards.push({ ...samples[0], note: "更多探索" });
  return { base, keep, cards, count };
}

function attributes(next, groups, pal, vibe) {
  if (!pal) return {};
  const i = groups.findIndex((g) =>
    ["首屏", "分栏", "卡片布局", "标题区"].includes(g.role),
  );
  const v = next.values[i];
  const id = v?.mode === "visual" ? v.prior?.id : v?.id;
  const role = groups[i]?.role;
  const gap = role === "首屏" ? 28 : role === "分栏" ? 12 + (id || 0) * 3 : 18;
  return features({
    vibe,
    pal,
    radius: next.radius ?? tokens(pal, vibe, next).radius,
    density:
      next.density ||
      (next.archetype === "editorial"
        ? "airy"
        : ["precision", "calm"].includes(next.archetype)
          ? "compact"
          : densityOf(gap)),
    layout: layoutOf(role, id),
  });
}
// Measure mounted groups, including fallbacks. Ignore random per-frame CSS ids.
function appearance(doc, groups) {
  const signature = [doc.body.style.backgroundColor];
  for (const g of groups.slice(0, 64)) {
    const el = g.nodes[0],
      css = doc.defaultView.getComputedStyle(el);
    signature.push(
      el.offsetLeft,
      el.offsetTop,
      el.offsetWidth,
      el.offsetHeight,
      css.color,
      css.backgroundColor,
      css.borderRadius,
      css.fontSize,
      css.fontFamily,
      css.boxShadow,
      css.gridTemplateColumns,
      css.gap,
      css.textAlign,
      el.parentElement?.dataset.rollSource,
    );
  }
  return JSON.stringify(signature);
}
export function quad(api) {
  const panel = preferencePanel();
  const board = $("quad"),
    chips = $("directions"),
    menu = $("remixMenu");
  let round,
    deslopSeq = 0;
  const signatures = new WeakMap();
  $("evalBtn").onclick = (event) => {
    // When the dialog closes, Space should resume rolling after a mouse click.
    // Keep native focus restoration for keyboard navigation.
    if (event.detail) $("evalBtn").blur();
    evaluateRound(api, round, editGoals);
  };
  $("goalsBtn").onclick = () => {
    if (!api.state()) return;
    $("goalsBtn").blur();
    api.beforeGoal?.();
    editGoals(round?.goal || api.state()?.intent || {});
  };
  function editGoals(draft) {
    goalPanel(api, { ...(round || {}), goal: draft }, (goal) => {
      $("goalsBtn").blur();
      $("evalBtn").blur();
      api.save();
      applyGoal(goal);
    });
  }
  function applyGoal(goal) {
    if (!goal) {
      draw({ ...api.state(), intent: undefined }, {}, null);
      return;
    }
    const base = lockedBase(api.state(), api.groups(), goal);
    const ref = (key) => round?.cards?.["ABCD".indexOf(key)]?.next;
    if (goal.layoutFrom && !goal.avoid.includes("layout")) {
      const from = ref(goal.layoutFrom);
      if (from) {
        for (const i of api.eligible(false, base)) {
          if (
            inScope(goal.target, api.groups()[i], i) &&
            layoutRole(api.groups()[i].role)
          )
            base.values[i] = from.values[i];
        }
      }
    }
    if (
      goal.colorsFrom &&
      !base.brand &&
      !base.paletteLocked &&
      !goal.avoid.includes("colors") &&
      goal.target === "all"
    ) {
      const from = ref(goal.colorsFrom);
      if (from) {
        base.stage =
          from.stage ||
          from.values.find((v) => v?.pal)?.pal ||
          api.originalPalette();
        base.vibe = from.vibe;
      }
    }
    if (
      goal.reference?.colors &&
      !goal.colorsFrom &&
      !base.brand &&
      !base.paletteLocked &&
      goal.target === "all" &&
      !goal.avoid.includes("colors")
    ) {
      base.tintOnly = !base.stage || !!base.tintOnly;
      if (base.stage && base.vibe === "all") base.vibe = vibeOf(base.stage);
      base.stage = blendPalette(
        base.stage || api.originalPalette(),
        goal.reference,
      );
    }
    draw(base, {}, goal);
  }
  // Toolbar updates are made on the committed page, while an unpicked
  // round owns its goals. Keep these until the user clears or leaves it.
  function refresh() {
    if (
      round &&
      round.base.single === api.state().single &&
      (round.goal || round.goal === null)
    ) {
      applyGoal(round.goal);
    } else if (round?.deslop) {
      draw(
        { ...api.state(), deslop: true },
        { ...round.keep, deslop: true },
        round.goal,
        true,
      );
    } else draw();
  }
  const fit = new ResizeObserver((entries) => {
    for (const { target, contentRect: r } of entries) {
      const f = target.firstChild;
      if (!f || !r.width) continue;
      const scale = r.width / parseFloat(f.style.width);
      f.style.transform = "scale(" + scale + ")";
      f.style.height = Math.ceil(r.height / scale) + "px";
    }
  });
  function close() {
    menu.hidePopover();
    fit.disconnect();
    board.replaceChildren();
    chips.replaceChildren();
    board.hidden = true;
    $("stage").classList.remove("multi");
    round = null;
    $("goalsBtn").setAttribute("aria-pressed", !!api.state()?.intent);
    api.labels();
  }
  function draw(
    anchor = api.state(),
    keep = {},
    goal = anchor.intent,
    preserve = false,
  ) {
    const pool = goalPool(
        goal,
        api.eligible(false, anchor),
        api.groups(),
        layoutRole,
      ),
      count = api.amount(pool.length);
    const base = {
      ...anchor,
      locks: anchor.locks.slice(),
      pins: { ...anchor.pins },
      plan: null,
    };
    // A layout-only branch can explore other families unless the user filtered them.
    if (!goal && keep.layout && !keep.colors && !keep.similar)
      base.vibe = api.state().vibe;
    const useDeslop = !!(
      keep.deslop ||
      goal?.deslop ||
      goal?.archetype ||
      (!goal && base.deslop && !Object.keys(keep).length)
    );
    const continuingDeslop = !!(preserve && round?.deslop);
    const generated = useDeslop
      ? generateDeslopRound(
          base,
          api.groups(),
          pool,
          count,
          keep,
          continuingDeslop ? round?.cards : null,
          continuingDeslop ? ++deslopSeq : (deslopSeq = 0),
        )
      : generate(
          base,
          api.groups(),
          pool,
          count,
          keep,
          panel.prefs,
          preserve ? round?.cards : null,
        );
    // With both palette and geometry fixed, try different component finishes.
    // Do not change user-tuned radii or introduce global overrides across locks.
    if (
      !goal &&
      count &&
      keep.layout &&
      (keep.colors || base.paletteLocked || base.brand) &&
      api.state().radius == null &&
      !base.locks.length &&
      ["mix", "visual"].includes(base.mode)
    ) {
      const radii = [0, 8, 16, 24];
      for (const card of generated.cards) {
        card.next.radius = radii.splice(
          Math.floor(Math.random() * radii.length),
          1,
        )[0];
      }
    }
    // Keep exact reference colors in A. Explore progressively lighter blends
    // in the other slots without changing any component or layout selection.
    if (
      goal?.reference?.colors &&
      !count &&
      !keep.colors &&
      !goal.colorsFrom &&
      !base.brand &&
      !base.paletteLocked &&
      goal.target === "all" &&
      !goal.avoid.includes("colors")
    ) {
      const start = api.state().stage || api.originalPalette();
      generated.cards.forEach(({ next }, i) => {
        next.stage = blendPalette(start, {
          ...goal.reference,
          colors: goal.reference.colors * (1 - i * 0.18),
        });
      });
    }
    if (round && round.base.single === base.single)
      generated.cards.forEach((card, i) => {
        const old = round.cards[i];
        if (preserve && old?.held) {
          generated.cards[i] = old;
          return;
        }
        if (!old?.localLocks?.length) return;
        card.localLocks = old.localLocks.slice();
        const next = card.next;
        next.locks = [...new Set([...next.locks, ...card.localLocks])];
        next.pins = { ...next.pins };
        for (const k of card.localLocks) {
          next.values[k] = old.next.values[k];
          next.pins[k] = old.next.pins[k];
        }
      });
    generated.goal = goal;
    show(generated, true);
  }
  function reroll(anchor = round.base, keep = round.keep) {
    if (!round.count && anchor === round.base) {
      $("stats").textContent = t("可用变化有限，试试移除条件或解锁组件");
      return;
    }
    api.save(round.cards.some((c) => c.held));
    draw(anchor, keep, round.goal, true);
  }
  // Preserve a directed branch while the user moves the amount slider.
  function changeAmount() {
    draw({ ...round.base, pct: api.state().pct }, round.keep, round.goal);
  }
  function options(trigger, card) {
    menu.replaceChildren();
    for (const [key, text] of Object.entries(directions)) {
      if (key === "deslop" && round?.deslop) continue;
      const b = button(menu, text, () => {
        menu.hidePopover();
        trigger.blur();
        reroll(card.next, { ...round.keep, [key]: true });
      });
      b.dataset.keep = key;
    }
    panel.feedback(menu, card);
    const rect = trigger.getBoundingClientRect();
    menu.showPopover();
    menu.style.left =
      Math.max(
        6,
        Math.min(
          rect.right - menu.offsetWidth,
          innerWidth - menu.offsetWidth - 6,
        ),
      ) + "px";
    menu.style.top =
      (rect.bottom + menu.offsetHeight + 6 > innerHeight
        ? Math.max(6, rect.top - menu.offsetHeight - 4)
        : rect.bottom + 4) + "px";
    menu.firstChild.focus();
  }
  function show(saved, fresh = false) {
    fit.disconnect();
    menu.hidePopover();
    $("toast").hidden = true;
    const retained = new Map();
    if (fresh && round)
      saved.cards.forEach((card, i) => {
        if (
          card.held &&
          card === round.cards[i] &&
          board.children[i]?.dataset.ready
        )
          retained.set(i, board.children[i]);
      });
    round = saved;
    $("goalsBtn").setAttribute("aria-pressed", !!round.goal);
    board.hidden = false;
    $("stage").classList.add("multi");
    api.labels();
    panel.label();
    if (!retained.size) board.replaceChildren();
    chips.replaceChildren();
    for (const key of Object.keys(round.keep)) {
      const b = button(
        chips,
        directions[key],
        () => {
          const keep = { ...round.keep };
          delete keep[key];
          const base = { ...round.base };
          if (key === "deslop") {
            delete base.deslop;
            delete base.archetype;
          }
          if (!round.goal && !keep.similar && !keep.colors)
            base.vibe = api.state().vibe;
          reroll(
            Object.keys(keep).length || round.goal
              ? base
              : { ...api.state(), ...(key === "deslop" ? { deslop: undefined, archetype: undefined } : {}) },
            keep,
          );
        },
        X,
      );
      b.dataset.remove = key;
      b.setAttribute("aria-label", t("移除") + " · " + t(directions[key]));
    }
    $("roll").disabled = !round.count;
    $("stats").textContent =
      !round.count && round.goal
        ? t("设计目标") + " · " + t("可用变化有限，试试移除条件或解锁组件")
        : !round.count
          ? t("请提高改动比例、切换模式或解锁组件")
          : english()
            ? "Click to try · Right-click to lock · A Instant / B Confirm / C Details / D Activity"
            : "左键交互，右键锁定 · A 即时反馈 / B 确认操作 / C 侧栏详情 / D 操作记录";
    const held = round.cards
      .map((c, i) => (c.held ? "ABCD"[i] : ""))
      .filter(Boolean);
    if (held.length && round.count)
      $("stats").textContent =
        (english() ? "Keeping " : "已留住 ") +
        held.join(" / ") +
        (english()
          ? " · Space rolls the rest · 0 tokens"
          : " · 空格只换剩余方案 · 0 Token");
    const fingerprints = new Set();
    for (const section of retained.values()) {
      const box = section.lastElementChild;
      fit.observe(box);
      if (signatures.has(box)) fingerprints.add(signatures.get(box));
    }
    round.cards.forEach((card, index) => {
      if (!retained.has(index))
        render(
          card,
          index,
          fingerprints,
          fresh ? 2 : 0,
          retained.size ? board.children[index] : null,
        );
    });
    $("undo").disabled = !api.canUndo();
  }
  function render(card, index, fingerprints, retries, previous) {
    const { next } = card;
    const section = document.createElement("section"),
      bar = document.createElement("div"),
      box = document.createElement("div");
    if (previous) previous.replaceWith(section);
    else board.append(section);
    section.append(bar, box);
    const pal =
      next.paletteLocked && !next.stage
        ? api.originalPalette()
        : next.stage ||
          next.values.find((v) => v?.pal)?.pal ||
          api.originalPalette();
    const name = next.vibe && next.vibe !== "all" ? next.vibe : vibeOf(pal);
    const arch = archetypeMeta(next.archetype);
    card.attrs = attributes(next, api.groups(), pal, name);
    if (arch) section.dataset.archetype = arch.id;
    const title = document.createElement("strong");
    title.textContent =
      "ABCD"[index] +
      "  " +
      (arch
        ? english()
          ? arch.en
          : arch.zh
        : $("vibe").querySelector('[value="' + name + '"]').textContent);
    bar.append(title);
    const noteText = arch
      ? english()
        ? card.noteEn || arch.noteEn
        : card.note || arch.noteZh
      : card.note
        ? t(card.note)
        : "";
    if (noteText) {
      const info = document.createElement("small");
      info.textContent = noteText;
      title.title = title.textContent + " · " + info.textContent;
      bar.append(info);
    }
    for (const color of pal) {
      const chip = document.createElement("i");
      chip.style.background = color;
      bar.append(chip);
    }
    const star = button(
      bar,
      "",
      () => {
        api.archive.favoriteCandidate(next);
        card.star = true;
        star.setAttribute("aria-pressed", "true");
        star.blur();
      },
      Heart,
    );
    star.title = t("收藏");
    star.setAttribute("aria-label", star.title);
    star.setAttribute("aria-pressed", !!card.star);
    holdButton(
      bar,
      card,
      () => round.cards,
      (text) => ($("stats").textContent = text),
    );
    const more = button(bar, "再抽", () => options(more, card), ChevronDown);
    more.title = t("定向重抽") + " · " + t("反馈范围");
    more.className = "remix";
    more.disabled = !round.count;
    more.setAttribute("aria-haspopup", "dialog");
    button(bar, "选这套精修", () => api.pick(structuredClone(next))).className =
      "pick";
    api.archive.previewCard(
      box,
      next,
      Math.max(960, ($("stage").clientWidth * 0.96) | 0),
      (doc, groups) => {
        const key = appearance(doc, groups);
        if (
          round.count &&
          !next.archetype &&
          !card.held &&
          !card.localLocks?.length &&
          fingerprints.has(key)
        ) {
          if (retries > 0) {
            fit.unobserve(box);
            const { base, keep, count } = round;
            const reference =
              card.note && (index === 1 || index === 2)
                ? round.cards[0].next
                : null;
            const constraints = reference
              ? { ...keep, colors: true, similar: keep.similar || index === 1 }
              : keep;
            const pool = goalPool(
              round.goal,
              api.eligible(false, base),
              api.groups(),
              layoutRole,
            );
            const retryPool =
              card.note === "换个布局"
                ? pool.filter((i) => layoutRole(api.groups()[i].role))
                : pool;
            card.next = candidate(
              reference || base,
              api.groups(),
              retryPool,
              count,
              constraints,
              next.vibe,
            );
            card.next.radius = next.radius;
            render(card, index, fingerprints, retries - 1, section);
            return;
          }
          $("stats").textContent = t("可用变化有限，试试移除条件或解锁组件");
        }
        fingerprints.add(key);
        signatures.set(box, key);
        const styles = english()
          ? ["Instant", "Confirm", "Details", "Activity"]
          : ["即时反馈", "确认操作", "侧栏详情", "操作记录"];
        const baseTitle = title.textContent;
        const label = () => {
          title.textContent =
            baseTitle +
            (card.localLocks?.length
              ? " · " + t("已锁定") + " " + card.localLocks.length
              : "");
          title.title = styles[index] + " · " + t("右键锁定");
          doc.defaultView.frameElement.title =
            title.textContent + " · " + styles[index];
        };
        label();
        box.style.position = "relative";
        const oldOutline = new Map();
        const mark = (k, on) => {
          for (const el of groups[k]?.nodes || []) {
            if (on) {
              oldOutline.set(el, el.style.outline);
              el.style.outline = "2px solid #16886c";
            } else el.style.outline = oldOutline.get(el) || "";
          }
        };
        card.localLocks?.forEach((k) => mark(k, true));
        interact(doc, box, index, {
          en: english(),
          lock(e) {
            const k = e
              .composedPath()
              .map((el) => groups.findIndex((g) => g.nodes.includes(el)))
              .find((i) => i >= 0);
            if (k === undefined) return;
            api.save(true);
            const on = !next.locks.includes(k);
            next.locks = next.locks.filter((i) => i !== k);
            next.pins = { ...next.pins };
            card.localLocks = (card.localLocks || []).filter((i) => i !== k);
            if (on) {
              next.locks.push(k);
              next.pins[k] = next.stage
                ? { pal: next.stage, vibe: next.vibe || "all" }
                : null;
              card.localLocks.push(k);
            } else delete next.pins[k];
            mark(k, on);
            label();
            $("undo").disabled = false;
            $("stats").textContent =
              "ABCD"[index] +
              " · " +
              t(groups[k].role) +
              " · " +
              (on ? t("已锁定") : t("解锁"));
          },
        });
        doc.addEventListener("keydown", api.keys);
        // Frame events don't bubble to the editor's file drop handlers.
        doc.addEventListener("dragstart", (e) => e.preventDefault());
        doc.addEventListener("dragover", window.ondragover);
        doc.addEventListener("dragleave", window.ondragleave);
        doc.addEventListener("drop", window.ondrop);
        const main = groups.find((g) =>
          ["首屏", "分栏", "卡片布局", "标题区"].includes(g.role),
        )?.nodes[0];
        if (main) {
          if (degraded.has(main) || unchanged.has(main))
            card.attrs.layout = "original";
          const gap = parseFloat(doc.defaultView.getComputedStyle(main).gap);
          if (Number.isFinite(gap)) card.attrs.density = densityOf(gap);
        }
        section.dataset.ready = "true";
        api.onCardPainted?.(index, doc, round);
      },
    );
    fit.observe(box);
  }
  function drawDeslop(anchor = api.state()) {
    draw({ ...anchor, deslop: true }, { deslop: true }, null, false);
  }
  return {
    close,
    draw,
    drawDeslop,
    refresh,
    show,
    reroll,
    changeAmount,
    current: () => round,
  };
}
