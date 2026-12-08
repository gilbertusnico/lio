"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { LETTERS } from "@/data/letters";
import { NUMBERS } from "@/data/numbers";
import { FREE_LETTERS, PAYWALL_ENABLED } from "@/lib/config";
import { audio, musicPref, setMusicPref, sfx, startMusic, stopMusic } from "@/lib/audio";
import {
  emptyNumProgress, emptyProgress, loadNumProgress, loadProgress, pickMini3, pickNumMini3, saveNumProgress, saveProgress,
  type Mini3, type NumMini3, type NumProgress, type Progress,
} from "@/lib/progress";
import Cover from "./Cover";
import LessonMenu from "./LessonMenu";
import LetterMap from "./LetterMap";
import NumberMap from "./NumberMap";
import PlayScreen, { type Level } from "./PlayScreen";
import Leaves from "./Leaves";
import Fx, { type FxHandle } from "./Fx";
import Paywall from "./Paywall";
import Album, { type AlbumTab } from "./Album";
import Icon from "./Icon";
import Emo from "./Emo";
import Pop from "./Pop";
import { poke } from "@/lib/poke";
import { loadName, loadNameDone, markAsked, praise, saveName, saveNameDone, setCurrentName, wasAsked } from "@/lib/name";
import NameAsk from "./NameAsk";
import NameScreen from "./NameScreen";
import NameCard from "./NameCard";
import Hutan from "./Hutan";
import { LIO_POSES, lioSrc, type PoseName } from "./Lio";

type Screen = "start" | "menu" | "map" | "nummap" | "play" | "namaku";
const fade = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.2 } };

/**
 * Mesin layar: Cover → Pilih Pelajaran (Huruf / Angka) → Pilih Huruf / Pilih Angka → (kartu pembuka)
 * → 3 mini-game → layar menang. `lesson` menentukan apakah `cur` menunjuk ke LETTERS atau NUMBERS.
 */
