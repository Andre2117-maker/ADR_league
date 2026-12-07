import React, { useState } from "react";
import Modal from "./Modal";
import AmIcon from "./AmIcon";
import { penaltyGoals, penaltyResult, playerName } from "./adminMatchesUtils";
import {
  PenaltySpotPicker,
  hasSpot,
  kickOutcomeText,
  spotZone,
} from "../PenaltyMap/PenaltyMap";
import "../PenaltyMap/penaltyMap.css";

/* ==========================================================================
   DISPUTA DE PÊNALTIS
   Fluxo de cada cobrança:
     1. Gol ou Perdeu
     2. Mapa do gol: toque onde a bola foi  (ou "Ignorar" se ninguém viu)
     3. Quem cobrou
   Tocar numa cobrança já lançada: marcar/mudar o ponto ou remover.
   ========================================================================== */

const ResultIcon = ({ ok }) => <AmIcon n={ok ? "check" : "x"} />;

/* Passo 2: onde foi a bola */
function SpotModal({ result, teamName, title, initialSpot, onPick, onSkip, skipLabel, onClose, extra }) {
  return (
    <Modal
      title={title || `${result === "goal" ? "Gol" : "Perdeu"} · onde foi a bola?`}
      subtitle={teamName}
      onClose={onClose}
    >
      <PenaltySpotPicker result={result} onPick={onPick} initialSpot={initialSpot} />
      <div className="pm-modal-actions">
        <button type="button" className="am-btn am-btn-ghost" onClick={onSkip}>
          {skipLabel || "Ignorar (ninguém anotou)"}
        </button>
      </div>
      {extra}
    </Modal>
  );
}

