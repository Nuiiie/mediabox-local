import { chromium } from "playwright";
import fs from "node:fs/promises";

const baseUrl = process.env.BASE_URL || "http://127.0.0.1:4174";
const audioUrl = "https://raw.githubusercontent.com/Nuiiie/mediabox-local/main/samples/sample-tone.mp3";
const videoUrl = "https://raw.githubusercontent.com/Nuiiie/mediabox-local/main/samples/sample-video.mp4";
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ acceptDownloads: true, viewport: { width: 1280, height: 900 } });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
await fs.mkdir("test-results", { recursive: true });
await page.goto(baseUrl, { waitUntil: "networkidle" });
await page.locator(".sidebar nav button").filter({ hasText: "YouTube & Links" }).click();

async function addLink(url, title) {
  await page.locator(".url-field input").fill(url);
  await page.locator(".title-input").fill(title);
  await page.getByRole("button", { name: /Thêm link/ }).click();
  await page.waitForFunction((expected) => [...document.querySelectorAll(".link-card-body strong")].some((node) => node.textContent === expected), title);
}

await addLink(audioUrl, "Direct audio test");
let card = page.locator(".link-card").filter({ hasText: "Direct audio test" });
const audioDownload = page.waitForEvent("download", { timeout: 60000 });
await card.getByRole("button", { name: /Tải audio/ }).click();
const audio = await audioDownload;
await audio.saveAs("test-results/direct-sample-tone.mp3");
console.log("Direct audio downloaded:", audio.suggestedFilename());

await addLink(videoUrl, "Direct video test");
card = page.locator(".link-card").filter({ hasText: "Direct video test" });
const videoFileDownload = page.waitForEvent("download", { timeout: 60000 });
await card.getByRole("button", { name: /Tải video/ }).click();
const videoFile = await videoFileDownload;
await videoFile.saveAs("test-results/direct-sample-video.mp4");
console.log("Direct video downloaded:", videoFile.suggestedFilename());

const videoDownload = page.waitForEvent("download", { timeout: 240000 });
await card.getByRole("button", { name: /Tách MP3/ }).click();
const video = await videoDownload;
await video.saveAs("test-results/direct-sample-video.mp3");
console.log("Direct video → MP3 downloaded:", video.suggestedFilename());

await page.screenshot({ path: "docs/screenshots/08-direct-downloads.png", fullPage: true });
await context.close();
await browser.close();
if (errors.length) {
  console.error(errors);
  process.exit(1);
}
console.log("Direct link download smoke passed");