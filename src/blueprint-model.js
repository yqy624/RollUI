import { modelPanel } from "./model-panel.js";
import { windowFor } from "./handoff.js";
import { intersects } from "./blueprint-fields.js";
import { nodes, behaviors, rect, identity, divide, leafCount } from "./blueprint-layout.js";
import { element, say as s } from "./blueprint-page.js";
import { archetypeMeta, ARCHETYPES } from "./deslop.js";
import { buildGuardrailFiles } from "./guardrails.js";
import { downloadPackage } from "./delivery.js";

const labels = [
  "自动",
  "登录",
  "提交",
  "保存",
  "搜索",
  "切换",
  "加购",
  "菜单",
  "标签页",
  "删除",
  "详情", "重置","刷新","移动","分享","新建","关闭",
];
// Model output is data only. All positions refer to the original image,
// never the order of items in a particular 4-Up candidate.
export function suggestions(items, root, design) {
  if (!Array.isArray(items)) return [];
  const leaves = nodes(root).filter((n) => !n.children);
  const accepted = [];
  const hints = design.hints();
  // A vision model may compress a vertical gap but get every column
  // correct. Recover the row sequence only when all borders correspond.
  const controlsInOrder=items.filter(it=>it && ["button","input","select","password","toggle"].includes(it.type));
  const ordered=new Map();
  if(controlsInOrder.length===hints.length && hints.length>=3 && hints.every((h,i)=>{
    const b=controlsInOrder[i].box;
    return Array.isArray(b) && Math.abs(b[0]*root.w/1000-h.x)<6 && Math.abs(b[2]*root.w/1000-h.x-h.w)<6 &&
      Math.abs(b[1]*root.h/1000-h.y)<Math.min(90,root.h*.15);
  }))hints.forEach((hint,i)=>ordered.set(controlsInOrder[i],hint));
  const cross=/^[✕×✖x]$/i;
  const icons=design.closeIcons();
  // A nearby border is stronger evidence of the clickable extent than the
  // text inside it. Don't move a proposal to a different row or column.
  function snap(x,y,r,b) {
    let best=0.35, box=[x,y,r,b];
    for(const h of hints){
      const right=h.x+h.w,bottom=h.y+h.h;
      const overlap=Math.max(0,Math.min(right,r)-Math.max(h.x,x))*Math.max(0,Math.min(bottom,b)-Math.max(h.y,y));
      const score=overlap/((r-x)*(b-y)+h.w*h.h-overlap);
      if(score>best){
        best=score;
        box=[h.x,h.y,right,bottom];
      }
    }
    return box;
  }
  for (const it of items.slice(0,24)) {
    if(it?.type==="select" && !it.label)it.label=s("下拉选择","Select");
    if (
      !it ||
      ![
        "button",
        "input",
        "password",
        "select",
        "toggle",
        "heading",
        "text",
      ].includes(it.type) ||
      typeof it.label !== "string" ||
      !it.label.trim() ||
      it.label.length > 120 ||
      !Array.isArray(it.box) ||
      it.box.length !== 4 ||
      !it.box.every((v) => Number.isFinite(v) && v >= 0 && v <= 1000)
    )
      continue;
    let [x, y, r, b] = it.box.map((v, i) =>
      Math.round((v * (i % 2 ? root.h : root.w)) / 1000),
    );
    if (r - x < 5 || b - y < 5) continue;
    if(!["heading","text"].includes(it.type)){
      let edge=ordered.get(it);
      if(it.type==="button" && cross.test(it.label.trim())){
        // The model sometimes places the dialog's close icon against the
        // window edge. Use a unique icon on the same line inside the dialog.
        const line=icons.filter(ic=>Math.abs(ic.y+ic.h/2-(y+b)/2)<Math.max(9,(b-y)/2));
        if(line.length===1)edge=line[0];
      }
      [x,y,r,b]=edge?[edge.x,edge.y,edge.x+edge.w,edge.y+edge.h]:snap(x,y,r,b);
    }
    const tile = leaves.find(
      (n) =>
        x + r >= 2 * n.x &&
        x + r < 2 * (n.x + n.w) &&
        y + b >= 2 * n.y &&
        y + b < 2 * (n.y + n.h),
    );
    if (!tile || nodes(root).some((n) => n.locked && nodes(n).includes(tile)))
      continue;
    const left = Math.max(x, tile.x),
      top = Math.max(y, tile.y);
    let area = rect(
      left - tile.x,
      top - tile.y,
      Math.min(r, tile.x + tile.w) - left,
      Math.min(b, tile.y + tile.h) - top,
    );
    if (area.w * area.h < (r - x) * (b - y) * 0.7) continue;
    const controls = tile.controls || [];
    let matches = controls.filter((c) => intersects(c.box, area));
    if (
      matches.length > 1 ||
      matches.some((c) => !c.detected) ||
      (!matches.length && controls.length >= 20)
    )
      continue;
    // Prefer the exact local bounding box when the model and the edge
    // detector agree. Never overwrite a manually configured control.
    if (matches.length) {
      const local=matches[0].box;
      // A false positive that spans multiple fields must not expand a hit area.
      if(local.h<=area.h*1.6 && local.w<=area.w*1.6 && local.h>=area.h*.55 && local.w>=area.w*.55)area=local;
      if(accepted.some(p=>p.tile===tile && p.index===controls.indexOf(matches[0]))) {
        // An over-wide automatic field has already been replaced with
        // a smaller box. Adjacent buttons may now fit in the released space.
        matches=[];
      }
    }
    if (accepted.some((p) => p.tile === tile && intersects(p.action.box, area)))
      continue;
    if (
      controls.length +
        accepted.filter((p) => p.tile === tile && p.index < 0).length >=
        20 &&
      !matches.length
    )
      continue;
    const text = ["heading", "text"].includes(it.type);
    const action = design.action(
      tile,
      it.type === "button" ? "hotspot" : it.type,
      area,
    );
    action.label = it.label;
    if (it.type === "button") {
      const fixed = [
        [/重置|清除筛选|\breset\b/i,"reset"],[/刷新|\brefresh\b/i,"refresh"],
        [/检索|搜索|查询|\bsearch\b/i,"search"],[/分享|共享|\bshare\b/i,"share"],
        [/移动|\bmove\b/i,"move"],[/新建|创建|新增|\bcreate\b/i,"create"],
        [/关闭|\bclose\b/i,"close"],[cross,it.behavior==="delete" && /移除|删除|remove/i.test(it.feedback)?"delete":"close"]
      ].find(([pattern])=>pattern.test(it.label))?.[1];
      action.behavior=fixed||it.behavior;
      if (!behaviors.includes(action.behavior) || (action.behavior==="delete" && fixed!=="delete" && !/删除|移除|\b(delete|remove)\b/i.test(it.label))) continue;
      if (typeof it.feedback === "string" && !(fixed && fixed!==it.behavior && ["reset","refresh","close"].includes(fixed)))
        action.detail = it.feedback.slice(0, 180);
    }
    if (text) {
      for (const key of ["color", "fill"])
        if (typeof it[key] === "string" && /^#[0-9a-f]{6}$/i.test(it[key]))
          action[key] = it[key];
      action.size = Math.max(8, Math.floor(design.fitText(action, it.label)));
    }
    accepted.push({ tile, action, index: controls.indexOf(matches[0]), text });
  }
  return accepted;
}

export function propose(root, design, change) {
  const d = windowFor(
    "bpPlan",
    s("还原控件与交互", "Restore controls and interactions"),
  );
  element(
    "p",
    d,
    s(
      "可选视觉模型会查看整张原始设计图。请先确认公司允许发送。核对图片、尺寸与补充要求后发送。采纳后可断网重抽。",
      "Optional vision analysis uses the entire source image. Check permission first. Review the image and requested edits. Rolls stay offline.",
    ),
  );
  const request = element("textarea", d);
  request.id = "bpInstruction";
  request.maxLength = 300;
  request.rows = 2;
  request.placeholder = s(
    "可选要求，例如保留原有排版，把标题改成「欢迎回来」",
    "Optional edits, e.g. keep the layout and change the heading to Welcome back",
  );
  request.setAttribute("aria-label", request.placeholder);
  const host = element("div", d);
  host.id = "modelPanel";
  const result = element("div", d);
  request.oninput = () => result.replaceChildren();
  modelPanel(
    d,
    host,
    (attach) => ({
      mode: "interaction",
      locale: s("zh-CN", "en"),
      image: attach ? design.crop(root, rect(0, 0, root.w, root.h)) : null,
      data: {
        ...(attach ? {edges:[...design.hints(),...design.closeIcons()].slice(0,32).map(b=>[b.x,b.y,b.x+b.w,b.y+b.h].map((v,i)=>Math.round(1000*v/(i%2?root.h:root.w))))} : {}),
        width: root.w,
        height: root.h,
        language: s("zh-CN", "en"),
        ...(request.value.trim() ? { instruction: request.value.trim() } : {}),
      },
    }),
    (raw) => {
      const items = suggestions(raw.controls, root, design);
      result.replaceChildren();
      if (!items.length) throw Error("controls");
      element(
        "p",
        result,
        s(
          "勾选需要采纳的建议。文字替换可能改变字体，默认不选。",
          "Choose proposals. Text replacement may change fonts and starts unchecked.",
        ),
      );
      const map=element("div",result);
      map.style.cssText="position:relative;max-width:100%;margin:10px auto;max-height:220px;aspect-ratio:"+root.w+"/"+root.h;
      const original=element("img",map);
      original.src=design.crop(root,root);
      original.alt=s("建议的点击范围","Proposed hit areas");
      original.style.cssText="display:block;width:100%;height:100%";
      const boxes = items.map(({ action, tile, text }, i) => {
        const label = element("label", result);
        const check = element("input", label);
        check.type = "checkbox";
        check.checked = !text;
        const kind = action.behavior
          ? s(labels[behaviors.indexOf(action.behavior)], action.behavior)
          : action.type;
        label.append(
          i +
            1 +
            " · " +
            action.label +
            " → " +
            kind +
            (action.detail ? " · " + action.detail : ""),
        );
        label.title = identity(tile);
        const mark=element("span",map);
        const b=action.box;
        mark.style.cssText="position:absolute;pointer-events:none;box-shadow:inset 0 0 0 1px #1769ce;background:#327dea22;left:"+
          (tile.x+b.x)*100/root.w+"%;top:"+(tile.y+b.y)*100/root.h+"%;width:"+b.w*100/root.w+"%;height:"+b.h*100/root.h+"%";
        const paint=()=>{mark.hidden=!check.checked;mark.style.background=label.matches(":hover,:focus-within")?"#126bea66":"#327dea22"};
        for(const event of ["mouseenter","mouseleave","focusin","focusout","change"])label.addEventListener(event,paint);
        paint();
        return check;
      });
      const apply = element(
        "button",
        result,
        s("应用勾选项", "Apply selected"),
      );
      apply.className = "primary";
      apply.id = "bpApplyPlan";
      apply.onclick = () => {
        if (!boxes.some((b) => b.checked)) return;
        change((find) => {
          items.forEach(({ tile, action, index }, i) => {
            if (!boxes[i].checked) return;
            const target = find(tile);
            target.controls ??= [];
            if (index < 0) target.controls.push(action);
            else target.controls[index] = action;
          });
        });
        d.close();
      };
      apply.scrollIntoView?.({ behavior: "smooth", block: "nearest" });
    },
  );
  host.querySelector("#model-attach").parentNode.firstChild.textContent = s(
    "发送整张设计图",
    "Send full design",
  );
  host.addEventListener("input", () => result.replaceChildren());
  host
    .querySelector("#previewRequest")
    .addEventListener("click", () => result.replaceChildren());
}

// Deterministically convert normalized [left, top, right, bottom] (0..1000)
// vision bounding boxes into a gap-free guillotine partition tree compatible
// with restoreTree(root, w, h) and 4-Up blueprint shuffling.
export function partitionTreeFromBoxes(regions, w, h) {
  const root = rect(0, 0, w, h);
  if (!Array.isArray(regions) || regions.length < 2) return root;
  const parsed = [];
  for (const r of regions.slice(0, 32)) {
    if (
      !r ||
      !Array.isArray(r.box) ||
      r.box.length !== 4 ||
      !r.box.every((v) => Number.isFinite(v) && v >= 0 && v <= 1000)
    )
      continue;
    const x1 = Math.max(0, Math.min(w, Math.round((r.box[0] * w) / 1000)));
    const y1 = Math.max(0, Math.min(h, Math.round((r.box[1] * h) / 1000)));
    const x2 = Math.max(0, Math.min(w, Math.round((r.box[2] * w) / 1000)));
    const y2 = Math.max(0, Math.min(h, Math.round((r.box[3] * h) / 1000)));
    if (x2 - x1 < 24 || y2 - y1 < 20) continue;
    parsed.push({
      role: typeof r.role === "string" ? r.role : "card",
      label: typeof r.label === "string" ? r.label.slice(0, 80) : "",
      x1,
      y1,
      x2,
      y2,
      cx: (x1 + x2) / 2,
      cy: (y1 + y2) / 2,
    });
  }
  if (parsed.length < 2) return root;

  function findAxisCuts(node, items, axis) {
    const horiz = axis === "x";
    const startKey = horiz ? "x1" : "y1";
    const endKey = horiz ? "x2" : "y2";
    const nodeStart = node[axis];
    const nodeEnd = nodeStart + (horiz ? node.w : node.h);
    const minTile = horiz ? 36 : 26;
    const sorted = [...items].sort(
      (a, b) => a[startKey] - b[startKey] || a[endKey] - b[endKey],
    );
    const cuts = [];
    let maxEnd = sorted[0][endKey];
    let lastCut = nodeStart;
    for (let i = 0; i < sorted.length - 1; i++) {
      maxEnd = Math.max(maxEnd, sorted[i][endKey]);
      const nextStart = sorted[i + 1][startKey];
      // Allow up to 12px tolerance for slightly overlapping vision model boxes
      if (nextStart >= maxEnd - 12) {
        const cut = Math.round((maxEnd + nextStart) / 2);
        if (
          cut - lastCut >= minTile &&
          nodeEnd - cut >= minTile &&
          cut > nodeStart &&
          cut < nodeEnd
        ) {
          cuts.push(cut);
          lastCut = cut;
        }
      }
    }
    return cuts;
  }

  function splitRec(node, items, depth) {
    if (items.length <= 1 || depth >= 6 || leafCount(root) >= 96) return;
    const yCuts = findAxisCuts(node, items, "y");
    const xCuts = findAxisCuts(node, items, "x");
    const axis = yCuts.length ? "y" : xCuts.length ? "x" : "";
    let cuts = axis === "y" ? yCuts : xCuts;
    if (!cuts.length) {
      // Fallback: if centers cluster into distinct bands along y or x, cut midpoints
      const centersY = [...items]
        .map((it) => it.cy)
        .sort((a, b) => a - b)
        .filter((v, i, arr) => !i || v - arr[i - 1] >= 40);
      if (centersY.length >= 2) {
        const fallbackY = [];
        let prev = node.y;
        for (let i = 0; i < centersY.length - 1; i++) {
          const c = Math.round((centersY[i] + centersY[i + 1]) / 2);
          if (c - prev >= 28 && node.y + node.h - c >= 28) {
            fallbackY.push(c);
            prev = c;
          }
        }
        if (fallbackY.length) {
          divide(node, "y", fallbackY);
          for (const child of node.children) {
            const sub = items.filter(
              (it) => it.cy >= child.y && it.cy < child.y + child.h,
            );
            splitRec(child, sub, depth + 1);
          }
        }
      }
      return;
    }
    divide(node, axis, cuts);
    for (const child of node.children) {
      const sub = items.filter((it) =>
        axis === "y"
          ? it.cy >= child.y && it.cy < child.y + child.h
          : it.cx >= child.x && it.cx < child.x + child.w,
      );
      splitRec(child, sub, depth + 1);
    }
  }

  splitRec(root, parsed, 0);
  // auto-lock topbar if identified at very top
  const topLeaf = nodes(root).find((n) => !n.children && n.y === 0 && n.h <= h * 0.2);
  if (
    topLeaf &&
    parsed.some(
      (p) =>
        /topbar|nav|header/i.test(p.role) &&
        p.cy >= topLeaf.y &&
        p.cy <= topLeaf.y + topLeaf.h,
    )
  ) {
    topLeaf.locked = true;
  }
  return root;
}

export function buildBlueprintGuardrails(rawContract) {
  const archId = ["precision", "editorial", "swiss", "calm"].includes(
    rawContract?.archetype,
  )
    ? rawContract.archetype
    : "precision";
  const arch = archetypeMeta(archId) || ARCHETYPES[0];
  const fallbackPal = arch.palettes[0];
  const rawPal = Array.isArray(rawContract?.palette) ? rawContract.palette : [];
  const hexAt = (i) =>
    typeof rawPal[i] === "string" && /^#[0-9a-f]{6}$/i.test(rawPal[i].trim())
      ? rawPal[i].trim().toLowerCase()
      : fallbackPal[i];
  const tokens = {
    ink: hexAt(0),
    paper: hexAt(1),
    accent: hexAt(2),
    surface: hexAt(3),
    edge: hexAt(4),
  };
  const radiusPx = [0, 4, 6, 8, 12, 16, 24].includes(
    Math.round(Number(rawContract?.radiusPx)),
  )
    ? Math.round(Number(rawContract.radiusPx))
    : arch.radius;
  const density = ["compact", "balanced", "airy"].includes(rawContract?.density)
    ? rawContract.density
    : arch.density;
  const spacePx = density === "compact" ? 12 : density === "airy" ? 24 : 16;
  const contract = {
    archetype: arch,
    tokens,
    palette: [tokens.ink, tokens.paper, tokens.accent, tokens.surface, tokens.edge],
    radiusPx,
    density,
    spacePx,
    variance: "split",
    fontHeading: 'Inter, -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif',
    fontBody: 'Inter, -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif',
    fontMono: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    contrastInkPaper: 12.4,
    contrastAccentPaper: 4.8,
    lockedRegions: ["Top Navigation Bar"],
    removedSlop: ["purple-neon-gradient", "card-in-card-soup", "emoji-chrome"],
    allowFx: false,
    stripEmoji: true,
    unboxCards: true,
  };
  return { contract, files: buildGuardrailFiles(contract) };
}

export function partitionWithModel(root, design, change) {
  const d = windowFor(
    "bpPartition",
    s(
      "视觉模型自动分区 & 逆向提取设计护栏",
      "Vision semantic partitioning & guardrail extraction",
    ),
  );
  element(
    "p",
    d,
    s(
      "多模态视觉模型一次读取整张截图，识别顶栏 / 侧栏 / Hero / 卡片网格包围盒并逆向估算 5 色语义 Token 与圆角契约。应用分区后可 0 Token 按空格离线重抽四宫格，或一键下载反 AI 味工程护栏包。",
      "A vision model inspects the screenshot once to return normalized semantic regions (topbar/sidebar/hero/cards) plus a 5-color & radius contract. Apply the partition to roll 4-Up offline, or download the Anti-Slop Guardrail ZIP.",
    ),
  );
  const host = element("div", d);
  host.id = "modelPanel";
  const result = element("div", d);

  modelPanel(
    d,
    host,
    (attach) => ({
      mode: "partition",
      locale: s("zh-CN", "en"),
      image: attach ? design.crop(root, rect(0, 0, root.w, root.h)) : null,
      data: {
        width: root.w,
        height: root.h,
        language: s("zh-CN", "en"),
      },
    }),
    (raw) => {
      const nextTree = partitionTreeFromBoxes(raw?.regions, root.w, root.h);
      const count = leafCount(nextTree);
      if (count < 2) throw Error("partition");
      const { contract, files } = buildBlueprintGuardrails(raw?.contract);
      result.replaceChildren();

      const summary = element("div", result);
      summary.className = "suggestionFacts";
      summary.textContent = s(
        `已识别 ${count} 个可重排视觉组件分区 · 流派「${contract.archetype.zh}」 · ${contract.radiusPx}px 圆角 · ${contract.density} 密度`,
        `Detected ${count} remixable regions · ${contract.archetype.en} · ${contract.radiusPx}px radius · ${contract.density} density`,
      );

      const swatchRow = element("div", result);
      swatchRow.style.cssText =
        "display:flex;gap:6px;margin:10px 0;align-items:center";
      for (const hex of contract.palette) {
        const chip = element("span", swatchRow);
        chip.title = hex;
        chip.style.cssText = `flex:1;height:24px;border-radius:6px;border:1px solid #0002;background:${hex}`;
      }

      const map = element("div", result);
      map.style.cssText =
        "position:relative;max-width:100%;margin:10px auto;max-height:210px;aspect-ratio:" +
        root.w +
        "/" +
        root.h;
      const img = element("img", map);
      img.src = design.crop(root, rect(0, 0, root.w, root.h));
      img.alt = s("语义分区预览", "Semantic partition preview");
      img.style.cssText = "display:block;width:100%;height:100%";
      for (const leaf of nodes(nextTree).filter((n) => !n.children)) {
        const mark = element("span", map);
        mark.style.cssText =
          "position:absolute;pointer-events:none;box-shadow:inset 0 0 0 1.5px #f45326;background:#f4532618;left:" +
          (leaf.x * 100) / root.w +
          "%;top:" +
          (leaf.y * 100) / root.h +
          "%;width:" +
          (leaf.w * 100) / root.w +
          "%;height:" +
          (leaf.h * 100) / root.h +
          "%";
      }

      const actions = element("div", result);
      actions.className = "guardActions";
      actions.style.marginTop = "12px";

      const guardBtn = element(
        "button",
        actions,
        s(
          "下载反 AI 味护栏包 (.zip)",
          "Download Guardrails (.zip)",
        ),
      );
      guardBtn.type = "button";
      guardBtn.id = "bpDownloadGuardrails";
      guardBtn.onclick = () => {
        downloadPackage(files, "blueprint-anti-slop-guardrails");
      };

      const applyBtn = element(
        "button",
        actions,
        s(
          `应用 ${count} 个语义分区`,
          `Apply ${count} semantic tiles`,
        ),
      );
      applyBtn.type = "button";
      applyBtn.id = "bpApplyPartition";
      applyBtn.className = "primary";
      applyBtn.onclick = () => {
        change(() => structuredClone(nextTree));
        d.close();
      };
      applyBtn.scrollIntoView?.({ behavior: "smooth", block: "nearest" });
    },
  );
  const attachBox = host.querySelector("#model-attach");
  if (attachBox) {
    attachBox.parentNode.firstChild.textContent = s(
      "发送整张设计图",
      "Send full design",
    );
  }
  host.addEventListener("input", () => result.replaceChildren());
  host
    .querySelector("#previewRequest")
    ?.addEventListener("click", () => result.replaceChildren());
}
