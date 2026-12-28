import assert from "node:assert/strict";
import { chromium } from "playwright";
import { utilities, readColors } from "../src/utilities.js";
const colors = new Map();
readColors(
  'tailwind.config={theme:{extend:{colors:{"primary":"#00647d","on-surface":"#2c2f31",bad:"url(bad)"}}}};throw Error()',
  colors,
);
assert.deepEqual(
  [...colors],
  [
    ["primary", "#00647d"],
    ["on-surface", "#2c2f31"],
  ],
);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
});
try {
  const p = await browser.newPage();
  const tokens =
    "w-full max-w-full min-w-12 h-24 min-h-screen w-[41rem] max-w-[480px] lg:h-[70vh] tracking-[0.3em] text-[11px] bg-[#43add0] text-[#abc] text-on-surface/70 border-primary/20 bg-primary bg-black/5 bg-white/80 absolute inset-0 left-full top-1/2 right-4 -translate-y-1/2 space-y-1.5 flex-grow overflow-hidden shadow-2xl z-50 backdrop-blur-md bg-[url(x)] w-[expression(x)]".split(
      " ",
    );
  const escaped = await p.evaluate(
    (list) => list.map((t) => CSS.escape(t)),
    tokens,
  );
  globalThis.CSS = { escape: (t) => escaped[tokens.indexOf(t)] };
  const css = utilities(tokens, true, false, colors);
  assert.doesNotMatch(css, /widtheight|url\(|expression/);
  for (const rule of [
    "width:100%",
    "max-width:100%",
    "min-width:3rem",
    "height:6rem",
    "width:41rem",
    "max-width:480px",
    "height:70vh",
    "letter-spacing:0.3em",
    "font-size:11px",
    "background-color:#43add0",
    "color:#aabbcc",
    "color:#2c2f31b3",
    "border-color:#00647d33",
    "background-color:#00647d",
    "background-color:#0000000d",
    "background-color:#ffffffcc",
    "position:absolute",
    "inset:0rem",
    "left:100%",
    "top:50%",
    "right:1rem",
    "--roll-ty:-50%",
    "> :not([hidden]) ~ :not([hidden]){margin-top:0.375rem",
    "flex-grow:1",
    "overflow:hidden",
    "box-shadow:",
    "z-index:50",
    "backdrop-filter:blur(",
  ])
    assert(css.includes(rule), rule);
  console.log("Offline utilities PASS");
} finally {
  await browser.close();
}
