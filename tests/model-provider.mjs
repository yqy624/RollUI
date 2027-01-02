import { endpoint, requester, completion } from "../src/model-provider.js";
import assert from "node:assert/strict";
for (const url of [
  "http://remote.invalid/api",
  "https://x:y@host.invalid/",
  "https://host.invalid/?key=a",
  "javascript:void(0)",
])
  assert.throws(() => endpoint(url));
const config = {
  url: "https://host.invalid/v1/chat/completions",
  model: "fixture",
  key: "token",
  json: true,
};
const payload = { data: { target: "all", text: "compact" } };
let calls = 0,
  resolve;
global.fetch = async (u, opts) => {
  calls++;
  assert.equal(opts.redirect, "error");
  assert.equal(opts.credentials, "omit");
  assert.equal(opts.headers.Authorization, "Bearer token");
  assert.equal(JSON.parse(opts.body).response_format.type, "json_object");
  return new Promise((r, reject) => {
    resolve = (value) =>
      r(Response.json({ choices: [{ message: { content: value } }] }));
    if (calls === 1)
      opts.signal.addEventListener("abort", () => reject(Error()));
  });
};
await assert.rejects(
  completion(config, { ...payload, image: "data:demo" }),
  /vision/,
);
assert.equal(calls, 0);
const client = requester(30);
await assert.rejects(client.run(config, payload), /timeout/);
const first = client.run(config, payload),
  late = resolve;
const second = client.run(config, payload);
resolve('{"density":"compact"}');
assert.equal((await second).density, "compact");
late('{"density":"airy"}');
assert.equal(await first, undefined);
const invalid = client.run(config, payload);
resolve("broken");
await assert.rejects(invalid);
const job = client.run(config, payload);
client.cancel();
resolve("{}");
assert.equal(await job, undefined);
assert.equal(calls, 5);
console.log(
  "2.0 beta.2 endpoint, vision gate, timeout, invalid data, cancellation and stale response PASS",
);
