import assert from "node:assert/strict";
import test from "node:test";
import { episodeTag, orderLinks, parseEpisodePaste } from "../src/lib/episode-order";
import { safeExternalUrl } from "../src/lib/media-links";

test("episode numbers come from labels, never Telegram IDs or quality", () => {
  assert.deepEqual(episodeTag("Tokyo Revengers S4 - 011 [720p] [Dual].mkv"), { season: 4, episode: 11 });
  assert.deepEqual(episodeTag("Tokyo Revengers S2 - 06 [720p]"), { season: 2, episode: 6 });
  assert.equal(episodeTag("S01E03-720p.mp4")?.episode, 3);
  assert.equal(episodeTag("720p"), null);
  assert.equal(episodeTag("https://t.me/demo/345"), null);
  const rows = ["Ep 10", "Ep 1-5", "Ep 6", "Other"].map(label => ({ label }));
  assert.deepEqual(orderLinks(rows).map(r => r.label), ["Ep 1-5", "Ep 6", "Ep 10", "Other"]);
  assert.equal(rows[0].label, "Ep 10");
});

test("batch matches by number, rejects duplicates, missing labels, ranges and mixed seasons", () => {
  const links = parseEpisodePaste("S4 - 011 https://t.me/demo/2\nEp 2 https://t.me/demo/11", 4);
  assert.equal(links.get(11), "https://t.me/demo/2");
  assert.equal(links.get(2), "https://t.me/demo/11");
  for (const bad of ["S2 - 06 https://example.org", "Ep 2 https://a.org\n2 https://b.org",
    "https://t.me/demo/9", "Ep 1-5 https://a.org", "1 javascript:alert(1)"]) {
    assert.throws(() => parseEpisodePaste(bad, 4));
  }
  assert.equal(safeExternalUrl("https://user:password@example.org"), null);
  assert.equal(safeExternalUrl("https://a.org\nhttps://b.org"), null);
});
