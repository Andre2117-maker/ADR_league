import React, { useState } from "react";
import Ico from "../icons";

const LETRAS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const ordenar = (obj) =>
  Object.keys(obj).sort((a, b) => a.localeCompare(b, "pt-BR", { numeric: true }));

/**
 * Editor de grupos e equipes.
 * - cria/apaga grupos, adiciona times (vários de uma vez, separados por vírgula)
 * - sorteio, mover de grupo, renomear (duplo clique), remover
 */
export default function GruposEditor({ grupos, setGrupos, diretos }) {
  const chaves = ordenar(grupos);
  const [ativo, setAtivo] = useState(chaves[0] || "A");
  const [novo, setNovo] = useState("");
  const [editando, setEditando] = useState(null); // { grupo, index, valor }

  const grupoAlvo = grupos[ativo] ? ativo : chaves[0];

  const criarGrupo = () => {
    const letra = LETRAS.find((l) => !grupos[l]) || `G${chaves.length + 1}`;
    setGrupos({ ...grupos, [letra]: [] });
    setAtivo(letra);
  };

  // cria vários grupos de uma vez (ex.: 6 grupos)
  const definirQuantidade = (n) => {
    const atual = ordenar(grupos);
    const next = {};
    LETRAS.slice(0, n).forEach((l) => (next[l] = grupos[l] || []));
    const sobras = atual.filter((g) => !next[g]).flatMap((g) => grupos[g]);
    if (sobras.length) {
      if (!window.confirm(`${sobras.length} equipe(s) dos grupos removidos vão para o grupo A. Continuar?`)) return;
      next.A = [...next.A, ...sobras];
    }
    setGrupos(next);
    setAtivo("A");
  };

  const adicionar = () => {
    if (!novo.trim() || !grupoAlvo) return;
    const todos = Object.values(grupos).flat().map((t) => t.toLowerCase());
    const nomes = novo
      .split(/[,;\n]+/)
      .map((t) => t.trim())
      .filter(Boolean);
    const validos = [];
    const repetidos = [];
    nomes.forEach((n) => {
      const k = n.toLowerCase();
      if (todos.includes(k) || validos.some((v) => v.toLowerCase() === k)) repetidos.push(n);
      else validos.push(n);
    });
    if (repetidos.length) alert(`Já estão no torneio e foram ignorados: ${repetidos.join(", ")}`);
    if (validos.length) {
      setGrupos({ ...grupos, [grupoAlvo]: [...(grupos[grupoAlvo] || []), ...validos] });
      setNovo("");
    }
  };

  const sortear = () => {
    const ks = ordenar(grupos);
    const times = Object.values(grupos).flat();
    if (ks.length < 2) return alert("Crie pelo menos 2 grupos para sortear.");
    if (times.length < 2) return alert("Coloque as equipes antes de sortear.");
    if (!window.confirm(`Sortear as ${times.length} equipes entre os ${ks.length} grupos?`)) return;
    const mix = [...times];
    for (let i = mix.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [mix[i], mix[j]] = [mix[j], mix[i]];
    }
    const next = Object.fromEntries(ks.map((g) => [g, []]));
    mix.forEach((t, i) => next[ks[i % ks.length]].push(t));
    setGrupos(next);
  };

  const mover = (g, time) => {
    const ks = ordenar(grupos);
    const prox = ks[(ks.indexOf(g) + 1) % ks.length];
    setGrupos({
      ...grupos,
      [g]: grupos[g].filter((t) => t !== time),
      [prox]: [...grupos[prox], time],
    });
  };

  const subir = (g, idx) => {
    if (idx === 0) return;
    const lista = [...grupos[g]];
    [lista[idx - 1], lista[idx]] = [lista[idx], lista[idx - 1]];
    setGrupos({ ...grupos, [g]: lista });
  };

  const renomear = () => {
    if (!editando) return;
    const v = editando.valor.trim();
    if (v) {
      const lista = [...grupos[editando.grupo]];
      lista[editando.index] = v;
      setGrupos({ ...grupos, [editando.grupo]: lista });
    }
    setEditando(null);
  };

  const apagarGrupo = (g) => {
    if (chaves.length <= 1) return alert("O torneio precisa de pelo menos 1 grupo.");
    if (!window.confirm(`Apagar o grupo ${g} e as equipes dele?`)) return;
    const next = { ...grupos };
    delete next[g];
    setGrupos(next);
    if (ativo === g) setAtivo(ordenar(next)[0]);
  };

  const remover = (g, time) =>
    setGrupos({ ...grupos, [g]: grupos[g].filter((t) => t !== time) });

  return (
    <div className="ca-grupos">
      <div className="camp-admin-toolbar">
        <div className="camp-toolbar-left">
          <div className="camp-admin-field">
            <label>Quantidade de grupos</label>
            <div className="ca-seg">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <button
                  key={n}
                  type="button"
                  className={chaves.length === n ? "on" : ""}
                  onClick={() => definirQuantidade(n)}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
          <button type="button" className="camp-btn camp-btn-dark" onClick={criarGrupo}>
            <Ico n="plus" /> Mais um grupo
          </button>
        </div>
        <div className="camp-toolbar-right">
          <button type="button" className="camp-btn camp-btn-outline-gold" onClick={sortear}>
            <Ico n="dice" /> Sortear equipes nos grupos
          </button>
        </div>
      </div>

      <div className="camp-admin-row camp-add-team-row">
        <input
          className="camp-admin-input-flex"
          type="text"
          placeholder={`Nome da equipe (ou várias separadas por vírgula) para o grupo ${grupoAlvo}`}
          value={novo}
          onChange={(e) => setNovo(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              adicionar();
            }
          }}
        />
        <button type="button" className="camp-btn camp-btn-gold" onClick={adicionar}>
          <Ico n="plus" /> Adicionar ao grupo {grupoAlvo}
        </button>
      </div>

      <p className="camp-hint-text">
        Toque num grupo para escolher onde as equipes entram · <b>duplo clique</b> no nome
        renomeia · a seta muda de grupo. A ordem aqui não é a classificação: ela vem dos
        placares.
      </p>

      <div className="camp-admin-groups-grid">
        {chaves.map((g) => {
          const lista = grupos[g] || [];
          return (
            <div
              key={g}
              className={`camp-admin-group-card ${grupoAlvo === g ? "is-selected-group" : ""}`}
              onClick={() => setAtivo(g)}
            >
              <div className="camp-admin-group-header">
                <div className="camp-group-title-wrap">
                  <span className="camp-sq" />
                  <h4>Grupo {g}</h4>
                  <span className="camp-group-count">{lista.length}</span>
                </div>
                <button
                  type="button"
                  className="btn-delete-group"
                  onClick={(e) => {
                    e.stopPropagation();
                    apagarGrupo(g);
                  }}
                  title={`Apagar grupo ${g}`}
                  aria-label={`Apagar grupo ${g}`}
                >
                  <Ico n="trash" />
                </button>
              </div>

              <ul className="camp-team-list">
                {lista.map((t, idx) => {
                  const isEdit = editando?.grupo === g && editando?.index === idx;
                  return (
                    <li
                      key={`${t}-${idx}`}
                      className={`camp-admin-team-item ${idx < diretos ? "is-qualifying-slot" : ""}`}
                    >
                      <div className="camp-team-left">
                        <span className="camp-team-pos">{idx + 1}</span>
                        {isEdit ? (
                          <input
                            type="text"
                            className="camp-inline-edit-input"
                            value={editando.valor}
                            autoFocus
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => setEditando({ ...editando, valor: e.target.value })}
                            onBlur={renomear}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") renomear();
                              if (e.key === "Escape") setEditando(null);
                            }}
                          />
                        ) : (
                          <span
                            className="camp-team-name-text"
                            title="Duplo clique para renomear"
                            onDoubleClick={(e) => {
                              e.stopPropagation();
                              setEditando({ grupo: g, index: idx, valor: t });
                            }}
                          >
                            {t}
                          </span>
                        )}
                      </div>
                      <div className="camp-team-actions">
                        {idx > 0 && (
                          <button
                            type="button"
                            className="btn-move-team"
                            onClick={(e) => {
                              e.stopPropagation();
                              subir(g, idx);
                            }}
                            title="Subir na lista"
                            aria-label="Subir na lista"
                          >
                            <Ico n="arrowUp" />
                          </button>
                        )}
                        {chaves.length > 1 && (
                          <button
                            type="button"
                            className="btn-move-team"
                            onClick={(e) => {
                              e.stopPropagation();
                              mover(g, t);
                            }}
                            title="Mandar para o próximo grupo"
                            aria-label="Mandar para o próximo grupo"
                          >
                            <Ico n="move" />
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn-delete-team"
                          onClick={(e) => {
                            e.stopPropagation();
                            remover(g, t);
                          }}
                          title="Remover equipe"
                          aria-label="Remover equipe"
                        >
                          ×
                        </button>
                      </div>
                    </li>
                  );
                })}
                {lista.length === 0 && <li className="empty-msg">Nenhuma equipe</li>}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
}
