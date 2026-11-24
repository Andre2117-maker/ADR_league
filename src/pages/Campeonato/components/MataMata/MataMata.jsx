import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import BracketCard from "./BracketCard";
import Ico from "../icons";
import TrofeuImg from "../../../../assets/trofeu.png";
import "./MataMata.css";

const KICKERS = {
  R32: "Primeira rodada",
  OITAVAS: "Fase eliminatória",
  QUARTAS: "Top 8",
  SEMIS: "Rumo à taça",
  FINAL: "Decisão do título",
};

/* junta os jogos de 2 em 2 (para desenhar as linhas da chave) */
const emPares = (jogos) => {
  const out = [];
  for (let i = 0; i < jogos.length; i += 2) out.push(jogos.slice(i, i + 2));
  return out;
};

/**
 * Chaveamento completo, de qualquer tamanho (2 a 32 times).
 * As rodadas vêm prontas de logic/chave.js.
 */
export default function MataMata({
  chave,
  classificacao,
  regras,
  tabela,
  ano,
  isAdmin,
  recarregar,
  irPara,
}) {
  const navigate = useNavigate();
  const [filtro, setFiltro] = useState("ALL");
  const [hovered, setHovered] = useState(null);

  // opções para escolher time à mão: classificados primeiro, depois o resto
  const opcoes = useMemo(() => {
    const vistos = new Set();
    const lista = [];
    classificacao.classificados
      .filter((c) => !c.pendente)
      .forEach((c) => {
        vistos.add(c.nome);
        lista.push({ nome: c.nome, rotulo: `${c.seed}. ${c.nome}` });
      });
    Object.values(tabela || {})
      .flat()
      .forEach((l) => {
        if (vistos.has(l.nome)) return;
        vistos.add(l.nome);
        lista.push({ nome: l.nome, rotulo: `${l.nome} (${l.pos}º ${l.grupo})` });
      });
    return lista;
  }, [classificacao, tabela]);

  if (!chave.rodadas.length || !classificacao.classificados.length) {
    return (
      <div className="camp-empty-state" role="status">
        <div className="empty-icon" aria-hidden="true">
          <Ico n="bracket" />
        </div>
        <span className="empty-eyebrow">Mata-mata</span>
        <h2>A chave aparece quando houver classificados</h2>
        <p>
          {isAdmin
            ? "Configure os grupos e as regras de classificação na aba Configurar."
            : "Assim que a fase de grupos andar, o chaveamento é montado aqui."}
        </p>
      </div>
    );
  }

  const manual = regras.chave.emparelhamento === "manual";
  const ultima = chave.rodadas.length - 1;
  const props = {
    ano,
    isAdmin,
    opcoes,
    recarregar,
    hovered,
    setHovered,
    onVerPartida: (id) => navigate(`/match/${id}`),
  };

  return (
    <div className="bkt-outer-wrapper">
      {/* resumo do formato */}
      <div className="bkt-format-bar">
        <span>
          <b>{classificacao.classificados.length}</b> classificados ·{" "}
          chave de <b>{chave.tamanho}</b>
          {classificacao.folgas > 0 && (
            <>
              {" "}· <b>{classificacao.folgas}</b> folga
              {classificacao.folgas > 1 ? "s" : ""} para os melhores
            </>
          )}
        </span>
        <button type="button" className="bkt-format-link" onClick={() => irPara?.("CLASSIFICACAO")}>
          Ver quem passou e por quê
        </button>
      </div>

      {classificacao.sobrando > 0 && isAdmin && (
        <p className="bkt-warn">
          <Ico n="warn" /> {classificacao.sobrando} classificado(s) não cabem na chave de{" "}
          {chave.tamanho}. Aumente a chave ou mude as regras em Configurar.
        </p>
      )}

      {isAdmin && (
        <div className="bkt-admin-hint-bar">
          <span>
            <strong>Atalhos:</strong> <kbd>↑</kbd> <kbd>↓</kbd> mudam o placar · <kbd>W</kbd> dá
            W.O. · <kbd>Enter</kbd> salva · empate abre os pênaltis
          </span>
        </div>
      )}

      {/* filtro de fases no celular */}
      <div className="bkt-mobile-nav">
        <button
          type="button"
          className={`bkt-mob-pill ${filtro === "ALL" ? "active" : ""}`}
          onClick={() => setFiltro("ALL")}
        >
          <span className="bkt-pill-sq" /> Chave completa
        </button>
        {chave.rodadas.map((r) => (
          <button
            key={r.fase.id}
            type="button"
            className={`bkt-mob-pill ${filtro === r.fase.id ? "active" : ""}`}
            onClick={() => setFiltro(r.fase.id)}
          >
            <span className="bkt-pill-sq" /> {r.fase.curto}
          </button>
        ))}
      </div>

      <div className={`bkt-tree-scroll ${filtro !== "ALL" ? "is-filtered-mobile" : ""}`}>
        <div className="bkt-tree-board">
          {chave.rodadas.map((rodada, idx) => {
            const isFinal = idx === ultima;
            const esconder = filtro !== "ALL" && filtro !== rodada.fase.id;
            return (
              <div
                key={rodada.fase.id}
                className={`bkt-round-col ${!isFinal ? "has-next-col" : "bkt-col-final"} ${
                  idx > 0 ? "has-prev-col" : ""
                } ${esconder ? "mob-hidden" : ""}`}
              >
                <div className={`bkt-col-header ${isFinal ? "bkt-header-final" : ""}`}>
                  <span className="bkt-col-kicker">{KICKERS[rodada.fase.id]}</span>
                  <span className="bkt-col-title">{rodada.fase.nome}</span>
                </div>

                <div className="bkt-col-body">
                  {isFinal ? (
                    <div className="bkt-final-showcase">
                      <div className="bkt-trophy-pedestal">
                        <img src={TrofeuImg} alt="Troféu" className="bkt-trophy-img" />
                      </div>
                      <BracketCard {...props} jogo={rodada.jogos[0]} isFinal />
                      {chave.terceiro && (
                        <div className="bkt-third">
                          <span className="bkt-third-label">Disputa de 3º lugar</span>
                          <BracketCard {...props} jogo={chave.terceiro} />
                        </div>
                      )}
                    </div>
                  ) : (
                    emPares(rodada.jogos).map((par) => (
                      <div
                        key={par[0].jogoId}
                        className={`bkt-pair ${par.some((j) => j.vencedor) ? "pair-active" : ""}`}
                      >
                        {par.map((j) => (
                          <BracketCard
                            key={j.jogoId}
                            {...props}
                            jogo={j}
                            podeEscolher={manual && idx === 0}
                          />
                        ))}
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