/* Passo 3: quem cobrou? (toque no nome) */
function TakerModal({ result, teamName, candidates, spot, onSave, onClose }) {
  const [ext, setExt] = useState("");
  const [showExt, setShowExt] = useState(candidates.length === 0);

  return (
    <Modal
      title={`${result === "goal" ? "Gol" : "Perdeu"} · quem cobrou?`}
      subtitle={spot ? `${teamName} · ${spotZone(spot)}` : teamName}
      onClose={onClose}
    >
      <div className="amx-grid">
        {candidates.map((p) => (
          <button key={p.id} type="button" className="amx-pick" onClick={() => onSave(p.id, "")}>
            {p.name}
          </button>
        ))}
      </div>

      {showExt ? (
        <div className="am-inline">
          <input
            className="am-input"
            autoFocus
            placeholder="Nome do cobrador"
            value={ext}
            onChange={(e) => setExt(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && ext.trim() && onSave("EXTERNO", ext.trim())}
          />
          <button
            type="button"
            className="am-btn am-btn-primary"
            disabled={!ext.trim()}
            onClick={() => onSave("EXTERNO", ext.trim())}
            aria-label="Salvar"
          >
            <AmIcon n="check" />
          </button>
        </div>
      ) : (
        <button type="button" className="am-chip" onClick={() => setShowExt(true)}>
          Outro / externo
        </button>
      )}

      <button type="button" className="am-btn am-btn-ghost am-btn-block" onClick={() => onSave(null, "")}>
        Registrar sem cobrador
      </button>
    </Modal>
  );
}

/**
 * Disputa de pênaltis: dois botões grandes por time.
 * onAdd(side, result, playerId, externalName, spot)
 * onSetSpot(side, index, spot|null) · onRemove(side, index)
 */
export default function PenaltiesSection({
  penalties,
  teamA,
  teamB,
  candidates,
  playersById,
  onAdd,
  onRemove,
  onSetSpot,
}) {
  // nova cobrança: { side, result, stage: "spot"|"taker", spot }
  const [flow, setFlow] = useState(null);
  // cobrança já lançada: { side, index }
  const [editing, setEditing] = useState(null);
  const pA = penaltyGoals(penalties, "A");
  const pB = penaltyGoals(penalties, "B");
  const names = { A: teamA.name || "Time A", B: teamB.name || "Time B" };

  const editKick = editing ? penalties?.[editing.side]?.[editing.index] : null;
  const editWho =
    editKick && typeof editKick === "object"
      ? playerName(playersById, editKick.playerId, editKick.externalName)
      : "";

  return (
    <div className="am-panel am-pens">
      <div className="am-panel-head">
        <span className="am-kicker">EMPATE</span>
        <h2>Pênaltis</h2>
      </div>

      <div className="am-pens-score">
        <b className={pA > pB ? "win" : ""}>{pA}</b>
        <i>×</i>
        <b className={pB > pA ? "win" : ""}>{pB}</b>
      </div>

      <div className="am-pens-teams">
        {["A", "B"].map((side) => (
          <div key={side} className="am-pens-team">
            <h4>{names[side]}</h4>
            <div className="am-pens-btns">
              <button
                type="button"
                className="amp-act amp-goal"
                onClick={() => setFlow({ side, result: "goal", stage: "spot", spot: null })}
              >
                <ResultIcon ok /> Gol
              </button>
              <button
                type="button"
                className="amp-act amp-red"
                onClick={() => setFlow({ side, result: "miss", stage: "spot", spot: null })}
              >
                <ResultIcon ok={false} /> Perdeu
              </button>
            </div>
            <div className="am-pens-seq">
              {(penalties?.[side] || []).map((p, i) => {
                const r = penaltyResult(p);
                const who = typeof p === "object" && p ? playerName(playersById, p.playerId, p.externalName) : "";
                const marked = typeof p === "object" && hasSpot(p);
                return (
                  <button
                    key={i}
                    type="button"
                    className={`am-pen ${r} ${marked ? "has-spot" : ""}`}
                    title={`${i + 1}ª${who ? `: ${who}` : ""}${marked ? ` · ${spotZone(p.spot)}` : " · sem ponto"}`}
                    onClick={() => setEditing({ side, index: i })}
                  >
                    {r === "goal" ? "●" : r === "miss" ? "✕" : "•"}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* 2. onde foi a bola */}
      {flow?.stage === "spot" && (
        <SpotModal
          result={flow.result}
          teamName={names[flow.side]}
          onClose={() => setFlow(null)}
          onPick={(spot) => setFlow({ ...flow, stage: "taker", spot })}
          onSkip={() => setFlow({ ...flow, stage: "taker", spot: null })}
        />
      )}

      {/* 3. quem cobrou */}
      {flow?.stage === "taker" && (
        <TakerModal
          result={flow.result}
          teamName={names[flow.side]}
          spot={flow.spot}
          candidates={candidates[flow.side] || []}
          onClose={() => setFlow(null)}
          onSave={(playerId, externalName) => {
            onAdd(flow.side, flow.result, playerId, externalName, flow.spot);
            setFlow(null);
          }}
        />
      )}

      {/* cobrança já lançada: marcar / mudar o ponto ou remover */}
      {editing && editKick && (
        <SpotModal
          result={penaltyResult(editKick)}
          teamName={`${names[editing.side]} · ${editing.index + 1}ª cobrança${editWho ? ` · ${editWho}` : ""}`}
          title={
            hasSpot(editKick)
              ? `${kickOutcomeText(editKick)} · ${spotZone(editKick.spot)}`
              : "Marcar onde foi a bola"
          }
          initialSpot={hasSpot(editKick) ? editKick.spot : null}
          onClose={() => setEditing(null)}
          onPick={(spot) => {
            onSetSpot?.(editing.side, editing.index, spot);
            setEditing(null);
          }}
          skipLabel={hasSpot(editKick) ? "Tirar o ponto" : "Fechar"}
          onSkip={() => {
            if (hasSpot(editKick)) onSetSpot?.(editing.side, editing.index, null);
            setEditing(null);
          }}
          extra={
            <button
              type="button"
              className="am-btn am-btn-danger am-btn-block pm-remove"
              onClick={() => {
                onRemove(editing.side, editing.index);
                setEditing(null);
              }}
            >
              <AmIcon n="trash" /> Remover esta cobrança
            </button>
          }
        />
      )}
    </div>
  );
}