export default function Game() {
  const [screen, setScreen] = useState<Screen>("start");
  const [lesson, setLesson] = useState<"huruf" | "angka">("huruf");
  const [cur, setCur] = useState(0);
  const [game, setGame] = useState(0);
  const [mini3, setMini3] = useState<Mini3 | NumMini3>("count");
  const [round, setRound] = useState(0); // naik tiap mini-game dimulai/diulang → komponen dibuat baru
  const [intro, setIntro] = useState(false);
  const [win, setWin] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [album, setAlbum] = useState<AlbumTab | null>(null);
  const [resetAsk, setResetAsk] = useState(false);
  const [newSticker, setNewSticker] = useState(false);
  const [fly, setFly] = useState<{ from: DOMRect; to: DOMRect } | null>(null);
  const [flash, setFlash] = useState({ round: -1, n: 0 }); // centang "selesai" untuk mini-game di ronde ini
  const [landed, setLanded] = useState(false); // stiker baru sudah sampai di ikon album
  const [pay, setPay] = useState<null | "locked" | "win">(null);
  const [bubble, setBubble] = useState("…");
  const [pose, setPoseState] = useState<{ name: PoseName; n: number }>({ name: "menunjuk", n: 0 });
  const [progress, setProgress] = useState<Progress>(emptyProgress);
  const [numProgress, setNumProgress] = useState<NumProgress>(emptyNumProgress);
  const [musicOn, setMusicOn] = useState(true);
  const [name, setName] = useState("");
  const [nameDone, setNameDone] = useState(""); // nama yang sudah berhasil ditulis (stiker kartu nama)
  const [nameAsk, setNameAsk] = useState<null | "first" | "edit" | "card">(null);
  const [parentMenu, setParentMenu] = useState(false);
  const [nameWin, setNameWin] = useState<null | { fresh: boolean }>(null);
  const [forest, setForest] = useState(false);
  const fx = useRef<FxHandle>(null);
  const stickerImg = useRef<HTMLImageElement>(null);
  const leavingRef = useRef(false);
  const pending = useRef<null | (() => void)>(null);
  const albumBtn = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isNum = lesson === "angka";
  const L = LETTERS[isNum ? 0 : cur];
  const N = NUMBERS[isNum ? cur : 0];
  const level: Level = isNum ? { kind: "angka", num: N } : { kind: "huruf", letter: L };
  const stickerCount = LETTERS.filter((l) => progress.done[l.ch]).length;
  const numCount = NUMBERS.filter((l) => numProgress.done[l.n]).length;
  const allDone = isNum ? numCount === NUMBERS.length : stickerCount === LETTERS.length;
  /** Gambar dan nama stiker level ini: hewan (huruf) atau buah (angka). */
  const sticker = isNum ? { img: N.img, name: N.fruit } : { img: L.img, name: L.word };

  // localStorage baru bisa dibaca setelah halaman statis dihidupkan di browser.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    setProgress(loadProgress());
    setNumProgress(loadNumProgress());
    setMusicOn(musicPref());
    const nm = loadName();
    setCurrentName(nm);
    setName(nm);
    setNameDone(loadNameDone());
    LIO_POSES.forEach((p) => { new Image().src = lioSrc(p); }); // supaya ganti pose tidak berkedip
    // PWA: simpan semua file game di HP supaya bisa main tanpa internet (out/sw.js, dibuat saat build).
    // Didaftarkan agak belakangan supaya tidak berebut dengan pemuatan layar pertama.
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      const t = setTimeout(() => navigator.serviceWorker.register("/sw.js").catch(() => {}), 2000);
      return () => clearTimeout(t);
    }
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  // Stiker baru: muncul di samping Lio, lalu terbang ke ikon album di pojok kanan atas.
  useEffect(() => {
    if (!win || !newSticker) return;
    const t = setTimeout(() => {
      const a = stickerImg.current?.getBoundingClientRect();
      const b = albumBtn.current?.getBoundingClientRect();
      if (a && b) { setFly({ from: a, to: b }); sfx.whoosh(); }
    }, 1700);
    return () => clearTimeout(t);
  }, [win, newSticker]);
  useEffect(() => { leavingRef.current = leaving; });

  // ---- Anti kepencet (butir 10) ----
  // Tombol back HP mundur satu layar di dalam game, tidak langsung keluar dari halaman.
  const backRef = useRef<() => boolean>(() => false);
  useEffect(() => {
    backRef.current = () => {
      if (resetAsk) { setResetAsk(false); return true; }
      if (nameAsk) { closeNameAsk(); return true; }
      if (parentMenu) { setParentMenu(false); return true; }
      if (forest) { setForest(false); return true; }
      if (nameWin) { setNameWin(null); setScreen("menu"); return true; }
      if (album) { setAlbum(null); return true; }
      if (pay) { setPay(null); return true; }
      if (leaving) { setLeaving(false); const fn = pending.current; pending.current = null; fn?.(); return true; }
      if (win) { goMap(); return true; }
      if (intro) { setIntro(false); return true; }
      if (screen === "play" || screen === "namaku") { setLeaving(true); return true; }
      if (screen === "map" || screen === "nummap") { setScreen("menu"); return true; }
      if (screen === "menu") { setScreen("start"); return true; }
      return false; // di cover: biarkan browser keluar seperti biasa
    };
  });
  useEffect(() => {
    history.pushState({ lio: 1 }, "");
    const onPop = () => { if (backRef.current()) history.pushState({ lio: 1 }, ""); };
    // Menu "Simpan gambar" saat ditekan lama, cubit-zoom dan ketuk-dua-kali-zoom di iPhone.
    const block = (e: Event) => e.preventDefault();
    const pinch = (e: TouchEvent) => { if (e.touches.length > 1) e.preventDefault(); };
    // Bunyi "tap" untuk semua tombol. Tombol jawaban (gelembung, hewan, angka, stiker, gambar seret)
    // tidak ikut, karena sudah punya bunyinya sendiri.
    const tapSound = (e: Event) => {
      const b = (e.target as Element | null)?.closest?.("button");
      if (b && !b.matches(".qb, .qitem, .qopt, .sticker, .shadow-opt, .pile-item, :disabled")) { audio(); sfx.tap(); }
    };
    document.addEventListener("click", tapSound, true);
    window.addEventListener("popstate", onPop);
    document.addEventListener("contextmenu", block);
    document.addEventListener("gesturestart", block);
    document.addEventListener("dblclick", block);
    document.addEventListener("touchmove", pinch, { passive: false });
    return () => {
      document.removeEventListener("click", tapSound, true);
      window.removeEventListener("popstate", onPop);
      document.removeEventListener("contextmenu", block);
      document.removeEventListener("gesturestart", block);
      document.removeEventListener("dblclick", block);
      document.removeEventListener("touchmove", pinch);
    };
  }, []);

  const say = useCallback((t: string) => setBubble(t), []);
  const setPose = useCallback((name: PoseName) => setPoseState((p) => ({ name, n: p.n + 1 })), []);
  const clearTimer = () => { if (timer.current) clearTimeout(timer.current); timer.current = null; pending.current = null; };
  /**
   * Menjalankan langkah berikutnya setelah jeda. Kalau saat itu dialog "Berhenti main?" sedang terbuka,
   * langkahnya ditahan sampai anak memilih "Lanjut main" (dulu game jalan terus di balik dialog).
   */
  const after = (fn: () => void, ms: number) => {
    timer.current = setTimeout(() => {
      timer.current = null;
      if (leavingRef.current) pending.current = fn;
      else fn();
    }, ms);
  };
  const resetSticker = () => { setNewSticker(false); setFly(null); setLanded(false); };
  useEffect(() => clearTimer, []);

  function toggleMusic() {
    const on = !musicOn;
    setMusicOn(on);
    setMusicPref(on);
    if (on) startMusic(); else stopMusic();
  }

  function startLetter(i: number) {
    audio();
    if (PAYWALL_ENABLED && i >= FREE_LETTERS) return setPay("locked");
    clearTimer();
    setLesson("huruf");
    setCur(i);
    setMini3(pickMini3(progress.last3[LETTERS[i].ch]));
    setWin(false);
    resetSticker();
    setIntro(true);
    setTimeout(() => sfx.appear(), 120); // kartu pembuka muncul
  }

  function startNumber(i: number) {
    audio();
    clearTimer();
    setLesson("angka");
    setCur(i);
    setMini3(pickNumMini3(numProgress.last3[NUMBERS[i].n]));
    setWin(false);
    resetSticker();
    setIntro(true);
    setTimeout(() => sfx.appear(), 120);
  }

  function startGame(g: number) {
    clearTimer();
    setGame(g);
    setRound((r) => r + 1);
    setScreen("play");
    setPose("menunjuk");
  }

  function gameDone() {
    // Tiap mini-game selesai: centang besar + bunyi "berhasil".
    setFlash((f) => ({ round, n: f.n + 1 }));
    sfx.correct();
    setPose("tepuk-tangan");
    if (game >= 2) return levelDone();
    say(praise() + " Ayo lanjut!");
    after(() => { sfx.appear(); startGame(game + 1); }, 1700);
  }

  function levelDone() {
    if (isNum) {
      const k = String(N.n);
      const next: NumProgress = { done: { ...numProgress.done, [k]: true }, last3: { ...numProgress.last3, [k]: mini3 as NumMini3 } };
      setNewSticker(!numProgress.done[k]);
      setNumProgress(next);
      saveNumProgress(next);
    } else {
      const next: Progress = { done: { ...progress.done, [L.ch]: true }, last3: { ...progress.last3, [L.ch]: mini3 as Mini3 } };
      setNewSticker(!progress.done[L.ch]);
      setProgress(next);
      saveProgress(next);
    }
    setLanded(false);
    setFly(null);
    // Beri waktu centangnya terlihat, baru layar menang dengan fanfare dan konfeti.
    after(() => { sfx.win(); sfx.stars(); fx.current?.confetti(); setWin(true); }, 1150);
  }

  function goMap() {
    clearTimer();
    setWin(false);
    resetSticker();
    setIntro(false);
    setLeaving(false);
    setScreen(screen === "namaku" ? "menu" : lesson === "angka" ? "nummap" : "map");
  }

  /** Tulis namaku: mulai (lagi) dari huruf pertama nama. */
  function startName() {
    clearTimer();
    setNameWin(null);
    setRound((r) => r + 1);
    setScreen("namaku");
    setPose("menunjuk");
  }

  function nameFinished() {
    const fresh = nameDone !== name;
    saveNameDone(name);
    setNameDone(name);
    sfx.win(); sfx.stars(); fx.current?.confetti();
    setNameWin({ fresh });
  }

  function closeNameAsk() {
    markAsked();
    setNameAsk(null);
  }

  function saveNameAsk(n: string) {
    const mode = nameAsk;
    saveName(n);
    setName(n);
    setNameAsk(null);
    if (mode === "card" && n) startName();
  }

  function resetProgress() {
    const p = emptyProgress();
    setProgress(p);
    saveProgress(p);
    const n = emptyNumProgress();
    setNumProgress(n);
    saveNumProgress(n);
    saveNameDone("");
    setNameDone("");
  }

  return (
    <MotionConfig reducedMotion="user">
      <Leaves />

      <AnimatePresence mode="wait">
        {screen === "start" && (
          <motion.div key="start" {...fade}>
            <Cover
              onStart={() => { audio(); if (musicOn) startMusic(); setScreen("menu"); if (!wasAsked()) setNameAsk("first"); }}
              onAskReset={() => setParentMenu(true)}
            />
          </motion.div>
        )}
        {screen === "menu" && (
          <motion.div key="menu" {...fade}>
            <LessonMenu
              letterStars={stickerCount} numberStars={Object.values(numProgress.done).filter(Boolean).length}
              name={name} nameDone={!!name && nameDone === name}
              onLetters={() => { audio(); setScreen("map"); }} onNumbers={() => { audio(); setScreen("nummap"); }}
              onName={() => { audio(); if (name) startName(); else setNameAsk("card"); }}
              onForest={() => { audio(); setForest(true); }}
            />
          </motion.div>
        )}
        {screen === "nummap" && (
          <motion.div key="nummap" {...fade}>
            <NumberMap progress={numProgress} onPick={startNumber} onAlbum={() => { audio(); setAlbum("angka"); }} />
          </motion.div>
        )}
        {screen === "map" && (
          <motion.div key="map" {...fade}>
            <LetterMap progress={progress} onPick={startLetter} onAlbum={() => { audio(); setAlbum("huruf"); }} />
          </motion.div>
        )}
        {screen === "namaku" && (
          <motion.div key={`namaku${round}`} {...fade}>
            <NameScreen
              name={name} bubble={bubble} pose={pose} musicOn={musicOn}
              onSay={say} onPose={setPose} onDone={nameFinished}
              onBack={() => setLeaving(true)} onToggleMusic={toggleMusic}
            />
          </motion.div>
        )}
        {screen === "play" && (
          <motion.div key="play" {...fade}>
            <PlayScreen
              level={level} game={game} mini3={mini3} round={round} flash={flash.round === round ? flash.n : 0}
              bubble={bubble} pose={pose} musicOn={musicOn}
              onSay={say} onPose={setPose} onGameDone={gameDone}
              onBack={() => setLeaving(true)} onRetry={() => startGame(game)} onJump={(g) => { if (g < game) startGame(g); }} onToggleMusic={toggleMusic}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Kartu pembuka: kenalan huruf + hewannya */}
      <AnimatePresence>
        {intro && (
          <motion.div key="intro" className="overlay on" id="intro" {...fade}>
            <div className="panel">
              <div className="intro-row">
                <div className="intro-letter" style={{ color: isNum ? N.color : L.color }}>{isNum ? N.n : `${L.ch} ${L.ch.toLowerCase()}`}</div>
                <img
                  className="big-emoji pokeable" src={sticker.img} alt={sticker.name} draggable={false}
                  onPointerDown={(e) => { audio(); sfx.pop(); poke(e.currentTarget, "poke"); }}
                />
              </div>
              <h3 className="intro-word">{isNum ? N.word : `${L.ch} untuk ${L.word}`}</h3>
              {isNum && (
                <div className={`intro-fruits${N.n > 5 ? " two" : ""}`} aria-label={`${N.n} ${N.fruit}`}>
                  {Array.from({ length: N.n }, (_, i) => (
                    <Pop key={i} i={i} step={0.06} delay={0.25}>
                      <img
                        className="pokeable" src={N.img} alt="" draggable={false}
                        onPointerDown={(e) => { audio(); sfx.step(i); poke(e.currentTarget, "poke"); }}
                      />
                    </Pop>
                  ))}
                </div>
              )}
              <div className="row" style={{ justifyContent: "center", marginTop: 12 }}>
                <button className="btn ghost" id="introBack" onClick={goMap} aria-label="Kembali"><Icon name="back" /></button>
                <button className="btn green" id="introGo" onClick={() => { audio(); setIntro(false); startGame(0); }}>Mulai <Icon name="play" /></button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Tombol 🗺️ saat main: tanya dulu, supaya tidak keluar karena kepencet */}
      <AnimatePresence>
        {leaving && (screen === "play" || screen === "namaku") && (
          <motion.div key="leave" className="overlay on" id="leave" {...fade}>
            <div className="panel">
              <img className="leave-lio" src={lioSrc("sedih")} alt="" draggable={false} />
              <h3 className="leave-title">Berhenti main?</h3>
              <div className="leave-btns">
                <button className="btn green" id="leaveNo" onClick={() => { setLeaving(false); const fn = pending.current; pending.current = null; fn?.(); }}><Icon name="play" /> Lanjut main</button>
                <button className="btn ghost" id="leaveYes" onClick={goMap}><Emo name="map" /> Keluar</button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Layar menang */}
      <AnimatePresence>
        {win && (
          <motion.div key="win" className="overlay light on" id="win" {...fade}>
            <Leaves />
            {fly && (
              <motion.img
                className="fly-sticker" src={sticker.img} alt="" draggable={false}
                style={{ left: fly.from.left, top: fly.from.top, width: fly.from.width, height: fly.from.height }}
                initial={{ x: 0, y: 0, scale: 1, rotate: -8, opacity: 1 }}
                animate={{
                  x: fly.to.left + fly.to.width / 2 - (fly.from.left + fly.from.width / 2),
                  y: [0, -50, fly.to.top + fly.to.height / 2 - (fly.from.top + fly.from.height / 2)],
                  scale: [1, 1.15, 0.3], rotate: [-8, 8, 24], opacity: [1, 1, 0.7],
                }}
                transition={{ duration: 0.9, ease: "easeInOut", times: [0, 0.3, 1] }}
                onAnimationComplete={() => { setFly(null); setLanded(true); sfx.pop(); }}
              />
            )}
            <button
              ref={albumBtn} className={`album-chip win-album${landed ? " bump" : ""}`} id="winAlbum"
              onClick={() => { audio(); setAlbum(lesson); }} aria-label="Buka album stiker"
            >
              <img src="/ui/album.webp" alt="" draggable={false} /> <b>{(isNum ? numCount : stickerCount) - (newSticker && !landed ? 1 : 0)}</b>
            </button>
            <button className={`btn ghost icon-btn music-btn win-music${musicOn ? "" : " off"}`} aria-label="Musik" onClick={toggleMusic}>
              <Emo name={musicOn ? "music" : "mute"} />
            </button>
            <div className="panel">
              <div className="win-row">
                <span className="pokeable" onPointerDown={(e) => { audio(); sfx.boing(); poke(e.currentTarget, "poke-up"); }}>
                  <img className="lio lio-win" src={lioSrc("lompat")} alt="Lio" draggable={false} />
                </span>
                {newSticker && (
                  <motion.div
                    className="new-sticker"
                    initial={{ scale: 0, rotate: -30, opacity: 0 }}
                    animate={{ scale: 1, rotate: -8, opacity: 1 }}
                    transition={{ type: "spring", stiffness: 380, damping: 14, delay: 0.55 }}
                  >
                    <img ref={stickerImg} src={sticker.img} alt={sticker.name} draggable={false} />
                    <span>Stiker baru!</span>
                  </motion.div>
                )}
              </div>
              <h3 id="winText">
                {allDone ? `Hebat${name ? `, ${name}` : ""}! Semua ${isNum ? "angka" : "huruf"} selesai!`
                  : `${name ? `Hebat, ${name}! ` : ""}${isNum ? `Angka ${N.n}` : `Huruf ${L.ch}`} selesai!`}
              </h3>
              <div className="stars">
                {[0, 1, 2].map((i) => (
                  <span key={i} className="pokeable" onPointerDown={(e) => { audio(); sfx.ding(); poke(e.currentTarget, "poke-spin", 500); }}>
                    <Emo name={allDone && i === 1 ? "trophy" : "star"} />
                  </span>
                ))}
              </div>
              <div className="row" style={{ justifyContent: "center", marginTop: 16 }}>
                <button className="btn ghost" id="winRetry" onClick={() => { setWin(false); resetSticker(); setMini3(isNum ? pickNumMini3(mini3 as NumMini3) : pickMini3(mini3 as Mini3)); startGame(0); }}><Icon name="retry" /> Lagi</button>
                <button
                  className="btn green" id="winNext"
                  onClick={() => {
                    if (isNum) {
                      if (allDone) { goMap(); setAlbum("angka"); } // semua stiker buah terkumpul: tunjukkan albumnya
                      else if (cur < NUMBERS.length - 1) startNumber(cur + 1);
                      else goMap();
                      return;
                    }
                    if (PAYWALL_ENABLED && cur + 1 >= FREE_LETTERS) { setWin(false); setScreen("map"); setPay("win"); }
                    else if (allDone) { goMap(); setAlbum("huruf"); } // semua stiker terkumpul: tunjukkan albumnya
                    else if (cur < LETTERS.length - 1) startLetter(cur + 1);
                    else goMap();
                  }}
                >
                  Lanjut <Icon name="next" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>{pay && <Paywall key="pay" fromWin={pay === "win"} onClose={() => setPay(null)} />}</AnimatePresence>

      <AnimatePresence>
        {album && <Album key="album" progress={progress} numProgress={numProgress} tab={album} onClose={() => setAlbum(null)} onForest={() => { setAlbum(null); setForest(true); }} />}
      </AnimatePresence>

      <AnimatePresence>
        {forest && (
          <Hutan key="hutan" progress={progress} numProgress={numProgress} name={name} nameDone={!!name && nameDone === name} onClose={() => setForest(false)} />
        )}
      </AnimatePresence>

      {/* Tulis namaku selesai: kartu nama sebagai stiker */}
      <AnimatePresence>
        {nameWin && (
          <motion.div key="namewin" className="overlay light on" id="nameWin" {...fade}>
            <Leaves />
            <div className="panel">
              <div className="win-row">
                <span className="pokeable" onPointerDown={(e) => { audio(); sfx.boing(); poke(e.currentTarget, "poke-up"); }}>
                  <img className="lio lio-win" src={lioSrc("lompat")} alt="Lio" draggable={false} />
                </span>
                <motion.div
                  className="new-sticker name-sticker"
                  initial={{ scale: 0, rotate: -30, opacity: 0 }} animate={{ scale: 1, rotate: -6, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 380, damping: 14, delay: 0.55 }}
                >
                  <NameCard name={name} />
                  {nameWin.fresh && <span>Stiker baru!</span>}
                </motion.div>
              </div>
              <h3 id="winText">{`Hebat, ${name}! Kamu bisa menulis namamu!`}</h3>
              <div className="stars">
                {[0, 1, 2].map((i) => (
                  <span key={i} className="pokeable" onPointerDown={(e) => { audio(); sfx.ding(); poke(e.currentTarget, "poke-spin", 500); }}>
                    <Emo name="star" />
                  </span>
                ))}
              </div>
              <div className="row" style={{ justifyContent: "center", marginTop: 16 }}>
                <button className="btn ghost" id="nameRetry" onClick={startName}><Icon name="retry" /> Lagi</button>
                <button className="btn green" id="nameNext" onClick={() => { setNameWin(null); setScreen("menu"); }}>Lanjut <Icon name="next" /></button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {(screen === "menu" || screen === "map" || screen === "nummap") && !intro && (
        <button
          className="btn ghost icon-btn home-float" id="btnHome" style={{ display: "block" }}
          aria-label={screen === "menu" ? "Kembali ke beranda" : "Kembali ke pilihan pelajaran"}
          onClick={() => { audio(); setScreen(screen === "menu" ? "start" : "menu"); }}
        >
          <Emo name="home" />
        </button>
      )}
      {screen !== "play" && screen !== "namaku" && !forest && (
        <button className={`btn ghost icon-btn music-btn music-float${musicOn ? "" : " off"}`} aria-label="Musik" onClick={toggleMusic}>
          <Emo name={musicOn ? "music" : "mute"} />
        </button>
      )}
      <Fx ref={fx} />

      {/* Menu orang tua (tekan lama logo "Lio" 3 detik): ganti nama anak, hapus progres */}
      <AnimatePresence>
        {parentMenu && (
          <motion.div key="parent" className="overlay on" id="parentMenu" {...fade}>
            <div className="panel parent-panel">
              <p className="name-for">Untuk Ayah/Bunda</p>
              <h3 className="leave-title">Pengaturan</h3>
              <div className="leave-btns">
                <button className="btn green" id="pmName" onClick={() => { setParentMenu(false); setNameAsk("edit"); }}>
                  {name ? "Ganti nama" : "Isi nama anak"}
                  {name && <span className="pm-name">Sekarang: {name}</span>}
                </button>
                <button className="btn ghost pm-reset" id="pmReset" onClick={() => { setParentMenu(false); setResetAsk(true); }}>Hapus progres</button>
                <button className="btn ghost" id="pmClose" onClick={() => setParentMenu(false)}>Tutup</button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {nameAsk && <NameAsk key="nameask" name={name} first={nameAsk !== "edit"} onSave={saveNameAsk} onSkip={closeNameAsk} />}
      </AnimatePresence>

      {/* Konfirmasi reset progres (untuk orang tua; dibuka dengan menekan lama logo "Lio" 3 detik) */}
      <AnimatePresence>
        {resetAsk && (
          <motion.div key="reset" className="overlay on" id="reset" {...fade}>
            <div className="panel">
              <img className="leave-lio" src={lioSrc("sedih")} alt="" draggable={false} />
              <h3 className="leave-title">Hapus semua bintang dan stiker?</h3>
              <p className="small">Untuk orang tua: semua huruf dan angka akan kembali seperti baru.</p>
              <div className="leave-btns">
                <button className="btn green" id="resetNo" onClick={() => setResetAsk(false)}>Jangan</button>
                <button className="btn ghost" id="resetYes" onClick={() => { resetProgress(); setResetAsk(false); sfx.pop(); }}>Ya, hapus</button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* HP dimiringkan: minta diputar tegak (tampil lewat CSS, lihat .rotate-hint) */}
      <div className="rotate-hint" aria-hidden>
        <div className="rotate-phone"><Emo name="phone" /></div>
        <img src={lioSrc("menunjuk")} alt="" draggable={false} />
        <p>Putar HP-nya dulu ya!</p>
      </div>
    </MotionConfig>
  );
}
