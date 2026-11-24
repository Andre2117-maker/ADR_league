import React, { useState } from "react";
import Ico from "../icons";
import {
  CRITERIOS,
  EMPARELHAMENTOS,
  TAMANHOS_CHAVE,
  menorChave,
  faseDoTamanho,
} from "../../logic/regras";

/* ---------- pecinhas reutilizadas ---------- */
const Switch = ({ on, onChange, titulo, desc }) => (
  <label className="ca-switch">
    <input type="checkbox" checked={!!on} onChange={(e) => onChange(e.target.checked)} />
    <span className="ca-switch-track" aria-hidden="true" />
    <span className="ca-switch-text">
      <b>{titulo}</b>
      {desc && <small>{desc}</small>}
    </span>
  </label>
);

const Stepper = ({ value, onChange, min = 0, max = 99, label }) => (
  <div className="ca-stepper" aria-label={label}>
    <button type="button" onClick={() => onChange(Math.max(min, value - 1))} aria-label="Menos">
      −
    </button>
    <output>{value}</output>
    <button type="button" onClick={() => onChange(Math.min(max, value + 1))} aria-label="Mais">
      +
    </button>
  </div>
);

const Bloco = ({ n, titulo, desc, children }) => (
  <section className="ca-rule-card">
    <header>
      <span className="ca-rule-n">{n}</span>
      <div>
        <h4>{titulo}</h4>
        {desc && <p>{desc}</p>}
      </div>
    </header>
    <div className="ca-rule-body">{children}</div>
  </section>
);

/**
 * Regras de classificação e do mata-mata.
 * Começa com "modelos rápidos" que já calculam as quantidades.
 */
