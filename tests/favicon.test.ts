import assert from "node:assert/strict";
import test from "node:test";
import { GET } from "../src/app/favicon.ico/route";

test("favicon is a valid ICO with a 48x48 PNG image", async () => {
  const response = await GET();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "image/x-icon");

  const icon = Buffer.from(await response.arrayBuffer());
  assert.ok(icon.length > 22);
  assert.equal(icon.readUInt16LE(0), 0); // Reserved
  assert.equal(icon.readUInt16LE(2), 1); // ICO
  assert.equal(icon.readUInt16LE(4), 1); // Image count
  assert.equal(icon.readUInt8(6), 48);
  assert.equal(icon.readUInt8(7), 48);
  assert.equal(icon.readUInt32LE(14), icon.length - 22);
  assert.equal(icon.readUInt32LE(18), 22);
  assert.equal(icon.subarray(22, 30).toString("hex"), "89504e470d0a1a0a"); // PNG signature
});
