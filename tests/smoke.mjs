import assert from "node:assert/strict";
import test from "node:test";
import { chromium } from "@playwright/test";

const baseUrl = (process.env.TEST_BASE_URL || "http://127.0.0.1:3000").replace(/\/$/, "");

test("login page renders", async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined });
  try {
    const page = await browser.newPage();
    const response = await page.goto(`${baseUrl}/login`, { waitUntil: "domcontentloaded", timeout: 60000 });
    assert.ok(response?.ok(), `login page returned ${response?.status()}`);
    assert.ok((await page.title()).length > 0, "page should have a document title");
    assert.match(await page.locator("body").innerText(), /look.?updrone|log in|sign in/i);
  } finally { await browser.close(); }
});

test("health endpoint reports all monitoring components", async () => {
  const response = await fetch(`${baseUrl}/api/health`, { signal: AbortSignal.timeout(15000) });
  assert.ok(response.status === 200 || response.status === 503, `unexpected status ${response.status}`);
  const result = await response.json();
  assert.ok(result.components, "component status should be present");
  for (const name of ["database", "model", "camera", "drone"]) assert.ok(name in result.components, `${name} status missing`);
});
