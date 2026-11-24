/* ==========================================================================
   REGRAS DO CAMPEONATO
   Tudo que dá pra mudar no formato fica aqui, com valores padrão.
   Configs antigas (só "vagasClassificacao" e "faseInicialMataMata")
   continuam funcionando: são convertidas para este formato.
   ========================================================================== */

/* Critérios de desempate disponíveis (a ordem é escolhida no admin) */
export const CRITERIOS = {
  pts: { label: "Pontos", curto: "PTS" },
  aprov: { label: "Aproveitamento (%)", curto: "%" },
  v: { label: "Vitórias", curto: "V" },
  sg: { label: "Saldo de gols", curto: "SG" },
  gp: { label: "Gols marcados", curto: "GP" },
  gc: { label: "Menos gols sofridos", curto: "GC" },
  confronto: { label: "Confronto direto", curto: "CD" },
};

/* Fases do mata-mata, da maior para a menor */
export const FASES = [
  { id: "R32", tamanho: 32, nome: "16 avos de final", curto: "16 avos", prefixo: "r" },
  { id: "OITAVAS", tamanho: 16, nome: "Oitavas de final", curto: "Oitavas", prefixo: "o" },
  { id: "QUARTAS", tamanho: 8, nome: "Quartas de final", curto: "Quartas", prefixo: "q" },
  { id: "SEMIS", tamanho: 4, nome: "Semifinais", curto: "Semis", prefixo: "s" },
  { id: "FINAL", tamanho: 2, nome: "Grande final", curto: "Final", prefixo: "final" },
];

export const TAMANHOS_CHAVE = [2, 4, 8, 16, 32];

export const EMPARELHAMENTOS = {
  ranking: {
    label: "Pelo ranking",
    desc: "Melhor campanha pega a pior. 1º e 2º do ranking só se cruzam na final.",
  },
  grupos: {
    label: "Cruzando grupos",
    desc: "Igual ao ranking, mas evita times do mesmo grupo na primeira rodada.",
  },
  manual: {
    label: "Manual",
    desc: "Você escolhe cada confronto da primeira rodada no próprio chaveamento.",
  },
};

export const REGRAS_PADRAO = {
  pontos: { v: 3, e: 1, d: 0 },
  criterios: ["pts", "v", "sg", "gp", "confronto"],
  diretosPorGrupo: 2,
  // "os N melhores X-ésimos colocados" (ex.: 4 melhores terceiros)
  melhores: { ativo: false, posicao: 3, quantidade: 4 },
  // jogo extra para preencher vagas (ex.: terceiros se enfrentam)
  repescagem: { ativo: false, posicoes: [3], vagas: 2 },
  chave: {
    tamanho: "auto", // "auto" = menor chave que cabe todo mundo (sobra vira folga)
    emparelhamento: "ranking",
    terceiroLugar: false,
  },
  // ajustes da organização
  convidados: [], // times que entram direto no mata-mata
  eliminados: [], // times tirados da classificação (desistência, punição)
  ajustePontos: {}, // { "Time": -3 }
};

const FASE_ANTIGA = { oitavas: 16, quartas: 8, semifinal: 4, semis: 4, final: 2 };

/** Junta a config salva com os padrões (e converte o formato antigo). */
export const normalizarRegras = (config = {}) => {
  const r = config.regras || {};
  const tamanhoAntigo = FASE_ANTIGA[String(config.faseInicialMataMata || "").toLowerCase()];
  return {
    ...REGRAS_PADRAO,
    ...r,
    pontos: { ...REGRAS_PADRAO.pontos, ...(r.pontos || {}) },
    criterios:
      Array.isArray(r.criterios) && r.criterios.length
        ? r.criterios.filter((c) => CRITERIOS[c])
        : REGRAS_PADRAO.criterios,
    diretosPorGrupo: Number(
      r.diretosPorGrupo ?? config.vagasClassificacao ?? REGRAS_PADRAO.diretosPorGrupo,
    ),
    melhores: { ...REGRAS_PADRAO.melhores, ...(r.melhores || {}) },
    repescagem: { ...REGRAS_PADRAO.repescagem, ...(r.repescagem || {}) },
    chave: {
      ...REGRAS_PADRAO.chave,
      ...(tamanhoAntigo && !r.chave ? { tamanho: tamanhoAntigo } : {}),
      ...(r.chave || {}),
    },
    convidados: r.convidados || [],
    eliminados: r.eliminados || [],
    ajustePontos: r.ajustePontos || {},
  };
};

/** Fase que começa uma chave de N times. */
export const faseDoTamanho = (n) => FASES.find((f) => f.tamanho === n) || FASES[FASES.length - 1];

/** Menor chave (potência de 2) que cabe n times. */
export const menorChave = (n) => TAMANHOS_CHAVE.find((t) => t >= n) || 32;

export const ordinal = (n) => `${n}º`;
