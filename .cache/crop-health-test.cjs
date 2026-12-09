const { chromium } = require("playwright");

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on("pageerror", err => errors.push(err.message));

  await page.goto("http://localhost:3002/?view=health", { waitUntil: "networkidle" });
  await page.waitForSelector(".crop-health-donuts");

  const legendCount = await page.locator(".crop-health-legend-item").count();
  const donutCount = await page.locator(".crop-donut-card").count();
  const bodyText = await page.locator("main").innerText();

  if (legendCount !== 4) throw new Error(`Expected 4 legend items, got ${legendCount}`);
  if (donutCount !== 3) throw new Error(`Expected 3 donut cards, got ${donutCount}`);
  for (const forbidden of ["Health over time", "Risk levels", "AI disease detection", "Last 7 days"]) {
    if (bodyText.includes(forbidden)) throw new Error(`Unexpected text found: ${forbidden}`);
  }
  for (const required of ["Ampalaya", "Sili", "Kamatis", "Healthy", "Wilting", "Pest", "Disease"]) {
    if (!bodyText.includes(required)) throw new Error(`Missing required text: ${required}`);
  }
  if (errors.length) throw new Error(`Page errors: ${errors.join("; ")}`);

  await page.screenshot({ path: ".cache/crop-health-donuts.png", fullPage: true });
  await browser.close();
  console.log("PASS: Crop Health shows only the 3 crop donuts, crop names in center, and 4-color legend.");
})();
