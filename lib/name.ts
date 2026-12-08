/**
 * Nama panggilan anak (diisi orang tua). Disimpan di localStorage, per browser per HP.
 * Lio memakai nama ini HANYA di pujian dan sapaan ("Bagus, Nico!"); instruksi tetap tanpa nama.
 */
const KEY = "lio-nama";
/** Sudah pernah ditanya (diisi atau "Nanti saja"), supaya layar isi nama hanya muncul sekali. */
const ASKED = "lio-nama-ditanya";
/** Nama yang sudah berhasil ditulis di "Tulis namaku" (stiker kartu nama). */
const DONE = "lio-nama-selesai";
export const NAME_MAX = 10;

/** Hanya huruf A–Z, paling banyak 10, huruf pertama kapital dan sisanya kecil ("nICO" → "Nico"). */
export function cleanName(s: string): string {
  const t = s.replace(/[^a-z]/gi, "").slice(0, NAME_MAX).toLowerCase();
  return t ? t[0].toUpperCase() + t.slice(1) : "";
}

const get = (k: string) => { try { return localStorage.getItem(k) || ""; } catch { return ""; } };
const set = (k: string, v: string) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch {} };

export const loadName = () => cleanName(get(KEY));
export const wasAsked = () => get(ASKED) === "1";
export const loadNameDone = () => cleanName(get(DONE));
export const saveNameDone = (n: string) => set(DONE, n);
export function saveName(n: string) {
  set(KEY, cleanName(n));
  set(ASKED, "1");
  setCurrentName(n);
}
export const markAsked = () => set(ASKED, "1");

// Nama yang sedang dipakai, dibaca oleh semua mini-game saat memuji (tanpa harus diteruskan lewat props).
let current = "";
export const setCurrentName = (n: string) => { current = cleanName(n); };
export const currentName = () => current;

/** "Bagus!" → "Bagus, Nico!" kalau ada nama; tanpa nama tetap "Bagus!". */
export function named(word: string): string {
  if (!current) return word;
  return word.replace(/!$/, "") + `, ${current}!`;
}

const PRAISE = ["Bagus!", "Pintar!", "Hebat!", "Keren!"];
/** Pujian acak, dengan nama anak kalau ada. */
export const praise = () => named(PRAISE[Math.floor(Math.random() * PRAISE.length)]);
