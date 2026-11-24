import React, { useState } from "react";
import LogoADR from "../../assets/logo.png";
import useCampeonato from "./logic/useCampeonato";
import { salvarConfig } from "./logic/campeonatoApi";
import Ico from "./components/icons";
import FaseGrupos from "./components/FaseGrupos/FaseGrupos";
import ClassificadosPanel from "./components/Classificacao/ClassificadosPanel";
import MataMata from "./components/MataMata/MataMata";
import AdminConfig from "./components/AdminConfig/AdminConfig";
import "./campeonato.css";

/* ==========================================================================
   CAMPEONATO
   Esta página só monta a tela. As contas ficam em logic/ e cada parte
   da tela em components/ (cada uma com o seu CSS).
   ========================================================================== */

const ABAS = [
  { id: "GRUPOS", label: "Fase de grupos", ico: "groups" },
  { id: "CLASSIFICACAO", label: "Classificação", ico: "list" },
  { id: "MATAMATA", label: "Mata-mata", ico: "bracket" },
];

export default function Campeonato({ isAdmin }) {
  const c = useCampeonato();
  const [aba, setAba] = useState("GRUPOS");
  const [editMeta, setEditMeta] = useState(false);
  const [meta, setMeta] = useState({ nome: "", subtitulo: "" });
  const [savingMeta, setSavingMeta] = useState(false);

  if (c.loading) {
    return (
      <div className="camp-page-wrapper camp-loading-screen">
        <div className="camp-spinner" />
        <p className="camp-loading-text">Carregando o campeonato...</p>
      </div>
    );
  }

  const abrirMeta = () => {
    setMeta({ nome: c.config.nome || "", subtitulo: c.config.subtitulo || "" });
    setEditMeta(true);
  };

  const salvarMeta = async () => {
    setSavingMeta(true);
    try {
      await salvarConfig(c.ano, { nome: meta.nome.trim(), subtitulo: meta.subtitulo.trim() });
      await c.recarregar();
      setEditMeta(false);
    } catch (e) {
      console.error(e);
      alert("Não foi possível salvar o nome.");
    } finally {
      setSavingMeta(false);
    }
  };

  const novaTemporada = async () => {
    const prox = String(Math.max(...c.anos.map(Number)) + 1);
    try {
      await salvarConfig(prox, { nome: `Campeonato ${prox}`, subtitulo: "" });
      await c.recarregar();
      c.setAno(prox);
      setAba("CONFIG");
    } catch (e) {
      console.error(e);
      alert("Não foi possível criar a temporada.");
    }
  };

  const pct = c.resumo.total ? Math.round((c.resumo.feitos / c.resumo.total) * 100) : 0;
  const campeao = c.chave.campeao;

  return (
    <div className="camp-page-wrapper">
      {/* CABEÇALHO */}
      <header className="camp-header">
        <div className="camp-hero">
          <span className="camp-hero-corner tl" aria-hidden="true" />
          <span className="camp-hero-corner br" aria-hidden="true" />
          <div className="camp-logo-glow">
            <img src={LogoADR} alt="Logo O ADR" className="camp-logo" />
          </div>
          <div className="camp-hero-text">
            <span className="camp-subtitle">Temporada {c.ano}</span>
            <h1 className="camp-title">{c.config.nome || "Campeonatos do ADR"}</h1>
            {c.config.subtitulo && <p className="camp-edition">{c.config.subtitulo}</p>}
            {campeao && (
              <p className="camp-champion-line">
                <Ico n="trophy" /> Campeão: <b>{campeao}</b>
              </p>
            )}
          </div>
          <span className="camp-hero-trophy" aria-hidden="true">
            <Ico n="trophy" />
          </span>
        </div>
        <div className="camp-header-divider" />

        {isAdmin && !editMeta && (
          <button type="button" className="camp-edit-btn" onClick={abrirMeta}>
            <Ico n="pen" /> Editar nome da competição
          </button>
        )}
        {isAdmin && editMeta && (
          <div className="camp-meta-form">
            <input
              type="text"
              autoFocus
              placeholder="Nome (ex.: Copa ADR 2026)"
              value={meta.nome}
              onChange={(e) => setMeta({ ...meta, nome: e.target.value })}
              onKeyDown={(e) => e.key === "Enter" && salvarMeta()}
            />
            <input
              type="text"
              placeholder="Subtítulo opcional"
              value={meta.subtitulo}
              onChange={(e) => setMeta({ ...meta, subtitulo: e.target.value })}
              onKeyDown={(e) => e.key === "Enter" && salvarMeta()}
            />
            <div className="camp-meta-actions">
              <button
                type="button"
                className="camp-meta-cancel"
                onClick={() => setEditMeta(false)}
                disabled={savingMeta}
              >
                Cancelar
              </button>
              <button type="button" className="camp-meta-save" onClick={salvarMeta} disabled={savingMeta}>
                {savingMeta ? "Salvando..." : "Salvar"}
              </button>
            </div>
          </div>
        )}
      </header>

      {c.erro && <p className="camp-error">{c.erro}</p>}

      {/* RESUMO */}
      {c.resumo.total > 0 && (
        <section className="camp-summary-block" aria-label="Resumo da temporada">
          <div className="camp-summary">
            <div>
              <strong>{c.resumo.total}</strong>
              <span>Jogos</span>
            </div>
            <div>
              <strong>{c.resumo.feitos}</strong>
              <span>Realizados</span>
            </div>
            <div>
              <strong>{c.resumo.gols}</strong>
              <span>Gols</span>
            </div>
            {c.resumo.grupos > 0 && (
              <div>
                <strong>{c.resumo.grupos}</strong>
                <span>Grupos</span>
              </div>
            )}
          </div>
          <div className="camp-progress">
            <div className="camp-progress-label">
              <span>Andamento da temporada</span>
              <b>{pct}%</b>
            </div>
            <div className="camp-progress-track">
              <i style={{ width: `${pct}%` }} />
            </div>
          </div>
        </section>
      )}

      {/* TEMPORADAS + ABAS */}
      <div className="camp-controls-bar">
        <div className="camp-years-container">
          {c.anos.map((a) => (
            <button
              key={a}
              type="button"
              className={`camp-year-btn ${c.ano === a ? "active" : ""}`}
              onClick={() => c.setAno(a)}
            >
              <span className="year-dot" />
              <span className="year-text">
                <b>{a}</b>
                {c.configs[a]?.nome && <small className="year-name">{c.configs[a].nome}</small>}
              </span>
            </button>
          ))}
          {isAdmin && (
            <button
              type="button"
              className="camp-year-btn camp-year-add"
              onClick={novaTemporada}
              title="Criar a próxima temporada"
            >
              <Ico n="plus" /> Nova temporada
            </button>
          )}
        </div>

        <div className="camp-tabs" role="tablist">
          {ABAS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={aba === t.id}
              className={`camp-tab-btn ${aba === t.id ? "active" : ""}`}
              onClick={() => setAba(t.id)}
            >
              <Ico n={t.ico} />
              <span>{t.label}</span>
            </button>
          ))}
          {isAdmin && (
            <button
              type="button"
              role="tab"
              aria-selected={aba === "CONFIG"}
              className={`camp-tab-btn camp-tab-admin ${aba === "CONFIG" ? "active" : ""}`}
              onClick={() => setAba("CONFIG")}
            >
              <Ico n="gear" />
              <span>Configurar</span>
            </button>
          )}
        </div>
      </div>

      {/* CONTEÚDO */}
      <main className="camp-content-area">
        {aba === "GRUPOS" && (
          <FaseGrupos
            tabela={c.tabela}
            status={c.classificacao.status}
            regras={c.regras}
            ano={c.ano}
            partidas={c.partidas}
            recarregar={c.recarregar}
            isAdmin={isAdmin}
          />
        )}

        {aba === "CLASSIFICACAO" && (
          <ClassificadosPanel
            classificacao={c.classificacao}
            regras={c.regras}
            tabela={c.tabela}
            ano={c.ano}
            isAdmin={isAdmin}
            recarregar={c.recarregar}
            irPara={setAba}
          />
        )}

        {aba === "MATAMATA" && (
          <MataMata
            chave={c.chave}
            classificacao={c.classificacao}
            regras={c.regras}
            tabela={c.tabela}
            ano={c.ano}
            isAdmin={isAdmin}
            recarregar={c.recarregar}
            irPara={setAba}
          />
        )}

        {aba === "CONFIG" && isAdmin && (
          <AdminConfig
            ano={c.ano}
            config={c.configs[c.ano]}
            partidas={c.partidas}
            recarregar={c.recarregar}
            onApagada={() => setAba("GRUPOS")}
          />
        )}
      </main>
    </div>
  );
}
