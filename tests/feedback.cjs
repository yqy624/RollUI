require("./v1-helper.cjs")(async (p, assert, snap) => {
  await p.context().setOffline(true);
  await p.click("#quadToggle");
  await p.click("#quad section button");
  await p.click("#preferences");
  assert(await p.isDisabled("#recommend"));
  await p.click("#prefsDone");
  const vote = async (scope, dir) => {
    await p.click(".remix");
    await p.selectOption(".vote select", scope);
    await p.click('[data-vote="' + dir + '"]');
  };
  await vote("colors", 1);
  await p.click("#preferences");
  assert.equal(await p.locator("#prefSummary span").count(), 2);
  assert(!(await p.isChecked("#recommend")));
  await p.check("#recommend");
  await p.click("#prefsDone");
  await vote("layout", -1);
  await p.click("#preferences");
  assert.equal(await p.locator("#prefSummary .less").count(), 2);
  await p.click("#undoVote");
  assert.equal(await p.locator("#prefSummary .less").count(), 0);
  await p.click("#resetVotes");
  assert(await p.isDisabled("#recommend"));
  await p.click("#prefsDone");
  assert.equal(
    await p.getAttribute("#quad section button", "aria-pressed"),
    "true",
  );
  await p.click("#lang");
  await p.click(".remix");
  assert.equal(await p.innerText("[data-vote='1']"), "Like");
  await snap("remix");
  console.log("1.1-B feedback separate from favorites PASS");
});
