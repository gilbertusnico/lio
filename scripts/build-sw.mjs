// Membuat out/sw.js setelah `next build`: service worker yang menyimpan SEMUA file game di HP
// supaya game tetap bisa dimainkan tanpa internet (PWA). Jalan otomatis lewat `npm run build`.
// Versi cache = hash isi semua file, jadi tiap build yang mengubah sesuatu otomatis membuat cache baru.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const OUT = "out";
const files = [];
(function walk(dir) {
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else files.push(p);
  }
})(OUT);

const hash = crypto.createHash("sha1");
const urls = [];
for (const p of files.sort()) {
  const url = "/" + path.relative(OUT, p).split(path.sep).join("/");
  if (url === "/sw.js") continue;
  // Halaman 404 tidak perlu; index.html disimpan sebagai "/" (server membuka "/" tanpa .html).
  if (url === "/404.html" || url === "/_not-found.html") continue;
  urls.push(url === "/index.html" ? "/" : url);
  hash.update(url).update(fs.readFileSync(p));
}
const version = hash.digest("hex").slice(0, 10);

const sw = `// Dibuat otomatis oleh scripts/build-sw.mjs. Jangan diedit langsung.
const CACHE = "lio-${Date.now()}-${version}";
const FILES = ${JSON.stringify(urls)};

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(FILES.map((u) => new Request(u, { cache: "reload" }))))
      .then(() => self.skipWaiting()),
  );
});

// Cache lama dihapus, tapi satu versi sebelumnya disimpan supaya halaman yang masih terbuka
// (versi lama) tetap bisa memuat file-filenya sampai dibuka ulang.
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => {
      const old = keys.filter((k) => k.startsWith("lio-") && k !== CACHE).sort().reverse();
      return Promise.all(old.slice(1).map((k) => caches.delete(k)));
    }).then(() => self.clients.claim()),
  );
});

// Ambil dari simpanan dulu (cepat, jalan tanpa internet); kalau tidak ada, dari internet.
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === "navigate") {
    e.respondWith(
      caches.open(CACHE).then((c) => c.match("/")).then((r) => r || caches.match("/")).then((r) => r || fetch(req)),
    );
    return;
  }
  e.respondWith(caches.match(url.pathname).then((r) => r || fetch(req)));
});
`;
fs.writeFileSync(path.join(OUT, "sw.js"), sw);
const kb = files.reduce((s, p) => s + fs.statSync(p).size, 0) / 1024;
console.log(`out/sw.js: ${urls.length} file (${Math.round(kb)} KB), versi ${version}`);
