import React, { useMemo } from "react";
import { Link } from "react-router-dom";
import { isADRName } from "../MatchSpotlight/MatchSpotlight";
import "./topThree.css";

/* ==========================================================================
   TOP 3 DE UM TIPO DE JOGO (amistosos ou campeonatos)
   Artilharia · Assistências · Paredões, só os 3 primeiros de cada,
   com foto quadrada e nome. Conta só os jogadores do ADR.
   <TopThree matches={jogosDoTipo} players={players} />
   ========================================================================== */

const firstName = (p) =>
  p?.nickname || String(p?.name || "").trim().split(/\s+/)[0] || "Jogador";

const adrSideOf = (m) =>
  isADRName(m.teamB?.name) && !isADRName(m.teamA?.name) ? "B" : "A";

export const topThreeOf = (matches = [], players = []) => {
  const byId = Object.fromEntries(players.map((p) => [String(p.id), p]));
  const goals = {};
  const assists = {};
  const gk = {}; // id -> { games, against }
  const add = (obj, id) => {
    if (!byId[id]) return; // convidado / adversário fica de fora
    obj[id] = (obj[id] || 0) + 1;
  };

  matches.forEach((m) => {
    const side = adrSideOf(m);
    let against = 0;
    (m.events || []).forEach((e) => {
      if (e.type === "GOAL" && e.team === side) {
        add(goals, String(e.playerId));
        if (e.assistId) add(assists, String(e.assistId));
      }
      if (e.type === "ASSIST" && e.team === side) add(assists, String(e.playerId));
      if ((e.type === "GOAL" && e.team !== side) || (e.type === "OWN_GOAL" && e.team === side))
        against += 1;
    });
    const gkId = String(m[side === "A" ? "teamA" : "teamB"]?.goalkeeperId || "");
    if (byId[gkId]) {
      gk[gkId] = gk[gkId] || { games: 0, against: 0 };
      gk[gkId].games += 1;
      gk[gkId].against += against;
    }
  });

  const top = (obj, unit) =>
    Object.entries(obj)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([id, n]) => ({
        player: byId[id],
        value: n,
        label: n === 1 ? unit[0] : unit[1],
      }));

  const keepers = Object.entries(gk)
    .map(([id, g]) => ({ id, ...g, avg: g.against / g.games }))
    .sort((a, b) => a.avg - b.avg || b.games - a.games)
    .slice(0, 3)
    .map((g) => ({
      player: byId[g.id],
      value: g.avg.toFixed(1).replace(".", ","),
      label: `sofridos/jogo · ${g.games} ${g.games === 1 ? "jogo" : "jogos"}`,
    }));

  return {
    goals: top(goals, ["gol", "gols"]),
    assists: top(assists, ["assist.", "assists"]),
    keepers,
  };
};

const Column = ({ title, rows, empty }) => (
  <div className="t3-col">
    <h4 className="t3-title">{title}</h4>
    {rows.length === 0 ? (
      <p className="t3-empty">{empty}</p>
    ) : (
      <ol className="t3-list">
        {rows.map((r, i) => (
          <li key={r.player.id} className={`t3-item pos-${i + 1}`}>
            <Link to={`/player/${r.player.id}`} className="t3-link">
              <span className="t3-pos">{i + 1}</span>
              <span className="t3-photo">
                <img src={r.player.photo || "/players/default.png"} alt="" loading="lazy" />
              </span>
              <span className="t3-name">{firstName(r.player)}</span>
              <span className="t3-value">
                <b>{r.value}</b>
                <small>{r.label}</small>
              </span>
            </Link>
          </li>
        ))}
      </ol>
    )}
  </div>
);

export default function TopThree({ matches = [], players = [] }) {
  const t = useMemo(() => topThreeOf(matches, players), [matches, players]);
  return (
    <div className="t3-grid">
      <Column title="Artilharia" rows={t.goals} empty="Ninguém marcou ainda." />
      <Column title="Assistências" rows={t.assists} empty="Nenhuma assistência ainda." />
      <Column title="Paredões" rows={t.keepers} empty="Sem goleiro marcado nos jogos." />
    </div>
  );
}
