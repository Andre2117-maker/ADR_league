import React from "react";
import { scorersOf } from "./adminMatchesUtils";
import AmIcon from "./AmIcon";

const ScorerList = ({ list }) =>
  list.length ? (
    list.map((s) => (
      <span key={`${s.name}${s.og}`}>
        {s.name}
        {s.goals > 1 ? ` (${s.goals})` : ""}
        {s.og ? " GC" : ""}
      </span>
    ))
  ) : (
    <span className="am-muted">–</span>
  );

/**
 * Etapa "Fim": resultado, gol de ouro, goleiros e checklist antes de salvar.
 * (antes: AdminExtras)
 */
export default function FinishPanel({
  teamA,
  teamB,
  goalsA,
  goalsB,
  pensA,
  pensB,
  result,
  goldenGoalWinner,
  onGoldenGoal,
  gkStats,
  playersById,
  checklist,
  onGoStep,
  eventsCount,
  games = null,
}) {
  const names = { A: teamA.name || "Time A", B: teamB.name || "Time B" };
  const how = {
    normal: "no tempo normal",
    penalties: `nos pênaltis (${pensA} × ${pensB})`,
    golden: "no gol de ouro",
  };

  const gkLabel = (g) => (g.id ? playersById[g.id]?.name || "Jogador" : g.name);

  return (
    <div className="am-panel">
      <div className="am-panel-head">
        <span className="am-kicker">ETAPA FINAL</span>
        <h2>Conferir e salvar</h2>
      </div>

      {/* RESULTADO */}
      <div className="am-result">
        <div className="am-result-score">
          <span>{names.A}</span>
          <b>
            {goalsA} × {goalsB}
          </b>
          <span>{names.B}</span>
        </div>
        <p className={result.winner ? "am-result-win" : "am-result-pending"}>
          {result.winner
            ? `${names[result.winner]} vence ${how[result.how]}`
            : "Empate: defina o vencedor nos pênaltis ou no gol de ouro"}
        </p>
        <small className="am-muted">{eventsCount} lances registrados</small>
      </div>

      {/* JOGOS (amistoso em vários jogos) */}
      {games && (
        <>
          <label className="am-label">Jogo a jogo</label>
          <div className="am-games-sum">
            {games.map((g) => (
              <div key={g.n} className="am-games-sum-row">
                <span className="am-games-sum-n">Jogo {g.n}</span>
                <div className="am-games-sum-side">
                  <ScorerList list={scorersOf(g.events, "A", playersById)} />
                </div>
                <b
                  className={
                    g.a > g.b ? "win-a" : g.b > g.a ? "win-b" : "is-draw"
                  }
                >
                  {g.a} × {g.b}
                </b>
                <div className="am-games-sum-side am-games-sum-b">
                  <ScorerList list={scorersOf(g.events, "B", playersById)} />
                </div>
              </div>
            ))}
          </div>
          <p className="am-hint">
            Jogos ganhos: {names.A} {games.filter((g) => g.a > g.b).length} ×{" "}
            {games.filter((g) => g.b > g.a).length} {names.B}. O placar da
            partida é a soma dos gols.
          </p>
        </>
      )}

      {/* GOL DE OURO */}
      <label className="am-label"><AmIcon n="bolt" /> Gol de ouro</label>
      <p className="am-hint">Use se a partida foi decidida no gol de ouro: o time escolhido vence, independente do placar.</p>
      <div className="am-seg">
        <button type="button" className={!goldenGoalWinner ? "on" : ""} onClick={() => onGoldenGoal(null)}>
          Não houve
        </button>
        <button type="button" className={goldenGoalWinner === "A" ? "on" : ""} onClick={() => onGoldenGoal("A")}>
          {names.A}
        </button>
        <button type="button" className={goldenGoalWinner === "B" ? "on" : ""} onClick={() => onGoldenGoal("B")}>
          {names.B}
        </button>
      </div>

      {/* GOLEIROS */}
      <label className="am-label"><AmIcon n="glove" /> Goleiros (vai para a tabela)</label>
      <div className="am-gk-grid">
        {["A", "B"].map((side) => (
          <div key={side} className="am-gk-col">
            <small>{names[side]}</small>
            {(gkStats[side] || []).length === 0 ? (
              <span className="am-pill am-pill-warn">Sem goleiro definido</span>
            ) : (
              gkStats[side].map((g) => (
                <div key={g.id || g.name} className="am-gk-line">
                  <span>{gkLabel(g)}</span>
                  <b>{g.conceded} sofrido{g.conceded === 1 ? "" : "s"}</b>
                  {g.cleanSheet && <em>clean sheet</em>}
                </div>
              ))
            )}
          </div>
        ))}
      </div>

      {/* CHECKLIST */}
      <label className="am-label">Checklist</label>
      <ul className="am-check-list">
        {checklist.map((c) => (
          <li key={c.id || c.label}className={c.ok ? "ok" : c.required ? "bad" : "warn"}>
            <span>{c.ok ? <AmIcon n="check" /> : c.required ? <AmIcon n="x" /> : "!"}</span>
            <p>{c.label}</p>
            {!c.ok && c.step && (
              <button type="button" className="am-chip" onClick={() => onGoStep(c.step)}>
                Resolver
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
