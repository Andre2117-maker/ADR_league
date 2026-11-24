import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Ico from "../icons";
import { resultado, placarValido, normalizarPlacar } from "../../logic/placar";
import {
  salvarJogo,
  idJogoGrupo,
  extrairIdPartida,
} from "../../logic/campeonatoApi";
import "./MatchRowEditor.css";

/**
 * Um confronto da fase de grupos (placar + vínculo com a partida do site).
 * No banco os times ficam sempre em ordem alfabética; aqui mostramos
 * na ordem de quem abriu a gaveta.
 */
export default function MatchRowEditor({
  ano,
  grupo,
  timeA,
  timeB,
  partidas = [],
  reloadData,
  isAdmin = false,
}) {
  const navigate = useNavigate();

  const [t1, t2] = useMemo(
    () =>
      [timeA, timeB].sort((a, b) => String(a).localeCompare(String(b), "pt-BR")),
    [timeA, timeB],
  );
  const invertido = timeA !== t1;

  const salvo = useMemo(
    () =>
      partidas.find(
        (p) =>
          String(p.ano) === String(ano) &&
          p.fase === "GRUPOS" &&
          String(p.grupo) === String(grupo) &&
          p.timeA === t1 &&
          p.timeB === t2,
      ) || null,
    [partidas, ano, grupo, t1, t2],
  );

  const inicialA = String((invertido ? salvo?.placarB : salvo?.placarA) ?? "");
  const inicialB = String((invertido ? salvo?.placarA : salvo?.placarB) ?? "");

  const [scoreA, setScoreA] = useState(inicialA);
  const [scoreB, setScoreB] = useState(inicialB);
  const [saving, setSaving] = useState(false);
  const [linking, setLinking] = useState(false);
  const [linkInput, setLinkInput] = useState(salvo?.linkedMatchId || "");

  useEffect(() => {
    setScoreA(inicialA);
    setScoreB(inicialB);
    setLinkInput(salvo?.linkedMatchId || "");
  }, [inicialA, inicialB, salvo?.linkedMatchId]);

  const docId = idJogoGrupo(ano, grupo, t1, t2);
  const finalizado = Boolean(salvo?.finalizado);
  const { lado } = resultado(scoreA, scoreB);
  const sujo = isAdmin && (scoreA !== inicialA || scoreB !== inicialB);

  const base = {
    ano: String(ano),
    fase: "GRUPOS",
    grupo: String(grupo),
    timeA: t1,
    timeB: t2,
  };

  const salvar = async () => {
    if (!isAdmin || saving) return;
    const a = normalizarPlacar(scoreA);
    const b = normalizarPlacar(scoreB);
    if (!placarValido(a, b)) {
      alert("Use números nos dois lados (ex.: 2 e 1) ou W contra L para W.O.");
      return;
    }
    setSaving(true);
    try {
      await salvarJogo(docId, {
        ...base,
        placarA: invertido ? b : a,
        placarB: invertido ? a : b,
        finalizado: true,
      });
      await reloadData?.();
    } catch (e) {
      console.error("Erro ao salvar partida:", e);
      alert("Não foi possível salvar o placar.");
    } finally {
      setSaving(false);
    }
  };

  // apagar o placar (jogo volta a ser "não jogado")
  const limpar = async () => {
    if (!window.confirm("Apagar o placar deste jogo?")) return;
    setSaving(true);
    try {
      await salvarJogo(docId, { ...base, placarA: "", placarB: "", finalizado: false });
      await reloadData?.();
    } finally {
      setSaving(false);
    }
  };

  const vincular = async () => {
    if (!isAdmin || saving) return;
    setSaving(true);
    try {
      await salvarJogo(docId, { ...base, linkedMatchId: extrairIdPartida(linkInput) });
      setLinking(false);
      await reloadData?.();
    } catch (e) {
      console.error("Erro ao vincular partida:", e);
      alert("Não foi possível vincular a partida.");
    } finally {
      setSaving(false);
    }
  };

  // W aplica W.O. a favor; setas mudam o placar; Enter salva
  const teclas = (e, lado) => {
    const set = lado === "A" ? setScoreA : setScoreB;
    const outro = lado === "A" ? setScoreB : setScoreA;
    const atual = parseInt(lado === "A" ? scoreA : scoreB, 10);
    if (e.key === "Enter") salvar();
    if (e.key === "ArrowUp") {
      e.preventDefault();
      set(String(Number.isNaN(atual) ? 0 : atual + 1));
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      set(String(Number.isNaN(atual) ? 0 : Math.max(0, atual - 1)));
    }
    if (e.key.toLowerCase() === "w") {
      e.preventDefault();
      set("W");
      outro("L");
    }
  };

  return (
    <article
      className={`mre-card ${finalizado ? "is-finished" : "is-pending"} ${
        sujo ? "is-dirty" : ""
      }`}
    >
      <div className="mre-main-bar">
        <div className="mre-teams-scoreboard">
          <div className={`mre-team mre-team-home ${lado === "A" ? "is-winner" : ""}`}>
            <span className="mre-team-fullname" title={timeA}>
              {timeA}
            </span>
          </div>

          <div className="mre-score-center">
            {isAdmin ? (
              <>
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label={`Placar de ${timeA}`}
                  className={`mre-score-input ${lado === "A" ? "input-winner" : ""}`}
                  value={scoreA}
                  onChange={(e) => setScoreA(e.target.value.toUpperCase())}
                  placeholder="-"
                  maxLength={3}
                  disabled={saving}
                  onKeyDown={(e) => teclas(e, "A")}
                />
                <span className="mre-vs-divider">:</span>
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label={`Placar de ${timeB}`}
                  className={`mre-score-input ${lado === "B" ? "input-winner" : ""}`}
                  value={scoreB}
                  onChange={(e) => setScoreB(e.target.value.toUpperCase())}
                  placeholder="-"
                  maxLength={3}
                  disabled={saving}
                  onKeyDown={(e) => teclas(e, "B")}
                />
              </>
            ) : finalizado ? (
              <div className="mre-score-readonly">
                <span className={`mre-score-box ${lado === "A" ? "box-winner" : ""}`}>
                  {scoreA || "0"}
                </span>
                <span className="mre-vs-divider">:</span>
                <span className={`mre-score-box ${lado === "B" ? "box-winner" : ""}`}>
                  {scoreB || "0"}
                </span>
              </div>
            ) : (
              <span className="mre-badge-pending">VS</span>
            )}
          </div>

          <div className={`mre-team mre-team-away ${lado === "B" ? "is-winner" : ""}`}>
            <span className="mre-team-fullname" title={timeB}>
              {timeB}
            </span>
          </div>
        </div>

        <div className="mre-actions-group">
          {salvo?.linkedMatchId && (
            <button
              type="button"
              className="mre-btn mre-btn-details"
              onClick={() => navigate(`/match/${salvo.linkedMatchId}`)}
              title="Ver a partida completa"
            >
              <Ico n="ext" />
              <span>Detalhes</span>
            </button>
          )}

          {isAdmin && (
            <>
              <button
                type="button"
                className={`mre-btn mre-btn-link ${salvo?.linkedMatchId ? "has-link" : ""} ${
                  linking ? "active" : ""
                }`}
                onClick={() => setLinking((v) => !v)}
                disabled={saving}
                aria-expanded={linking}
                title="Vincular a partida do site"
              >
                <Ico n="link" />
                <span>{salvo?.linkedMatchId ? "Vinculado" : "Vincular"}</span>
              </button>

              {finalizado && (
                <button
                  type="button"
                  className="mre-btn mre-btn-link"
                  onClick={limpar}
                  disabled={saving}
                  title="Apagar o placar"
                  aria-label="Apagar o placar"
                >
                  <Ico n="reset" />
                </button>
              )}

              <button
                type="button"
                className="mre-btn mre-btn-save"
                onClick={salvar}
                disabled={saving}
                title="Salvar placar (Enter)"
              >
                {saving ? (
                  <span>Salvando...</span>
                ) : (
                  <>
                    <Ico n="check" />
                    <span>Salvar</span>
                  </>
                )}
              </button>
            </>
          )}
        </div>
      </div>

      {isAdmin && linking && (
        <div className="mre-link-drawer">
          <div className="mre-link-content">
            <label className="mre-link-label" htmlFor={`mre-link-${docId}`}>
              Vincular partida
            </label>
            <input
              id={`mre-link-${docId}`}
              type="text"
              className="mre-link-input"
              placeholder="Cole o ID ou o link da partida"
              value={linkInput}
              onChange={(e) => setLinkInput(e.target.value)}
              disabled={saving}
              autoFocus
              onKeyDown={(e) => e.key === "Enter" && vincular()}
            />
          </div>
          <div className="mre-link-drawer-btns">
            <button
              type="button"
              className="mre-drawer-confirm"
              onClick={vincular}
              disabled={saving}
            >
              {saving ? "Salvando..." : "Confirmar"}
            </button>
            <button
              type="button"
              className="mre-drawer-cancel"
              onClick={() => setLinking(false)}
              disabled={saving}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
    </article>
  );
}
