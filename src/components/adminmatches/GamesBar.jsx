import React from "react";
import AmIcon from "./AmIcon";
import { gameReachedLimit } from "./adminMatchesUtils";

/**
 * Amistoso em vários jogos: abas "Jogo 1, 2, 3..." com o placar de cada um.
 * Tudo que for registrado (gol, cartão, substituição) entra no jogo aberto.
 */
export default function GamesBar({
  games,
  current,
  goalLimit,
  teamName,
  onSelect,
  onStartNext,
  onRemoveLast,
}) {
  const cur = games[current - 1];
  const finished = gameReachedLimit(cur, goalLimit);
  const isLast = current === games.length;
  const winner = cur && (cur.a > cur.b ? "A" : cur.b > cur.a ? "B" : null);

  return (
    <div className="am-panel am-games">
      <div className="am-panel-head">
        <span className="am-kicker">
          {goalLimit ? `JOGOS DE ${goalLimit} GOLS` : "JOGOS SEM LIMITE DE GOLS"}
        </span>
        <h2>Jogo {current}</h2>
      </div>

      <div className="am-games-tabs" role="tablist">
        {games.map((g) => {
          const done = gameReachedLimit(g, goalLimit);
          const empty = g.events.length === 0;
          return (
            <button
              key={g.n}
              type="button"
              role="tab"
              aria-selected={g.n === current}
              className={`am-game ${g.n === current ? "is-on" : ""} ${done ? "is-done" : ""} ${empty ? "is-empty" : ""}`}
              onClick={() => onSelect(g.n)}
            >
              <span className="am-game-n">Jogo {g.n}</span>
              <span className="am-game-score">
                <b className={g.a > g.b ? "win" : ""}>{g.a}</b>
                <i>×</i>
                <b className={g.b > g.a ? "win" : ""}>{g.b}</b>
              </span>
              {done && <AmIcon n="check" className="am-game-done" />}
            </button>
          );
        })}
        <button
          type="button"
          className="am-game am-game-add"
          onClick={onStartNext}
          aria-label="Adicionar jogo"
        >
          <AmIcon n="plus" />
          <span className="am-game-n">Jogo</span>
        </button>
      </div>

      {finished ? (
        <div className="am-game-end">
          <AmIcon n="flag" />
          <p>
            <b>Jogo {current} terminou</b>
            <span>
              {winner ? `${teamName(winner)} venceu ` : "Empate "}
              {cur.a} × {cur.b}
            </span>
          </p>
          <button
            type="button"
            className="am-btn am-btn-primary"
            onClick={isLast ? onStartNext : () => onSelect(current + 1)}
          >
            <AmIcon n="play" />
            {isLast ? `Começar Jogo ${current + 1}` : `Ir pro Jogo ${current + 1}`}
          </button>
        </div>
      ) : (
        <p className="am-hint am-games-hint">
          Gols, cartões e substituições entram no <b>Jogo {current}</b>. Quem
          termina um jogo em campo começa o próximo.
          {current > 1 && cur?.events.every((e) => e.type === "SUB" || e.type === "GK_CHANGE") && (
            <>
              {" "}
              <b>Antes do primeiro lance</b>, as trocas valem como mudança de
              escalação: quem entra é titular do Jogo {current}.
            </>
          )}
        </p>
      )}

      {isLast && games.length > 1 && cur?.events.length === 0 && (
        <button
          type="button"
          className="am-chip am-chip-danger am-games-remove"
          onClick={onRemoveLast}
        >
          <AmIcon n="trash" /> Remover Jogo {current}
        </button>
      )}
    </div>
  );
}
