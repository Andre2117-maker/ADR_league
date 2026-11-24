import React, { useMemo, useState } from "react";
import MatchRowEditor from "../MatchRowEditor/MatchRowEditor";
import Ico from "../icons";
import "./FaseGrupos.css";

/* Situação de cada time na tabela (cor da linha + etiqueta) */
const situacao = (linha, status) => {
  if (linha.eliminado) return { cls: "is-out", tag: "Eliminado" };
  const s = status[linha.nome];
  if (!s) return { cls: "", tag: null };
  if (s.via === "direto") return { cls: "is-qualified", tag: null };
  if (s.via === "melhor") return { cls: "is-best", tag: `Melhor ${linha.pos}º` };
  if (s.via === "repescagem") return { cls: "is-best", tag: "Venceu a repescagem" };
  if (s.via === "convidado") return { cls: "is-best", tag: "Convidado" };
  if (s.zona === "repescagem") return { cls: "is-playoff", tag: "Repescagem" };
  return { cls: "", tag: null };
};

const saldo = (n) => (n > 0 ? `+${n}` : String(n || 0));

export default function FaseGrupos({
  tabela,
  status = {},
  regras,
  ano,
  partidas = [],
  recarregar,
  isAdmin = false,
}) {
  const [aberto, setAberto] = useState(null);

  const grupos = useMemo(
    () =>
      Object.keys(tabela || {}).sort((a, b) =>
        a.localeCompare(b, "pt-BR", { numeric: true }),
      ),
    [tabela],
  );

  if (!grupos.length) {
    return (
      <div className="camp-empty-state" role="status">
        <div className="empty-icon" aria-hidden="true">
          <Ico n="trophy" />
        </div>
        <span className="empty-eyebrow">Competição</span>
        <h2>Nenhum grupo configurado para {ano}</h2>
        <p>
          {isAdmin
            ? "Abra a aba Configurar para criar os grupos e colocar as equipes."
            : "Os grupos desta temporada ainda estão sendo definidos pela organização."}
        </p>
      </div>
    );
  }

  const usaMelhores = regras.melhores?.ativo;
  const usaRepescagem = regras.repescagem?.ativo;

  return (
    <div className="camp-groups-layout">
      {grupos.map((grupo) => {
        const linhas = tabela[grupo] || [];
        return (
          <section
            key={`${ano}-${grupo}`}
            className="camp-group-card"
            aria-labelledby={`camp-group-${ano}-${grupo}`}
          >
            <header className="camp-group-header">
              <div className="group-title-wrapper">
                <span className="group-tag">Fase de grupos</span>
                <h2 className="camp-group-title" id={`camp-group-${ano}-${grupo}`}>
                  Grupo {grupo}
                </h2>
              </div>
              <span className="group-click-hint">
                {isAdmin ? "Toque numa equipe para lançar placares" : "Toque numa equipe para ver os jogos"}
              </span>
            </header>

            <div
              className="camp-table-scroll"
              role="region"
              aria-label={`Classificação do grupo ${grupo}`}
              tabIndex={0}
            >
              <table className="camp-table">
                <thead>
                  <tr>
                    <th className="th-team" scope="col">Equipe</th>
                    <th scope="col" title="Pontos">PTS</th>
                    <th scope="col" title="Jogos">J</th>
                    <th scope="col" title="Vitórias">V</th>
                    <th scope="col" title="Empates">E</th>
                    <th scope="col" title="Derrotas">D</th>
                    <th scope="col" title="Gols marcados" className="th-opt">GP</th>
                    <th scope="col" title="Saldo de gols">SG</th>
                  </tr>
                </thead>
                <tbody>
                  {linhas.length === 0 ? (
                    <tr className="camp-empty-row">
                      <td colSpan={8}>Nenhuma equipe neste grupo.</td>
                    </tr>
                  ) : (
                    linhas.map((l) => {
                      const id = `${ano}_${grupo}_${l.nome}`;
                      const isOpen = aberto === id;
                      const sit = situacao(l, status);
                      const sgCls = !l.sg ? "sg-zero" : l.sg > 0 ? "sg-pos" : "sg-neg";
                      return (
                        <React.Fragment key={id}>
                          <tr className={`camp-tr ${sit.cls} ${isOpen ? "is-expanded" : ""}`}>
                            <td className="td-team">
                              <button
                                type="button"
                                className="team-toggle"
                                onClick={() => setAberto(isOpen ? null : id)}
                                aria-expanded={isOpen}
                              >
                                <span className={`expand-chevron ${isOpen ? "open" : ""}`} aria-hidden="true">
                                  <Ico n="chevron" />
                                </span>
                                <span className="pos-badge">{l.pos}</span>
                                <span className="team-name-text" title={l.nome}>
                                  {l.nome}
                                </span>
                                {sit.tag && <span className={`fg-tag ${sit.cls}`}>{sit.tag}</span>}
                                {l.ajuste !== 0 && (
                                  <span className="fg-tag is-adjust" title="Ajuste de pontos da organização">
                                    {l.ajuste > 0 ? `+${l.ajuste}` : l.ajuste} pts
                                  </span>
                                )}
                              </button>
                            </td>
                            <td className="td-pts">
                              <span className="pts-pill">{l.pts}</span>
                            </td>
                            <td className="td-stat">{l.j}</td>
                            <td className="td-stat stat-win">{l.v}</td>
                            <td className="td-stat">{l.e}</td>
                            <td className="td-stat">{l.d}</td>
                            <td className="td-stat th-opt">{l.gp}</td>
                            <td className="td-stat">
                              <span className={`sg-badge ${sgCls}`}>{saldo(l.sg)}</span>
                            </td>
                          </tr>

                          {isOpen && (
                            <tr className="expanded-matches-row">
                              <td colSpan={8} className="expanded-cell">
                                <div className="matches-dropdown">
                                  <div className="dropdown-header">
                                    <div className="dropdown-heading">
                                      <span className="dropdown-kicker">Jogos no grupo</span>
                                      <span className="dropdown-title">{l.nome}</span>
                                    </div>
                                    <span className="dropdown-badge">Grupo {grupo}</span>
                                  </div>
                                  <div className="matches-list-grid">
                                    {linhas
                                      .filter((o) => o.nome !== l.nome)
                                      .map((o) => (
                                        <div key={`${id}-${o.nome}`} className="camp-match-item">
                                          <MatchRowEditor
                                            ano={ano}
                                            grupo={grupo}
                                            timeA={l.nome}
                                            timeB={o.nome}
                                            partidas={partidas}
                                            reloadData={recarregar}
                                            isAdmin={isAdmin}
                                          />
                                        </div>
                                      ))}
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <footer className="camp-group-footer">
              <div className="fg-legend">
                <span className="legend-item">
                  <span className="legend-dot qualified-dot" aria-hidden="true" />
                  {regras.diretosPorGrupo} primeiros passam
                </span>
                {usaMelhores && (
                  <span className="legend-item">
                    <span className="legend-dot best-dot" aria-hidden="true" />
                    {regras.melhores.quantidade} melhores {regras.melhores.posicao}ºs do torneio
                  </span>
                )}
                {usaRepescagem && (
                  <span className="legend-item">
                    <span className="legend-dot playoff-dot" aria-hidden="true" />
                    Repescagem
                  </span>
                )}
              </div>
              <div className="legend-cols" aria-label="Legenda">
                <span><strong>PTS</strong> Pontos</span>
                <span><strong>SG</strong> Saldo</span>
              </div>
            </footer>
          </section>
        );
      })}
    </div>
  );
}
