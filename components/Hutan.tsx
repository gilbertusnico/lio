"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { LETTERS } from "@/data/letters";
import { NUMBERS } from "@/data/numbers";
import type { NumProgress, Progress } from "@/lib/progress";
import { named } from "@/lib/name";
import { audio, sfx } from "@/lib/audio";
import { poke } from "@/lib/poke";
import Icon from "./Icon";
import NameCard from "./NameCard";
import { lioSrc } from "./Lio";

/**
 * Hutan Lio: tempat tinggal semua hewan (huruf) dan buah (angka) yang sudah didapat.
 * Hewan jalan-jalan di padang rumput, burung dan kupu-kupu terbang, ikan berenang di kolam,
 * buah tergantung di pohon. Semuanya bisa diketuk. Lio berdiri di tengah (dengan kartu nama kalau ada).
 */
const FLYERS = new Set(["E", "K", "N"]); // elang, kupu-kupu, nuri
const SWIMMERS = new Set(["I"]); // ikan
/** Letak buah di tajuk pohon (persen dari tajuk). Pohon kiri 5 buah, pohon kanan 5 buah. */
const SLOTS = [[22, 38], [55, 28], [40, 62], [74, 55], [12, 66]];
/** Angka acak yang tetap (sama tiap dibuka) supaya letak hewan tidak lompat-lompat. */
const rnd = (k: number) => { const x = Math.sin(k * 999.13) * 43758.5453; return x - Math.floor(x); };

export default function Hutan({ progress, numProgress, name, nameDone, onClose }: {
  progress: Progress; numProgress: NumProgress; name: string; nameDone: boolean; onClose: () => void;
}) {
  const animals = LETTERS.filter((l) => progress.done[l.ch] && l.ch !== "L"); // L = Lio, sudah ada di tengah
  const fruits = NUMBERS.filter((f) => numProgress.done[f.n]);
  const walkers = animals.filter((a) => !FLYERS.has(a.ch) && !SWIMMERS.has(a.ch));
  const flyers = animals.filter((a) => FLYERS.has(a.ch));
  const fish = animals.filter((a) => SWIMMERS.has(a.ch));
  const got = LETTERS.filter((l) => progress.done[l.ch]).length;
  const empty = got + fruits.length === 0;
  const [say, setSay] = useState(
    empty ? "Hutanku masih sepi. Selesaikan huruf dan angka, nanti teman-teman datang ke sini!"
      : `${named("Halo!")} Ini teman-temanku. Ketuk mereka ya!`,
  );

  const tap = (text: string, sound: () => void, cls = "poke-up", ms = 420) => (e: React.PointerEvent) => {
    audio(); sound(); poke(e.currentTarget, cls, ms); setSay(text);
  };

  return (
    <motion.section
      className="hutan" id="hutan"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}
    >
      <div className="hu-sky" />
      <div className="hu-sun pokeable" onPointerDown={tap("Matahari bersinar!", sfx.ding, "poke-spin", 500)} />
      {["c1", "c2"].map((c) => <div key={c} className={`hu-cloud ${c} pokeable`} onPointerDown={tap("Awannya lembut!", sfx.pop, "poke")} />)}
      <div className="hu-hill h1" /><div className="hu-hill h2" />

      {/* Pohon dengan buah yang sudah didapat */}
      {[0, 1].map((t) => (
        <div key={t} className={`hu-tree t${t}`}>
          <div className="hu-trunk" />
          <div className="hu-crown pokeable" onPointerDown={tap("Pohonnya rindang!", sfx.rustle, "poke")}>
            {fruits.filter((_, k) => k % 2 === t).map((f, k) => (
              <span
                key={f.n} className="hu-fruit pokeable" data-n={f.n}
                style={{ left: `${SLOTS[k][0]}%`, top: `${SLOTS[k][1]}%`, animationDelay: `${-rnd(f.n) * 3}s` }}
                onPointerDown={(e) => { e.stopPropagation(); tap(`${f.word} ${f.fruit.toLowerCase()}!`, sfx.pop, "poke-big", 300)(e); }}
              >
                <img src={f.img} alt={f.fruit} draggable={false} />
              </span>
            ))}
          </div>
        </div>
      ))}

      <div className="hu-ground" />
      <div className="hu-pond pokeable" onPointerDown={tap("Kolamnya segar!", sfx.pop, "poke")}>
        {fish.map((a) => (
          <span key={a.ch} className="hu-fish" onPointerDown={(e) => { e.stopPropagation(); tap(`${a.ch} untuk ${a.word}!`, sfx.pop, "poke-big", 300)(e); }}>
            <img className="pokeable" src={a.img} alt={a.word} draggable={false} />
          </span>
        ))}
      </div>

      {walkers.map((a, k) => {
        const lane = k % 5;
        const dx = 10 + rnd(k + 1) * 16;
        const x = dx + 4 + rnd(k + 7) * (80 - dx);
        return (
          <div
            key={a.ch} className="hu-walker" data-ch={a.ch}
            style={{ left: `${x}%`, top: `${62 + lane * 6}%`, zIndex: 10 + lane, ["--dx" as string]: `-${dx}vw`, ["--sz" as string]: `${0.8 + lane * 0.08}`, animationDuration: `${9 + rnd(k + 3) * 8}s`, animationDelay: `${-rnd(k + 5) * 10}s` }}
          >
            <span className="hu-tap pokeable" onPointerDown={tap(`${a.ch} untuk ${a.word}!`, sfx.boing)}>
              <img src={a.img} alt={a.word} draggable={false} style={{ animationDelay: `${-rnd(k) }s` }} />
            </span>
          </div>
        );
      })}

      {flyers.map((a, k) => (
        <div key={a.ch} className="hu-flyer" data-ch={a.ch} style={{ top: `${12 + k * 9}%`, animationDuration: `${14 + k * 4}s`, animationDelay: `${-k * 5}s` }}>
          <span className="hu-tap pokeable" onPointerDown={tap(`${a.ch} untuk ${a.word}!`, sfx.tick, "poke-big", 300)}>
            <img src={a.img} alt={a.word} draggable={false} />
          </span>
        </div>
      ))}

      <div className="hu-lio">
        {nameDone && name && <NameCard name={name} className="hu-card" />}
        <span className="pokeable" onPointerDown={tap(`${named("Halo!")} Aku Lio. Ini hutanku!`, sfx.boing)}>
          <img src={lioSrc(empty ? "menunjuk" : "depan-melambai")} alt="Lio" draggable={false} />
        </span>
      </div>

      <div className="hu-top">
        <button className="btn ghost icon-btn" id="hutanBack" onClick={() => { audio(); onClose(); }} aria-label="Tutup Hutan Lio"><Icon name="back" /></button>
        <h2>Hutan Lio</h2>
        <div className="hu-count" aria-label={`${got} hewan, ${fruits.length} buah`}>
          <span><img src="/animals/gajah.webp" alt="" draggable={false} /> {got}/{LETTERS.length}</span>
          <span><img src="/fruits/apel.webp" alt="" draggable={false} /> {fruits.length}/{NUMBERS.length}</span>
        </div>
      </div>
      <div className="hu-say" id="hutanSay" aria-live="polite">{say}</div>
    </motion.section>
  );
}
