# RollUI 2.4.1

[![npm version](https://img.shields.io/npm/v/rollui-cli?color=ff592e&label=npx%20rollui-cli)](https://www.npmjs.com/package/rollui-cli)
[![License: MIT](https://img.shields.io/badge/License-MIT-1f6feb.svg)](LICENSE)
[![Zero Model Tokens](https://img.shields.io/badge/LLM_Tokens-0_(100%25_Offline)-2ea043)](https://yqy624.github.io/RollUI/)
[![Bundled MIT Components](https://img.shields.io/badge/MIT_Components-4%2C624_(1%2C931_Clean)-8957e5)](THIRD-PARTY.txt)

[简体中文](README_ZH.md) · [**Live Demo (GitHub Pages)**](https://yqy624.github.io/RollUI/) · [Mirror (CN Fast)](https://yqy666.online/rollui/) · [Mirror (Global)](https://yquiety.go.altare.global/rollui/) · [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=yquietyyqy624.rollui) · [Open VSX (Cursor / Windsurf)](https://open-vsx.org/extension/yquietyyqy624/rollui) · [Single-file download](https://github.com/yqy624/RollUI/releases/latest) · [Agent Skill (`SKILL.md`)](skills/rollui/SKILL.md)

**0-Token Anti-AI-Slop Frontend Scalpel & AI Coding Guardrails Workbench — drop any React (`shadcn/ui` + Lucide), Vue 3, or HTML folder to audit AI-template clichés in 1 second, compare 4 restrained human design archetypes side-by-side, patch styling back into your `.tsx` / `.vue` source without touching hooks or event handlers, and enforce Cursor `.mdc` + `CLAUDE.md` + `rollui-cli lint` gates.**

RollUI is a single-file (`4.59 MB`), 100% offline UI surgery & design-system workbench for real frontend codebases (`HTML / JSX / TSX / Vue 3`). When Cursor, Claude Code, v0, Lovable, or Bolt generates generic indigo-pink gradients, UI emoji spam, centered 3-card soup, nested shadow boxes, or multi-page token drift:
1. **Audit in 1s (`0–100` AI-Slop Score)**: Deterministically pinpoint neon gradients, decorative UI emojis, centered 3-card clichés, nested card-in-card soup, rogue hex/off-grid spacing sprawl, and missing `tabular-nums` hierarchy — click any finding to highlight the exact DOM element on canvas.
2. **Press `Space` in De-Slop 4-Up**: Compare **4 distinct human design archetypes** (*A · Precision SaaS*, *B · Editorial Craft*, *C · Swiss Grid*, *D · Calm Workspace*) backed by **36 WCAG-checked palettes** and **1,931 production-clean MIT components** (automatically isolating `2,693` flashy neon/3D FX items).
3. **Dial 3 Live Aesthetic Knobs**: Tune **Information Density** (`Airy / Balanced / Compact`), **Edge & Craft** (`0px Swiss / 6px Industrial / 12px Soft`), and **Layout Variance** (`Style Only / Balanced Split / Editorial Bento`) in milliseconds while pinning favorite slots or locking sections.
4. **Lock Down Cursor & Claude Code Guardrails**: Export `.tsx` / `.vue` / `HTML` alongside **`.cursor/rules/rollui-anti-slop.mdc` + `CLAUDE.md` + `DESIGN.md` + `tokens.css`**, and enforce zero token drift locally via **`npx rollui-cli lint`**.

```sh
# 1. Audit any React, Vue, HTML, or CSS file/folder for AI-slop & token drift (0 tokens, 0 runtime deps):
npx rollui-cli lint ./src --design DESIGN.md --max-slop 24

# 2. Launch the offline 4-Up workbench on any frontend file or project folder:
npx rollui-cli ./your-frontend-folder

# 3. Write Cursor .mdc & DESIGN.md guardrails into your repo from an approved handoff design.json:
npx rollui-cli guard . --from .rollui/handoffs/<session>/design.json
```

![RollUI live demo: rolling layouts, locking components, browsing visual history, and exporting an AI prompt](demo.gif)

![RollUI editor showing a redesigned product page and its visual history](cover.png)

## New in 2.4.1 · Lossless Source Patching, Business UI States, `shadcn/ui` + 220+ Lucide & Optional Local/LAN LLM Relay

- **Lossless Source-Level Upgrade (`Mode A` 0-Token Checklist + `Mode B` Structured Source Patch with `.rollui.bak`)**: Instead of flattening away your `useState` / `useMemo` / `v-model` / `@click` handlers, open **Export → Patch Original Source** to download a line-by-line `SOURCE_PATCH.md` + `tokens.css` offline, or connect any OpenAI-compatible local/LAN model (`npx rollui-cli ./src --handoff --model-url http://127.0.0.1:11434/v1`) to apply verified search-and-replace styling patches (`<= 24 KB+` files) gated by deterministic hook/event/JSX/Vue `<template>` tag-balance checks and automatic `.rollui.bak` backups.
- **1-Click Business Async UI States (`Business States`)**: Generate domain-matched **Empty State**, **Table/Card Skeleton**, and **Error + Retry** components (`TSX / Vue 3 / HTML`, `<= 12px` restrained B2B radius contract) directly from your page's detected domain and palette.
- **Production `shadcn/ui`, Barrel Re-Exports, 220+ Offline Lucide Icons & Copy De-Slop**: Statically resolves `components/ui/index.ts` (`export { ... }` + `export * from`), `cn()` / `cva()`, `<Tabs.Root>` compound components, Next.js `app/page.tsx` root priority, Vue `withDefaults(defineProps<...>())` + `computed`, and `220+` crisp vector Lucide icons offline, while scrubbing hyperbolic AI marketing buzzwords (`"Unleash 10x AI Synergy"`, `"引爆十倍效能"`) in 1 click.

## 2.3.0 · Anti-AI-Slop Detector, 4 Human Archetypes & Engineering Guardrails

- **Deterministic AI-Slop Inspector (`✨ De-Slop`)**: Measures imported DOM & computed styles locally (and shares static source rules with `rollui-cli lint`), outputting a `0–100` score (`0–24 Clean`, `25–54 Mild Template`, `55–100 Heavy AI-Slop`) across 6 actionable categories. Try the built-in **Heavy AI-Slop Sample** right from the home screen to watch a `100/100` plastic landing page wash down to `0/100` in one click.
- **Non-Destructive Restraint Tiering (`4,624` Components)**: Classifies `1,931` clean production components separately from `2,693` neon/3D creative FX components at runtime without altering `library.json` indices (all legacy `ROLL4-` codes and `.rollui` archives remain 100% compatible).
- **De-Slop 4-Up (`4 Human Archetypes`) & B2B High-Density Layouts**: Replaces blind randomness with **A · Precision SaaS** (Linear/Raycast-style `6px` crisp industrial), **B · Editorial Craft** (warm paper, serif headings, asymmetric Bento), **C · Swiss Grid** (`0px` `1px`-hairline unboxed grid), and **D · Calm Workspace** (`8px` low-glare B2B surface with compact `tabular-nums` tables and crisp form focus rings). Combine freely with `2.2` thumbtack pins and `Space` micro-variant derivation.
- **Streamlined Toolbar & 3 Live Aesthetic Knobs**: Groups primary actions (`✨ De-Slop`, `4-Up`, `Edit area + Tune`, `1440 / 768 / 390` viewports) cleanly without wrapping or overflow, while upgrading **Tune** with live **Density**, **Edge & Craft**, and **Layout Variance** controls.
- **1-Click Anti-Slop Guardrail Pack & `rollui-cli lint / guard`**: Export `.cursor/rules/rollui-anti-slop.mdc`, `CLAUDE.md`, `DESIGN.md` (with `rollui_contract: v1` YAML header), `tokens.css`, and `tailwind.tokens.json` as single files or a `.zip` bundle. Run `npx rollui-cli lint` in Git pre-commit or AI agent loops for millisecond `file:line` diagnostics (`--json` supported).
- **Measured Performance (`2.3.0` verified)**: Single-file [index.html](index.html) is `4,588,407` bytes (`+0.58%` over `2.2.0-dev`); 200 offline `Space` 4-Up rounds run at **`68ms` median (`81ms` P95)**, and **`49ms` median (`61ms` P95)** with one slot pinned (`0` outbound HTTP requests, `0` frame/listener leaks). Run `npm run test:2.3` for dedicated verification.

## 2.2 · Pin a favorite and keep rolling

Open [index.html](index.html) and start 4-Up with a sample, page or design image. Pin up to three slots and press Space to replace the rest. Pinned frames retain their scroll position and trial inputs. Rolling has no quota or model calls. Available layouts can repeat when the source has few movable parts. Pins last through consecutive rolls. Save a favorite before changing global settings or leaving the grid.

For code-based previews, open **Compare → Before & after**, or **Export → Before & after** from single view. Compare two candidates or import a page on each side. Look at phone and desktop or tablet widths. Review clipping, horizontal overflow, sampled occlusion and changes to protected areas. Choose a candidate directly, or save an internal baseline as a private project containing source and dependencies. Screenshot pairs support manual annotation only. Replacing a version clears expected-change marks and manual matches. They are session-only.

Run `npm run build && npm run test:2.2` to test this workflow. Use `npm run test:endurance -- --hold` for 200 offline rounds keeping one slot.

## 2.1 · Edit area

Open [index.html](index.html) offline and drop in the [filter example](examples/local-edit/filters.html). In single view, choose **Edit area → Phones only**. Pick the order input, then **Parent → Wrap**. Compare with **Before**, check the 1440px view and apply or cancel. The original files stay read-only.

Local rules target one instance at a time, across all widths or up to 640px. The panel checks static geometry at 390, 768 and 1440px as applicable. Locked ancestors and descendants block conflicting edits. The editable brief includes structural hints and user notes. Check shared instances in source and test behavior in the running app. Changing the target discards pending edits and notes. Up to 48 instance/scope entries travel with same-page snapshots. Images still use the design workspace.

See the [roadmap](ROADMAP_3.0.md). Run `npm run build && npm run test:2.1` for scoped editing tests.

## Interactive 4-Up from an image

Click **Try interactive 4-Up** on the home screen. The bundled [sign-in image](examples/interaction/sign-in.png) runs through the same offline analyzer as your uploads. Enter a sample account and `demo123` to sign in, or change the password to try a failure. Avoid real credentials.

1. Choose Design image, drop or paste a PNG, JPEG or WebP. Images are limited to 12 MB, 16 megapixels and 16,384 pixels per side. Design goals still uses reference images for style and layout.
2. Inspect the source at 1:1. Left-click to try controls, right-click to lock or unlock. Correct detected controls, split tiles, draw regions and edit actions. Complex artwork stays in separate image tiles. Native controls include fields, passwords, checkboxes, dropdowns and buttons.
3. Compare instant feedback, confirmation, a details panel and activity history. Each pane has independent inputs, scrolling, reset, expansion and locks. Touch users can switch on Tap to lock. Limited layout choices may repeat with different interactions. Choose an outcome to simulate success, failure or timeout.
4. Choose a design to keep the layout, locks and interaction style. Save project stores a private `.rollui-design.json` with the source image. Export demo includes RollUI's local interaction code. Export HTML stays script-free. Neither includes test inputs.
5. Restore controls accepts an optional short text or interaction change. It sends the full source image and your instructions only after preview and confirmation. Subsequent rolls run offline. Apply only the proposals you select. Use Read text for a single crop. Check permission before sharing company designs. Overlays do not redact pixels.

Imported HTML, React and Vue pages also support click to try, right-click to lock. Buttons use local simulations for login, submission, search, cart, favorites, menus and other actions. Unrecognized controls get generic feedback. RollUI does not run imported handlers or submit business data. Screenshots alone cannot establish every control, font, breakpoint or business flow. Narrow screens scale proportionally and moving a continuous background can leave seams.

## Design goals and comparison in 2.0.0

Open the dashboard, choose **4-Up → Design goals**, enter “keep navigation, show one more row” and select **Parse offline**. Check the proposed changes and protections before applying. Undo restores the previous round. Space continues to roll locally.

- **Offline**. Edit conditions, use common English or Chinese phrases, or drop a PNG, JPEG or WebP to crop and sample a palette. Control the color, layout and component strengths separately. Color alone is the default.
- **Existing assistant**. Import an `intent.json` file or adapt one of the [four examples](examples/intents). Continue with the ZIP or CLI handoff after picking.
- **Optional model**. Select **Use model** next to **Parse offline** to expand the settings. Preview and confirm individual Chat Completions requests to a local or HTTPS endpoint. A crop requires separate opt-in. Keys live in page memory. Provider fees may apply.
- **Compare**. Check the original and four candidates at matching viewports. Inspect complete data rows, spacing, sampled contrast, layout and lock differences. Missing data stays unverified. Optional model suggestions require a separate request and confirmation.

See the [goals guide](skills/rollui/INTENT.md). Run `npm run build && npm run test:2.0` for focused checks. The full suite uses a simulated endpoint. The separate `npm run test:model-local` targets a running local Ollama service with an installed vision model. Set `ROLLUI_LOCAL_MODEL` to override the default `qwen3-vl:4b-instruct-8k`.

## Design handoff and review in 1.5.0

- Pick a design and click a component to see its source. Check repeated or shared instances before editing. **Export → Design handoff** compares the original and selected styles at 390, 768 and 1440px.
- Open the local `index.html` to download a ZIP offline. Source code, archives, preference history, paths and screenshots are excluded by default. Optional screenshots can contain private content.
- With a local CLI, run `rollui-cli . --handoff --wait`. Confirm to save the package in `.rollui/handoffs/<session>/`. Ordinary preview remains read-only. RollUI leaves application code to the developer.
- Test the running application, then drop a self-contained `review.json` or run `rollui-cli review <review.json>`. Inspect screenshots and property differences, including unverified measurements, and download feedback.
- See the [assistant workflow](skills/rollui/SKILL.md) and [report format](skills/rollui/HANDOFF.md). Run `npm run build && npm run test:1.5` for focused coverage.

## Offline remixes in 1.1.0

- In **4-Up**, scroll each preview independently with the mouse wheel or touch. Open **Remix** on a candidate to keep its palette or layout, or try more like it. Space continues that direction. Remove conditions above the grid or use Ctrl / Cmd + Z to restore the previous four designs. Picking ends the temporary conditions.
- Rolls are random by default. In Remix, rate the whole design, palette, or layout. Only explicit votes affect preferences. Favorites and locks stay separate.
- Enable **Use my preferences** for a match, a subtle variation, an alternate layout or detail, and a more adventurous option. Filters and locks take priority. Undo feedback independently, or switch back to random.
- Feedback stays in this session. Save one named profile locally or download a JSON file for other projects. Only the name, format version and attribute weights travel with it. Resetting the session leaves the saved copy intact. No model or network is required.
- Run `npm run build && npm run test:1.1` for focused checks or `npm test` for the full suite.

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
3. Right-click a component to lock it. Press **Space** to reroll unlocked groups. Drag Amount back to the same percentage for a fresh draw. Try Layout to explore structures or Style to keep the current layout.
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
| Private `.rollui` project | Current page source, preview dependencies, design, locks, history and favorites. Folder projects restore the saved page only. Keep this file private. |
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