export default function RegrasEditor({ regras, setRegras, grupos }) {
  const nGrupos = Object.keys(grupos).length || 1;
  const times = Object.values(grupos).flat().sort((a, b) => a.localeCompare(b, "pt-BR"));
  const maiorGrupo = Math.max(1, ...Object.values(grupos).map((g) => g.length));
  const diretos = regras.diretosPorGrupo * nGrupos;
  const alvo = menorChave(diretos);
  const falta = Math.max(0, alvo - diretos);
  const prox = regras.diretosPorGrupo + 1;
  const menor = TAMANHOS_CHAVE.filter((t) => t < diretos).pop() || 0;

  const set = (patch) => setRegras({ ...regras, ...patch });
  const setSub = (k, patch) => setRegras({ ...regras, [k]: { ...regras[k], ...patch } });

  /* ---------- modelos rápidos ---------- */
  const modelos = [
    {
      id: "folgas",
      titulo: "Só os diretos",
      desc:
        falta > 0
          ? `${diretos} passam. A chave de ${alvo} fica com ${falta} folga(s): os melhores pulam a 1ª rodada.`
          : `${diretos} passam e fecham a chave de ${alvo} certinho.`,
      aplicar: () =>
        setRegras({
          ...regras,
          melhores: { ...regras.melhores, ativo: false },
          repescagem: { ...regras.repescagem, ativo: false },
          chave: { ...regras.chave, tamanho: "auto" },
        }),
    },
    {
      id: "melhores",
      titulo: `Completar com melhores ${prox}ºs`,
      desc: falta
        ? `${diretos} diretos + ${Math.min(falta, nGrupos)} melhores ${prox}ºs = ${diretos + Math.min(falta, nGrupos)}.`
        : "A chave já está cheia, não precisa.",
      off: !falta,
      aplicar: () =>
        setRegras({
          ...regras,
          melhores: { ativo: true, posicao: prox, quantidade: Math.min(falta, nGrupos) },
          repescagem: { ...regras.repescagem, ativo: false },
          chave: { ...regras.chave, tamanho: "auto" },
        }),
    },
    {
      id: "repescagem",
      titulo: "Completar com repescagem",
      desc: falta
        ? `${diretos} diretos + ${falta} vaga(s) em jogos extras entre ${prox}ºs e ${prox + 1}ºs.`
        : "A chave já está cheia, não precisa.",
      off: !falta,
      aplicar: () =>
        setRegras({
          ...regras,
          melhores: { ...regras.melhores, ativo: false },
          repescagem: { ativo: true, posicoes: [prox, prox + 1], vagas: falta },
          chave: { ...regras.chave, tamanho: "auto" },
        }),
    },
    {
      id: "corte",
      titulo: "Chave menor",
      desc: menor
        ? `Só os ${menor} melhores do ranking jogam o mata-mata (${diretos - menor} ficam de fora).`
        : "Poucos times para cortar.",
      off: !menor,
      aplicar: () =>
        setRegras({
          ...regras,
          melhores: { ...regras.melhores, ativo: false },
          repescagem: { ...regras.repescagem, ativo: false },
          chave: { ...regras.chave, tamanho: menor },
        }),
    },
  ];

  /* ---------- critérios: ordem e liga/desliga ---------- */
  const moverCrit = (i, d) => {
    const lista = [...regras.criterios];
    const j = i + d;
    if (j < 0 || j >= lista.length) return;
    [lista[i], lista[j]] = [lista[j], lista[i]];
    set({ criterios: lista });
  };
  const toggleCrit = (c) =>
    set({
      criterios: regras.criterios.includes(c)
        ? regras.criterios.filter((x) => x !== c)
        : [...regras.criterios, c],
    });

  /* ---------- ajustes ---------- */
  const [ajTime, setAjTime] = useState("");
  const [ajPts, setAjPts] = useState(-3);
  const [convNome, setConvNome] = useState("");

  const toggleLista = (k, nome) =>
    set({
      [k]: regras[k].includes(nome) ? regras[k].filter((x) => x !== nome) : [...regras[k], nome],
    });

  return (
    <div className="ca-rules">
      {/* MODELOS */}
      <div className="ca-presets">
        <span className="ca-presets-label">
          <Ico n="star" /> Modelos rápidos para {nGrupos} grupo(s) com {regras.diretosPorGrupo}{" "}
          classificado(s) direto(s)
        </span>
        <div className="ca-presets-grid">
          {modelos.map((m) => (
            <button
              key={m.id}
              type="button"
              className="ca-preset"
              onClick={m.aplicar}
              disabled={m.off}
            >
              <b>{m.titulo}</b>
              <small>{m.desc}</small>
            </button>
          ))}
        </div>
      </div>

      <div className="ca-rules-grid">
        <Bloco n="1" titulo="Classificação direta" desc="Quantos de cada grupo passam direto.">
          <div className="ca-inline">
            <Stepper
              value={regras.diretosPorGrupo}
              min={0}
              max={maiorGrupo}
              onChange={(v) => set({ diretosPorGrupo: v })}
              label="Classificados por grupo"
            />
            <span className="ca-calc">
              × {nGrupos} grupo(s) = <b>{diretos}</b>
            </span>
          </div>
        </Bloco>

        <Bloco
          n="2"
          titulo="Melhores colocados"
          desc="Compara a mesma posição entre todos os grupos (ex.: os 4 melhores 3ºs)."
        >
          <Switch
            on={regras.melhores.ativo}
            onChange={(v) => setSub("melhores", { ativo: v })}
            titulo="Usar melhores colocados"
          />
          {regras.melhores.ativo && (
            <div className="ca-inline">
              <Stepper
                value={Number(regras.melhores.quantidade)}
                min={1}
                max={nGrupos}
                onChange={(v) => setSub("melhores", { quantidade: v })}
                label="Quantidade"
              />
              <span className="ca-calc">melhores</span>
              <select
                className="ca-select"
                value={regras.melhores.posicao}
                onChange={(e) => setSub("melhores", { posicao: Number(e.target.value) })}
              >
                {Array.from({ length: maiorGrupo }, (_, i) => i + 1).map((p) => (
                  <option key={p} value={p}>
                    {p}º colocados
                  </option>
                ))}
              </select>
            </div>
          )}
        </Bloco>

        <Bloco
          n="3"
          titulo="Repescagem"
          desc="Jogo extra: o melhor do pote pega o pior, e quem vence entra no mata-mata."
        >
          <Switch
            on={regras.repescagem.ativo}
            onChange={(v) => setSub("repescagem", { ativo: v })}
            titulo="Usar repescagem"
          />
          {regras.repescagem.ativo && (
            <>
              <span className="ca-mini-label">Quem disputa</span>
              <div className="ca-chips">
                {Array.from({ length: maiorGrupo }, (_, i) => i + 1).map((p) => (
                  <button
                    key={p}
                    type="button"
                    className={`ca-chip ${regras.repescagem.posicoes.includes(p) ? "on" : ""}`}
                    onClick={() =>
                      setSub("repescagem", {
                        posicoes: regras.repescagem.posicoes.includes(p)
                          ? regras.repescagem.posicoes.filter((x) => x !== p)
                          : [...regras.repescagem.posicoes, p].sort(),
                      })
                    }
                  >
                    {p}ºs
                  </button>
                ))}
              </div>
              <div className="ca-inline">
                <Stepper
                  value={Number(regras.repescagem.vagas)}
                  min={1}
                  max={16}
                  onChange={(v) => setSub("repescagem", { vagas: v })}
                  label="Vagas"
                />
                <span className="ca-calc">
                  vaga(s) = {Number(regras.repescagem.vagas)} jogo(s) com{" "}
                  {Number(regras.repescagem.vagas) * 2} times
                </span>
              </div>
            </>
          )}
        </Bloco>

        <Bloco n="4" titulo="Chaveamento" desc="Tamanho da chave e como os confrontos são montados.">
          <span className="ca-mini-label">Tamanho da chave</span>
          <div className="ca-seg">
            <button
              type="button"
              className={regras.chave.tamanho === "auto" ? "on" : ""}
              onClick={() => setSub("chave", { tamanho: "auto" })}
            >
              Automático
            </button>
            {TAMANHOS_CHAVE.map((t) => (
              <button
                key={t}
                type="button"
                className={Number(regras.chave.tamanho) === t ? "on" : ""}
                onClick={() => setSub("chave", { tamanho: t })}
                title={faseDoTamanho(t).nome}
              >
                {t}
              </button>
            ))}
          </div>
          <span className="ca-mini-label">Confrontos</span>
          <div className="ca-options">
            {Object.entries(EMPARELHAMENTOS).map(([k, v]) => (
              <button
                key={k}
                type="button"
                className={`ca-option ${regras.chave.emparelhamento === k ? "on" : ""}`}
                onClick={() => setSub("chave", { emparelhamento: k })}
              >
                <b>{v.label}</b>
                <small>{v.desc}</small>
              </button>
            ))}
          </div>
          <Switch
            on={regras.chave.terceiroLugar}
            onChange={(v) => setSub("chave", { terceiroLugar: v })}
            titulo="Disputa de 3º lugar"
            desc="Perdedores das semifinais jogam entre si."
          />
        </Bloco>

        <Bloco n="5" titulo="Pontuação" desc="Pontos por resultado na fase de grupos.">
          <div className="ca-points">
            {[
              ["v", "Vitória"],
              ["e", "Empate"],
              ["d", "Derrota"],
            ].map(([k, label]) => (
              <label key={k}>
                <span>{label}</span>
                <Stepper
                  value={Number(regras.pontos[k])}
                  min={0}
                  max={5}
                  onChange={(v) => setSub("pontos", { [k]: v })}
                  label={label}
                />
              </label>
            ))}
          </div>
        </Bloco>

        <Bloco
          n="6"
          titulo="Desempate"
          desc="De cima para baixo. Desligado não conta. Confronto direto só vale dentro do grupo."
        >
          <ol className="ca-crit">
            {[...regras.criterios, ...Object.keys(CRITERIOS).filter((c) => !regras.criterios.includes(c))].map(
              (c) => {
                const on = regras.criterios.includes(c);
                const i = regras.criterios.indexOf(c);
                return (
                  <li key={c} className={on ? "on" : "off"}>
                    <button type="button" className="ca-crit-toggle" onClick={() => toggleCrit(c)}>
                      <span className="ca-crit-box">{on ? <Ico n="check" /> : null}</span>
                      {CRITERIOS[c].label}
                    </button>
                    {on && (
                      <span className="ca-crit-move">
                        <button type="button" onClick={() => moverCrit(i, -1)} disabled={i === 0} aria-label="Subir">
                          <Ico n="arrowUp" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moverCrit(i, 1)}
                          disabled={i === regras.criterios.length - 1}
                          aria-label="Descer"
                        >
                          <Ico n="arrowDown" />
                        </button>
                      </span>
                    )}
                  </li>
                );
              },
            )}
          </ol>
        </Bloco>

        <Bloco
          n="7"
          titulo="Ajustes da organização"
          desc="Para casos especiais: convite, desistência, punição."
        >
          <span className="ca-mini-label">Convidados (entram direto no mata-mata)</span>
          <div className="ca-inline">
            <input
              className="ca-input"
              list="ca-times"
              placeholder="Nome do time"
              value={convNome}
              onChange={(e) => setConvNome(e.target.value)}
            />
            <button
              type="button"
              className="camp-btn camp-btn-dark"
              onClick={() => {
                const n = convNome.trim();
                if (n && !regras.convidados.includes(n)) set({ convidados: [...regras.convidados, n] });
                setConvNome("");
              }}
            >
              <Ico n="plus" />
            </button>
          </div>
          <datalist id="ca-times">
            {times.map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
          {regras.convidados.length > 0 && (
            <div className="ca-chips">
              {regras.convidados.map((n) => (
                <button key={n} type="button" className="ca-chip on" onClick={() => toggleLista("convidados", n)}>
                  {n} ×
                </button>
              ))}
            </div>
          )}

          <span className="ca-mini-label">Eliminados (saem da classificação)</span>
          <select
            className="ca-select"
            value=""
            onChange={(e) => e.target.value && toggleLista("eliminados", e.target.value)}
          >
            <option value="">Escolher time...</option>
            {times
              .filter((t) => !regras.eliminados.includes(t))
              .map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
          </select>
          {regras.eliminados.length > 0 && (
            <div className="ca-chips">
              {regras.eliminados.map((n) => (
                <button key={n} type="button" className="ca-chip is-bad" onClick={() => toggleLista("eliminados", n)}>
                  {n} ×
                </button>
              ))}
            </div>
          )}

          <span className="ca-mini-label">Ajuste de pontos (bônus ou punição)</span>
          <div className="ca-inline">
            <select className="ca-select" value={ajTime} onChange={(e) => setAjTime(e.target.value)}>
              <option value="">Time...</option>
              {times.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <Stepper value={ajPts} min={-30} max={30} onChange={setAjPts} label="Pontos" />
            <button
              type="button"
              className="camp-btn camp-btn-dark"
              disabled={!ajTime || !ajPts}
              onClick={() => {
                set({ ajustePontos: { ...regras.ajustePontos, [ajTime]: ajPts } });
                setAjTime("");
              }}
            >
              Aplicar
            </button>
          </div>
          {Object.keys(regras.ajustePontos).length > 0 && (
            <div className="ca-chips">
              {Object.entries(regras.ajustePontos).map(([n, p]) => (
                <button
                  key={n}
                  type="button"
                  className={`ca-chip ${p < 0 ? "is-bad" : "on"}`}
                  onClick={() => {
                    const next = { ...regras.ajustePontos };
                    delete next[n];
                    set({ ajustePontos: next });
                  }}
                >
                  {n} {p > 0 ? `+${p}` : p} pts ×
                </button>
              ))}
            </div>
          )}
        </Bloco>
      </div>
    </div>
  );
}
