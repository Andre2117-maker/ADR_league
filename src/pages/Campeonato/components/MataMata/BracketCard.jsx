import React, { useEffect, useState } from "react";
import Ico from "../icons";
import { resultado, golsDe, penaltisDe } from "../../logic/placar";
import { FOLGA, isPlaceholder } from "../../logic/chave";
import {
  salvarJogo,
  idJogoChave,
  limparTimesDoJogo,
  extrairIdPartida,
} from "../../logic/campeonatoApi";

/* separa "1(4)" em gols e pênaltis para os campos */
const partes = (v) => {
  const s = String(v ?? "").toUpperCase();
  if (s === "W" || s === "L") return { gols: s, pen: "" };
  const g = golsDe(s);
  const p = penaltisDe(s);
  return { gols: g === null ? "" : String(g), pen: p === null ? "" : String(p) };
};
const juntar = (gols, pen) => {
  const g = String(gols ?? "").trim().toUpperCase();
  const p = String(pen ?? "").trim();
  return g && p && /^\d+$/.test(g) ? `${g}(${p})` : g;
};

/**
 * Card de um confronto do mata-mata (ou da repescagem / 3º lugar).
 * - times vêm da chave (automático) ou escolhidos à mão pelo admin
 * - empate no tempo normal abre os campos de pênaltis
 */
