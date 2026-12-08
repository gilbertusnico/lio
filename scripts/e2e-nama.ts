/**
 * Tes ujung-ke-ujung fitur nama: isi nama pertama kali → sapaan Lio → Tulis namaku (huruf pertama kapital,
 * sisanya kecil) → stiker kartu nama → Hutan Lio → menu orang tua (ganti nama, hapus progres).
 *
 * Pakai:  npm run build && npx serve out -l 4173
 *         npm run e2e:nama -- Nico        (nama yang ditulis; bawaan: Nico)
 * Variabel: URL, VIEW=390x844, SHOTS=folder tangkapan layar.
 */
import { chromium, type Page } from "playwright";
import { GLYPHS, type Glyph } from "@/data/glyphs";
import { PADR, solo, type Pose } from "@/lib/traceLayout";

const URL = process.env.URL || "http://localhost:4173";
const [VW, VH] = (process.env.VIEW || "390x844").split("x").map(Number);
const SHOTS = process.env.SHOTS;
const NAME = process.argv[2] || "Nico";
const ID: Pose = { s: 1, ox: 0, oy: 0 };

async function traceGlyph(page: Page, g: Glyph, pose: Pose) {
  const r = (await page.locator("#board").boundingBox())!;
  const at = (p: number[]) => [
    r.x + r.width * (PADR + ((pose.ox + pose.s * p[0]) / 100) * (1 - 2 * PADR)),
    r.y + r.height * (PADR + ((pose.oy + pose.s * p[1]) / 100) * (1 - 2 * PADR)),
  ];
  for (const st of g.strokes) {
    const [x0, y0] = at(st[0]);
    await page.mouse.move(x0, y0);
    await page.mouse.down();
    for (let k = 2; k < st.length; k += 2) {
      const [x, y] = at(st[k]);
      await page.mouse.move(x, y);
    }
    const [x1, y1] = at(st[st.length - 1]);
    await page.mouse.move(x1, y1);
    await page.mouse.up();
    await page.waitForTimeout(120);
  }
}

const ok = (c: boolean, msg: string) => { if (!c) throw new Error(msg); };

