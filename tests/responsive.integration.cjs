// Start the app with a disposable demo account, then run this against localhost.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined, args: ["--no-sandbox"] });
  try {
    const base = process.env.TEST_BASE_URL || "http://localhost:3002";
    for (const width of [320, 390, 768, 820, 1024, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      for (const view of ["dashboard", "monitor", "field-map", "health", "history", "settings"]) {
        await page.goto(`${base}/?view=${view}`);
        await page.locator(".main .stack").first().waitFor();
        const layout = await page.evaluate(() => ({
          overflow: document.documentElement.scrollWidth - innerWidth,
          clippedNavigation: [...document.querySelectorAll(".nav-item")].some(item => item.scrollWidth > item.clientWidth),
          navPosition: getComputedStyle(document.querySelector(".sidebar")).position,
        }));
        assert.ok(layout.overflow <= 1, `${view} overflows at ${width}px`);
        assert.equal(layout.clippedNavigation, false, `${view} clips navigation at ${width}px`);
        if (width <= 900) assert.equal(layout.navPosition, "fixed", `bottom navigation missing at ${width}px`);
      }
      await page.close();
      console.log(`${width}px: all main screens fit`);
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
