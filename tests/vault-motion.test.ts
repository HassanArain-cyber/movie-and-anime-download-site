import assert from "node:assert/strict";
import test from "node:test";
import { shouldRunVaultMotion, vaultMotionDelay } from "../src/lib/vault-motion";

test("public motion runs only with observer support and motion preference", () => {
  assert.equal(shouldRunVaultMotion("/", false, true), true);
  assert.equal(shouldRunVaultMotion("/anime", false, true), true);
  assert.equal(shouldRunVaultMotion("/discover/123", false, true), true);
  assert.equal(shouldRunVaultMotion("/admin", false, true), false);
  assert.equal(shouldRunVaultMotion("/admin/settings", false, true), false);
  assert.equal(shouldRunVaultMotion("/anime", true, true), false);
  assert.equal(shouldRunVaultMotion("/anime", false, false), false);
  assert.equal(shouldRunVaultMotion(null, false, true), false);
});

test("stagger is bounded for 120+ titles, never delaying page content", () => {
  assert.deepEqual(Array.from({ length: 8 }, (_, n) => vaultMotionDelay(n)), [0, 55, 110, 165, 220, 275, 0, 55]);
  assert.equal(vaultMotionDelay(119), 275);
  assert.equal(vaultMotionDelay(-1), 0);
  assert.equal(vaultMotionDelay(Number.NaN), 0);
});
