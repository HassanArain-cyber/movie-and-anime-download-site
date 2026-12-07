import test from "node:test";
import assert from "node:assert/strict";
import { createSnowParticles, readSnowPreference, SNOW_MODE_STORAGE_KEY } from "../src/lib/snow-mode";

test("snow starts on for a new visitor and respects saved preferences", () => {
  assert.equal(SNOW_MODE_STORAGE_KEY, "vault:snow-mode:v1");
  assert.equal(readSnowPreference(null), true);
  assert.equal(readSnowPreference("off"), false);
  assert.equal(readSnowPreference("unexpected"), false);
  assert.equal(readSnowPreference("on"), true);
});

test("snow particles are bounded and deterministic, never random on render", () => {
  const particles = createSnowParticles(56);
  assert.deepEqual(particles, createSnowParticles(56));
  assert.equal(particles.length, 56);
  assert.equal(createSnowParticles(-4).length, 0);
  assert.equal(createSnowParticles(500).length, 80);
  assert.equal(createSnowParticles(NaN).length, 0);
  assert.ok(particles.some((particle) => particle.crystal));
  assert.ok(particles.some((particle) => !particle.crystal));
  for (const particle of particles) {
    assert.ok(particle.x >= 0 && particle.x < 100);
    assert.ok(particle.size >= 2 && particle.size < 17);
    assert.ok(particle.duration >= 15.6 && particle.duration < 33.6);
    assert.ok(particle.delay <= 0 && particle.delay > -33.6);
    assert.ok(particle.drift >= -65 && particle.drift < 65);
    assert.ok(particle.opacity > 0 && particle.opacity <= 1);
  }
});
