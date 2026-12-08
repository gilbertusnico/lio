"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { NAME_MAX, cleanName } from "@/lib/name";
import { audio, sfx } from "@/lib/audio";
import { lioSrc } from "./Lio";

/**
 * Layar isi nama anak, untuk Ayah/Bunda (anak 5 tahun belum bisa mengetik).
 * Muncul sekali saat pertama kali "Mulai Main" (bisa dilewati), dan dari menu orang tua / kartu Namaku.
 * Hanya huruf A–Z, paling banyak 10. Simpan dengan kotak kosong = nama dihapus.
 */
export default function NameAsk({ name, first, onSave, onSkip }: {
  name: string; first: boolean; onSave: (name: string) => void; onSkip: () => void;
}) {
  const [val, setVal] = useState(name);
  const clean = cleanName(val);
  return (
    <motion.div className="overlay on" id="nameAsk" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
      <form
        className="panel name-panel"
        onSubmit={(e) => { e.preventDefault(); audio(); sfx.ding(); onSave(clean); }}
      >
        <img className="leave-lio" src={lioSrc("depan-melambai")} alt="" draggable={false} />
        <p className="name-for">Untuk Ayah/Bunda</p>
        <h3 className="leave-title">Siapa nama panggilan anak?</h3>
        <p className="small">Lio akan memanggil namanya saat memuji, dan anak bisa belajar menulis namanya.</p>
        <input
          id="nameInput" className="name-input" value={val} maxLength={NAME_MAX} placeholder="Nama"
          autoComplete="off" autoCorrect="off" spellCheck={false} autoCapitalize="words" enterKeyHint="done"
          onChange={(e) => setVal(e.target.value.replace(/[^a-z]/gi, "").slice(0, NAME_MAX))}
          aria-label="Nama panggilan anak"
        />
        <p className="name-rule">Huruf A–Z saja, paling banyak {NAME_MAX} huruf.</p>
        <div className="leave-btns">
          <button type="submit" className="btn green" id="nameSave" disabled={!clean && first}>Simpan</button>
          <button type="button" className="btn ghost" id="nameSkip" onClick={onSkip}>{first ? "Nanti saja" : "Batal"}</button>
        </div>
      </form>
    </motion.div>
  );
}