(async () => {
  const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
  const page = await browser.newPage({ viewport: { width: VW, height: VH }, hasTouch: false });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  const shot = async (n: string) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/nama-${VW}x${VH}-${n}.png` }); };
  const bubble = () => page.locator("#bubble").innerText();

  await page.goto(URL);
  await page.locator("#btnStart").click({ force: true });
  // Pertama kali: layar isi nama untuk orang tua
  await page.locator("#nameAsk").waitFor();
  ok(await page.locator("#nameSave").isDisabled(), "Simpan harus mati saat nama kosong");
  await page.locator("#nameInput").fill(`${NAME.toLowerCase()} 12!`);
  ok((await page.locator("#nameInput").inputValue()) === NAME.toLowerCase(), "input harus menyaring selain huruf");
  await page.waitForTimeout(300);
  await shot("1-isi-nama");
  await page.locator("#nameSave").click();
  await page.locator("#nameAsk").waitFor({ state: "detached" });
  ok((await page.locator("#menuHello").innerText()).startsWith(`Halo, ${NAME}!`), "sapaan menu tanpa nama");
  ok((await page.evaluate(() => localStorage.getItem("lio-nama"))) === NAME, "nama tidak tersimpan");
  await page.waitForTimeout(500);
  await shot("2-menu");

  // Kunjungan berikutnya: layar isi nama TIDAK muncul lagi
  await page.reload();
  await page.locator("#btnStart").click({ force: true });
  await page.locator("#menu").waitFor();
  await page.waitForTimeout(400);
  ok(!(await page.locator("#nameAsk").count()), "layar isi nama muncul lagi");

  // Tulis namaku
  await page.locator("#cardName").click();
  await page.locator("#namaku #board").waitFor();
  await page.waitForTimeout(700);
  await shot("3-huruf-pertama");
  for (let k = 0; k < NAME.length; k++) {
    const G = GLYPHS[NAME[k].toUpperCase()];
    const g = k === 0 ? G.upper : G.lower;
    const want = k === 0 ? `huruf ${g.ch}` : `${g.ch} kecil`;
    ok((await bubble()).includes(want), `huruf ke-${k + 1}: instruksi "${await bubble()}" tidak menyebut ${want}`);
    await traceGlyph(page, g, k === 0 ? ID : solo(g));
    await page.waitForFunction((n) => document.querySelectorAll("#nameRow .nr-ch.done").length === n, k + 1, { timeout: 5000 });
    if (k === 1) await shot("4-huruf-kedua-selesai");
    if (k < NAME.length - 1) {
      await page.waitForTimeout(1100);
      await page.locator("#namaku #board").waitFor();
    }
  }
  const row = await page.locator("#nameRow").innerText();
  ok(row.replace(/\s/g, "") === NAME, `baris nama "${row}"`);
  await page.locator("#nameWin").waitFor({ timeout: 6000 });
  await page.waitForTimeout(1200);
  await shot("5-menang");
  ok((await page.locator("#nameWin #winText").innerText()).startsWith(`Hebat, ${NAME}!`), "teks menang tanpa nama");
  ok((await page.locator("#nameWin .name-card b").innerText()) === NAME, "kartu nama salah");
  ok(await page.locator("#nameWin", { hasText: "Stiker baru!" }).count() > 0, "tidak ada label stiker baru");
  await page.locator("#nameNext").click();
  await page.locator("#menu").waitFor();
  ok(await page.locator("#cardName .lc-stars").count() === 1, "kartu Namaku tidak berbintang");

  // Hutan Lio, dengan beberapa hewan dan buah
  await page.evaluate(() => {
    localStorage.setItem("lio-progress-v1", JSON.stringify({ done: { A: true, E: true, G: true, I: true, K: true, L: true, Z: true, B: true, H: true }, last3: {} }));
    localStorage.setItem("lio-progress-angka-v1", JSON.stringify({ done: { 1: true, 2: true, 3: true, 5: true, 8: true }, last3: {} }));
  });
  await page.reload();
  await page.locator("#btnStart").click({ force: true });
  await page.locator("#btnForest").click();
  await page.locator("#hutan").waitFor();
  ok((await page.locator("#hutanSay").innerText()).startsWith(`Halo, ${NAME}!`), "sapaan hutan tanpa nama");
  ok(await page.locator("#hutan .hu-walker").count() === 5, "jumlah hewan jalan (A G Z B H) salah");
  ok(await page.locator("#hutan .hu-flyer").count() === 2, "jumlah hewan terbang (E K) salah");
  ok(await page.locator("#hutan .hu-fish").count() === 1, "ikan tidak di kolam");
  ok(await page.locator("#hutan .hu-fruit").count() === 5, "jumlah buah salah");
  ok(await page.locator("#hutan .hu-lio .name-card").count() === 1, "Lio tanpa kartu nama");
  await page.locator('#hutan .hu-walker[data-ch="G"] .hu-tap').dispatchEvent("pointerdown");
  ok((await page.locator("#hutanSay").innerText()) === "G untuk Gajah!", "mengetuk gajah tidak menyebut namanya");
  await page.locator('#hutan .hu-fruit[data-n="3"]').dispatchEvent("pointerdown");
  ok((await page.locator("#hutanSay").innerText()) === "Tiga pisang!", `mengetuk pisang: ${await page.locator("#hutanSay").innerText()}`);
  await page.waitForTimeout(600);
  await shot("6-hutan");
  await page.goBack(); // tombol back HP menutup hutan
  await page.locator("#hutan").waitFor({ state: "detached" });
  // Dari album juga bisa ke hutan
  await page.locator(".lesson-card.letters").click();
  await page.locator("#btnAlbum, .album-chip").first().click();
  await page.locator("#albumForest").click();
  await page.locator("#hutan").waitFor();
  await page.locator("#hutanBack").click();
  await page.locator("#hutan").waitFor({ state: "detached" });
  await page.locator("#btnHome").click();
  await page.locator("#btnHome").click();

  // Menu orang tua: tekan lama "Lio" → ganti nama
  const holdLio = async () => {
    await page.locator("#start .t2").waitFor();
    await page.waitForTimeout(900);
    const t2 = (await page.locator("#start .t2").boundingBox())!;
    await page.mouse.move(t2.x + t2.width / 2, t2.y + t2.height / 2);
    await page.mouse.down();
    await page.locator("#parentMenu").waitFor({ timeout: 4500 });
    await page.mouse.up();
  };
  await holdLio();
  await page.waitForTimeout(300);
  await shot("7-menu-orang-tua");
  await page.locator("#pmName").click();
  await page.locator("#nameInput").fill("ana");
  await page.locator("#nameSave").click();
  await page.locator("#nameAsk").waitFor({ state: "detached" });
  ok((await page.evaluate(() => localStorage.getItem("lio-nama"))) === "Ana", "ganti nama gagal");
  await page.locator("#btnStart").click({ force: true });
  ok((await page.locator("#menuHello").innerText()).startsWith("Halo, Ana!"), "sapaan tidak ikut nama baru");
  ok(await page.locator("#cardName .lc-stars").count() === 0, "nama baru belum ditulis, tapi berbintang");
  await page.locator("#btnHome").click();

  // Menu orang tua → hapus progres (kartu nama ikut terhapus); nama kosong → tanpa nama
  await holdLio();
  await page.locator("#pmReset").click();
  await page.locator("#resetYes").click();
  await page.locator("#reset").waitFor({ state: "detached" });
  ok((await page.evaluate(() => localStorage.getItem("lio-nama-selesai"))) === null, "kartu nama tidak ikut terhapus");
  await holdLio();
  await page.locator("#pmName").click();
  await page.locator("#nameInput").fill("");
  await page.locator("#nameSave").click();
  await page.locator("#nameAsk").waitFor({ state: "detached" });
  await page.locator("#btnStart").click({ force: true });
  ok((await page.locator("#menuHello").innerText()) === "Halo! Mau belajar apa hari ini?", "sapaan tanpa nama salah");
  // Tanpa nama, kartu Namaku meminta nama dulu
  await page.locator("#cardName").click();
  await page.locator("#nameAsk").waitFor();
  await page.locator("#nameSkip").click();
  await page.locator("#nameAsk").waitFor({ state: "detached" });
  ok(await page.locator("#menu").count() === 1, "Nanti saja harus kembali ke menu");

  ok(!errors.length, "error JS:\n" + errors.join("\n"));
  console.log(`OK nama ${NAME} di ${VW}x${VH}`);
  await browser.close();
})().catch((e) => { console.error("GAGAL:", e.message); process.exit(1); });
