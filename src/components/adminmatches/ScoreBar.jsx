import React from "react";
import { fmtClock } from "./adminMatchesUtils";
import LogoADR from "../../assets/logo.png";

/**
 * Placar fixo no topo + relógio. Em amistoso de vários jogos mostra
 * também o placar do jogo aberto (o grande é a soma de todos).
 */
export default function ScoreBar({
  teamA,
  teamB,
  goalsA,
  goalsB,
  pensA,
  pensB,
  isDraw,
  game,
  clock,
  seconds,
  minute,
  showClock,
  setShowClock,
  toggle,
  adjust,
  reset,
  autoMinute,
  setAutoMinute,
}) {
  return (
    <>
      <div className="am-scorebar">
        <div className="am-sb-team">
          <img src={teamA.logo || LogoADR} alt="" />
          <span>{teamA.name}</span>
        </div>
        <div className="am-sb-score">
          <b>{goalsA}</b>
          <i>×</i>
          <b>{goalsB}</b>
          {isDraw && (pensA > 0 || pensB > 0) && (
            <small>
              pên. {pensA}–{pensB}
            </small>
          )}
        </div>
        <div className="am-sb-team am-sb-right">
          <span>{teamB.name}</span>
          <img src={teamB.logo || LogoADR} alt="" />
        </div>
        {game && (
          <span className="am-sb-game">
            Jogo {game.n} · {game.a}–{game.b}
            <em>total {goalsA}–{goalsB}</em>
          </span>
        )}
        <button
          type="button"
          className={`am-clock-chip ${clock.running ? "running" : ""}`}
          onClick={() => setShowClock((v) => !v)}
          aria-expanded={showClock}
        >
          {fmtClock(seconds)}
        </button>
      </div>

      {showClock && (
        <div className="am-clock-panel">
          <button
            type="button"
            className="am-btn am-btn-primary"
            onClick={() => {
              if (!clock.running) setShowClock(false);
              toggle();
            }}
          >
            {clock.running ? "Pausar" : "Iniciar"}
          </button>
          <button type="button" className="am-btn" onClick={() => adjust(-1)}>
            −1'
          </button>
          <button type="button" className="am-btn" onClick={() => adjust(1)}>
            +1'
          </button>
          <button type="button" className="am-btn am-btn-ghost" onClick={reset}>
            Zerar
          </button>
          <label className="am-switch am-switch-inline">
            <input
              type="checkbox"
              checked={autoMinute}
              onChange={(e) => setAutoMinute(e.target.checked)}
            />
            <span>
              <b>Minuto automático</b>
            </span>
          </label>
          <p className="am-hint">
            Com o relógio rodando, os lances entram direto no minuto{" "}
            <b>{minute}'</b>, sem perguntar.
            {game && " Ao começar um jogo novo o relógio volta pro zero."}
          </p>
        </div>
      )}
    </>
  );
}
