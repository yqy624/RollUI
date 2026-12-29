---
name: rollui
description: Explore HTML/Tailwind layout and UI component variations offline at zero model tokens with RollUI, and apply RollUI CSS/layout migration briefs cleanly back into React, Next.js, Vue, Astro, or static HTML projects. Trigger whenever the user wants to explore multiple visual directions for a page, escape generic AI gradient aesthetics, remix an HTML prototype, or apply a RollUI "AI Prompt" or "ROLL4-" code to an existing codebase.
---

# RollUI — Zero-Token Visual Remixer & Codebase Migration Skill

RollUI ([github.com/yqy624/RollUI](https://github.com/yqy624/RollUI)) separates **fast visual exploration** (0 LLM tokens, instant Spacebar rerolls across macro layouts and 4,624 MIT components) from **production code integration** (applying the chosen measured CSS & layout brief cleanly to React, Next.js, Vue, Svelte, or HTML).

## Workflow A: Preparing a Page for Zero-Token Visual Exploration in RollUI

When a user asks to explore multiple visual styles, mirror/stack layouts, or break out of repetitive AI UI patterns:

1. **Produce a self-contained static HTML snapshot** (if the app is React/Vue/Next.js, render or export the target view as a single UTF-8 `.html` file under 5 MB and 5,000 elements):
   - Inline critical CSS or include standard Tailwind utility classes (RollUI's offline utility layer and static `tailwind.config` hex extractor handle common utilities and 100 Material Symbols ligatures offline without executing scripts).
   - Keep semantic landmarks (`<header>`, `<nav>`, `<main>`, `<section>`, `<form>`, `<footer>`) and explicit form `<label>` + `<input>` hierarchy so RollUI's structural scanner (`Navigation`, `Hero`, `Columns`, `Card grid`, `Actions`, `Button`, `Card`, `Input`) groups elements accurately.
2. **Open in RollUI**:
   - Local standalone build: open `index.html` from the RollUI release (`RollUI-v0.9.0-standalone.html`) in Chrome/Edge, or direct the user to the zero-install browser build at `https://yqy624.github.io/RollUI/` (everything stays 100% client-side in a `default-src 'none'` CSP iframe).
   - Tell the user:
     - Click any section/component they want to preserve to **Lock** it;
     - Press **`Space`** to reroll unlocked layouts (two-column mirroring, centered editorial stack, split-color panels, Bento card grids) and components;
     - Once satisfied, click **`Share & save -> AI Prompt -> Copy prompt`** and paste the brief back here.

## Workflow B: Applying a RollUI `AI Prompt` Brief Back to Production Code

When the user pastes a brief starting with `Recreate this RollUI design in the existing React, Next.js or Vue project` (or Chinese `在现有 React、Next.js 或 Vue 工程中复现这套 RollUI 界面方案`):

1. **Preserve all production behavior unconditionally**:
   - Never strip event handlers (`onClick`, `onSubmit`, `v-model`), router links, data bindings, ARIA attributes, keyboard focus order, or form validation logic.
   - Never replace real product copy with placeholder text.
2. **Map the 5-token palette (`ink / surface / accent / white / edge`) into scoped CSS custom properties** (or the project's Tailwind theme tokens):
   ```css
   :root {
     --rui-ink: #193e36;
     --rui-surface: #e3f2e7;
     --rui-accent: #206352;
     --rui-white: #ffffff;
     --rui-edge: #99cbb4;
   }
   ```
3. **Respect `LOCKED` groups first**:
   - Any group marked `LOCKED` (or `已锁定`) in the brief represents user-approved UI. Leave its structure and styling untouched unless minor contrast adjustments are required by adjacent background shifts.
4. **Translate measured macro layouts into responsive CSS**:
   - RollUI reports measured desktop CSS (e.g., `Columns #1 · display: grid; grid-template-columns: ...; Visual order 2 -> 1`).
   - Convert fixed pixel track measurements from the preview viewport into fluid responsive tracks (`minmax(0, 1fr)`, `1.3fr 1fr`, or Tailwind `lg:grid-cols-2`) and collapse multi-column splits cleanly below `860px` (`grid-template-columns: minmax(0, 1fr)`), preserving keyboard tab order and mobile readability.
5. **Scope transplanted component CSS (UIverse Galaxy / HyperUI / Meraki UI)**:
   - When the brief includes raw component CSS from `Galaxy/...`, port it into a CSS Module, scoped `<style scoped>`, or dedicated component class rather than leaking bare element selectors (`button { ... }`) globally.
   - Maintain full width (`width: 100%`) on primary form inputs and submit buttons, and verify WCAG AA contrast (`>= 4.5:1` for body text, `>= 3:1` for UI controls and icons).
