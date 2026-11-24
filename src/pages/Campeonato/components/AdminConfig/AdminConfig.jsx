import React, { useCallback, useEffect, useMemo, useState } from "react";
import GruposEditor from "./GruposEditor";
import RegrasEditor from "./RegrasEditor";
import Ico from "../icons";
import { normalizarRegras, faseDoTamanho } from "../../logic/regras";
import { montarTabela } from "../../logic/tabela";
import { calcularClassificacao, resumoRegra } from "../../logic/classificacao";
import { montarChave } from "../../logic/chave";
import { salvarConfig, apagarConfig } from "../../logic/campeonatoApi";
import "./AdminConfig.css";

const ABAS = [
  { id: "geral", label: "Geral" },
  { id: "grupos", label: "Grupos e equipes" },
  { id: "regras", label: "Regras" },
];

const deConfig = (config) => ({
  nome: config?.nome || "",
  subtitulo: config?.subtitulo || "",
  grupos:
    config?.grupos && Object.keys(config.grupos).length ? config.grupos : { A: [], B: [] },
  regras: normalizarRegras(config || {}),
});

/**
 * Painel do admin da temporada.
 * Tudo fica num rascunho até clicar em Salvar (ou Ctrl+S); a prévia ao
 * lado mostra na hora como fica a classificação e a primeira rodada.
 */
