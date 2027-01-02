require("./v1-helper.cjs")(async (p, assert) => {
  await p.context().setOffline(true);
  await p.reload();
  await p.setInputFiles("#picker", {
    name: "long.html",
    mimeType: "text/html",
    buffer: Buffer.from(`<main style="min-height:3600px">
      <h1>Long preview</h1>
      <form><input type="checkbox"><input placeholder="Read only"><button>Send</button></form>
      <a href="#end">Jump</a><p style="margin-top:3000px" id="end">End</p>
    </main>`),
  });
  await p.click("#quadToggle");
  const ready = () =>
    p.waitForFunction(
      () => document.querySelectorAll("#quad section[data-ready]").length === 4,
    );
  await ready();
  const frames = p.locator("#quad iframe");
  const positions = () =>
    frames.evaluateAll((fs) => fs.map((f) => f.contentWindow.scrollY));
  const changed = (i, down) =>
    p.waitForFunction(
      ([i, down]) => {
        const y =
          document.querySelectorAll("#quad iframe")[i].contentWindow.scrollY;
        return down ? y > 0 : y === 0;
      },
      [i, down],
    );
  async function wheel(i, delta) {
    const r = await frames.nth(i).boundingBox();
    await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
    await p.mouse.wheel(0, delta);
    await changed(i, delta > 0);
  }
  for (let i = 0; i < 4; i++) {
    await wheel(i, 170);
    assert.deepEqual(
      (await positions()).map(Boolean),
      [0, 1, 2, 3].map((j) => j === i),
    );
    await wheel(i, -1000);
  }
  const first = frames.first();
  for (const selector of ["input", "a"]) {
    const [x, y] = await first.evaluate((f, selector) => {
      const box = f.getBoundingClientRect();
      const scale = box.width / f.clientWidth;
      const r = f.contentDocument
        .querySelector(selector)
        .getBoundingClientRect();
      return [
        box.x + (r.x + r.width / 2) * scale,
        box.y + (r.y + r.height / 2) * scale,
      ];
    }, selector);
    await p.mouse.click(x, y);
  }
  assert.equal(
    await first.evaluate(
      (f) => f.contentDocument.querySelector("input[type=checkbox]").checked,
    ),
    true,
  );
  assert.deepEqual((await positions()).map(Boolean), [true, false, false, false]);
  await wheel(0,-6000);
  const old = await frames.first().elementHandle();
  await p.keyboard.press("Space");
  assert(!(await old.evaluate((f) => f.isConnected)));
  await ready();
  await wheel(1, 180);
  await p.keyboard.press("Control+z");
  await ready();
  await p.setViewportSize({ width: 390, height: 844 });
  const session = await p.context().newCDPSession(p);
  await session.send("Emulation.setTouchEmulationEnabled", { enabled: true });
  const r = await frames.nth(3).boundingBox();
  for (let i = 0; i <= 6; i++) {
    await session.send("Input.dispatchTouchEvent", {
      type: i === 0 ? "touchStart" : i === 6 ? "touchEnd" : "touchMove",
      touchPoints:
        i === 6
          ? []
          : [{ x: r.x + r.width / 2, y: r.y + r.height * (0.85 - i * 0.13) }],
    });
  }
  await changed(3, true);
  assert.deepEqual((await positions()).map(Boolean), [
    false,
    false,
    false,
    true,
  ]);
  await p.click(".pick");
  assert.equal(
    await p
      .locator("#viewport iframe")
      .contentFrame()
      .locator("input[inert]")
      .count(),
    0,
  );
  await p.click("#quadToggle");
  await ready();
  const drop = (type) =>
    first.evaluate((f, type) => {
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(new File(["<h1>Next page</h1>"], "next.html"));
      return f.contentDocument.body.dispatchEvent(
        new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer }),
      );
    }, type);
  assert.equal(await drop("dragover"), false);
  assert(await p.isVisible("#drag"));
  assert.equal(await drop("drop"), false);
  assert(await p.isHidden("#drag"));
  await p.click("#cancel");
  assert.equal(await frames.count(), 4);
  console.log(
    "Offline 4-Up independent wheel, touch, active controls, shortcuts and file drop PASS",
  );
});
