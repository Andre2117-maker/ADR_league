import React from "react";
import { useNavigate } from "react-router-dom";
import Ico from "../icons";
import BracketCard from "../MataMata/BracketCard";
import { VIAS, resumoRegra } from "../../logic/classificacao";
import { faseDoTamanho } from "../../logic/regras";
import "../MataMata/MataMata.css";
import "./ClassificadosPanel.css";

const origem = (c) => {
  if (c.pendente) return "Aguardando a repescagem";
  if (c.via === "direto") return `${c.pos}º do grupo ${c.grupo}`;
  if (c.via === "melhor") return `${c.rank}º no ranking dos ${c.pos}ºs · grupo ${c.grupo}`;
  if (c.via === "repescagem") return c.grupo ? `Repescagem · grupo ${c.grupo}` : "Repescagem";
  return "Vaga dada pela organização";
};

/**
 * Aba "Classificação": mostra a regra em palavras, quem passou (e por qual
 * caminho), o ranking dos melhores colocados e os jogos da repescagem.
 */
export default function ClassificadosPanel({
  classificacao,
  regras,
  tabela,
  ano,
  isAdmin,
  recarregar,
  irPara,
}) {
  const navigate = useNavigate();
  const nGrupos = Object.keys(tabela || {}).length;
  const { classificados, rankingMelhores, repescagem, tamanho, folgas, sobrando } =
    classificacao;
  const fase = faseDoTamanho(tamanho);
  const melhoresQtd = Number(regras.melhores?.quantidade) || 0;

  if (!nGrupos) {
    return (
      <div className="camp-empty-state" role="status">
        <div className="empty-icon" aria-hidden="true">
          <Ico n="list" />
        </div>
        <span className="empty-eyebrow">Classificação</span>
        <h2>Ainda não há grupos nesta temporada</h2>
        <p>Quando os grupos forem criados, a lista de classificados aparece aqui.</p>
      </div>
    );
  }

  return (
    <div className="cl-wrap">
      {/* A REGRA EM PALAVRAS */}
      <section className="cl-rule">
        <span className="cl-kicker">Como funciona a classificação</span>
        <h2 className="cl-rule-title">
          {resumoRegra(regras, nGrupos) || "Sem regra definida"}
          <span> = {classificados.length} no mata-mata</span>
        </h2>
        <ul className="cl-rule-list">
          <li>
            <b>{regras.diretosPorGrupo}</b> primeiro(s) de cada um dos <b>{nGrupos}</b> grupos
            passam direto.
          </li>
          {regras.melhores?.ativo && (
            <li>
              Entre todos os <b>{regras.melhores.posicao}ºs</b> colocados, os{" "}
              <b>{melhoresQtd}</b> melhores também passam.
            </li>
          )}
          {regras.repescagem?.ativo && (
            <li>
              Repescagem: os melhores entre os{" "}
              <b>{(regras.repescagem.posicoes || []).map((p) => `${p}ºs`).join(" e ")}</b>{" "}
              se enfrentam por <b>{regras.repescagem.vagas}</b> vaga(s).
            </li>
          )}
          {regras.convidados?.length > 0 && (
            <li>
              Convidado(s) pela organização: <b>{regras.convidados.join(", ")}</b>.
            </li>
          )}
          <li>
            O mata-mata começa nas <b>{fase.nome.toLowerCase()}</b> (chave de {tamanho})
            {folgas > 0
              ? `: as ${folgas} melhores campanhas folgam na primeira rodada e já entram na seguinte.`
              : "."}
          </li>
        </ul>
        {sobrando > 0 && (
          <p className="cl-alert">
            <Ico n="warn" /> {sobrando} time(s) classificado(s) ficam de fora porque a chave é de{" "}
            {tamanho}.
          </p>
        )}
        <button type="button" className="cl-go" onClick={() => irPara?.("MATAMATA")}>
          Ver o chaveamento <Ico n="chevron" />
        </button>
      </section>

      {/* QUEM PASSOU */}
      <section className="cl-block">
        <header className="cl-block-head">
          <span className="cl-kicker">Ranking do mata-mata</span>
          <h3>Classificados</h3>
          <p>A ordem decide os confrontos: o 1º pega o último, o 2º pega o penúltimo...</p>
        </header>
        <ol className="cl-seeds">
          {classificados.map((c) => (
            <li
              key={`${c.seed}-${c.nome}`}
              className={`cl-seed via-${c.via} ${c.pendente ? "is-pending" : ""} ${
                c.seed > tamanho ? "is-cut" : ""
              } ${c.seed <= folgas ? "has-bye" : ""}`}
            >
              <span className="cl-seed-n">{c.seed}</span>
              <span className="cl-seed-info">
                <b>{c.nome}</b>
                <small>{origem(c)}</small>
              </span>
              <span className="cl-seed-tags">
                {c.seed <= folgas && <em className="cl-tag is-bye">Folga</em>}
                <em className={`cl-tag via-${c.via}`}>{VIAS[c.via].curto}</em>
              </span>
            </li>
          ))}
        </ol>
      </section>

      {/* MELHORES X-ÉSIMOS */}
      {regras.melhores?.ativo && rankingMelhores.length > 0 && (
        <section className="cl-block">
          <header className="cl-block-head">
            <span className="cl-kicker">Comparação entre grupos</span>
            <h3>Ranking dos {regras.melhores.posicao}ºs colocados</h3>
            <p>
              Os {melhoresQtd} primeiros passam. Critérios:{" "}
              {regras.criterios.filter((c) => c !== "confronto").join(" › ").toUpperCase()}
            </p>
          </header>
          <div className="cl-table-scroll">
            <table className="cl-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th className="cl-th-team">Equipe</th>
                  <th>Grupo</th>
                  <th>PTS</th>
                  <th>J</th>
                  <th>%</th>
                  <th>SG</th>
                  <th>GP</th>
                </tr>
              </thead>
              <tbody>
                {rankingMelhores.map((l) => (
                  <tr
                    key={l.nome}
                    className={`${l.passou ? "is-in" : "is-outside"} ${
                      l.rank === melhoresQtd ? "is-cutline" : ""
                    }`}
                  >
                    <td>{l.rank}</td>
                    <td className="cl-td-team">{l.nome}</td>
                    <td>{l.grupo}</td>
                    <td className="cl-td-pts">{l.pts}</td>
                    <td>{l.j}</td>
                    <td>{l.aprov}</td>
                    <td>{l.sg > 0 ? `+${l.sg}` : l.sg}</td>
                    <td>{l.gp}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* REPESCAGEM */}
      {regras.repescagem?.ativo && (
        <section className="cl-block">
          <header className="cl-block-head">
            <span className="cl-kicker">Última chance</span>
            <h3>Repescagem</h3>
            <p>
              {repescagem.jogos.length
                ? "Quem vencer entra no mata-mata."
                : "Ainda não há times suficientes para montar a repescagem."}
            </p>
          </header>
          {repescagem.jogos.length > 0 && (
            <div className="bkt-outer-wrapper cl-rep-grid">
              {repescagem.jogos.map((j) => (
                <BracketCard
                  key={j.jogoId}
                  jogo={{
                    ...j,
                    codigo: j.rotulo,
                    sugeridoA: j.timeA,
                    sugeridoB: j.timeB,
                    origemA: "",
                    origemB: "",
                  }}
                  ano={ano}
                  isAdmin={isAdmin}
                  recarregar={recarregar}
                  onVerPartida={(id) => navigate(`/match/${id}`)}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {regras.eliminados?.length > 0 && (
        <p className="cl-note">
          Fora da disputa por decisão da organização: <b>{regras.eliminados.join(", ")}</b>.
        </p>
      )}
    </div>
  );
}
