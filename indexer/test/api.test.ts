import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { gunzipSync } from "node:zlib";
import { acceptsGzip, encodeBody } from "../src/api.ts";

describe("response compression", () => {
  it("reads Accept-Encoding, including q=0 refusals", () => {
    assert.equal(acceptsGzip("gzip, deflate, br"), true);
    assert.equal(acceptsGzip("br;q=1.0, gzip;q=0.8"), true);
    assert.equal(acceptsGzip("*"), true);
    assert.equal(acceptsGzip("gzip;q=0"), false);
    assert.equal(acceptsGzip("identity"), false);
    assert.equal(acceptsGzip(undefined), false);
  });

  it("gzips large bodies for clients that accept it and round-trips them", () => {
    const json = JSON.stringify(Array.from({ length: 200 }, (_, id) => ({ id, status: "executed", owner: "0xabc" })));
    const out = encodeBody(json, "gzip");
    assert.equal(out.gzip, true);
    assert.ok(out.body.length < json.length / 3);
    assert.equal(gunzipSync(out.body).toString("utf8"), json);
  });

  it("leaves small bodies and non-gzip clients alone", () => {
    assert.deepEqual(encodeBody('{"ok":true}', "gzip"), { body: Buffer.from('{"ok":true}'), gzip: false });
    const big = "x".repeat(5_000);
    assert.equal(encodeBody(big, "identity").gzip, false);
  });
});
