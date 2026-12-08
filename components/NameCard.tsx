"use client";

import { lioSrc } from "./Lio";

/** Stiker kartu nama: Lio mengacungkan jempol di samping nama anak (hadiah "Tulis namaku"). */
export default function NameCard({ name, className = "" }: { name: string; className?: string }) {
  return (
    <div className={`name-card ${className}`}>
      <img src={lioSrc("jempol")} alt="" draggable={false} />
      <span className="nc-text">
        <small>Namaku</small>
        <b>{name}</b>
      </span>
    </div>
  );
}
