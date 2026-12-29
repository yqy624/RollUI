# RollUI 1.0.0

The editor starts with one full-width sandbox. Tablet and mobile use 768px and 390px widths capped by available space. A 2×2 board scales four independent documents to fit. Picking commits one candidate. Starring preserves it without changing the active design.

## Design tokens

The palette assigns ink, paper, accent, surface and edge. Test normal text against its background at 4.5:1 or higher. Accent and border colors are not guaranteed text colors. The exported DESIGN.md reports measured contrast for each pair.

Auto inherits the selected theme. Overrides use one of six local font stacks, a 0, 8, 16 or 24px radius, and compact, balanced or airy spacing (8, 16 or 24px). Each can be cleared independently. Exact codes and archives omit unset overrides.

## Geometry and handoff

Preview widths trigger the existing geometry checks on layout changes. Check the target browser at each breakpoint after export. React and Vue exports are static visual components. Bind application data and handlers in the host project. Use the generated DESIGN.md for measured values and the PNG for a text-free summary of the source layout.

See [geometry rationale](skills/rollui/DESIGN.md) for the underlying design constraints.
