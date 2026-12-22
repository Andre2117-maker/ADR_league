import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { renderNodeBlob } from "../../../utils/exportImage";
import ExportResult from "./ExportResult";
import { seasonOfDay } from "../../../utils/matchStats";
import "./daysummary.css"; // janela (modal) igual à do Giro do dia
import "./posterThemes.css";
import { POSTER_BG, POSTER_LOGO, StylePicker, usePosterStyle } from "./posterStyle";
import { anonEm } from "../../../utils/anonimo";

/* ==========================================================================
   LÍDERES — imagem 1080 x 1350 (4:5) com o líder de cada número
   Esquerda: artilheiro · Direita: líder de assistências (dá para trocar
   o número de cada lado: gols, assistências, pontos, vitórias, jogos).

   A conta é a MESMA da tabela da Home: treinos + eventos oficiais,
   até o dia escolhido (inclusive), mais os números manuais da temporada.
   Empate: quem tem menos jogos fica na frente; o admin pode trocar o jogador.

   Só aparece para admin:
     <LeadersExport matches={matches} players={players} isAdmin={isAdmin} />
   ========================================================================== */

const dayOf = (m) => {
  const d = m?.date;
  if (!d) return "";
  if (typeof d === "string") {
    const iso = d.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (iso) return iso[0];
    const br = d.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (br) return `${br[3]}-${br[2].padStart(2, "0")}-${br[1].padStart(2, "0")}`;
  }
  const dt =
    typeof d?.toDate === "function"
      ? d.toDate()
      : d?.seconds
        ? new Date(d.seconds * 1000)
        : new Date(d);
  if (Number.isNaN(dt.getTime())) return "";
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
};

const fmtDay = (iso) => iso.split("-").reverse().join("/");

const CATS = [
  { id: "goals", label: "Gols", short: "GOLS" },
  { id: "assists", label: "Assistências", short: "ASSIST" },
  { id: "points", label: "Pontos", short: "PONTOS" },
  { id: "wins", label: "Vitórias", short: "VITÓRIAS" },
  { id: "games", label: "Jogos", short: "JOGOS" },
];
const CAT = Object.fromEntries(CATS.map((c) => [c.id, c]));

const isRankingMatch = (m) => {
  const type = String(m.type || "TREINO").toUpperCase();
  return type === "TREINO" || (type === "EVENTO" && m.isOfficial !== false);
};

const has = (list, id) => (list || []).some((x) => String(x) === id);

/* números de um jogador numa lista de partidas (cópia da conta da Home) */
const statsOf = (player, list, year) => {
  const id = String(player.id);
  let goals = 0;
  let assists = 0;
  let wins = 0;
  let draws = 0;
  let games = 0;

  list.forEach((m) => {
    const isA = has(m.teamA?.players, id) || has(m.actualParticipantsA, id);
    const isB = has(m.teamB?.players, id) || has(m.actualParticipantsB, id);
    if (!isA && !isB) return;
    games++;
    const side = isA ? "A" : "B";
    const ev = m.events || [];
    ev.forEach((e) => {
      if (e.type === "GOAL" && String(e.playerId) === id) goals++;
      if (
        (e.type === "ASSIST" && String(e.playerId) === id) ||
        (e.type === "GOAL" && String(e.assistId) === id)
      )
        assists++;
    });
    const winner = m.penaltiesWinner || m.winner;
    if (winner) {
      if (String(winner).toUpperCase() === side) wins++;
    } else {
      let a = 0;
      let b = 0;
      ev.forEach((e) => {
        if ((e.type === "GOAL" && e.team === "A") || (e.type === "OWN_GOAL" && e.team === "B")) a++;
        if ((e.type === "GOAL" && e.team === "B") || (e.type === "OWN_GOAL" && e.team === "A")) b++;
      });
      if (a === b) draws++;
      else if ((a > b && isA) || (b > a && !isA)) wins++;
    }
  });

  const manual = player.statsBySeason?.[year] || {};
  return {
    id,
    goals: goals + Number(manual.goals || 0),
    assists: assists + Number(manual.assists || 0),
    games: games + Number(manual.matches || manual.games || 0),
    wins,
    points: wins * 3 + draws,
  };
};

const shortName = (p) =>
  p ? p.nickname || String(p.name || "").trim().split(/\s+/)[0] || "Jogador" : "—";

