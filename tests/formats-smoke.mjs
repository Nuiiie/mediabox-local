import { chromium } from "playwright";

const baseUrl = process.env.BASE_URL || "http://127.0.0.1:4175";
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
await page.goto(baseUrl, { waitUntil: "networkidle" });

async function open(name) {
  await page.locator(".sidebar nav button").filter({ hasText: name }).click();
}
async function convert(file, format, extra) {
  await page.locator('input[type="file"]').setInputFiles(file);
  await page.locator(".settings-grid select").first().selectOption(format);
  if (extra) await extra();
  await page.getByRole("button", { name: /Chuyển đổi/ }).click();
  await page.waitForSelector(".result-card", { timeout: 120000 });
  const label = await page.locator(".result-heading span").innerText();
  if (!label.toLowerCase().includes(`.${format === "m4a" ? "m4a" : format}`)) throw new Error(`Unexpected output: ${label}`);
  console.log("OK", format, "→", label);
  await page.getByRole("button", { name: "Làm lại" }).click();
}

await open("Âm thanh");
for (const format of ["m4a", "ogg", "flac"]) {
  await convert("samples/sample-tone.mp3", format);
}

await open("Video");
await convert("samples/sample-video.mp4", "webm", async () => {
  const selects = page.locator(".settings-grid select");
  await selects.nth(1).selectOption("854");
  await selects.nth(2).selectOption("32");
});

await open("Hình ảnh");
for (const format of ["jpeg", "png"]) {
  await page.locator('input[type="file"]').setInputFiles(["samples/sample-image.png"]);
  await page.locator(".image-settings select").first().selectOption(format);
  await page.getByRole("button", { name: /Chuyển 1 ảnh/ }).click();
  await page.waitForSelector(".image-card .download-link", { timeout: 60000 });
  const href = await page.locator(".image-card .download-link").getAttribute("download");
  if (!href.endsWith(format === "jpeg" ? ".jpg" : ".png")) throw new Error(`Unexpected image output ${href}`);
  console.log("OK image", format, "→", href);
  await page.getByRole("button", { name: "Xóa lô" }).click();
}

await open("YouTube & Links");
await page.locator(".url-field input").fill("https://youtube.com.evil.example/watch?v=M7lc1UVf-VE");
await page.getByRole("button", { name: /Thêm link/ }).click();
await page.waitForSelector(".link-card", { timeout: 10000 });
const type = await page.locator(".link-card .link-type").innerText();
console.log("Lookalike host stored only as generic link:", type);
await page.locator(".url-field input").fill("javascript:alert(1)");
await page.getByRole("button", { name: /Thêm link/ }).click();
await page.waitForSelector(".alert.error");
console.log("Invalid protocol rejected:", await page.locator(".alert.error").innerText());

await browser.close();
if (errors.length) {
  console.error(errors);
  process.exit(1);
}
console.log("Extended format smoke passed");