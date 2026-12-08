import React, { useEffect, useState } from "react";
import "./statsTabs.css";

/* ==========================================================================
   ABAS DA PÁGINA DE ESTATÍSTICAS
   A aba fica no endereço (?aba=historia), então dá para mandar o link
   direto para uma parte da página.
   ========================================================================== */

const ICONS = {
  temporada: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  amistosos: "M7 4h10l-1 6H8zM12 10v5M8 20h8M10 15h4l1 5H9z",
  campeonatos:
    "M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v1.5A3.5 3.5 0 0 0 7.5 11M17 6h3v1.5a3.5 3.5 0 0 1-3.5 3.5M12 14v3.5M8.5 20.5h7",
  historia: "M12 7v5l3 2M3.5 12a8.5 8.5 0 1 0 2.5-6M3 4v4h4",
};

export const TAB_IDS = ["temporada", "amistosos", "campeonatos", "historia"];

const readTab = () => {
  try {
    const t = new URLSearchParams(window.location.search).get("aba");
    return TAB_IDS.includes(t) ? t : "temporada";
  } catch {
    return "temporada";
  }
};

/** aba atual, guardada na URL */
export const useStatsTab = () => {
  const [tab, setTab] = useState(readTab);

  useEffect(() => {
    const onPop = () => setTab(readTab());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const change = (t) => {
    setTab(t);
    try {
      const url = new URL(window.location.href);
      if (t === "temporada") url.searchParams.delete("aba");
      else url.searchParams.set("aba", t);
      window.history.replaceState(window.history.state, "", url);
    } catch {
      /* sem URL: só troca a aba */
    }
  };
  return [tab, change];
};

export function StatsTabs({ value, onChange, labels }) {
  return (
    <nav className="stt-bar" aria-label="Partes das estatísticas">
      <div className="stt-row" role="tablist">
        {TAB_IDS.map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={value === id}
            className={`stt-tab ${value === id ? "is-on" : ""}`}
            onClick={() => {
              onChange(id);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={ICONS[id]} />
            </svg>
            <span className="stt-label">{labels[id]?.label}</span>
            <small className="stt-hint">{labels[id]?.hint}</small>
          </button>
        ))}
      </div>
    </nav>
  );
}

/* Cabeçalho de cada aba: o que tem aqui, em uma linha */
export function TabIntro({ kicker, title, text }) {
  return (
    <header className="stt-intro">
      {kicker && <span className="stt-intro-kicker">{kicker}</span>}
      <h1 className="stt-intro-title">{title}</h1>
      {text && <p className="stt-intro-text">{text}</p>}
    </header>
  );
}

/* Faixa de números rápidos */
export function QuickStats({ items = [] }) {
  return (
    <div className="stt-quick">
      {items.map((it) => (
        <div key={it.label} className={`stt-quick-item ${it.tone || ""}`}>
          <strong>{it.value}</strong>
          <span>{it.label}</span>
          {it.sub && <small>{it.sub}</small>}
        </div>
      ))}
    </div>
  );
}
