---
name: rollui
description: Diagnose and wash off generic AI-generated frontend aesthetics ("AI-Slop": purple/pink neon gradients, UI chrome emojis, centered 3-card clichés, nested card-in-card soup, wild hex/spacing sprawl) offline at 0 tokens with RollUI, explore 4 restrained human design archetypes in a 2x2 grid, export Cursor (.mdc) & Claude Code (CLAUDE.md / DESIGN.md) anti-slop guardrails, and enforce token discipline via `rollui-cli lint`.
---

# RollUI — Zero-Token Anti-AI-Slop Design Workbench & Engineering Guardrails Skill

RollUI ([github.com/yqy624/RollUI](https://github.com/yqy624/RollUI)) pairs **zero-token offline aesthetic diagnosis & exploration** (instant local AI-Slop scoring `0~100`, 4 production-restrained human archetypes, 3 tactile craft knobs, and 1,931 production-clean components filtered out of 4,624 bundled MIT assets) with **deterministic AI coding guardrails** (`.cursor/rules/rollui-anti-slop.mdc`, `CLAUDE.md`, `DESIGN.md`, `tokens.css`, `tailwind.tokens.json`, and `rollui-cli lint` / `rollui-cli guard`).

## Standard Agent Anti-AI-Slop Workflow (0 Model Tokens)

Whenever a frontend page or repository suffers from AI-template clichés (indigo/purple/pink gradients, decorative emojis in buttons/headings, symmetric centered 3-card soup, nested card shadows, or multi-page style drift):

1. **Step 1 — Audit existing frontend files locally with `rollui-cli lint`**:
   ```bash
   npx rollui-cli lint ./src --json
   ```
   Inspect exact `file:line:column` violations across `purple-neon-gradient`, `emoji-chrome`, `hero-three-card-cliche`, `card-in-card-soup`, and `token-sprawl` without launching a browser or spending model tokens.
2. **Step 2 — Compare the 4 Human Archetypes & tune 3 craft knobs in RollUI**:
   - Launch `npx rollui-cli .` (or open offline `index.html` and drag the HTML / React / Vue project folder in).
   - Open **`✨ De-Slop` (`✨ 去 AI 味`) → `1-Click De-Slop 4-Up`** to compare four deterministic, production-restrained human archetypes side-by-side:
     - **A · Precision SaaS** (Linear / Raycast style: `1px` crisp hairlines, `6px` radius, `0` glow shadow, `tabular-nums` dense data);
     - **B · Editorial Craft** (Stripe Press / Read.cv style: warm paper, serif display headings, left-aligned asymmetric Bento narrative);
     - **C · Swiss Grid** (Vercel / International wireframe: `0px` corners, `1px` grid hairlines replacing rounded card boxes);
     - **D · Calm Workspace** (Notion / high-readability admin: low-glare neutral surfaces, crisp focus rings, more data rows above the fold).
   - Pin favorites with the thumbtack, press `Space` to derive micro-variants, right-click to lock approved components, and adjust **Information Density**, **Edge & Craft (`0px / 6px / 12px`)**, and **Layout Variance** in **`Tune` (`微调`)**.
3. **Step 3 — Export & lock in Anti-AI-Slop Guardrails**:
   - From the browser: open **`Export → 🛡️ Anti-Slop Guardrails (Cursor / Claude / Codex)`** to copy or download `.cursor/rules/rollui-anti-slop.mdc`, `CLAUDE.md`, `DESIGN.md`, `tokens.css`, and `tailwind.tokens.json` as a ZIP.
   - From a confirmed CLI handoff (`design.json`): install guardrails safely into the repository (refuses to overwrite existing files unless `--force` is passed):
     ```bash
     npx rollui-cli guard . --from .rollui/handoffs/<session>/design.json
     ```
4. **Step 4 — Enforce zero drift on every subsequent page with `rollui-cli lint`**:
   After editing or adding any new `.tsx`, `.jsx`, `.vue`, `.html`, or `.css` file, run:
   ```bash
   npx rollui-cli lint . --design DESIGN.md
   ```
   Resolve every reported `file:line` violation until `rollui-cli lint` exits with code `0` (`0` violations).

## Return an editable goal file (`intent.json`)

When asked for an exploration direction, provide a plain UTF-8 `intent.json` matching the [v1 goal contract](INTENT.md). State the intended scope, exclusions and any unverifiable request. Preserve explicit numeric requirements and existing locks. Reference A–D only for the current round. Keep prompts, credentials, images and executable content out of the file. Four examples are included in `examples/intents/`.

Ask the user to check the goal draft in **4-Up → Design goals**, then compare the four candidates locally before handoff. Only the user can confirm sending a separate model request.

## Confirm a design handoff and return measured results (`review.json`)

1. Run `rollui-cli . --handoff --wait` in the frontend root and wait for **Export → Design handoff → Confirm handoff**. Only continue on a matching `confirmed` session.
2. Verify freshness via `rollui-cli verify "$DIR/design.json" .`, then install project guardrails via `rollui-cli guard . --from "$DIR/design.json"`. Inspect `DESIGN.md`, `constraints.json` and `changes.json`.
3. Implement authorized changes in the original components using scoped semantic tokens (`tokens.css`) and fluid responsive tracks. Preserve all event handlers (`onClick`, `onSubmit`, `v-model`), router links, ARIA semantics, keyboard focus order, and locked subtrees.
4. Run `rollui-cli lint . --design "$DIR/design.json"` to verify zero anti-slop or token-sprawl violations, exercise the running application, capture real measurements at `390`, `768` and `1440px` (`height: 900px`) via `captureReview` (`rollui-cli/bin/review.cjs`), and run `rollui-cli review "$DIR/review.json"`. See [HANDOFF.md](HANDOFF.md).
