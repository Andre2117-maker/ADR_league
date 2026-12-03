import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "../../firebase";
import "./presidents.css";

/* ==========================================================================
   PRESIDENTES
   Carrossel com um card por mandato, sempre abrindo no presidente do ano
   atual (ou no mais recente, se o ano atual ainda não tiver).
   Os dados ficam em settings/aboutPage -> presidentes:
     [{ ano: 2025, id: "playerId" | "", nome: "Nome", isManual, frase }]
   ========================================================================== */

const ANO_ATUAL = new Date().getFullYear();

const ICO = {
  left: "M15 5l-7 7 7 7",
  right: "M9 5l7 7-7 7",
  crown: "M4 18h16M5 18 3.5 8l5 4L12 5l3.5 7 5-4L19 18",
  edit: "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4",
  close: "M6 6l12 12M18 6 6 18",
  swap: "M4 8h13l-3-3M20 16H7l3 3",
};
const Ico = ({ n }) => (
  <svg className="prs-ico" viewBox="0 0 24 24" aria-hidden="true">
    <path d={ICO[n]} />
  </svg>
);

/* qual card abre primeiro: ano atual > mais recente que já passou > último */
const indiceInicial = (lista) => {
  if (!lista.length) return 0;
  const atual = lista.findIndex((p) => Number(p.ano) === ANO_ATUAL);
  if (atual >= 0) return atual;
  let antes = -1;
  lista.forEach((p, i) => {
    if (Number(p.ano) < ANO_ATUAL) antes = i;
  });
  return antes >= 0 ? antes : lista.length - 1;
};

