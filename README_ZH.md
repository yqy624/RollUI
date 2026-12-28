# RollUI 0.8.0

[English](README.md) · [**在线免安装体验 (国内极速)**](https://yqy666.online/rollui/) · [GitHub Pages 在线版](https://yqy624.github.io/RollUI/) · [海外镜像](https://yquiety.go.altare.global/rollui/) · [单文件离线版下载](https://github.com/yqy624/RollUI/releases/latest) · [MIT 许可](LICENSE)

**拖入 HTML，锁住喜欢的部分，按空格继续抽。**

RollUI 是一款离线网页改款工具。保留导航，试试不同的卡片组合和首屏布局，挑好后再把设计带回工程。单文件运行，无需登录或 API Key，编辑器消耗 **零大模型 Token**。

![RollUI 实机动图：给真实网页按空格抽卡换位、锁定局部、历史胶片对比与导出 AI 迁移提示词](demo.gif)

![RollUI 实际界面，展示产品页首屏和历史胶片](cover.png)

## 导入与布局保护

0.8.0 首发候选版保留满宽控件和内嵌定位图标，静态提取 Tailwind 配置中的十六进制色值，按本轮色板同步全屏背景。`npm run test:real` 使用环境变量 `ROLLUI_LOGIN_HTML` 指定的 Botanical 登录页，外部页面不随源码包分发。

支持主栏镜像、分屏、居中堆叠和特性卡片重排，保留表单字段顺序。100 个常见 Material 图标词使用离线 Lucide SVG 代替，未知图标显示为圆形。

每组变换后检查溢出、相互遮挡、文字挤压、高度异常及控件消失。遇到问题时撤销这一组，尝试仅改变颜色和圆角。识别到 Tailwind CDN 或外部样式缺失时，离线补充部分常用工具类。自定义配置、插件和脚本行为无法恢复。

`npm test` 包含 [14 类模拟页面](tests/wild-html.cjs) 的 1,120 次连续抽卡，覆盖 1280px、390px 和两种模式。检查基于当前预览宽度，导出后请复查其他断点。

## 一分钟体验

1. 从 GitHub 下载 [index.html](index.html) 原文件，用新版 Chrome 或 Edge 打开。GitHub 文件页只显示源码。
2. 选择内置示例，或拖入可信的单文件静态 HTML。使用 UTF-8，最大 5 MB，最多 5,000 个元素。
3. 点击组件锁定，按空格随机其余组件。滑块每次拖动都会重新抽取，拉回相同比例也会换一套。可单独选择布局重组或视觉换肤。
4. 鼠标悬停按钮、卡片或输入框，打开选择器单独换款。使用历史胶片收藏、对比和恢复方案。
5. 导出静态网页、下载私有存档，或复制样式配方。

顶栏可切换中英文。在允许本地存储时，浏览器会记住语言偏好。内置示例保留原文。

## 回到 React 或 Vue 工程

打开「搭配码与存档 → AI 提示词 → 复制提示词」，在 Cursor、Claude Code 或 v0 中结合 React、Next.js 或 Vue 工程使用。配方在本地生成，包含配色、布局方向、实测 CSS、组件来源及锁定状态，省略业务 DOM 和页面正文。外部工具的模型调用可能产生费用。

RollUI 不直接改写工程。迁移后请复核响应式布局、交互逻辑、对比度与键盘可用性。

## 保存和分享

| 输出 | 内容 |
|---|---|
| 静态 HTML | 用于展示，脚本、表单提交和外部资源已停用 |
| 私有存档 `.rollui` | 包含原始 HTML、当前结果、锁、历史和整页收藏。关闭前请下载，避免公开分享 |
| 精确码 | 在相同原稿和分组下恢复方案及锁定状态 |
| 通用码 | 每类取首个已修改的款式，跳过不匹配或受保护的组件 |
| 组件码 | 将单个款式应用到匹配的目标 |

将 index.html 部署到 GitHub Pages 等 HTTPS 静态站点后，在通用码或组件码中选择示例并点击「复制链接」。链接格式为 `#sample=0&code=ROLL4-…`。0、1、2 分别代表数据看板、个人作品集、产品介绍页。组件码链接自动选择首个同类组。本地双击打开时可复制搭配码，预览链接仅在 HTTP(S) 页面提供。

## 内置资源

共收录 **4,624 份 MIT 许可的 HTML 组件示例**，来自 [UIverse Galaxy](https://github.com/uiverse-io/galaxy) 3,802 份、[HyperUI](https://github.com/markmead/hyperui) 594 份和 [Meraki UI](https://github.com/merakiui/merakiui) 228 份。数量包含明暗主题等变体。

按钮、卡片和输入框可移植兼容的 Galaxy 模板，导出使用声明式 Shadow DOM 隔离模板样式。部分示例只支持样式或预览。复杂布局、依赖外部样式或脚本的页面可能无法完整还原。发布前请检查溢出与文字可读性。

## 开发与测试

使用 Node.js 22 或以上版本及 npm。仓库包含压缩资源包，构建无需 research 目录。

```sh
npm ci
npm run build
npm test
```

测试使用 Chromium。可用环境变量 `CHROMIUM_PATH` 指定可执行文件路径。测试覆盖导入导出、局部替换、锁定、布局变化、存档恢复、双语切换、样式配方和分享链接。

## 许可

RollUI 代码采用 [MIT 许可](LICENSE)。第三方依赖及素材保留各自许可，详见 [THIRD-PARTY.txt](THIRD-PARTY.txt)。
