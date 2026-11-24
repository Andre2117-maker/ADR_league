/* ==========================================================================
   QUEM PASSA PARA O MATA-MATA
   Junta, nesta ordem de força (seed):
     1. diretos: os N primeiros de cada grupo (1ºs entre si, depois 2ºs...)
     2. melhores: os X melhores de uma posição (ex.: 4 melhores 3ºs)
     3. repescagem: vencedores dos jogos extras
     4. convidados: times colocados direto pela organização
   ========================================================================== */
import { ordenarEntreGrupos } from "./tabela";
import { resultado } from "./placar";
import { menorChave } from "./regras";

export const VIAS = {
  direto: { label: "Classificado", curto: "Direto" },
  melhor: { label: "Entre os melhores", curto: "Melhores" },
  repescagem: { label: "Pela repescagem", curto: "Repescagem" },
  convidado: { label: "Convidado", curto: "Convite" },
};

const docIdJogo = (ano, fase, jogoId) =>
  `${ano}_${fase}_${jogoId}`.replace(/\s+/g, "").toUpperCase();

export const acharJogo = (partidas, ano, fase, jogoId) =>
  partidas.find(
    (p) =>
      String(p.ano) === String(ano) &&
      String(p.fase).toUpperCase() === fase &&
      String(p.jogoId).toLowerCase() === String(jogoId).toLowerCase(),
  ) || null;

export { docIdJogo };

export const calcularClassificacao = (tabela, regras, partidas = [], ano) => {
  const grupos = Object.keys(tabela).sort((a, b) =>
    a.localeCompare(b, "pt-BR", { numeric: true }),
  );
  const diretos = Math.max(0, Number(regras.diretosPorGrupo) || 0);
  const status = {}; // nome -> { via, seed } | { zona: "repescagem" | "melhores" }
  const ativos = (g) => tabela[g].filter((l) => !l.eliminado);

  /* 1. diretos, posição a posição */
  const lista = [];
  for (let pos = 1; pos <= diretos; pos += 1) {
    const daPosicao = grupos.map((g) => ativos(g)[pos - 1]).filter(Boolean);
    ordenarEntreGrupos(daPosicao, regras).forEach((l) =>
      lista.push({ ...l, via: "direto" }),
    );
  }

  /* 2. melhores X-ésimos */
  let rankingMelhores = [];
  if (regras.melhores?.ativo) {
    const pos = Number(regras.melhores.posicao) || diretos + 1;
    const qtd = Math.max(0, Number(regras.melhores.quantidade) || 0);
    const candidatos = grupos
      .map((g) => ativos(g)[pos - 1])
      .filter(Boolean)
      .filter((l) => !lista.some((x) => x.nome === l.nome));
    rankingMelhores = ordenarEntreGrupos(candidatos, regras).map((l, i) => ({
      ...l,
      rank: i + 1,
      passou: i < qtd,
    }));
    rankingMelhores
      .filter((l) => l.passou)
      .forEach((l) => lista.push({ ...l, via: "melhor" }));
  }

  /* 3. repescagem: melhores do "pote" se cruzam (1º x último...) */
  let repescagem = { jogos: [], pote: [] };
  if (regras.repescagem?.ativo) {
    const posicoes = (regras.repescagem.posicoes || []).map(Number);
    const vagas = Math.max(0, Number(regras.repescagem.vagas) || 0);
    const candidatos = grupos
      .flatMap((g) => ativos(g).filter((l) => posicoes.includes(l.pos)))
      .filter((l) => !lista.some((x) => x.nome === l.nome));
    const pote = ordenarEntreGrupos(candidatos, regras).slice(0, vagas * 2);
    const jogos = [];
    for (let i = 0; i < Math.floor(pote.length / 2); i += 1) {
      const a = pote[i];
      const b = pote[pote.length - 1 - i];
      const jogoId = `p${i + 1}`;
      const salvo = acharJogo(partidas, ano, "REPESCAGEM", jogoId);
      const { lado } = resultado(salvo?.placarA, salvo?.placarB);
      const timeA = salvo?.timeA && salvo.timeA !== "A definir" ? salvo.timeA : a.nome;
      const timeB = salvo?.timeB && salvo.timeB !== "A definir" ? salvo.timeB : b.nome;
      const vencedor = lado === "A" ? timeA : lado === "B" ? timeB : null;
      jogos.push({
        fase: "REPESCAGEM",
        jogoId,
        timeA,
        timeB,
        placarA: salvo?.placarA || "",
        placarB: salvo?.placarB || "",
        linkedMatchId: salvo?.linkedMatchId || null,
        vencedor,
        rotulo: `Repescagem ${i + 1}`,
      });
    }
    repescagem = { jogos, pote };
    jogos.forEach((j) => {
      lista.push(
        j.vencedor
          ? { nome: j.vencedor, via: "repescagem", grupo: (pote.find((p) => p.nome === j.vencedor) || {}).grupo }
          : { nome: `Vencedor Rep. ${j.jogoId.slice(1)}`, via: "repescagem", pendente: true },
      );
    });
    pote.forEach((l) => {
      if (!status[l.nome]) status[l.nome] = { zona: "repescagem" };
    });
  }

  /* 4. convidados */
  (regras.convidados || [])
    .filter((n) => n && !lista.some((x) => x.nome === n))
    .forEach((n) => lista.push({ nome: n, via: "convidado" }));

  const classificados = lista.map((l, i) => ({ ...l, seed: i + 1 }));
  classificados.forEach((c) => {
    if (!c.pendente) status[c.nome] = { via: c.via, seed: c.seed };
  });

  const tamanho =
    regras.chave.tamanho === "auto"
      ? menorChave(classificados.length)
      : Number(regras.chave.tamanho);

  return {
    classificados,
    status,
    rankingMelhores,
    repescagem,
    tamanho,
    folgas: Math.max(0, tamanho - classificados.length),
    sobrando: Math.max(0, classificados.length - tamanho),
  };
};

/** Texto curto que explica a regra (ex.: "12 diretos + 4 melhores 3ºs = 16"). */
export const resumoRegra = (regras, nGrupos) => {
  const partes = [];
  const diretos = (Number(regras.diretosPorGrupo) || 0) * nGrupos;
  if (diretos) partes.push(`${diretos} diretos`);
  if (regras.melhores?.ativo)
    partes.push(`${regras.melhores.quantidade} melhores ${regras.melhores.posicao}ºs`);
  if (regras.repescagem?.ativo)
    partes.push(`${regras.repescagem.vagas} da repescagem`);
  if (regras.convidados?.length) partes.push(`${regras.convidados.length} convidado(s)`);
  return partes.join(" + ");
};
