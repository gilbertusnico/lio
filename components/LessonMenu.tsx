"use client";

import Pop from "./Pop";
import Emo from "./Emo";
import { LETTERS } from "@/data/letters";
import { NUMBERS } from "@/data/numbers";
import { named } from "@/lib/name";
import { lioSrc } from "./Lio";

type Props = {
  letterStars: number; numberStars: number; name: string; nameDone: boolean;
  onLetters: () => void; onNumbers: () => void; onName: () => void; onForest: () => void;
};

/**
 * Layar Pilih Pelajaran: kartu besar Huruf, Angka, dan Namaku (tulis nama sendiri).
 * Anak belum bisa membaca, jadi isinya ikon dan contoh besar. Lio menyapa dengan nama anak kalau ada.
 */
export default function LessonMenu({ letterStars, numberStars, name, nameDone, onLetters, onNumbers, onName, onForest }: Props) {
  return (
    <section id="menu" className="screen on">
      <Pop><h2><span className="sparkle">Pilih Pelajaran</span></h2></Pop>
      <Pop className="menu-hello" delay={0.04}>
        <img src={lioSrc("depan-melambai")} alt="" draggable={false} />
        <div className="bubble" id="menuHello">{named("Halo!")} Mau belajar apa hari ini?</div>
        <button className="btn ghost icon-btn menu-forest" id="btnForest" onClick={onForest} aria-label="Hutan Lio"><Emo name="tree" /></button>
      </Pop>
      <div className="menu-cards three">
        <Pop delay={0.08} from={0.8} className="menu-wrap">
          <button className="lesson-card letters" onClick={onLetters} aria-label="Pelajaran huruf">
            <span className="lc-stars"><Emo name="star" /> {letterStars}/{LETTERS.length}</span>
            <span className="lc-sample">A a</span>
            <span className="lc-pics">
              <img src="/animals/ayam.webp" alt="" draggable={false} />
              <img src="/animals/gajah.webp" alt="" draggable={false} />
              <img src="/animals/zebra.webp" alt="" draggable={false} />
            </span>
            <span className="lc-name">Huruf</span>
          </button>
        </Pop>
        <Pop delay={0.18} from={0.8} className="menu-wrap">
          <button className="lesson-card numbers" onClick={onNumbers} aria-label="Pelajaran angka">
            <span className="lc-stars"><Emo name="star" /> {numberStars}/{NUMBERS.length}</span>
            <span className="lc-sample">1 2 3</span>
            <span className="lc-pics">
              <img src="/fruits/apel.webp" alt="" draggable={false} />
              <img src="/fruits/pisang.webp" alt="" draggable={false} />
              <img src="/fruits/anggur.webp" alt="" draggable={false} />
            </span>
            <span className="lc-name">Angka</span>
          </button>
        </Pop>
        <Pop delay={0.28} from={0.8} className="menu-wrap">
          <button className="lesson-card name" id="cardName" onClick={onName} aria-label="Tulis namaku">
            {nameDone && <span className="lc-stars"><Emo name="star" /> 1/1</span>}
            <img className="lc-lio" src={lioSrc("jempol")} alt="" draggable={false} />
            <span className="lc-col">
              <span className="lc-sample">{name || "Aa"}</span>
              <span className="lc-name">Namaku</span>
            </span>
          </button>
        </Pop>
      </div>
    </section>
  );
}
