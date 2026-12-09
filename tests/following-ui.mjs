// Database-free browser check: serve built static HTML/assets and in-memory API
// fixtures only. Never import the application server, pg, or a migration runner.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { chromium as playwright } from "playwright-core";
import chromium, { inflate, setupLambdaEnvironment } from "@sparticuz/chromium";
import { compactLayoutFixture } from "./compact-layout-fixture.mjs";

const statuses = ["plan_to_watch", "watching", "continue", "on_hold", "watched"];
let following = statuses.map((watchStatus, i) => ({ id: i + 1, title: `Fixture ${i === 0 ? "movie" : i === 1 ? "series" : "anime"} ${i + 1}`, slug: `fixture-${i + 1}`, type: i === 0 ? "movie" : i === 1 ? "series" : "anime", posterUrl: null, externalSource: i === 2 ? "anilist" : null, externalId: i === 2 ? "777" : null, hasNew: i === 1, watchStatus }));
const notification = { id: 1, mediaId: 1, title: "Fixture movie 1", episodeNumber: 2, episodeTitle: "New episode", seasonNumber: 1, url: "/anime/fixture-1#episode-2", readAt: null, createdAt: "2026-11-05T00:00:00.000Z" };
const writes = [], unexpected = [];
const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  const json = (data) => { res.setHeader("Content-Type", "application/json"); res.setHeader("Cache-Control", "private, no-store"); res.end(JSON.stringify(data)); };
  try {
    if (url.pathname === "/api/push") return json({ configured: false });
    if (url.pathname === "/api/updates") return json({ following, notifications: [notification], unread: notification.readAt ? 0 : 1, hasMore: false });
    if (url.pathname === "/api/next-airings") return json({ airings: [{ anilistId: 777, episode: 13, airingAt: new Date(Date.now() + 48 * 3600000).toISOString(), totalEpisodes: 24 }, { anilistId: 888, episode: 5, airingAt: new Date(Date.now() + 24 * 3600000).toISOString(), totalEpisodes: 12 }] });
    if (url.pathname === "/api/site-settings") return json({ wallpaperUrl: null });
    if (url.pathname === "/api/media") return json({ media: [], total: 0 });
    if (url.pathname === "/api/follows") {
      let raw = ""; for await (const chunk of req) raw += chunk;
      const body = JSON.parse(raw); writes.push({ method: req.method, ...body });
      if (req.method === "PATCH") following = following.map((item) => item.id === body.mediaId ? { ...item, watchStatus: body.watchStatus } : item);
      if (req.method === "DELETE") following = following.filter((item) => item.id !== body.mediaId);
      return json({ following: req.method !== "DELETE", followerCount: following.length });
    }
    if (url.pathname === "/api/notifications") {
      if (req.method === "PATCH") notification.readAt = new Date().toISOString();
      return json({ notifications: [notification], hasMore: false });
    }
    if (url.pathname.startsWith("/api/")) { unexpected.push(url.pathname); res.statusCode = 404; return json({ error: "No fixture" }); }
    if (url.pathname === "/compact-layout") {
      const html = await readFile(".next/server/app/following.html", "utf8");
      const styles = html.match(/<link[^>]*rel="stylesheet"[^>]*>/g)?.join("") || "";
      assert.ok(styles, "built stylesheet is required for real layout measurements");
      res.setHeader("Content-Type", "text/html");
      return res.end(compactLayoutFixture(styles));
    }
    let file;
    if (["/", "/following", "/notifications"].includes(url.pathname)) file = `.next/server/app/${url.pathname === "/notifications" ? "notifications" : "following"}.html`;
    else if (url.pathname.startsWith("/_next/static/")) file = `.next/static/${url.pathname.slice("/_next/static/".length)}`;
    else if (["/sw.js", "/manifest.webmanifest", "/offline.html"].includes(url.pathname) || url.pathname.startsWith("/icons/")) file = `public${url.pathname}`;
    else { res.statusCode = 404; return res.end("No fixture page"); }
    const absolute = path.resolve(file);
    assert.ok(absolute.startsWith(`${process.cwd()}/.next/`) || absolute.startsWith(`${process.cwd()}/public/`));
    const extensions = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css", ".webmanifest": "application/manifest+json", ".png": "image/png" };
    res.setHeader("Content-Type", extensions[path.extname(file)] || "application/octet-stream");
    res.end(await readFile(absolute));
  } catch { res.statusCode = 500; res.end("Fixture server error"); }
});
let browser;
try {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  await inflate(path.resolve("node_modules/@sparticuz/chromium/bin/al2023.tar.br")); setupLambdaEnvironment("/tmp/al2023/lib");
  browser = await playwright.launch({ executablePath: await chromium.executablePath(), args: chromium.args, headless: true });
  const context = await browser.newContext({ viewport: { width: 360, height: 800 } });
  const errors = [], external = [];
  await context.route("**/*", (route) => {
    if (new URL(route.request().url()).origin !== base) { external.push(route.request().url()); return route.abort(); }
    return route.continue();
  });
  const page = await context.newPage(); page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    window.permissionRequests = 0;
    if (window.Notification) Object.defineProperty(Notification, "requestPermission", { value: async () => { window.permissionRequests++; return "denied"; } });
  });
  await page.goto(`${base}/following`, { waitUntil: "networkidle" });
  const filterGroup = page.getByRole("group", { name: "Filter by watch status" });
  const trigger = filterGroup.getByRole("button", { name: "Watch status filter" });
  const selectFilter = async (name, count) => {
    await trigger.click();
    await filterGroup.getByRole("button", { name: `${name} (${count})`, exact: true }).click();
    assert.equal(await trigger.getAttribute("aria-expanded"), "false", "menu closes on selection");
  };
  await trigger.waitFor();
  assert.equal(await page.locator("article").count(), 5);
  await page.getByText(/Next: Episode 13/).waitFor();
  assert.equal(await page.getByText(/Next: Episode 13/).count(), 1, "real followed AniList ID receives a next-episode countdown");
  const labels = ["Plan to Watch", "Watching", "Ongoing", "On-Hold", "Watched"];
  for (const label of labels) {
    await selectFilter(label, 1);
    assert.equal(await page.locator("article").count(), 1);
  }
  await selectFilter("All", 5);
  const first = page.locator("article").filter({ hasText: "Fixture movie 1" });
  assert.equal(await first.locator('a[href="/movie/fixture-1"]').count(), 2);
  assert.equal(await page.locator('article a[href="/series/fixture-2"]').count(), 2);
  assert.equal(await first.getByText("New episodes", { exact: true }).count(), 0);
  for (const status of statuses) {
    await first.getByLabel("Watch status", { exact: true }).selectOption(status);
    await page.waitForFunction((value) => document.querySelector('article select')?.value === value && !document.querySelector('article select')?.disabled, status);
    assert.equal(following.find((item) => item.id === 1).watchStatus, status);
  }
  await first.getByLabel("Watch status", { exact: true }).selectOption("watching");
  await trigger.click();
  await filterGroup.getByRole("button", { name: "Watching (2)", exact: true }).waitFor();
  await page.keyboard.press("Escape");
  assert.equal(await trigger.getAttribute("aria-expanded"), "false", "Escape closes dropdown");
  await page.reload({ waitUntil: "networkidle" });
  assert.equal(await page.locator("article").filter({ hasText: "Fixture movie 1" }).getByLabel("Watch status", { exact: true }).inputValue(), "watching");
  await selectFilter("Plan to Watch", 0);
  await page.getByText("No titles with this status yet.").waitFor();
  await selectFilter("All", 5);
  await page.locator("article").filter({ hasText: "Fixture movie 1" }).getByRole("button", { name: "Unfollow", exact: true }).click();
  await trigger.click();
  await filterGroup.getByRole("button", { name: "All (4)", exact: true }).waitFor();
  await page.keyboard.press("Escape");
  assert.equal(following.length, 4);
  await page.getByLabel("Notifications, 1 unread", { exact: true }).click();
  const gear = page.getByRole("button", { name: "Notification settings" });
  assert.equal(await gear.getAttribute("aria-expanded"), "false");
  await gear.click();
  await page.getByText("Browser episode alerts", {exact:true}).waitFor();
  await gear.click();
  await page.getByRole("button", { name: "Mark all read", exact: true }).click();
  await page.getByLabel("Notifications", { exact: true }).waitFor();
  assert.ok(notification.readAt);
  for (const width of [320, 360, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of ["/following", "/notifications", "/compact-layout"]) {
      const response = await page.goto(`${base}${route}`, { waitUntil: "networkidle" });
      assert.equal(response.status(), 200, `${route} must render successfully`);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${route} overflow at ${width}`);
      if (route === "/compact-layout") {
        assert.equal(await page.locator('[data-testid="comment-node"]').count(), 12, "nested replies remain visible");
        assert.equal(await page.getByRole("button", { name: "Add a comment" }).count(), 1, "compact comment entry point is visible");
        assert.equal(await page.locator('textarea[rows="2"]').count(), 0, "collapsed composer does not mount an unused textarea");
        assert.equal(await page.locator('a[download][href="/api/download?id=2"]').count(), 1, "private R2 download route stays opaque");
        assert.equal(await page.locator('a[target="_blank"][rel="noopener noreferrer"]').count(), 1, "external download behavior preserved");
        for (const link of await page.locator(".vault-download-panel a").all()) {
          assert.equal(await link.evaluate((el) => {
            const box = el.getBoundingClientRect(), panel = el.closest(".vault-download-panel").getBoundingClientRect();
            return box.left >= panel.left - 1 && box.right <= panel.right + 1;
          }), true, `download and quality shortcuts stay inside the download panel at ${width}`);
        }
        const commentEntry = await page.getByRole("button", { name: "Add a comment" }).boundingBox();
        assert.ok(commentEntry && commentEntry.height >= 44 && commentEntry.height <= 64, "collapsed comment composer remains an accessible mobile control");
      }
      if (route === "/following") {
        const toggle = page.getByRole("group", { name: "Filter by watch status" }).getByRole("button", { name: "Watch status filter" });
        const triggerBox = await toggle.boundingBox();
        assert.ok(triggerBox.height >= 44 && triggerBox.height <= 70, "styled status selector retains a usable touch target");
        await toggle.click();
        const options = page.locator("#vault-watch-status-options").getByRole("button");
        assert.equal(await options.count(), 6, "all five statuses and All stay inside dropdown");
        for (const option of await options.all()) {
          const box = await option.boundingBox();
          assert.ok(box.height >= 44, "dropdown items meet mobile tap targets");
        }
        await page.keyboard.press("Escape");
        const poster = await page.locator('article > a').first().boundingBox();
        assert.ok(poster.width <= 64 && Math.abs(poster.height / poster.width - 1.5) < 0.03, "small poster preserves 2:3 ratio");
        const bell = await page.getByLabel("Notifications", { exact: true }).boundingBox();
        assert.equal(bell.width, 36); assert.equal(bell.height, 36);
        const scroll = await page.getByTestId("page-scroll-toggle").boundingBox();
        assert.equal(scroll.width, 44); assert.equal(scroll.height, 44, "floating scroll retains its existing minimum tap target");
      }
    }
  }
  // Calendar-only follows are stored on this device and shown in the same Following page.
  await page.goto(`${base}/following`, { waitUntil: "networkidle" });
  await page.evaluate(() => {
    localStorage.setItem("vault-calendar-follows-v1", JSON.stringify([{
      source: "anilist", externalId: 888, title: "New calendar anime",
      posterUrl: null, addedAt: Date.now(),
    }]));
    window.dispatchEvent(new Event("vault-calendar-follows-changed"));
  });
  const calendarFollows = page.getByRole("region", { name: "Calendar follows" });
  await calendarFollows.getByText("New calendar anime").first().waitFor();
  await calendarFollows.getByText(/Next: Episode 5/).waitFor();
  await page.reload({ waitUntil: "networkidle" });
  assert.equal(await page.getByRole("region", { name: "Calendar follows" }).getByText("New calendar anime").count(), 1, "calendar follow survives browser reload");
  // Export includes Vault follows and calendar-only titles, never session secrets.
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export backup" }).click();
  const savedFile = await downloadPromise;
  assert.match(savedFile.suggestedFilename(), /^vault-library-\d{4}-\d{2}-\d{2}\.json$/);
  const savedData = JSON.parse(await readFile(await savedFile.path(), "utf8"));
  assert.equal(savedData.format, "vault-library-backup");
  assert.equal(savedData.vaultFollows.length, 4);
  assert.equal(savedData.calendarFollows.length, 1);
  assert.ok(!JSON.stringify(savedData).includes("vault_subscriber"));
  // A local-only import merges without calling a server or erasing existing saves.
  const localBackup = { ...savedData, vaultFollows: [], calendarFollows: [{
    source: "anilist", externalId: 999, title: "Restored anime", posterUrl: null, addedAt: 1234,
  }], watchedEpisodes: { "2": [12] }, continueWatching: [] };
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByLabel("Choose a Vault library backup").setInputFiles({
    name: "vault-backup.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(localBackup)),
  });
  await page.getByText(/Backup merged/).waitFor();
  await page.getByRole("region", { name: "Calendar follows" }).getByText("Restored anime").waitFor();
  assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem("vault-watched-episodes-v1"))["2"]), [12]);
  await page.getByRole("button", { name: "Unfollow New calendar anime" }).click();
  await page.getByRole("button", { name: "Unfollow Restored anime" }).click();
  await page.getByRole("region", { name: "Calendar follows" }).waitFor({ state: "detached" });
  assert.equal(await page.evaluate(() => window.permissionRequests), 0);
  assert.deepEqual(writes.map((write) => write.method), [...statuses.map(() => "PATCH"), "PATCH", "DELETE"]);
  assert.deepEqual(unexpected, []); assert.deepEqual(external, []); assert.deepEqual(errors, []);
  // Real service-worker lifecycle/static caching/offline, on fixture pages only.
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  const manifest = await (await context.request.get(`${base}/manifest.webmanifest`)).json();
  assert.equal(manifest.display, "standalone");
  for (const icon of manifest.icons) assert.equal((await context.request.get(`${base}${icon.src}`)).status(), 200);
  const cached = await page.evaluate(async () => {
    const keys = await caches.keys();
    return (await Promise.all(keys.map(async (name) => (await (await caches.open(name)).keys()).map((req) => new URL(req.url).pathname)))).flat();
  });
  assert.ok(cached.includes("/offline.html"));
  assert.ok(cached.some((key) => key.startsWith("/_next/static/")));
  assert.ok(cached.every((key) => !key.startsWith("/api/") && !key.startsWith("/admin")));
  await context.setOffline(true);
  await page.goto(`${base}/following`, { waitUntil: "domcontentloaded" });
  assert.match(await page.locator("body").innerText(), /offline/i);
  console.log("Database-free browser PASS: mixed movie/anime/series library, all five movie statuses/reload, filters/unfollow/bell, compact tap targets/poster ratio, long download labels/private R2 hrefs, compact comments/12 reply levels, no overflow at 320/360/390/768/1280px; SW/cache/offline unchanged. Live API/database integration is NOT tested.");
} finally {
  await browser?.close();
  await new Promise((resolve) => server.close(resolve));
}