export default function LeadersExport({
  matches = [],
  players = [],
  date,
  isAdmin = false,
  buttonLabel = "Líderes",
}) {
  const [open, setOpen] = useState(false);
  const [style, setStyle] = usePosterStyle(open);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const posterRef = useRef(null);

  const byId = useMemo(
    () => Object.fromEntries(players.map((p) => [String(p.id), p])),
    [players],
  );

  /* ---------- dia ---------- */
  const days = useMemo(
    () => [...new Set(matches.map(dayOf).filter(Boolean))].sort().reverse(),
    [matches],
  );
  const [day, setDay] = useState("");
  useEffect(() => {
    if (open) setDay(date && days.includes(date) ? date : days[0] || "");
  }, [open, date, days]);

  const year = seasonOfDay(day);
  const seasonDayNumber = useMemo(() => {
    if (!day) return 0;
    return days.filter((d) => seasonOfDay(d) === year).sort().indexOf(day) + 1;
  }, [days, day, year]);

  /* ---------- números até o dia escolhido ---------- */
  const rows = useMemo(() => {
    if (!day) return [];
    const list = matches.filter((m) => {
      const d = dayOf(m);
      return isRankingMatch(m) && d && seasonOfDay(d) === year && d <= day;
    });
    return players
      .filter((p) => !anonEm(p, year) && p.name)
      .map((p) => statsOf(p, list, year));
  }, [matches, players, day, year]);

  const rankBy = (cat) =>
    [...rows].sort(
      (a, b) =>
        b[cat] - a[cat] ||
        (cat === "games" ? 0 : a.games - b.games) ||
        String(byId[a.id]?.name || "").localeCompare(String(byId[b.id]?.name || ""), "pt-BR"),
    );

  /* ---------- opções ---------- */
  const [catL, setCatL] = useState("goals");
  const [catR, setCatR] = useState("assists");
  const [pickL, setPickL] = useState("");
  const [pickR, setPickR] = useState("");
  const [title, setTitle] = useState("LÍDERES");
  const [footer, setFooter] = useState("ADRscore");
  // legenda embaixo do título: "ADR LEAGUE" + destaque ("22º DIA")
  const [subA, setSubA] = useState("ADR LEAGUE");
  const [subB, setSubB] = useState(null); // null = automático (Nº DIA)
  useEffect(() => setSubB(null), [day]);
  const subBText = subB ?? `${seasonDayNumber}º DIA`;
  useEffect(() => setPickL(""), [catL, day]);
  useEffect(() => setPickR(""), [catR, day]);

  const rankL = useMemo(() => rankBy(catL), [rows, catL]); // eslint-disable-line react-hooks/exhaustive-deps
  const rankR = useMemo(() => rankBy(catR), [rows, catR]); // eslint-disable-line react-hooks/exhaustive-deps
  const left = rows.find((r) => r.id === pickL) || rankL[0];
  const right = rows.find((r) => r.id === pickR) || rankR[0];
  const tieL = rankL.length > 1 && rankL[1][catL] === rankL[0][catL];
  const tieR = rankR.length > 1 && rankR[1][catR] === rankR[0][catR];

  /* ---------- janela ---------- */
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  // prévia encolhe para caber na tela (a imagem sai sempre no tamanho cheio)
  const previewRef = useRef(null);
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    if (!open) return undefined;
    const el = previewRef.current;
    if (!el) return undefined;
    const fit = () => setScale(Math.min(1, (el.clientWidth - 16) / 540));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [open]);

  // 1º passo: só gera a imagem (o compartilhar vem num toque novo)
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!open) setResult(null);
  }, [open]);
  const handleExport = async () => {
    setBusy(true);
    setMsg("");
    try {
      const blob = await renderNodeBlob(posterRef.current, {
        background: POSTER_BG[style],
        scale: 2,
      });
      setResult(blob);
    } catch (err) {
      console.error("Erro ao gerar os líderes:", err);
      setMsg("Não foi possível gerar a imagem.");
    } finally {
      setBusy(false);
    }
  };

  const Side = ({ r, cat }) => {
    const p = r ? byId[r.id] : null;
    return (
      <div className="ld-col">
        <span className="ld-cat">{CAT[cat].short}</span>
        <div className="ld-hex">
          <div className="ld-hex-in">
            {p?.photo ? <img src={p.photo} alt="" /> : <i />}
          </div>
        </div>
        <strong className="ld-name">{shortName(p)}</strong>
        <span className="ld-games">
          {r ? `${r.games} ${r.games === 1 ? "JOGO" : "JOGOS"}` : ""}
        </span>
        <span className="ld-value">{r ? r[cat] : 0}</span>
      </div>
    );
  };

  const sideControls = ({ label, cat, setCat, pick, setPick, rank, tie }) => (
    <div className="ld-side-ctl">
      <b>{label}</b>
      <label>
        <span>Número</span>
        <select value={cat} onChange={(e) => setCat(e.target.value)}>
          {CATS.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span>Jogador{tie ? " (empate no 1º)" : ""}</span>
        <select value={pick} onChange={(e) => setPick(e.target.value)}>
          <option value="">Automático · {shortName(byId[rank[0]?.id])}</option>
          {rank.slice(0, 15).map((r) => (
            <option key={r.id} value={r.id}>
              {byId[r.id]?.name} ({r[cat]})
            </option>
          ))}
        </select>
      </label>
    </div>
  );

  const modal = open
    ? createPortal(
        <div className="gd-overlay" onClick={() => setOpen(false)}>
          <div
            className="gd-modal"
            role="dialog"
            aria-label="Líderes"
            onClick={(e) => e.stopPropagation()}
          >
            <header className="gd-modal-head">
              <span>Líderes</span>
              <button type="button" className="gd-x" onClick={() => setOpen(false)} aria-label="Fechar">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </header>

            <div className="gd-controls">
              <StylePicker value={style} onChange={setStyle} />
              <label>
                <span>Até o dia</span>
                <select value={day} onChange={(e) => setDay(e.target.value)}>
                  {days.map((d) => (
                    <option key={d} value={d}>
                      {fmtDay(d)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>Título</span>
                <input
                  type="text"
                  className="gd-title-input"
                  value={title}
                  maxLength={12}
                  onChange={(e) => setTitle(e.target.value.toUpperCase())}
                />
              </label>
              {sideControls({ label: "Lado esquerdo", cat: catL, setCat: setCatL, pick: pickL, setPick: setPickL, rank: rankL, tie: tieL })}
              {sideControls({ label: "Lado direito", cat: catR, setCat: setCatR, pick: pickR, setPick: setPickR, rank: rankR, tie: tieR })}
              <label>
                <span>Legenda</span>
                <input
                  type="text"
                  className="gd-title-input"
                  value={subA}
                  maxLength={24}
                  onChange={(e) => setSubA(e.target.value.toUpperCase())}
                />
              </label>
              <label>
                <span>Destaque da legenda</span>
                <input
                  type="text"
                  className="gd-title-input"
                  value={subBText}
                  maxLength={20}
                  onChange={(e) => setSubB(e.target.value.toUpperCase())}
                />
              </label>
              <label>
                <span>Rodapé</span>
                <input
                  type="text"
                  className="gd-title-input"
                  value={footer}
                  maxLength={24}
                  onChange={(e) => setFooter(e.target.value)}
                />
              </label>
            </div>

            {/* PRÉVIA (é exatamente o que vira imagem) */}
            <div className="ld-preview" ref={previewRef}>
              <div
                className="ld-scaler"
                style={{ transform: `scale(${scale})`, marginBottom: `${(scale - 1) * 675}px` }}
              >
                <div className={`ld-poster ps-${style}`} ref={posterRef}>
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                    <i key={i} className={`ld-deco d${i}`} aria-hidden="true" />
                  ))}
                  <header className="ld-head">
                    <h1 className="ld-title">{title}</h1>
                    {(subA || subBText) && (
                      <p className="ld-sub">
                        {subA}
                        {subA && subBText ? " " : ""}
                        {subBText && <b>{subBText}</b>}
                      </p>
                    )}
                  </header>
                  <div className="ld-body">
                    <Side r={left} cat={catL} />
                    <div className="ld-mid">
                      <span className="ld-logo">
                        <img src={POSTER_LOGO[style]} alt="" />
                      </span>
                      <i className="ld-line" />
                    </div>
                    <Side r={right} cat={catR} />
                  </div>
                  {footer && <footer className="ld-foot">{footer}</footer>}
                </div>
              </div>
            </div>

            <button
              type="button"
              className="gd-download"
              onClick={handleExport}
              disabled={busy || !rows.length}
            >
              {busy ? "GERANDO A IMAGEM..." : "GERAR IMAGEM"}
            </button>
            {msg && <p className="gd-msg">{msg}</p>}
            {result && (
              <ExportResult
                blob={result}
                filename={`lideres-${day}-${style}.png`}
                title={title}
                onClose={() => setResult(null)}
              />
            )}
          </div>
        </div>,
        document.body,
      )
    : null;

  if (!isAdmin) return null;

  return (
    <>
      <button type="button" className="gd-open ld-open" onClick={() => setOpen(true)} disabled={!days.length}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v1.5A3.5 3.5 0 0 0 7.5 11M17 6h3v1.5a3.5 3.5 0 0 1-3.5 3.5M12 14v3.5M8.5 20.5h7M9.5 17.5h5v3h-5z" />
        </svg>
        {buttonLabel}
      </button>
      {modal}
    </>
  );
}
