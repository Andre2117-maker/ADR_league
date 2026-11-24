/* ==========================================================================
   TABELA DOS GRUPOS
   Soma os jogos finalizados e ordena pelos critérios escolhidos no admin.
   ========================================================================== */
import { resultado, golsDe, isWO } from "./placar";

const linhaVazia = (nome, grupo) => ({
  nome,
  grupo,
  pts: 0,
  j: 0,
  v: 0,
  e: 0,
  d: 0,
  gp: 0,
  gc: 0,
  sg: 0,
  aprov: 0,
  ajuste: 0,
  eliminado: false,
});

/** Jogos de grupo de uma temporada. */
export const jogosDeGrupo = (partidas = [], ano) =>
  partidas.filter((p) => String(p.ano) === String(ano) && p.fase === "GRUPOS");

/** Aplica um jogo finalizado nas duas linhas. */
const aplicarJogo = (la, lb, jogo, pontos) => {
  const { lado } = resultado(jogo.placarA, jogo.placarB);
  if (!lado) return;
  la.j += 1;
  lb.j += 1;
  if (lado === "A") {
    la.v += 1;
    lb.d += 1;
    la.pts += pontos.v;
    lb.pts += pontos.d;
  } else if (lado === "B") {
    lb.v += 1;
    la.d += 1;
    lb.pts += pontos.v;
    la.pts += pontos.d;
  } else {
    la.e += 1;
    lb.e += 1;
    la.pts += pontos.e;
    lb.pts += pontos.e;
  }
  // W.O. não conta gol
  if (!isWO(jogo.placarA, jogo.placarB)) {
    const ga = golsDe(jogo.placarA) || 0;
    const gb = golsDe(jogo.placarB) || 0;
    la.gp += ga;
    la.gc += gb;
    lb.gp += gb;
    lb.gc += ga;
  }
};

/** Pontos de cada time só nos jogos entre eles (confronto direto). */
const miniTabela = (nomes, jogos, pontos) => {
  const set = new Set(nomes);
  const linhas = Object.fromEntries(nomes.map((n) => [n, linhaVazia(n)]));
  jogos
    .filter((j) => j.finalizado && set.has(j.timeA) && set.has(j.timeB))
    .forEach((j) => aplicarJogo(linhas[j.timeA], linhas[j.timeB], j, pontos));
  Object.values(linhas).forEach((l) => (l.sg = l.gp - l.gc));
  return linhas;
};

/** Valor de um critério (maior = melhor). */
const valor = (linha, crit) => {
  if (crit === "gc") return -linha.gc;
  return Number(linha[crit]) || 0;
};

/**
 * Ordena por critérios, desempatando em cascata.
 * "confronto" olha só os jogos entre os times que continuam empatados.
 */
export const ordenarLinhas = (linhas, criterios, jogos = [], pontos = { v: 3, e: 1, d: 0 }) => {
  const rec = (lista, crits) => {
    if (lista.length <= 1) return lista;
    if (!crits.length)
      return [...lista].sort((a, b) =>
        String(a.nome).localeCompare(String(b.nome), "pt-BR"),
      );
    const [c, ...resto] = crits;
    let chave;
    if (c === "confronto") {
      const mini = miniTabela(lista.map((l) => l.nome), jogos, pontos);
      chave = (l) => mini[l.nome].pts * 10000 + mini[l.nome].sg * 100 + mini[l.nome].gp;
    } else {
      chave = (l) => valor(l, c);
    }
    const blocos = new Map();
    lista.forEach((l) => {
      const k = chave(l);
      if (!blocos.has(k)) blocos.set(k, []);
      blocos.get(k).push(l);
    });
    return [...blocos.keys()]
      .sort((a, b) => b - a)
      .flatMap((k) => rec(blocos.get(k), resto));
  };
  // eliminados sempre no fim do grupo
  const ativos = linhas.filter((l) => !l.eliminado);
  const fora = linhas.filter((l) => l.eliminado);
  return [...rec(ativos, criterios), ...fora];
};

/**
 * Monta a tabela de todos os grupos.
 * Retorna { A: [linhas ordenadas], B: [...] }
 */
export const montarTabela = (config = {}, partidas = [], ano, regras) => {
  const grupos = config.grupos || {};
  const linhas = {};
  Object.entries(grupos).forEach(([g, times]) => {
    linhas[g] = {};
    (times || []).forEach((t) => (linhas[g][t] = linhaVazia(t, g)));
  });

  const jogos = jogosDeGrupo(partidas, ano);
  jogos.forEach((j) => {
    const g = j.grupo;
    if (!g) return;
    if (!linhas[g]) linhas[g] = {};
    if (!linhas[g][j.timeA]) linhas[g][j.timeA] = linhaVazia(j.timeA, g);
    if (!linhas[g][j.timeB]) linhas[g][j.timeB] = linhaVazia(j.timeB, g);
    if (j.finalizado) aplicarJogo(linhas[g][j.timeA], linhas[g][j.timeB], j, regras.pontos);
  });

  const eliminados = new Set(regras.eliminados || []);
  const out = {};
  Object.keys(linhas).forEach((g) => {
    const lista = Object.values(linhas[g]).map((l) => {
      const ajuste = Number(regras.ajustePontos?.[l.nome]) || 0;
      const pts = l.pts + ajuste;
      return {
        ...l,
        pts,
        ajuste,
        sg: l.gp - l.gc,
        aprov: l.j ? Math.round((pts / (l.j * regras.pontos.v)) * 1000) / 10 : 0,
        eliminado: eliminados.has(l.nome),
      };
    });
    const doGrupo = jogos.filter((j) => j.grupo === g);
    out[g] = ordenarLinhas(lista, regras.criterios, doGrupo, regras.pontos).map(
      (l, i) => ({ ...l, pos: i + 1 }),
    );
  });
  return out;
};

/** Ordena times de grupos diferentes (sem confronto direto). */
export const ordenarEntreGrupos = (linhas, regras) =>
  ordenarLinhas(
    linhas,
    regras.criterios.filter((c) => c !== "confronto"),
    [],
    regras.pontos,
  );