export default function AdminConfig({ ano, config, partidas = [], recarregar, onApagada }) {
  const [form, setForm] = useState(() => deConfig(config));
  const [aba, setAba] = useState("regras");
  const [saving, setSaving] = useState(false);
  const [salvoEm, setSalvoEm] = useState(null);

  const original = useMemo(() => JSON.stringify(deConfig(config)), [config]);

  // trocou de temporada (ou o banco mudou): recarrega o rascunho
  useEffect(() => {
    setForm(JSON.parse(original));
  }, [ano, original]);
  const sujo = JSON.stringify(form) !== original;

  /* prévia ao vivo com os placares que já existem */
  const previa = useMemo(() => {
    const tabela = montarTabela({ grupos: form.grupos }, partidas, ano, form.regras);
    const cl = calcularClassificacao(tabela, form.regras, partidas, ano);
    const ch = montarChave(cl, form.regras, partidas, ano);
    return { cl, ch, nGrupos: Object.keys(form.grupos).length };
  }, [form, partidas, ano]);

  const salvar = useCallback(async () => {
    if (saving) return;
    setSaving(true);
    try {
      const { regras } = form;
      const tamanho = previa.cl.tamanho;
      await salvarConfig(ano, {
        nome: form.nome.trim(),
        subtitulo: form.subtitulo.trim(),
        grupos: form.grupos,
        regras,
        // campos antigos, para quem ainda lê o formato velho
        vagasClassificacao: regras.diretosPorGrupo,
        faseInicialMataMata: faseDoTamanho(tamanho).id.toLowerCase(),
      });
      await recarregar?.();
      setSalvoEm(new Date());
    } catch (e) {
      console.error("Erro ao salvar a configuração:", e);
      alert("Não foi possível salvar. Verifique a conexão e as permissões.");
    } finally {
      setSaving(false);
    }
  }, [form, ano, previa, recarregar, saving]);

  // Ctrl+S salva
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        salvar();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [salvar]);

  // avisa antes de sair com coisa não salva
  useEffect(() => {
    if (!sujo) return undefined;
    const onLeave = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [sujo]);

  const apagar = async () => {
    if (!window.confirm(`Apagar a configuração da temporada ${ano}? Os placares não são apagados.`))
      return;
    await apagarConfig(ano);
    await recarregar?.();
    onApagada?.();
  };

  const { cl, ch, nGrupos } = previa;
  const totalTimes = Object.values(form.grupos).flat().length;
  const primeira = ch.rodadas[0];

  return (
    <div className="camp-admin-container ca-root">
      <div className="camp-admin-header">
        <span className="camp-admin-kicker">Painel da organização · temporada {ano}</span>
        <h2 className="camp-admin-title">Configurar campeonato</h2>
        <div className="camp-admin-gold-line" />
      </div>

      <div className="camp-admin-stats-bar">
        <div className="camp-stat-box">
          <span className="camp-stat-num">{nGrupos}</span>
          <span className="camp-stat-label">Grupos</span>
        </div>
        <div className="camp-stat-box">
          <span className="camp-stat-num">{totalTimes}</span>
          <span className="camp-stat-label">Equipes</span>
        </div>
        <div className="camp-stat-box">
          <span className="camp-stat-num">{cl.classificados.length}</span>
          <span className="camp-stat-label">Classificados</span>
        </div>
        <div className="camp-stat-box">
          <span className="camp-stat-num">{cl.tamanho}</span>
          <span className="camp-stat-label">{faseDoTamanho(cl.tamanho).curto}</span>
        </div>
      </div>

      <nav className="ca-tabs" aria-label="Seções">
        {ABAS.map((a) => (
          <button
            key={a.id}
            type="button"
            className={aba === a.id ? "on" : ""}
            onClick={() => setAba(a.id)}
          >
            {a.label}
          </button>
        ))}
      </nav>

      <div className="ca-layout">
        <div className="ca-main">
          {aba === "geral" && (
            <div className="ca-geral">
              <div className="camp-admin-field">
                <label htmlFor="ca-nome">Nome da competição</label>
                <input
                  id="ca-nome"
                  type="text"
                  value={form.nome}
                  placeholder={`Ex.: Copa Lato Sensu ${ano}`}
                  onChange={(e) => setForm({ ...form, nome: e.target.value })}
                />
              </div>
              <div className="camp-admin-field">
                <label htmlFor="ca-sub">Subtítulo (opcional)</label>
                <input
                  id="ca-sub"
                  type="text"
                  value={form.subtitulo}
                  placeholder="Ex.: 24 equipes, 6 grupos"
                  onChange={(e) => setForm({ ...form, subtitulo: e.target.value })}
                />
              </div>
              <button type="button" className="ca-danger" onClick={apagar}>
                <Ico n="trash" /> Apagar a configuração de {ano}
              </button>
            </div>
          )}

          {aba === "grupos" && (
            <GruposEditor
              grupos={form.grupos}
              setGrupos={(g) => setForm((f) => ({ ...f, grupos: g }))}
              diretos={form.regras.diretosPorGrupo}
            />
          )}

          {aba === "regras" && (
            <RegrasEditor
              regras={form.regras}
              setRegras={(r) => setForm((f) => ({ ...f, regras: r }))}
              grupos={form.grupos}
            />
          )}
        </div>

        {/* PRÉVIA */}
        <aside className="ca-preview" aria-live="polite">
          <span className="ca-preview-kicker">Prévia ao vivo</span>
          <h3>{resumoRegra(form.regras, nGrupos) || "Sem regra"}</h3>
          <p className="ca-preview-total">
            = <b>{cl.classificados.length}</b> no mata-mata · chave de <b>{cl.tamanho}</b> (
            {faseDoTamanho(cl.tamanho).nome.toLowerCase()})
          </p>

          {cl.folgas > 0 && (
            <p className="ca-note">
              <Ico n="info" /> {cl.folgas} folga(s): os {cl.folgas} melhores do ranking já começam
              na fase seguinte.
            </p>
          )}
          {cl.sobrando > 0 && (
            <p className="ca-note is-bad">
              <Ico n="warn" /> {cl.sobrando} classificado(s) não cabem na chave.
            </p>
          )}
          {form.regras.melhores.ativo &&
            Number(form.regras.melhores.quantidade) > nGrupos && (
              <p className="ca-note is-bad">
                <Ico n="warn" /> Só existem {nGrupos} {form.regras.melhores.posicao}ºs colocados.
              </p>
            )}
          {form.regras.diretosPorGrupo * nGrupos === 0 && (
            <p className="ca-note is-bad">
              <Ico n="warn" /> Ninguém passa direto: aumente a classificação direta.
            </p>
          )}

          {primeira && (
            <>
              <span className="ca-preview-kicker">{primeira.fase.nome}</span>
              <ol className="ca-preview-games">
                {primeira.jogos.map((j) => (
                  <li key={j.jogoId} className={j.folga ? "is-bye" : ""}>
                    {j.folga ? (
                      <>
                        <span>{j.vencedor}</span>
                        <i>passa direto</i>
                        <span />
                      </>
                    ) : (
                      <>
                        <span>{j.timeA || "Escolher"}</span>
                        <i>×</i>
                        <span>{j.timeB || "Escolher"}</span>
                      </>
                    )}
                  </li>
                ))}
              </ol>
            </>
          )}
          <p className="ca-preview-foot">
            Usa os placares já lançados. Times escolhidos à mão no chaveamento continuam
            valendo.
          </p>
        </aside>
      </div>

      <div className={`ca-savebar ${sujo ? "is-dirty" : ""}`}>
        <span>
          {sujo
            ? "Alterações não salvas"
            : salvoEm
              ? `Salvo às ${salvoEm.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`
              : "Tudo salvo"}
        </span>
        {sujo && (
          <button type="button" className="camp-btn camp-btn-dark" onClick={() => setForm(deConfig(config))}>
            Desfazer
          </button>
        )}
        <button
          type="button"
          className="camp-btn camp-btn-save"
          onClick={salvar}
          disabled={saving || !sujo}
        >
          <Ico n="save" /> {saving ? "Salvando..." : "Salvar (Ctrl + S)"}
        </button>
      </div>
    </div>
  );
}
