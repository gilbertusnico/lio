/**
 * Tes PWA/offline: buka game sekali dengan internet (service worker menyimpan semua file), lalu internet
 * diputus, halaman dibuka ulang, dan game harus tetap jalan: cover, menu, Pilih Angka, papan tebalkan,
 * gambar buah, dan font termuat dari simpanan.
 *
 * Pakai:  npm run build && npx serve out -l 4173
 *         npm run e2e:offline
 */
import { chromium } from "playwright";

const URL = process.env.URL || "http://localhost:4173";

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await page.addInitScript(() => localStorage.setItem("lio-nama-ditanya", "1")); // layar isi nama dites di e2e-nama
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));

  await page.goto(URL);
  // Tunggu service worker aktif dan selesai menyimpan semua file
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    for (let i = 0; i < 100 && !navigator.serviceWorker.controller; i++) await new Promise((r) => setTimeout(r, 100));
  });
  const n = await page.evaluate(async () => {
    const keys = (await caches.keys()).filter((k) => k.startsWith("lio-"));
    return keys.length ? (await (await caches.open(keys[0])).keys()).length : 0;
  });
  if (n < 50) throw new Error(`file tersimpan cuma ${n}`);

  await ctx.setOffline(true);
  await page.reload();
  await page.locator("#btnStart").click({ force: true, timeout: 8000 });
  await page.locator(".lesson-card.numbers").click({ force: true });
  await page.locator(".numtile").nth(4).click({ force: true });
  await page.locator("#introGo").click({ force: true });
  await page.locator("#board").waitFor();
  await page.waitForTimeout(800);
  const broken = await page.evaluate(() =>
    [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && i.getAttribute("src")).map((i) => i.getAttribute("src")),
  );
  if (broken.length) throw new Error("gambar gagal dimuat saat offline: " + broken.join(", "));
  const fonts = await page.evaluate(async () => { await document.fonts.ready; return [...document.fonts].filter((f) => f.status === "loaded").length; });
  if (!fonts) throw new Error("font tidak termuat saat offline");
  // Halaman lain di domain yang sama (mis. dibuka dari ikon layar utama dengan alamat berbeda) tetap jalan
  await page.goto(URL + "/?dari=ikon");
  await page.locator("#btnStart").waitFor({ timeout: 8000 });
  await browser.close();
  if (errors.length) throw new Error("error JS:\n" + errors.join("\n"));
  console.log(`LULUS offline: ${n} file tersimpan, ${fonts} font termuat`);
}
main().catch((e) => { console.error(e); process.exit(1); });
