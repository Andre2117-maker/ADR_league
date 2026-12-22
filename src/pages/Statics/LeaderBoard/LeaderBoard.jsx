import React from "react";
import { Link } from "react-router-dom";
import "./leaderboard.css";
import { anonEm } from "../../../utils/anonimo";

/* ==========================================================================
   CATEGORIA DAS ESTATÍSTICAS (Artilharia, Assistências, Paredões)
   Esquerda: título + top 10 (o 1º num cartão de destaque).
   Fundo: foto do 1º lugar comemorando, de corpo inteiro (campo
   `celebrationPhoto`, Admin > Fotos > COMEMORAÇÃO). A página mostra da
   cintura para cima. Sem ela, aparece o nome do líder gigante ao fundo.

   rows: [{ player, value, valueLabel, sub }]
   ========================================================================== */

const firstName = (p) =>
  p?.nickname || String(p?.name || "").trim().split(/\s+/)[0] || "Jogador";

const DEFAULT_AVATAR = "/players/default.png";

export default function LeaderBoard({
  kicker,
  title,
  subtitle,
  rows = [],
  emptyText = "Ainda sem dados nesta temporada.",
  side = "left", // lado da lista (alternar deixa a página com ritmo)
  info, // texto opcional de "como funciona"
}) {
  const leader = rows[0]?.player;
  // foto de corpo inteiro comemorando: mostra da cintura para cima, no fundo
  const celebration = leader?.celebrationPhoto;
  const hero = celebration;

  return (
    <section
      className={`lb-block side-${side} ${celebration ? "has-celebration" : "no-photo"} ${rows.length ? "" : "is-empty"}`}
      aria-label={title}
    >
      {/* fundo: o 1º lugar comemorando */}
      {hero ? (
        <div className="lb-hero" aria-hidden="true">
          <img src={hero} alt="" loading="lazy" />
        </div>
      ) : (
        rows.length > 0 && (
          // ainda sem foto de comemoração: nome do líder gigante e apagado
          <div className="lb-watermark" aria-hidden="true">
            {firstName(leader)}
          </div>
        )
      )}
      <div className="lb-shade" aria-hidden="true" />

      <div className="lb-content">
        <header className="lb-head">
          {kicker && <span className="lb-kicker">{kicker}</span>}
          <h2 className="lb-title">{title}</h2>
          {subtitle && <p className="lb-subtitle">{subtitle}</p>}
        </header>

        {rows.length === 0 ? (
          <p className="lb-empty">{emptyText}</p>
        ) : (
          <ol className="lb-list">
            {rows.map((r, i) => {
              const p = r.player;
              return (
                <li key={p.id} className={`lb-item ${i === 0 ? "is-first" : ""}`}>
                  <Link to={`/player/${p.id}`} className="lb-link">
                    <span className="lb-pos">{i + 1}</span>
                    <span className="lb-photo">
                      <img src={p.photo || DEFAULT_AVATAR} alt="" loading="lazy" />
                    </span>
                    <span className="lb-text">
                      <b className="lb-name">{firstName(p)}</b>
                      {r.sub && <small className="lb-sub">{r.sub}</small>}
                    </span>
                    <span className="lb-value">
                      <b>{r.value}</b>
                      {r.valueLabel && <small>{r.valueLabel}</small>}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        )}

        {info && <p className="lb-info">{info}</p>}
      </div>
    </section>
  );
}

/* ==========================================================================
   PAREDÕES — a mesma conta do card da Home (TopGoalkeepersCard):
   treinos, mínimo de 25% dos jogos do goleiro que mais atuou (mín. 2),
   média de gols sofridos "ponderada" pela média da liga.
   ========================================================================== */
export const rankGoalkeepers = (players = [], matches = [], season = null) => {
  const raw = players
    .filter((p) => !anonEm(p, season))
    .map((player) => {
      let cleanSheets = 0;
      let against = 0;
      let games = 0;
      matches.forEach((m) => {
        if (String(m.type || "TREINO").toUpperCase() !== "TREINO") return;
        const isA = String(m.teamA?.goalkeeperId) === String(player.id);
        const isB = String(m.teamB?.goalkeeperId) === String(player.id);
        if (!isA && !isB) return;
        games++;
        const ev = m.events || [];
        const goals = ev.filter((e) =>
          isA
            ? (e.type === "GOAL" && e.team === "B") || (e.type === "OWN_GOAL" && e.team === "A")
            : (e.type === "GOAL" && e.team === "A") || (e.type === "OWN_GOAL" && e.team === "B"),
        ).length;
        against += goals;
        if (goals === 0) cleanSheets++;
      });
      return { player, cleanSheets, against, games, mgs: games ? against / games : 999 };
    })
    .filter((r) => r.games > 0);

  const maxGames = raw.reduce((m, r) => Math.max(m, r.games), 0);
  const minGames = Math.max(2, Math.floor(maxGames * 0.25));
  const totGames = raw.reduce((a, r) => a + r.games, 0);
  const totGoals = raw.reduce((a, r) => a + r.against, 0);
  const leagueAvg = totGames ? totGoals / totGames : 1.5;
  const W = 5;

  return raw
    .filter((r) => r.games >= minGames)
    .map((r) => ({
      ...r,
      score: Number(((r.against + W * leagueAvg) / (r.games + W)).toFixed(2)),
    }))
    .sort(
      (a, b) =>
        a.score - b.score ||
        b.cleanSheets - a.cleanSheets ||
        b.games - a.games ||
        a.mgs - b.mgs,
    );
};
