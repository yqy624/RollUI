const { spawn } = require("node:child_process");
const { createInterface } = require("node:readline");
const { once } = require("node:events");
async function launch(browser, ...args) {
  const child = spawn(
    process.execPath,
    ["bin/rollui.cjs", ...args, "--no-open"],
    { stdio: ["ignore", "pipe", "inherit"] },
  );
  const stop = () => child.kill();
  const exit = once(child, "exit");
  const lines = createInterface({ input: child.stdout })[
    Symbol.asyncIterator
  ]();
  async function line() {
    const next = await lines.next();
    if (next.done) throw Error("CLI exited before returning a result");
    return next.value;
  }
  const timer = setTimeout(stop, 45000);
  exit.then(() => clearTimeout(timer));
  const url = await line();
  const p = await browser.newPage({
    locale: "zh-CN",
    viewport: { width: 1440, height: 950 },
  });
  p.setDefaultTimeout(8500);
  const errors = [];
  p.on("pageerror", (err) => errors.push(err.message));
  p.on("request", (r) => {
    if (/^https?:/.test(r.url()) && !r.url().startsWith(url))
      errors.push(r.url());
  });
  await p.goto(url);
  return {
    p,
    url,
    errors,
    exit,
    stop,
    result: async () => JSON.parse(await line()),
  };
}
async function begin(browser, dir, ...args) {
  const session = await launch(browser, dir, "--handoff", ...args);
  session.waiting = await session.result();
  const p = session.p;
  await p.waitForSelector("#roll:enabled");
  session.open = async () => {
    await p.click("#export");
    await p.click("#openHandoff");
    await p.waitForSelector("#confirmHandoff");
  };
  return session;
}
module.exports = { begin, launch };
