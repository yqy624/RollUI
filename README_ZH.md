# RollUI 1.0.0

[![npm version](https://img.shields.io/npm/v/rollui-cli?color=ff592e&label=npx%20rollui-cli)](https://www.npmjs.com/package/rollui-cli)
[![License: MIT](https://img.shields.io/badge/License-MIT-1f6feb.svg)](LICENSE)
[![零 Token 纯离线](https://img.shields.io/badge/大模型_Token-0_(纯本地离线)-2ea043)](https://yqy666.online/rollui/)
[![内置 MIT 组件](https://img.shields.io/badge/内置_MIT_组件-4%2C624-8957e5)](THIRD-PARTY.txt)

[English](README.md) · [**在线免安装体验 (国内极速)**](https://yqy666.online/rollui/) · [GitHub Pages 在线版](https://yqy624.github.io/RollUI/) · [海外镜像](https://yquiety.go.altare.global/rollui/) · [单文件离线版下载](https://github.com/yqy624/RollUI/releases/latest) · [AI 编程技能 (`SKILL.md`)](skills/rollui/SKILL.md)

**直接拖入整个 React / Vue / HTML 项目文件夹，按空格 `2×2` 四宫格一次抽 4 套排版与配色，0 Token 导出 `.tsx` / `.vue` / `DESIGN.md`。**

RollUI 是一款面向真实前端工程的单文件纯离线「网页捏脸换装器」。告别反复抽盲盒改 Prompt 烧 Token 和改崩原有 DOM——把单文件或整个前端目录拖进浏览器（或一行命令本地启动），锁住满意的导航和表单，在 **36 套经 WCAG 对比度校验的色板** 与 **4,624 个 MIT 开源组件** 中并排探索宏观布局和视觉气质，满意后一键导出回工程。

```sh
# 零运行时依赖，直接在任意前端文件或整个项目目录启动：
npx rollui-cli ./你的前端项目文件夹
```

![RollUI 实机动图：给真实网页按空格抽卡换位、锁定局部、历史胶片对比与导出 AI 迁移提示词](demo.gif)

![RollUI 实际界面，展示产品页首屏和历史胶片](cover.png)

## 1.0.0 新特性

- **四宫格**同时展示 2×2 套独立预览，按空格重抽。可以直接收藏，也可选中一套回到单页精修。
- 视口支持桌面、平板（768px）和手机（390px）。**微调**可单独指定字体、圆角和间距，每项均可恢复跟随方案，参数随精确搭配码和存档保存。
- **导出**默认下载静态 HTML。React TSX 和 Vue 3 单文件组件会展平移植组件并限定样式范围。DESIGN.md 包含实测栅格、对比度与锁定项。1600×1000 PNG 海报用色块展示前后布局，不复制页面正文。
- 直接运行 `npx rollui-cli your-component.tsx`（或 `npm i -g rollui-cli` 全局安装后使用 `rollui` 命令）。源码目录可直接执行 `node bin/rollui.cjs tests/team.tsx --port 0 --no-open`。CLI 无运行时依赖，仅监听本机，按 Ctrl+C 停止。首次安装若无缓存需要访问 npm 仓库。
- 拖入整个前端文件夹，点击「选择文件夹」，或运行 `npx rollui-cli ./your-project`。点击顶栏文件名切换页面。离线拼装本地 CSS、图片和相对路径子组件，不执行项目脚本。文件夹最多读取 300 个文件，单个不超过 2 MB，合计不超过 15 MB。

## 编辑器基础

- **36 套色板、6 套离线字体、8 个筛选选项**。可选全部风格、极夜暗黑、新粗野主义、暖纸杂志、瑞士极简、柔和现代、森林大地、复古胶片。锁定配色后抽卡保留舞台背景。指定品牌主色可实时生成五色组，清除后恢复预设色板。
- 首页与编辑器均可拖入或粘贴 **HTML、JSX、TSX 和 Vue**。静态提取常见属性、字面量样式、Vue 主分支和列表样例，用字段名代替动态表达式。不执行脚本、组件依赖和事件处理函数，也不加载运行时数据。
- 局部换装可按三个内置来源筛选。打开「搭配码与存档 → CSS / Tailwind」，复制五色、实测圆角、阴影和字体变量，或单独复制 `tailwind.config.js` 颜色配置。兼容旧版 `ROLL4-` 搭配码和 `.rollui` 存档。

## 导入与布局保护

RollUI 1.0.0 保留满宽控件和内嵌定位图标，静态提取 Tailwind 配置中的十六进制色值，按本轮色板同步全屏背景。`npm run test:real` 使用环境变量 `ROLLUI_LOGIN_HTML` 指定的 Botanical 登录页，外部页面不随源码包分发。

支持主栏镜像、分屏、居中堆叠和特性卡片重排，保留表单字段顺序。100 个常见 Material 图标词使用离线 Lucide SVG 代替，未知图标显示为圆形。

每组变换后检查溢出、相互遮挡、文字挤压、高度异常及控件消失。遇到问题时撤销这一组，尝试仅改变颜色和圆角。识别到 Tailwind CDN 或外部样式缺失时，离线补充部分常用工具类。自定义配置、插件和脚本行为无法恢复。

`npm test` 包含 [14 类模拟页面](tests/wild-html.cjs) 的 1,120 次连续抽卡，覆盖 1280px、390px 和两种模式。检查基于当前预览宽度，导出后请复查其他断点。

## 一分钟体验

1. 从 GitHub 下载 [index.html](index.html) 原文件，用新版 Chrome 或 Edge 打开。GitHub 文件页只显示源码。
2. 选择内置示例，或拖入、粘贴可信的 HTML、JSX、TSX 或 Vue 代码。使用 UTF-8，最大 5 MB，最多 5,000 个元素。
3. 点击组件锁定，按空格随机其余组件。滑块每次拖动都会重新抽取，拉回相同比例也会换一套。可单独选择布局重组或视觉换肤。
4. 鼠标悬停按钮、卡片、输入框、标签或表格，打开选择器单独换款。使用历史胶片收藏、对比和恢复方案。
5. 导出静态网页、下载私有存档，或复制样式配方。

顶栏可切换中英文。在允许本地存储时，浏览器会记住语言偏好。内置示例保留原文。

## 回到 React 或 Vue 工程

打开「搭配码与存档 → AI 提示词 → 复制提示词」，在 Cursor、Claude Code 或 v0 中结合 React、Next.js 或 Vue 工程使用。配方在本地生成，包含配色、布局方向、实测 CSS、组件来源及锁定状态，省略业务 DOM 和页面正文。外部工具的模型调用可能产生费用。

RollUI 不直接改写工程。迁移后请复核响应式布局、交互逻辑、对比度与键盘可用性。

## 保存和分享

| 输出 | 内容 |
|---|---|
| 静态 HTML | 用于展示，脚本、表单提交和外部资源已停用 |
| 私有存档 `.rollui` | 包含原始源码、当前结果、锁、历史和整页收藏。关闭前请下载，避免公开分享 |
| 精确码 | 在相同原稿和分组下恢复方案及锁定状态 |
| 通用码 | 每类取首个已修改的款式，跳过不匹配或受保护的组件 |
| 组件码 | 将单个款式应用到匹配的目标 |

将 index.html 部署到 GitHub Pages 等 HTTPS 静态站点后，在通用码或组件码中选择示例并点击「复制链接」。链接格式为 `#sample=0&code=ROLL4-…`。0、1、2 分别代表数据看板、个人作品集、产品介绍页。组件码链接自动选择首个同类组。本地双击打开时可复制搭配码，预览链接仅在 HTTP(S) 页面提供。

## 内置资源

共收录 **4,624 份 MIT 许可的 HTML 组件示例**，来自 [UIverse Galaxy](https://github.com/uiverse-io/galaxy) 3,802 份、[HyperUI](https://github.com/markmead/hyperui) 594 份和 [Meraki UI](https://github.com/merakiui/merakiui) 228 份。数量包含明暗主题等变体。

局部换装支持按钮、卡片、输入框、标签和表格。针对 822 份 HyperUI 和 Meraki UI 资源，RollUI 从兼容元素提取外观类名并生成离线样式，整页示例只取局部样式。导出使用声明式 Shadow DOM 隔离模板样式。部分示例只支持样式或预览。复杂布局、依赖外部样式或脚本的页面可能无法完整还原。发布前请检查溢出与文字可读性。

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
