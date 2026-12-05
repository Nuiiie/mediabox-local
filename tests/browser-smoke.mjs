import { chromium } from "playwright";
import fs from "node:fs/promises";

const baseUrl = process.env.BASE_URL || "http://127.0.0.1:4174";
const browser = await chromium.launch({ headless: true });
const errors = [];
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
const page = await context.newPage();
page.on("pageerror", (error) => errors.push(error.message));
await fs.mkdir("docs/screenshots", { recursive: true });
await fs.mkdir("test-results", { recursive: true });
await page.goto(baseUrl, { waitUntil: "networkidle" });
await page.screenshot({ path: "docs/screenshots/01-home.png", fullPage: true });

async function goTo(name) {
  await page.locator(".sidebar nav button").filter({ hasText: name }).click();
}

async function convertCurrent(inputPath, outputPath, expectedText, setup) {
  await page.locator('input[type="file"]').setInputFiles(inputPath);
  await page.waitForSelector(".selected-file");
  if (setup) await setup();
  await page.getByRole("button", { name: /Chuyển đổi/ }).click();
  await page.waitForSelector(".result-card", { timeout: 240000 });
  await page.waitForFunction(() => document.querySelector(".result-card audio, .result-card video"), null, { timeout: 30000 });
  console.log(expectedText, await page.locator(".result-heading span").innerText());
  const downloadPromise = page.waitForEvent("download");
  await page.locator(".result-card a.button").click();
  const download = await downloadPromise;
  await download.saveAs(outputPath);
}

await goTo("Âm thanh");
await page.screenshot({ path: "docs/screenshots/02-audio.png" });
await convertCurrent("samples/sample-tone.mp3", "test-results/sample-tone.wav", "MP3 → WAV:", async () => {
  await page.locator(".settings-grid select").first().selectOption("wav");
});
await page.screenshot({ path: "docs/screenshots/03-audio-result.png" });

await page.getByRole("button", { name: "Làm lại" }).click();
await convertCurrent("samples/sample-video.mp4", "test-results/sample-extracted.mp3", "Video → MP3:", async () => {
  await page.locator(".settings-grid select").first().selectOption("mp3");
});

await goTo("Video");
await convertCurrent("samples/sample-video.mp4", "test-results/sample-video-converted.mp4", "Video → MP4:");
await page.screenshot({ path: "docs/screenshots/04-video-result.png" });

await goTo("Hình ảnh");
await page.locator('input[type="file"]').setInputFiles("samples/sample-image.png");
await page.locator(".image-settings select").nth(1).selectOption("512");
await page.getByRole("button", { name: /Chuyển 1 ảnh/ }).click();
await page.waitForSelector(".image-card .download-link", { timeout: 60000 });
console.log("Image:", await page.locator(".image-info").first().innerText());
const zipDownload = page.waitForEvent("download");
await page.getByRole("button", { name: /Tải tất cả/ }).click();
await (await zipDownload).saveAs("test-results/mediabox-images.zip");
await page.screenshot({ path: "docs/screenshots/05-image-result.png" });

await goTo("YouTube & Links");
await page.locator(".url-field input").fill("https://www.youtube.com/watch?v=M7lc1UVf-VE");
await page.getByRole("button", { name: /Thêm link/ }).click();
await page.waitForSelector(".link-card", { timeout: 30000 });
console.log("YouTube:", await page.locator(".link-card-body strong").first().innerText());
await page.getByRole("button", { name: /Phát/ }).first().click();
await page.waitForSelector("iframe[src*='youtube-nocookie.com']");
await page.screenshot({ path: "docs/screenshots/06-links.png" });

await page.setViewportSize({ width: 390, height: 844 });
await goTo("Tổng quan");
await page.screenshot({ path: "docs/screenshots/07-mobile.png", fullPage: true });

await context.close();
await browser.close();
if (errors.length) {
  console.error(errors);
  process.exit(1);
}
console.log("All browser conversion tests passed");