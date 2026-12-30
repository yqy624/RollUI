let en = !navigator.language.toLowerCase().startsWith("zh");
try {
  const saved = localStorage.getItem("rollui.lang");
  if (saved) en = saved === "en";
} catch {}
export const english = () => en;
const strings = {
  "RollUI 首页": "RollUI home",
  文件仅在本地处理: "Files stay on this device",
  撤销: "Undo",
  看原稿: "Original",
  导出: "Export",
  四宫格: "4-Up",
  单页: "Single",
  微调: "Tune",
  桌面: "Desktop",
  平板: "Tablet",
  手机: "Mobile",
  选这套精修: "Pick",
  字体: "Font",
  圆角: "Radius",
  间距: "Density",
  跟随方案: "Auto",
  紧凑: "Compact",
  标准: "Balanced",
  舒展: "Airy",
  完成: "Done",
  静态网页: "Static page",
  设计规范: "Design system",
  对比分享海报: "Share poster",
  使用帮助: "Help",
  "在 GitHub 点亮 Star": "Star RollUI on GitHub",
  "点亮 Star": "Star",
  "⭐ 帮省了 Token？去 GitHub 点颗 Star 支持开源 →":
    "⭐ Saved some tokens? Star RollUI on GitHub →",
  给网页: "Remix ",
  换个样子: "your page",
  "拖入 HTML、JSX 或 Vue，随机重组组件和布局，锁住你喜欢的部分。":
    "Drop HTML, JSX or Vue · Lock what you love · Space to Roll",
  将网页或组件文件拖到这里: "Drop a page or component here",
  选择文件: "Choose file",
  选择文件夹: "Choose folder",
  "更换文件…": "Change file…",
  "更换文件夹…": "Change folder…",
  未找到可预览的页面: "No previewable pages found",
  ".html · .htm · .jsx · .tsx · .vue　最大 5 MB":
    ".html · .htm · .jsx · .tsx · .vue · Up to 5 MB",
  "没有文件？试试这些示例": "Try a sample",
  数据看板: "Dashboard",
  个人作品集: "Portfolio",
  产品介绍页: "Product page",
  风格流派: "Design style",
  全部风格: "All styles",
  极夜暗黑: "Dark Noir",
  新粗野主义: "Neo-Brutalism",
  暖纸杂志: "Editorial Paper",
  瑞士极简: "Swiss Minimal",
  柔和现代: "Soft Modern",
  森林大地: "Forest & Earth",
  复古胶片: "Retro Risograph",
  锁定配色: "Lock palette",
  解锁配色: "Unlock palette",
  品牌主色: "Brand color",
  清除品牌色: "Clear brand color",
  粘贴代码: "Paste HTML / JSX / Vue",
  一键粘贴: "Paste from clipboard",
  插入示例: "Insert example",
  源代码: "Source code",
  导入预览: "Open preview",
  "粘贴 HTML、JSX、TSX 或 Vue 代码": "Paste HTML, JSX, TSX or Vue code",
  "请按 Ctrl / Cmd + V 粘贴": "Press Ctrl / Cmd + V to paste",
  "仅提取静态模板，不执行脚本。最大 5 MB。":
    "Static templates only. Scripts are disabled. Up to 5 MB.",
  未找到可预览的组件模板: "No static component template found.",
  "已从 JSX 静态提取预览": "Static preview extracted from JSX",
  "已从 Vue 静态提取预览": "Static preview extracted from Vue",
  复制代码: "Copy code",
  "页面样式变量和 Tailwind 主题已生成。":
    "Page variables and Tailwind theme generated.",
  随机模式: "Roll mode",
  混合随机: "Mix",
  组件替换: "Components",
  布局重组: "Layout",
  视觉换肤: "Style",
  查看已锁定的组件: "View locks",
  改动比例: "Amount",
  换一批: "Roll",
  空格: "Space",
  松开以导入网页或组件: "Drop to open",
  取消: "Cancel",
  知道了: "Got it",
  "如何使用 RollUI": "Using RollUI",
  "离开当前页面？": "Leave this page?",
  "尚未导出的搭配将会丢失。": "Unsaved designs will be lost.",
  继续: "Continue",
  "请选择不超过 5 MB 的非空 HTML、JSX、TSX 或 Vue 文件":
    "Choose a nonempty HTML, JSX, TSX or Vue file up to 5 MB.",
  "请使用 UTF-8 编码的文件": "Choose a UTF-8 file.",
  "页面预览，单击组件锁定": "Preview · Click to lock",
  静态预览: "Static preview",
  未识别到可换装的组件: "No supported components found",
  "请尝试带有标题、按钮、卡片等内容的静态 HTML。依赖脚本生成内容的页面请先另存为静态页面。":
    "Try static HTML with headings, buttons or cards. For a JS app, export the rendered page first.",
  选择其他文件: "Choose another file",
  已锁定: "Locked",
  点击锁定: "Click to lock",
  "已切换为单个元素，可逐个锁定": "Individual controls enabled",
  已恢复同类分组: "Grouped controls enabled",
  "合并同类元素？": "Group similar elements?",
  "每组将采用第一个元素的外观和锁定状态，可随时撤销。":
    "Each group will inherit its first item’s style and lock. You can undo this.",
  合并: "Group",
  "当前模式没有可重组的区域，请换个模式或解锁":
    "Try another mode or unlock a component.",
  没有可改动的组: "No available groups",
  "正在查看原稿 · 再点一次返回": "Original preview · Click again to return",
  "单个元素 · 改为同类分组": "Switch to groups",
  "同类分组 · 改为单个元素": "Switch to individual items",
  解锁: "Unlock",
  锁定: "Lock",
  "导出静态 HTML": "Export static HTML",
  下载副本: "Download copy",
  "将下载当前搭配的独立副本，原文件保持不变。\n\n脚本、表单提交和外部资源已停用。请用浏览器打开下载的文件核对效果。":
    "Download a standalone copy. Your original stays intact.\n\nScripts, form submission and external resources are disabled. Check the result in your browser.",
  组件来源: "Component source",
  全部来源: "All sources",
  组件分类: "Category",
  随机示例: "Random example",
  打开编辑: "Open in editor",
  全部组件: "All components",
  组件预览: "Component preview",
  无法预览此示例: "Preview unavailable",
  工具栏: "Navigation",
  操作区: "Actions",
  标题区: "Headline block",
  卡片布局: "Card grid",
  首屏: "Hero",
  分栏: "Columns",
  按钮: "Button",
  输入框: "Input",
  标签: "Badge",
  链接: "Link",
  标题: "Heading",
  表格: "Table",
  卡片: "Card",
  正文: "Text",
  局部换装: "Component picker",
  未找到可换装的组件: "No compatible components found.",
  上一款: "Previous design",
  打开组件库: "Open library",
  下一款: "Next design",
  只随机这个组件: "Roll this component",
  收藏这款: "Favorite design",
  锁定或解锁: "Toggle lock",
  关闭: "Close",
  目标组件: "Target component",
  只看收藏: "Favorites only",
  局部随机: "Roll component",
  随机: "Roll",
  恢复原始组件: "Restore original",
  还原: "Reset",
  上一页: "Previous page",
  页码: "Page number",
  下一页: "Next page",
  暂未收藏: "No favorites yet",
  模板: "Template",
  仅示例: "Example only",
  样式: "Style",
  仅看收藏: "Favorites only",
  收起历史: "Hide history",
  历史方案: "History",
  收藏当前方案: "Favorite this design",
  搭配码与存档: "Share & save",
  选择组件: "Choose a component",
  "粘贴 ROLL4 搭配码": "Paste a ROLL4 code",
  复制搭配码: "Copy code",
  已复制: "Copied",
  "已选中，请按 Ctrl / Cmd + C 复制": "Selected. Press Ctrl/Cmd + C.",
  应用: "Apply",
  下载存档: "Save project",
  打开存档: "Open project",
  "存档包含原始网页和历史记录，仅保存在下载文件中。":
    "Project files include your original source and history. Keep them private.",
  精确码: "Exact",
  通用码: "Portable",
  组件码: "Component",
  导入: "Import",
  还没有改动的组件: "Roll or change a component first.",
  "适用于同一份原稿，包含锁定状态。":
    "For the same original page. Includes locks.",
  "仅包含所选款式。": "Includes only the selected design.",
  "原稿不匹配，请打开相同页面或使用通用码":
    "Different source. Open the original or use a portable code.",
  页面里没有这种组件: "No matching components here.",
  "选择目标后再次点击应用。": "Select a target and click Apply again.",
  "没有可替换的同类组件，请检查锁定状态":
    "No available matches. Check your locks.",
  无法解析搭配码: "Invalid design code.",
  方案: "Design",
  原稿: "Original",
  当前: "Current",
  对比: "Compare",
  关闭对比: "Close comparison",
  "已收藏 · 下载存档可跨会话保留": "Favorited. Save your project to keep it.",
  恢复方案: "Restore design",
  收藏: "Favorite",
  删除: "Delete",
  暂无收藏: "No favorites yet",
  "存档过大，请先删除部分历史": "Project too large. Remove some history.",
  "存档超过 32 MB": "Project exceeds 32 MB.",
  存档无效: "Invalid project file.",
  存档已恢复: "Project restored",
  "页面结构不匹配，已打开原稿": "Page structure changed. Opened the original.",
  数据无效或版本不兼容: "Invalid or incompatible data.",
  "搭配过大，请使用项目存档": "Code too large. Save a project instead.",
  "请输入 ROLL4 搭配码": "Enter a ROLL4 code.",
  搭配码过大: "Code too large.",
  "页面嵌套过深，请精简后重试":
    "Page nested too deeply. Simplify it and try again.",
  "页面超过 5000 个元素，请先拆分文件":
    "More than 5,000 elements. Split the page first.",
  脚本或动态内容已停用: "Scripts and dynamic content disabled",
  已启用离线工具类: "Offline utility styles enabled",
  缺少外部样式: "External styles omitted",
  事件已停用: "Events disabled",
  外部图片未载入: "External images omitted",
  表单仅展示: "Forms are static",
  外部资源可能缺失: "External resources may be missing",
  "无法读取此文件，请选择静态 HTML": "Cannot read file. Choose static HTML.",
  "AI 提示词": "AI Prompt",
  复制提示词: "Copy prompt",
  复制链接: "Copy link",
  "样式配方在本地生成，不含页面正文。": "Generated locally without page text.",
  分享链接无效: "Invalid preview link.",
  仅支持通用码和组件码: "Use a portable or component code.",
  样例: "Sample",
  此链接仅在本机有效: "Local file link. Use a hosted demo to share online.",
  下载提示词: "Download prompt",
};
export const t = (s) => (en && Object.hasOwn(strings, s) ? strings[s] : s);
// Capture only static controls, before an imported page can supply labels.
export function initLanguage(refresh) {
  const button = document.getElementById("lang");
  const bindings = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode,
      key = node.data.trim();
    if (Object.hasOwn(strings, key)) bindings.push(() => (node.data = t(key)));
  }
  for (const el of document.querySelectorAll(
    "[title],[aria-label],[placeholder]",
  )) {
    for (const attr of ["title", "aria-label", "placeholder"]) {
      const key = el.getAttribute(attr);
      if (key && Object.hasOwn(strings, key))
        bindings.push(() => el.setAttribute(attr, t(key)));
    }
  }
  function render() {
    document.documentElement.lang = en ? "en" : "zh-CN";
    document.title = "RollUI 1.0.0 · " + (en ? "Remix your page" : "网页换装");
    button.textContent = en ? "中文" : "EN";
    button.title = en ? "Switch to Chinese" : "切换为英文";
    for (const update of bindings) update();
    refresh();
  }
  button.onclick = () => {
    en = !en;
    try {
      localStorage.setItem("rollui.lang", en ? "en" : "zh");
    } catch {}
    render();
  };
  render();
}
