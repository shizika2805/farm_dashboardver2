// Run against an already-started, authenticated test/demo server on localhost.
// Only use a disposable browser profile: this test simulates losing network access.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined, args: ["--no-sandbox"] });
  try {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(process.env.TEST_BASE_URL || "http://localhost:3002/");
    await page.getByText("Monitoring Summary", { exact: true }).waitFor();
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller) await new Promise(resolve => navigator.serviceWorker.addEventListener("controllerchange", resolve, { once: true }));
    });
    // Wait until the initial shell and its scripts have been cached.
    await page.waitForFunction(async () => (await caches.match("/")) && (await caches.keys()).some(k => k.startsWith("lookupdrone-shell-")));
    await context.setOffline(true);
    await page.reload();
    await page.getByText("You’re offline.").waitFor();
    await page.getByText("Monitoring Summary", { exact: true }).waitFor();
    await page.getByLabel("Monitoring Period").selectOption("30");
    await page.getByText(/Showing cached results/).waitFor();
    await page.getByRole("button", { name: "Monitoring History" }).first().click();
    await page.getByRole("heading", { name: "Monitoring History" }).waitFor();
    assert.equal(await page.getByRole("heading", { name: "Farm Monitoring Report" }).count(), 1);
    await context.setOffline(false);
    await page.getByText("You’re offline.").waitFor({ state: "hidden" });
    console.log("Offline reload, cached summary, history and reconnect passed.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
