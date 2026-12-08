import React from "react";
import { Link } from "react-router-dom";
import { FORMATIONS_DATA } from "../../../data/formationsConfig";
import {
  isMultiGameMatch,
  tacticalForGame,
} from "../../../components/matchpages/FriendlyGame/friendlyGameView";
import "./matchSpotlight.css";

/* ==========================================================================
   ÚLTIMO JOGO (amistoso ou campeonato)
   - placar com as logos dos dois times
   - forma recente (últimos 5)
   - escalação inicial do ADR desenhada no campo
   ========================================================================== */

const ADR_NAMES = /^(o\s+)?adr\b|\badr$|amigos do renzo/i;
export const isADRName = (n) => ADR_NAMES.test(String(n || "").trim());

const pad2 = (n) => String(n).padStart(2, "0");
export const dayISO = (m) => {
  const d = m?.date;
  if (!d) return "";
  if (typeof d === "string") {
    const iso = d.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (iso) return iso[0];
    const br = d.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (br) return `${br[3]}-${pad2(br[2])}-${pad2(br[1])}`;
  }
  const dt =
    typeof d?.toDate === "function"
      ? d.toDate()
      : d?.seconds
        ? new Date(d.seconds * 1000)
        : new Date(d);
  return Number.isNaN(dt.getTime())
    ? ""
    : `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
};
const fmtDay = (iso) => (iso ? iso.split("-").reverse().join("/") : "");

const slotsOf = (key) =>
  ["FUT4", "FUT5", "FUT6", "FUT7", "FUT8"]
    .map((g) => FORMATIONS_DATA[g]?.[key])
    .find(Boolean)?.slots || [];

const formationShort = (key) => {
  const m = String(key || "").match(/(\d+(?:-\d+)+)/);
  return m ? m[1] : "";
};

const goalsOf = (m, side) =>
  (m.events || []).filter(
    (e) =>
      (e.type === "GOAL" && e.team === side) ||
      (e.type === "OWN_GOAL" && e.team !== side),
  ).length;

const penGoals = (m, side) =>
  (m.penalties?.[side] || []).filter(
    (p) => p === "goal" || p?.result === "goal",
  ).length;

/** resumo de uma partida do calendário, do ponto de vista do ADR */
export const summarizeMatch = (m) => {
  if (!m) return null;
  const adr = isADRName(m.teamB?.name) && !isADRName(m.teamA?.name) ? "B" : "A";
  const opp = adr === "A" ? "B" : "A";
  const gf = goalsOf(m, adr);
  const ga = goalsOf(m, opp);
  const hasPens = (m.penalties?.A?.length || 0) + (m.penalties?.B?.length || 0) > 0;
  const pf = penGoals(m, adr);
  const pa = penGoals(m, opp);
  let outcome = gf > ga ? "W" : gf < ga ? "L" : "D";
  if (outcome === "D" && hasPens) outcome = pf > pa ? "W" : pf < pa ? "L" : "D";
  const team = (s) => m[s === "A" ? "teamA" : "teamB"] || {};
  return {
    id: m.id,
    date: dayISO(m),
    adrSide: adr,
    adr: { name: team(adr).name || "ADR", logo: team(adr).logo || "/logo.png" },
    opp: { name: team(opp).name || "Adversário", logo: team(opp).logo || "" },
    gf,
    ga,
    pens: hasPens ? `${pf}–${pa} nos pênaltis` : "",
    outcome,
    match: m,
  };
};

/** escalação inicial (jogo 1) do ADR: formação + slot -> jogador */
const lineupOf = (m, adrSide) => {
  if (!m) return null;
  if (adrSide === "A" && m.friendlyGames?.length) {
    const g = m.friendlyGames[0] || {};
    const formation = g.formation || "5_JOG_2-1-1";
    const tactical = isMultiGameMatch(m)
      ? tacticalForGame(m, 1, slotsOf, (i) => m.friendlyGames?.[i])
      : g.tactical || {};
    if (Object.values(tactical).some(Boolean)) return { formation, tactical };
  }
  return null;
};

const firstName = (p) =>
  p?.nickname || String(p?.name || "").trim().split(/\s+/)[0] || "";

const Crest = ({ logo, name }) =>
  logo ? (
    <img className="msp-crest-img" src={logo} alt="" loading="lazy" />
  ) : (
    <span className="msp-crest-txt" aria-hidden="true">
      {String(name || "?")
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0])
        .join("")
        .toUpperCase()}
    </span>
  );

/* ---------- campo com a escalação ---------- */
export function LineupPitch({ formation, tactical, players = [] }) {
  const byId = Object.fromEntries(players.map((p) => [String(p.id), p]));
  const slots = slotsOf(formation);
  return (
    <div className="msp-pitch" aria-label="Escalação inicial">
      <svg className="msp-pitch-lines" viewBox="0 0 100 125" preserveAspectRatio="none" aria-hidden="true">
        <rect x="3" y="3" width="94" height="119" />
        <path d="M3 3H97" />
        <path d="M30 122V104H70V122M40 122V114H60V122" />
        <path d="M30 3a20 20 0 0 0 40 0" />
        <circle cx="50" cy="108" r="0.8" />
      </svg>
      {slots.map((s) => {
        const p = byId[String(tactical?.[s.id])];
        if (!p) return null;
        const x = parseFloat(s.x) || 50;
        const y = parseFloat(s.y) || 50;
        return (
          <Link
            key={s.id}
            to={`/player/${p.id}`}
            className="msp-token"
            style={{ left: `${x}%`, top: `${y}%` }}
          >
            <span className="msp-token-photo">
              <img src={p.photo || "/players/default.png"} alt="" loading="lazy" />
            </span>
            <span className="msp-token-name">{firstName(p)}</span>
          </Link>
        );
      })}
      <span className="msp-pitch-form">{formationShort(formation)}</span>
    </div>
  );
}

const OUT = {
  W: { txt: "Vitória", cls: "is-w" },
  D: { txt: "Empate", cls: "is-d" },
  L: { txt: "Derrota", cls: "is-l" },
};

/**
 * <MatchSpotlight kind="Amistoso" last={summary} form={[summaries]} players />
 * last.match pode faltar (jogo da chave do campeonato): aí não tem link nem escalação.
 */
export default function MatchSpotlight({
  kind = "Amistoso",
  last,
  form = [],
  players = [],
  extraLabel,
  emptyText = "Nenhum jogo registrado ainda.",
}) {
  if (!last) {
    return (
      <section className="msp-card is-empty">
        <p className="msp-empty">{emptyText}</p>
      </section>
    );
  }

  const lineup = last.match ? lineupOf(last.match, last.adrSide) : null;
  const o = OUT[last.outcome] || OUT.D;

  const Score = (
    <div className="msp-score">
      <div className="msp-team">
        <span className="msp-crest">
          <Crest logo={last.adr.logo} name={last.adr.name} />
        </span>
        <b>{last.adr.name}</b>
      </div>
      <div className="msp-result">
        <span className="msp-nums">
          {last.gf}
          <i>×</i>
          {last.ga}
        </span>
        {last.pens && <small className="msp-pens">{last.pens}</small>}
        <span className={`msp-outcome ${o.cls}`}>{o.txt}</span>
      </div>
      <div className="msp-team">
        <span className="msp-crest">
          <Crest logo={last.opp.logo} name={last.opp.name} />
        </span>
        <b>{last.opp.name}</b>
      </div>
    </div>
  );

  return (
    <section className={`msp-card ${lineup ? "has-lineup" : ""}`}>
      <div className="msp-main">
        <span className="msp-kicker">
          Último {kind.toLowerCase()}
          {last.date ? ` · ${fmtDay(last.date)}` : ""}
          {extraLabel ? ` · ${extraLabel}` : ""}
        </span>

        {last.match?.id ? (
          <Link to={`/match/${last.match.id}`} className="msp-score-link">
            {Score}
          </Link>
        ) : (
          Score
        )}

        <div className="msp-opp-big" aria-hidden="true">
          <Crest logo={last.opp.logo} name={last.opp.name} />
        </div>

        {form.length > 0 && (
          <div className="msp-form">
            <span className="msp-form-label">Últimos {form.length}</span>
            <div className="msp-form-row">
              {form.map((f, i) => (
                <span
                  key={i}
                  className={`msp-form-dot ${(OUT[f.outcome] || OUT.D).cls}`}
                  title={`${fmtDay(f.date)} · ${f.adr.name} ${f.gf}×${f.ga} ${f.opp.name}`}
                >
                  {f.outcome === "W" ? "V" : f.outcome === "L" ? "D" : "E"}
                </span>
              ))}
            </div>
          </div>
        )}

        {last.match?.id && (
          <Link to={`/match/${last.match.id}`} className="msp-more">
            Ver a partida
          </Link>
        )}
      </div>

      {lineup && (
        <div className="msp-lineup">
          <span className="msp-kicker">Escalação inicial</span>
          <LineupPitch
            formation={lineup.formation}
            tactical={lineup.tactical}
            players={players}
          />
        </div>
      )}
    </section>
  );
}
