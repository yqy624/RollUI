const { spawn, execFileSync } = require("node:child_process"),
  assert = require("node:assert/strict");
const run = (flag) =>
  execFileSync(process.execPath, ["bin/rollui.cjs", flag], {
    encoding: "utf8",
  }).trim();
assert.equal(run("--version"), "2.4.1");
assert.match(run("--help"), /用法/);
const child = spawn(process.execPath, [
  "bin/rollui.cjs",
  "tests/team.tsx",
  "--no-open",
  "--port",
  "0",
]);
const timeout = setTimeout(() => {
  child.kill();
  throw Error("CLI timeout");
}, 15000);
child.stdout.once("data", async (data) => {
  try {
    const url = String(data).trim();
    assert.match(url, /^http:\/\/127\.0\.0\.1:\d+\/$/);
    await require("./v1-helper.cjs")(async (p) => {
      await p.waitForSelector("body.edit #viewport iframe");
      assert.equal(await p.innerText("#name"), "team.tsx");
      await p.click("#roll");
    }, url);
    console.log("CLI PASS");
  } finally {
    clearTimeout(timeout);
    child.kill();
  }
});
