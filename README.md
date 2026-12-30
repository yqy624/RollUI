# RollUI 1.0.0

[![npm version](https://img.shields.io/npm/v/rollui-cli?color=ff592e&label=npx%20rollui-cli)](https://www.npmjs.com/package/rollui-cli)
[![License: MIT](https://img.shields.io/badge/License-MIT-1f6feb.svg)](LICENSE)
[![Zero Model Tokens](https://img.shields.io/badge/LLM_Tokens-0_(100%25_Offline)-2ea043)](https://yqy624.github.io/RollUI/)
[![Bundled MIT Components](https://img.shields.io/badge/MIT_Components-4%2C624-8957e5)](THIRD-PARTY.txt)

[简体中文](README_ZH.md) · [**Live Demo (GitHub Pages)**](https://yqy624.github.io/RollUI/) · [Mirror (CN Fast)](https://yqy666.online/rollui/) · [Mirror (Global)](https://yquiety.go.altare.global/rollui/) · [Single-file download](https://github.com/yqy624/RollUI/releases/latest) · [Agent Skill (`SKILL.md`)](skills/rollui/SKILL.md)

**Drop a React, Vue, or HTML project folder. Press `Space` to roll 4 designs side-by-side. Export `.tsx`, `.vue`, or `DESIGN.md` — 0 model tokens.**

RollUI is a single-file, offline UI & layout playground for real frontend projects (`HTML / JSX / TSX / Vue 3`). Instead of burning LLM tokens and breaking working markup just to explore visual directions, drop your project folder into the browser (or launch via CLI), lock the sections you love, compare **2×2 `4-Up` variations** across **36 WCAG-checked palettes** and **4,624 bundled MIT components**, and bring clean code or a measured `DESIGN.md` spec back to your codebase.

```sh
# Launch offline on any React, Vue, or HTML file or project folder (zero runtime deps):
npx rollui-cli ./your-frontend-folder
```

![RollUI live demo: rolling layouts, locking components, browsing visual history, and exporting an AI prompt](demo.gif)

![RollUI editor showing a redesigned product page and its visual history](cover.png)

## New in 1.0.0

- Open **4-Up** to compare four sandboxed variations in a 2×2 grid. Press Space for another draw. Favorite a candidate or pick one to continue in the single-page editor.
- Switch between desktop, tablet (768px) and mobile (390px). **Tune** sets font, radius and density independently. Each override supports Auto and travels with project files and exact codes.
- **Export** defaults to static HTML. React TSX and Vue 3 SFC flatten presentation shells into scoped markup. DESIGN.md reports measured tracks, contrast and locked groups. The 1600×1000 PNG poster compares both layouts without copying page text.
- Run `npx rollui-cli your-component.tsx` from npm (or install globally via `npm i -g rollui-cli` to use `rollui`). From source use `node bin/rollui.cjs tests/team.tsx --port 0 --no-open`. The CLI serves the bundled editor on loopback with no runtime dependencies. Stop it with Ctrl+C. The first npm installation needs registry access unless cached.
- Drop a whole frontend folder, click **Choose folder**, or run `npx rollui-cli ./your-project`. Switch pages from the filename menu. RollUI resolves local CSS, images and relative components offline without running project scripts. Folder limits are 300 files, 2 MB each and 15 MB total.

## Editor basics

- Choose from **36 palettes** and six offline font stacks. The **All styles** filter draws from Dark Noir, Neo-Brutalism, Editorial Paper, Swiss Minimal, Soft Modern, Forest & Earth and Retro Risograph. Lock the palette to keep the background while rolling. Pick a brand color to derive a five-color palette, or clear it to return to presets.
- Drop or paste **HTML, JSX, TSX or Vue** on the home screen or in the editor. Static extraction keeps common attributes, literal styles, the primary Vue branch and a representative list item. Expressions become labels. Scripts, component imports, runtime data and event handlers never run.
- Browse compatible styles from all three bundled libraries. Under **Share & save → CSS / Tailwind**, copy the five colors, measured radius, shadow and fonts as CSS variables, or copy the color configuration for `tailwind.config.js`. Existing `ROLL4-` codes and `.rollui` projects remain supported.

## Layout safeguards

RollUI 1.0.0 preserves wide form controls and positioned icons, reads literal hex colors from Tailwind configuration without executing scripts, and coordinates full-page backgrounds with the selected palette. Run `npm run test:real` with `ROLLUI_LOGIN_HTML` pointing to the external Botanical login fixture. That file is not redistributed.

RollUI can mirror panels, stack a sign-in card below an introduction, and rearrange feature grids while keeping form fields in order. It maps 100 Material icon names to offline Lucide SVGs. Unknown names use a circle.

RollUI checks each group for overflow, collisions, squeezed text, excessive growth and disappearing controls. It rolls back unsafe changes and tries a paint-only fallback. A local utility stylesheet covers common Tailwind classes when CDN or external styles are missing. Custom configurations, plugins and scripts are outside its scope.

`npm test` includes 1,120 rolls across [14 synthetic pages](tests/wild-html.cjs), two modes and two widths (1280px and 390px). The guard measures the current preview width. Check other breakpoints after export.

## Try it in a minute

1. Download the **raw** [index.html](index.html) and open it in a recent Chrome or Edge. GitHub's file viewer only shows source.
2. Pick a sample, drop a file or paste trusted UTF-8 HTML, JSX, TSX or Vue code (up to 5 MB and 5,000 elements).
3. Click a component to lock it. Press **Space** to reroll unlocked groups. Drag Amount back to the same percentage for a fresh draw. Try Layout to explore structures or Style to keep the current layout.
4. Hover a button, card, field, badge or table to change one item. Use History to compare, favorite and restore designs.
5. Export static HTML, download a private project, or copy a styling brief for your app.

Switch between English and Chinese from the header. The editor remembers the language locally where browser storage is available. Samples keep their original copy.

## Bring a look into React or Vue

Choose **Share & save → AI Prompt → Copy prompt**. Paste it into Cursor, Claude Code or v0 with your React, Next.js or Vue project open. RollUI builds the brief locally from your selected palettes, layout, measured CSS, component sources and locks. It leaves out the page markup and copy. External tools may charge for their own model usage.

The brief describes a design. Review the resulting code, responsive breakpoints, accessibility and interactions in your project. RollUI does not modify your source files.

## Keep or share

| Output | What travels |
| --- | --- |
| Static HTML | A standalone preview. Scripts, form submission and external resources are disabled. |
| Private `.rollui` project | Original source, current design, locks, history and favorites. Save before closing. Do not post this file publicly. |
| Exact code | Design choices and locks for the same source and matching groups. |
| Portable code | The first changed style per role. Unmatched or protected groups are skipped. |
| Component code | One selected design for a compatible target. |

Host **index.html** on a static HTTPS site, e.g. GitHub Pages. In Portable or Component, choose a sample and click **Copy link**. Open the link to apply the code automatically. The fragment format is `#sample=0&code=ROLL4-…`. Samples 0, 1 and 2 are Dashboard, Portfolio and Product page. Component links select the first matching group. Local files support copying codes. Links are available on HTTP(S) pages only.

## Inside the file

The bundled library contains **4,624 MIT-licensed HTML examples** from [UIverse Galaxy](https://github.com/uiverse-io/galaxy) (3,802), [HyperUI](https://github.com/markmead/hyperui) (594) and [Meraki UI](https://github.com/merakiui/merakiui) (228). Counts include theme variants. The picker supports buttons, cards, inputs, badges and tables. For the 822 HyperUI and Meraki UI examples, RollUI extracts presentation classes from a compatible element and builds a local utility stylesheet. Full pages contribute individual styles. Declarative Shadow DOM isolates template styles in exported HTML. Some examples support styling or preview only. External styles, JS-driven apps and complex layouts may render differently. Check text contrast and overflow before publishing.

## Develop

Use Node.js 22+ and npm. The compressed library is checked in. No research repositories are required.

```sh
npm ci
npm run build
npm test
```

Tests use Chromium. Set `CHROMIUM_PATH` to its executable if it is outside `/usr/bin/chromium`. The suite covers import, export, locks, layout variation, local replacement, project recovery, language switching, CSS prompts and shared links.

## License

RollUI code is [MIT](LICENSE). Bundled dependencies and component assets retain their own licenses. See [THIRD-PARTY.txt](THIRD-PARTY.txt) for credits and redistribution terms.
