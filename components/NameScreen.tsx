"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { GLYPHS } from "@/data/glyphs";
import { LETTERS } from "@/data/letters";
import TraceBoard from "./TraceBoard";
import Pop from "./Pop";
import Icon from "./Icon";
import Emo from "./Emo";
import { audio, sfx } from "@/lib/audio";
import { poke } from "@/lib/poke";
import { LioTalk, type PoseName } from "./Lio";

/**
 * Tulis namaku: menebalkan nama anak huruf demi huruf. Huruf pertama KAPITAL, sisanya kecil (N i c o).
 * Huruf yang selesai mengecil dan berjajar di baris atas, sampai namanya lengkap "Nico".
 */
type Props = {
  name: string;
  bubble: string;
  pose: { name: PoseName; n: number };
  musicOn: boolean;
  onSay: (t: string) => void;
  onPose: (p: PoseName) => void;
  /** Semua huruf selesai. */
  onDone: () => void;
  onBack: () => void;
  onToggleMusic: () => void;
};

function boardSize() {
  const avail = window.innerHeight - 340;
  return Math.round(Math.max(200, Math.min(window.innerWidth - 52, avail, 540)));
}

const colorOf = (ch: string) => LETTERS.find((l) => l.ch === ch.toUpperCase())?.color ?? "#ff8a1f";

export default function NameScreen(p: Props) {
  const { name } = p;
  const [i, setI] = useState(0); // huruf yang sedang ditebalkan
  const [n, setN] = useState(0); // naik saat Ulangi → papan dibuat baru
  const [size, setSize] = useState(300);
  const [strokes, setStrokes] = useState({ total: 0, done: 0 });
  const [ask, setAsk] = useState(0);
  const [fin, setFin] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const fit = () => setSize(boardSize());
    fit();
    window.addEventListener("resize", fit);
    return () => { window.removeEventListener("resize", fit); if (timer.current) clearTimeout(timer.current); };
  }, []);

  const ch = name[i] ?? "";
  const g = ch ? GLYPHS[ch.toUpperCase()] : null;
  const glyph = g ? (i === 0 ? g.upper : g.lower) : null;

  function letterDone() {
    sfx.correct();
    const next = i + 1;
    if (next >= name.length) {
      setI(next);
      setFin(true);
      p.onPose("lompat");
      timer.current = setTimeout(() => p.onDone(), 1600);
    } else {
      timer.current = setTimeout(() => { setI(next); p.onPose("menunjuk"); }, 650);
    }
  }

  return (
    <section id="namaku" className="screen on">
      <Pop className="top" from={0.8}>
        <button className="btn ghost icon-btn" id="btnBack" aria-label="Kembali ke Pilih Pelajaran" onClick={p.onBack}><Emo name="map" /></button>
        <div className="title" id="playTitle">Tulis namaku</div>
        <button className={`btn ghost icon-btn music-btn${p.musicOn ? "" : " off"}`} aria-label="Musik" onClick={p.onToggleMusic}>
          <Emo name={p.musicOn ? "music" : "mute"} />
        </button>
      </Pop>
      {/* Baris nama: huruf yang selesai berwarna, yang sedang ditebalkan berkedip, sisanya abu-abu */}
      <div className={`name-row${fin ? " fin" : ""}`} id="nameRow" aria-label={name}>
        {name.split("").map((c, k) => (
          <span key={k} className={`nr-ch${k < i ? " done" : k === i ? " on" : ""}`} style={k < i ? { color: colorOf(c) } : undefined}>
            {k < i ? (
              <motion.span
                initial={{ scale: 2.6, y: 90, opacity: 0 }} animate={{ scale: 1, y: 0, opacity: 1 }}
                transition={{ type: "spring", stiffness: 260, damping: 18 }}
                style={{ display: "inline-block" }}
              >
                {k === 0 ? c.toUpperCase() : c.toLowerCase()}
              </motion.span>
            ) : (k === 0 ? c.toUpperCase() : c.toLowerCase())}
          </span>
        ))}
      </div>
      <Pop className="card-pop" delay={0.18} from={0.7}>
        <div
          ref={cardRef}
          onAnimationEnd={(e) => { if (e.target === e.currentTarget) e.currentTarget.classList.remove("shake"); }}
          className="card" id="card" style={{ ["--s" as string]: size + "px" }}
        >
          <AnimatePresence mode="wait">
            {glyph && !fin ? (
              <motion.div key={`${i}-${n}`} initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.4, y: -size * 0.45 }} transition={{ duration: 0.25 }}>
                <TraceBoard
                  upper={glyph} kind="huruf" small={i > 0} color={colorOf(ch)} size={size} ask={ask}
                  onDone={letterDone} onSay={p.onSay} onPose={p.onPose}
                  onOops={() => {
                    const el = cardRef.current;
                    if (el) { el.classList.remove("shake"); void el.offsetWidth; el.classList.add("shake"); }
                    p.onPose("sedih");
                  }}
                  onStrokes={setStrokes}
                />
              </motion.div>
            ) : (
              <motion.div
                key="fin" className="name-fin" style={{ width: size, height: size }}
                initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: "spring", stiffness: 300, damping: 16 }}
              >
                {name}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </Pop>
      <div className="dots" id="dots" style={{ visibility: fin ? "hidden" : "visible" }}>
        {Array.from({ length: strokes.total }, (_, k) => (
          <div key={k} className={`dot${k < strokes.done ? " done" : ""}`} style={k < strokes.done ? { background: colorOf(ch) } : undefined} />
        ))}
      </div>
      <Pop className="talk" delay={0.3} from={0.7}>
        <span className="pokeable lio-tap" onPointerDown={(e) => { audio(); sfx.boing(); poke(e.currentTarget, "poke-up"); setAsk((k) => k + 1); }}>
          <LioTalk pose={p.pose.name} n={p.pose.n} />
        </span>
        <div className="bubble" id="bubble">{p.bubble}</div>
        <button
          className="btn ghost icon-btn retry-btn" id="btnRetry" aria-label="Ulangi" disabled={fin}
          onClick={() => { setN((k) => k + 1); p.onPose("menunjuk"); }}
        >
          <Icon name="retry" />
        </button>
      </Pop>
    </section>
  );
}