export default function BracketCard({
  jogo,
  ano,
  isAdmin,
  opcoes = [],
  podeEscolher = false,
  isFinal = false,
  recarregar,
  hovered,
  setHovered,
  onVerPartida,
}) {
  const [timeA, setTimeA] = useState(jogo.timeA);
  const [timeB, setTimeB] = useState(jogo.timeB);
  const [gA, setGA] = useState(partes(jogo.placarA).gols);
  const [gB, setGB] = useState(partes(jogo.placarB).gols);
  const [pA, setPA] = useState(partes(jogo.placarA).pen);
  const [pB, setPB] = useState(partes(jogo.placarB).pen);
  const [editarTimes, setEditarTimes] = useState(false);
  const [linking, setLinking] = useState(false);
  const [link, setLink] = useState(jogo.linkedMatchId || "");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setTimeA(jogo.timeA);
    setTimeB(jogo.timeB);
    setGA(partes(jogo.placarA).gols);
    setGB(partes(jogo.placarB).gols);
    setPA(partes(jogo.placarA).pen);
    setPB(partes(jogo.placarB).pen);
    setLink(jogo.linkedMatchId || "");
  }, [jogo.timeA, jogo.timeB, jogo.placarA, jogo.placarB, jogo.linkedMatchId]);

  const placarA = juntar(gA, pA);
  const placarB = juntar(gB, pB);
  const { lado } = resultado(placarA, placarB);
  const empateNoTempo =
    gA !== "" && gB !== "" && /^\d+$/.test(gA) && gA === gB;
  const temTimes = !isPlaceholder(timeA) && !isPlaceholder(timeB);
  const vencedor = jogo.folga
    ? jogo.vazio
      ? null
      : jogo.vencedor
    : lado === "A"
      ? timeA
      : lado === "B"
        ? timeB
        : null;
  const sujo =
    isAdmin &&
    (placarA !== String(jogo.placarA || "").toUpperCase() ||
      placarB !== String(jogo.placarB || "").toUpperCase() ||
      timeA !== jogo.timeA ||
      timeB !== jogo.timeB);
  const escolhendo = isAdmin && (podeEscolher || editarTimes);
  const docId = idJogoChave(ano, jogo.fase, jogo.jogoId);

  const base = { ano: String(ano), fase: jogo.fase, jogoId: jogo.jogoId };

  const salvar = async () => {
    if (!isAdmin || saving) return;
    setSaving(true);
    try {
      await salvarJogo(docId, {
        ...base,
        // só guarda o time se for diferente do automático (assim ele
        // continua acompanhando a tabela)
        timeA: timeA !== jogo.sugeridoA ? timeA || "A definir" : "A definir",
        timeB: timeB !== jogo.sugeridoB ? timeB || "A definir" : "A definir",
        placarA,
        placarB,
        finalizado: Boolean(lado && lado !== "EMPATE"),
      });
      setEditarTimes(false);
      await recarregar?.();
    } catch (e) {
      console.error("Erro ao salvar confronto:", e);
      alert("Não foi possível salvar o confronto.");
    } finally {
      setSaving(false);
    }
  };

  const zerarPlacar = async () => {
    if (!window.confirm("Apagar o placar deste confronto?")) return;
    setSaving(true);
    try {
      await salvarJogo(docId, { ...base, placarA: "", placarB: "", finalizado: false });
      await recarregar?.();
    } finally {
      setSaving(false);
    }
  };

  const voltarAutomatico = async () => {
    setSaving(true);
    try {
      await limparTimesDoJogo(docId);
      setEditarTimes(false);
      await recarregar?.();
    } finally {
      setSaving(false);
    }
  };

  const vincular = async () => {
    setSaving(true);
    try {
      await salvarJogo(docId, { ...base, linkedMatchId: extrairIdPartida(link) });
      setLinking(false);
      await recarregar?.();
    } finally {
      setSaving(false);
    }
  };

  const trocarLados = () => {
    setTimeA(timeB);
    setTimeB(timeA);
    setGA(gB);
    setGB(gA);
    setPA(pB);
    setPB(pA);
  };

  const teclas = (e, set, setOutro, valor) => {
    const n = parseInt(valor, 10);
    if (e.key === "Enter") salvar();
    if (e.key === "ArrowUp") {
      e.preventDefault();
      set(String(Number.isNaN(n) ? 0 : n + 1));
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      set(String(Number.isNaN(n) ? 0 : Math.max(0, n - 1)));
    }
    if (e.key.toLowerCase() === "w" && setOutro) {
      e.preventDefault();
      set("W");
      setOutro("L");
    }
  };

  const destaque = (t) =>
    hovered && !isPlaceholder(t) && hovered.toLowerCase() === String(t).toLowerCase();

  const Linha = ({ lado: l, time, setTime, gols, setGols, setGolsOutro, origem, manual }) => {
    const ganhou = vencedor && vencedor === time && !isPlaceholder(time);
    const perdeu = vencedor && vencedor !== time && !isPlaceholder(time) && time !== FOLGA;
    return (
      <div
        className={`bkt-team-row ${ganhou ? "is-winner" : perdeu ? "is-loser" : ""} ${
          destaque(time) ? "is-hovered-team" : ""
        } ${time === FOLGA ? "is-bye" : ""}`}
        onMouseEnter={() => !isPlaceholder(time) && setHovered?.(time)}
        onMouseLeave={() => setHovered?.(null)}
      >
        <div className="bkt-team-info">
          <span className="bkt-team-indicator" />
          {escolhendo ? (
            <select
              className="bkt-team-select"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              aria-label={`Equipe ${l}`}
            >
              <option value="">Escolher equipe...</option>
              <option value={FOLGA}>Folga / sem time</option>
              {opcoes.map((o) => (
                <option key={o.nome} value={o.nome}>
                  {o.rotulo}
                </option>
              ))}
              {time && time !== FOLGA && !opcoes.some((o) => o.nome === time) && (
                <option value={time}>{time}</option>
              )}
            </select>
          ) : (
            <span className="bkt-team-text">
              <span
                className={`bkt-team-name ${isPlaceholder(time) ? "is-tbd" : ""}`}
                title={time || "A definir"}
              >
                {time === FOLGA ? "Folga" : time || "A definir"}
              </span>
              {origem && !isPlaceholder(time) && origem !== time && (
                <small className="bkt-team-origin">
                  {manual ? "Escolhido à mão" : origem}
                </small>
              )}
            </span>
          )}
        </div>

        {jogo.folga || time === FOLGA ? null : isAdmin && temTimes ? (
          <input
            className={`bkt-score-input ${ganhou ? "score-win" : perdeu ? "score-lose" : ""}`}
            value={gols}
            onChange={(e) => setGols(e.target.value.toUpperCase())}
            placeholder="-"
            maxLength={3}
            inputMode="numeric"
            aria-label={`Gols de ${time}`}
            onKeyDown={(e) => teclas(e, setGols, setGolsOutro, gols)}
          />
        ) : (
          <span className={`bkt-score-pill ${ganhou ? "score-win" : perdeu ? "score-lose" : ""}`}>
            {(l === "A" ? jogo.placarA : jogo.placarB) || "—"}
          </span>
        )}
      </div>
    );
  };

  return (
    <div
      className={`bkt-card ${isFinal ? "bkt-card-final" : ""} ${vencedor ? "bkt-has-winner" : ""} ${
        destaque(timeA) || destaque(timeB) ? "bkt-card-highlighted" : ""
      } ${sujo ? "bkt-card-dirty" : ""} ${jogo.folga ? "bkt-card-bye" : ""}`}
    >
      <div className="bkt-card-header">
        <div className="bkt-header-left">
          <span className="bkt-square-dot" />
          <span className="bkt-match-code">{jogo.codigo}</span>
          {jogo.folga && (
            <span className="bkt-bye-tag">{jogo.vazio ? "Vaga vazia" : "Passa direto"}</span>
          )}
        </div>
        <div className="bkt-header-right">
          {sujo && <span className="bkt-dirty-badge">Não salvo</span>}
          {isAdmin && !jogo.folga && (
            <div className="bkt-quick-tools">
              {!podeEscolher && (
                <button
                  type="button"
                  className={`bkt-tool-btn ${editarTimes ? "active" : ""}`}
                  onClick={() => setEditarTimes((v) => !v)}
                  title="Escolher os times à mão"
                  aria-label="Escolher os times à mão"
                >
                  <Ico n="pen" />
                </button>
              )}
              <button
                type="button"
                className="bkt-tool-btn"
                onClick={trocarLados}
                title="Inverter os lados"
                aria-label="Inverter os lados"
              >
                <Ico n="swap" />
              </button>
              {(jogo.manualA || jogo.manualB) && (
                <button
                  type="button"
                  className="bkt-tool-btn"
                  onClick={voltarAutomatico}
                  title="Voltar aos times automáticos"
                  aria-label="Voltar aos times automáticos"
                >
                  <Ico n="reset" />
                </button>
              )}
              {(jogo.placarA || jogo.placarB) && (
                <button
                  type="button"
                  className="bkt-tool-btn bkt-tool-danger"
                  onClick={zerarPlacar}
                  title="Apagar o placar"
                  aria-label="Apagar o placar"
                >
                  <Ico n="trash" />
                </button>
              )}
            </div>
          )}
          {isAdmin && jogo.folga && (
            <div className="bkt-quick-tools">
              <button
                type="button"
                className={`bkt-tool-btn ${editarTimes ? "active" : ""}`}
                onClick={() => setEditarTimes((v) => !v)}
                title="Trocar a folga por um confronto"
                aria-label="Trocar a folga por um confronto"
              >
                <Ico n="pen" />
              </button>
            </div>
          )}
          {vencedor && <span className="bkt-status-dot" title="Definido" />}
        </div>
      </div>

      <div className="bkt-teams-body">
        {Linha({
          lado: "A",
          time: timeA,
          setTime: setTimeA,
          gols: gA,
          setGols: setGA,
          setGolsOutro: setGB,
          origem: jogo.origemA,
          manual: jogo.manualA,
        })}
        {Linha({
          lado: "B",
          time: timeB,
          setTime: setTimeB,
          gols: gB,
          setGols: setGB,
          setGolsOutro: setGA,
          origem: jogo.origemB,
          manual: jogo.manualB,
        })}
      </div>

      {/* pênaltis: aparece quando empata no tempo normal */}
      {isAdmin && empateNoTempo && temTimes && (
        <div className="bkt-pens">
          <span>Pênaltis</span>
          <input
            value={pA}
            onChange={(e) => setPA(e.target.value.replace(/\D/g, ""))}
            placeholder="-"
            maxLength={2}
            inputMode="numeric"
            aria-label={`Pênaltis de ${timeA}`}
            onKeyDown={(e) => teclas(e, setPA, null, pA)}
          />
          <i>×</i>
          <input
            value={pB}
            onChange={(e) => setPB(e.target.value.replace(/\D/g, ""))}
            placeholder="-"
            maxLength={2}
            inputMode="numeric"
            aria-label={`Pênaltis de ${timeB}`}
            onKeyDown={(e) => teclas(e, setPB, null, pB)}
          />
        </div>
      )}

      {isFinal && vencedor && (
        <div className="bkt-champion-banner">
          <span className="bkt-champ-label">Campeão {ano}</span>
          <strong className="bkt-champ-team">{vencedor}</strong>
        </div>
      )}

      {(jogo.linkedMatchId || (isAdmin && (!jogo.folga || editarTimes || podeEscolher))) && (
        <div className="bkt-card-footer">
          {jogo.linkedMatchId && (
            <button
              type="button"
              className="bkt-btn bkt-btn-details"
              onClick={() => onVerPartida?.(jogo.linkedMatchId)}
            >
              <Ico n="ext" /> Ver partida
            </button>
          )}
          {isAdmin && (
            <div className="bkt-admin-controls">
              {!jogo.folga && (
                <button
                  type="button"
                  className={`bkt-btn bkt-btn-link ${jogo.linkedMatchId ? "has-link" : ""} ${
                    linking ? "active" : ""
                  }`}
                  onClick={() => setLinking((v) => !v)}
                  title="Vincular a partida do site"
                >
                  <Ico n="link" /> {jogo.linkedMatchId ? "Vinculado" : "Vincular"}
                </button>
              )}
              <button
                type="button"
                className={`bkt-btn bkt-btn-save ${sujo ? "is-dirty" : ""}`}
                onClick={salvar}
                disabled={saving}
              >
                {saving ? "Salvando..." : (
                  <>
                    <Ico n="check" /> Salvar
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      )}

      {isAdmin && linking && (
        <div className="bkt-link-drawer">
          <input
            type="text"
            className="bkt-link-input"
            placeholder="Cole o ID ou o link da partida"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            autoFocus
            onKeyDown={(e) => {
              if (e.key === "Enter") vincular();
              if (e.key === "Escape") setLinking(false);
            }}
          />
          <div className="bkt-link-drawer-actions">
            <button type="button" className="bkt-drawer-ok" onClick={vincular}>
              OK
            </button>
            <button
              type="button"
              className="bkt-drawer-cancel"
              onClick={() => setLinking(false)}
              aria-label="Cancelar"
            >
              ×
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