export default function PresidentsCarousel({ players = [], isAdmin = false }) {
  const [presidentes, setPresidentes] = useState([]);
  const [rascunho, setRascunho] = useState([]);
  const [editando, setEditando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [ativo, setAtivo] = useState(0);
  const trilhoRef = useRef(null);
  const cardsRef = useRef([]);
  const primeiraVez = useRef(true);
  const timerRolar = useRef(null);

  /* carrega do banco */
  useEffect(() => {
    (async () => {
      try {
        const snap = await getDoc(doc(db, "settings", "aboutPage"));
        const lista = snap.exists() ? snap.data().presidentes || [] : [];
        setPresidentes(lista);
      } catch (e) {
        console.error("Erro ao carregar os presidentes:", e);
      }
    })();
  }, []);

  /* em ordem de ano, com foto e link do jogador */
  const lista = useMemo(
    () =>
      [...presidentes]
        .sort((a, b) => Number(a.ano) - Number(b.ano))
        .map((p) => {
          const jogador =
            p.id && !p.isManual
              ? players.find((j) => String(j.id) === String(p.id))
              : null;
          return {
            ...p,
            jogador,
            nomeExibido: p.nome || jogador?.name?.split(" ")[0] || "Presidente",
            foto: jogador?.photo || jogador?.image || jogador?.photoURL || null,
          };
        }),
    [presidentes, players],
  );

  /* abre no presidente do ano atual */
  useEffect(() => {
    setAtivo(indiceInicial(lista));
    primeiraVez.current = true;
  }, [lista]);

  /* centraliza o card ativo (sem mexer no scroll da página) */
  const centralizar = useCallback((i, suave = true) => {
    const trilho = trilhoRef.current;
    const card = cardsRef.current[i];
    if (!trilho || !card) return;
    const left = card.offsetLeft - (trilho.clientWidth - card.clientWidth) / 2;
    trilho.scrollTo({ left, behavior: suave ? "smooth" : "auto" });
  }, []);

  useEffect(() => {
    centralizar(ativo, !primeiraVez.current);
    primeiraVez.current = false;
  }, [ativo, centralizar, editando]);

  // arrastou com o dedo: o card mais perto do centro vira o ativo
  const aoRolar = () => {
    const trilho = trilhoRef.current;
    if (!trilho) return;
    clearTimeout(timerRolar.current);
    timerRolar.current = setTimeout(() => {
      const centro = trilho.scrollLeft + trilho.clientWidth / 2;
      let melhor = 0;
      let dist = Infinity;
      cardsRef.current.forEach((c, i) => {
        if (!c) return;
        const d = Math.abs(c.offsetLeft + c.clientWidth / 2 - centro);
        if (d < dist) {
          dist = d;
          melhor = i;
        }
      });
      if (melhor !== ativo) setAtivo(melhor);
    }, 120);
  };

  const ir = (d) => setAtivo((i) => Math.min(lista.length - 1, Math.max(0, i + d)));

  /* ---------- editor do admin ---------- */
  const abrirEditor = () => {
    setRascunho(presidentes.map((p) => ({ ...p })));
    setEditando(true);
  };

  const mudar = (idx, patch) =>
    setRascunho((r) => r.map((p, i) => (i === idx ? { ...p, ...patch } : p)));

  const adicionar = () => {
    const ultimo = Math.max(ANO_ATUAL - 1, ...rascunho.map((p) => Number(p.ano) || 0));
    setRascunho((r) => [
      ...r,
      { ano: ultimo + 1, id: "", nome: "", isManual: false, frase: "" },
    ]);
  };

  const escolherJogador = (idx, id) => {
    const j = players.find((p) => String(p.id) === String(id));
    mudar(idx, { id, nome: j ? j.name.split(" ")[0] : "" });
  };

  const salvar = async () => {
    const limpo = rascunho
      .filter((p) => (p.nome || p.id) && p.ano)
      .map((p) => ({
        ano: Number(p.ano),
        id: p.isManual ? "" : p.id || "",
        nome: (p.nome || "").trim(),
        isManual: Boolean(p.isManual),
        frase: (p.frase || "").trim(),
      }));
    setSalvando(true);
    try {
      await setDoc(doc(db, "settings", "aboutPage"), { presidentes: limpo }, { merge: true });
      setPresidentes(limpo);
      setEditando(false);
    } catch (e) {
      console.error("Erro ao salvar presidentes:", e);
      alert("Erro ao salvar no banco de dados.");
    } finally {
      setSalvando(false);
    }
  };

  // sem presidentes e sem admin: a seção nem aparece
  if (!lista.length && !isAdmin) return null;

  return (
    <section className="presidents-section reveal is-visible">
      <h2 className="section-title center">Os Presidentes</h2>
      <p className="section-subtitle">Quem comandou o clube em cada temporada.</p>

      {isAdmin && (
        <button
          type="button"
          onClick={() => (editando ? setEditando(false) : abrirEditor())}
          className={`primordial-edit-toggle ${editando ? "active" : ""}`}
        >
          <Ico n={editando ? "close" : "edit"} />
          {editando ? "Cancelar edição" : "Editar presidentes"}
        </button>
      )}

      {editando && isAdmin ? (
        <div className="primordial-editor prs-editor">
          {rascunho.map((p, idx) => (
            <div key={idx} className="primordial-edit-card">
              <div className="pe-head">
                <span className="pe-label">Mandato {idx + 1}</span>
                <div className="pe-actions">
                  <button
                    type="button"
                    className="pe-switch"
                    onClick={() =>
                      mudar(idx, { isManual: !p.isManual, id: "", nome: "" })
                    }
                  >
                    <Ico n="swap" /> {p.isManual ? "Jogador do banco" : "Nome manual"}
                  </button>
                  <button
                    type="button"
                    className="pe-remove"
                    onClick={() => setRascunho((r) => r.filter((_, i) => i !== idx))}
                    title="Remover"
                    aria-label="Remover presidente"
                  >
                    <Ico n="close" />
                  </button>
                </div>
              </div>

              <div className="prs-edit-row">
                <input
                  type="number"
                  className="pe-input prs-edit-year"
                  value={p.ano}
                  min="2023"
                  max="2100"
                  aria-label="Ano do mandato"
                  onChange={(e) => mudar(idx, { ano: e.target.value })}
                />
                {p.isManual ? (
                  <input
                    type="text"
                    className="pe-input"
                    placeholder="Nome do presidente"
                    value={p.nome}
                    onChange={(e) => mudar(idx, { nome: e.target.value })}
                  />
                ) : (
                  <select
                    className="pe-input"
                    value={p.id || ""}
                    onChange={(e) => escolherJogador(idx, e.target.value)}
                  >
                    <option value="">Escolha o jogador...</option>
                    {[...players]
                      .sort((a, b) => a.name.localeCompare(b.name))
                      .map((j) => (
                        <option key={j.id} value={j.id}>
                          {j.name}
                        </option>
                      ))}
                  </select>
                )}
              </div>
              {!p.isManual && p.id && (
                <input
                  type="text"
                  className="pe-input"
                  placeholder="Nome que aparece no card (opcional)"
                  value={p.nome}
                  onChange={(e) => mudar(idx, { nome: e.target.value })}
                />
              )}
              <input
                type="text"
                className="pe-input"
                placeholder="Frase ou marca do mandato (opcional)"
                value={p.frase || ""}
                onChange={(e) => mudar(idx, { frase: e.target.value })}
              />
            </div>
          ))}

          <button type="button" onClick={adicionar} className="pe-add">
            + Adicionar presidente
          </button>
          <button type="button" onClick={salvar} disabled={salvando} className="pe-save">
            {salvando ? "Salvando..." : "Salvar no banco de dados"}
          </button>
        </div>
      ) : !lista.length ? (
        <p className="prs-empty">Nenhum presidente cadastrado ainda. Use "Editar presidentes".</p>
      ) : (
        <div className="prs-carousel" aria-roledescription="carrossel" aria-label="Presidentes do ADR">
          {lista.length > 1 && (
            <button
              type="button"
              className="prs-arrow prs-prev"
              onClick={() => ir(-1)}
              disabled={ativo === 0}
              aria-label="Presidente anterior"
            >
              <Ico n="left" />
            </button>
          )}

          <div
            className="prs-track"
            ref={trilhoRef}
            onScroll={aoRolar}
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "ArrowLeft") ir(-1);
              if (e.key === "ArrowRight") ir(1);
            }}
          >
            {lista.map((p, i) => {
              const atual = Number(p.ano) === ANO_ATUAL;
              const futuro = Number(p.ano) > ANO_ATUAL;
              const Card = p.jogador ? Link : "div";
              const linkProps = p.jogador && i === ativo ? { to: `/player/${p.jogador.id}` } : {};
              return (
                <Card
                  key={`${p.ano}-${i}`}
                  ref={(el) => (cardsRef.current[i] = el)}
                  className={`prs-card ${i === ativo ? "is-active" : ""} ${atual ? "is-current" : ""}`}
                  aria-current={i === ativo ? "true" : undefined}
                  onClick={(e) => {
                    if (i !== ativo) {
                      e.preventDefault();
                      setAtivo(i);
                    }
                  }}
                  {...linkProps}
                >
                  <span className="prs-year" aria-hidden="true">
                    {p.ano}
                  </span>
                  <div className={`prs-avatar ${p.foto ? "has-photo" : ""}`}>
                    <span className="prs-avatar-img">
                      {p.foto ? (
                        <img src={p.foto} alt="" loading="lazy" />
                      ) : (
                        p.nomeExibido.charAt(0).toUpperCase()
                      )}
                    </span>
                    <span className="prs-crown">
                      <Ico n="crown" />
                    </span>
                  </div>
                  <span className={`prs-tag ${atual ? "is-now" : ""}`}>
                    {atual ? "Presidente atual" : futuro ? "Eleito" : `Mandato ${p.ano}`}
                  </span>
                  <h3 className="prs-name">{p.nomeExibido}</h3>
                  {p.frase && <p className="prs-quote">“{p.frase}”</p>}
                </Card>
              );
            })}
          </div>

          {lista.length > 1 && (
            <button
              type="button"
              className="prs-arrow prs-next"
              onClick={() => ir(1)}
              disabled={ativo === lista.length - 1}
              aria-label="Próximo presidente"
            >
              <Ico n="right" />
            </button>
          )}

          {lista.length > 1 && (
            <div className="prs-dots">
              {lista.map((p, i) => (
                <button
                  key={`dot-${i}`}
                  type="button"
                  className={i === ativo ? "on" : ""}
                  onClick={() => setAtivo(i)}
                  aria-label={`Presidente de ${p.ano}`}
                >
                  {p.ano}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
