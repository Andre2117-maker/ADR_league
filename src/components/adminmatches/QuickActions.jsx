import React from "react";
import AmIcon from "./AmIcon";

/**
 * Lance rápido (aba Lances): cada time tem Gol / GC / cartões / sub / goleiro,
 * e a lista de quem está em campo agora (toque num nome para substituir).
 * Adversário sem lista de jogadores: gol e GC entram com um toque, sem nome.
 */
export default function QuickActions({
  teamName,
  isExternalSide,
  oneTap = isExternalSide,
  onField,
  gkNow,
  gameLabel,
  clockRunning,
  onAction,
  onSubOut,
}) {
  return (
    <div className="am-panel am-quick">
      <div className="am-panel-head">
        <span className="am-kicker">
          LANCE RÁPIDO{gameLabel ? ` · ${gameLabel}` : ""}
        </span>
        <h2>Registrar sem trocar de aba</h2>
      </div>

      <div className="am-quick-grid">
        {["A", "B"].map((side) => {
          const ext = isExternalSide(side);
          const field = ext ? [] : onField(side);
          return (
            <div key={side} className="am-quick-col">
              <h4>{teamName(side)}</h4>

              <button
                type="button"
                className="amp-act amp-goal am-quick-goal"
                onClick={() => onAction(side, "GOAL")}
              >
                <AmIcon n="ball" /> Gol
                {oneTap(side) && (
                  <small className="am-quick-sub">um toque, sem nome</small>
                )}
              </button>

              <div className="am-quick-row">
                <button
                  type="button"
                  className="amp-act amp-og"
                  onClick={() => onAction(side, "OWN_GOAL")}
                >
                  GC
                </button>
                <button
                  type="button"
                  className="amp-act amp-yellow"
                  onClick={() => onAction(side, "YELLOW")}
                  aria-label="Cartão amarelo"
                >
                  <AmIcon n="card" className="am-ico-yellow" />
                </button>
                <button
                  type="button"
                  className="amp-act amp-red"
                  onClick={() => onAction(side, "RED")}
                  aria-label="Cartão vermelho"
                >
                  <AmIcon n="card" className="am-ico-red" />
                </button>
              </div>

              <div className="am-quick-row">
                {!ext && (
                  <button
                    type="button"
                    className="amp-act"
                    onClick={() => onAction(side, "SUB")}
                  >
                    <AmIcon n="swap" /> Sub
                  </button>
                )}
                <button
                  type="button"
                  className="amp-act"
                  onClick={() => onAction(side, "GK")}
                >
                  <AmIcon n="glove" /> Goleiro
                </button>
              </div>

              {!ext && (
                <div className="am-onfield">
                  <span className="am-onfield-label">
                    Em campo{gameLabel ? ` no ${gameLabel}` : ""} ({field.length})
                  </span>
                  <div className="am-onfield-list">
                    {field.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        className={`am-onfield-chip ${gkNow[side]?.id === p.id ? "is-gk" : ""}`}
                        onClick={() => onSubOut(side, p.id)}
                        title={`Substituir ${p.name}`}
                      >
                        {p.shirt !== "" && p.shirt != null && <small>{p.shirt}</small>}
                        {p.name.split(" ")[0]}
                        {gkNow[side]?.id === p.id && <AmIcon n="glove" />}
                      </button>
                    ))}
                    {field.length === 0 && (
                      <span className="am-muted">Ninguém escalado.</span>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {!clockRunning && (
        <p className="am-hint">
          Dica: inicie o relógio no placar e os lances já entram com o minuto
          certo.
        </p>
      )}
    </div>
  );
}
