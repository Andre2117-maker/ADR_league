/* ==========================================================================
   CHAVEAMENTO
   Monta as rodadas a partir dos classificados (com folgas quando sobram
   lugares) e aplica o que já foi salvo: placares e times escolhidos à mão.
   ========================================================================== */
import { FASES, faseDoTamanho } from "./regras";
import { resultado } from "./placar";
import { acharJogo } from "./classificacao";

export const FOLGA = "Folga";

/** Nome que ainda não é um time de verdade. */
export const isPlaceholder = (nome) => {
  const n = String(nome ?? "").trim();
  return (
    !n ||
    n.toLowerCase() === "a definir" ||
    n === FOLGA ||
    n.startsWith("Vencedor ") ||
    n.startsWith("Perdedor ") ||
    /^[1-9]º\s+[A-Z]$/i.test(n)
  );
};

/** Ordem clássica de seeds: 1 e 2 só se cruzam na final. */
export const ordemSeeds = (n) => {
  let s = [1, 2];
  while (s.length < n) {
    const soma = s.length * 2 + 1;
    s = s.flatMap((x) => [x, soma - x]);
  }
  return s.slice(0, n);
};

/** Troca adversários para evitar dois times do mesmo grupo no 1º jogo. */
const evitarMesmoGrupo = (pares) => {
  const out = pares.map((p) => [...p]);
  const grupoDe = (t) => t?.grupo;
  for (let i = 0; i < out.length; i += 1) {
    const [a, b] = out[i];
    if (!a || !b || !grupoDe(a) || grupoDe(a) !== grupoDe(b)) continue;
    // procura outro par cujo "B" possa trocar sem criar conflito
    for (let k = 1; k < out.length; k += 1) {
      const j = (i + k) % out.length;
      const [c, d] = out[j];
      if (!d || !c) continue;
      if (grupoDe(d) !== grupoDe(a) && grupoDe(b) !== grupoDe(c)) {
        out[i][1] = d;
        out[j][1] = b;
        break;
      }
    }
  }
  return out;
};

const idJogo = (fase, i) => (fase.id === "FINAL" ? "final" : `${fase.prefixo}${i + 1}`);

/**
 * Monta a chave.
 * Retorna { tamanho, rodadas: [{ fase, jogos: [...] }], terceiro, campeao }
 * Cada jogo: { fase, jogoId, codigo, timeA, timeB, sugeridoA, sugeridoB,
 *              origemA, origemB, placarA, placarB, vencedor, perdedor,
 *              folga, salvo, linkedMatchId }
 */
export const montarChave = (classificacao, regras, partidas = [], ano) => {
  const tamanho = classificacao.tamanho;
  const inicio = faseDoTamanho(tamanho);
  const fases = FASES.filter((f) => f.tamanho <= inicio.tamanho);

  const seeds = classificacao.classificados.slice(0, tamanho);
  const porSeed = (s) => seeds[s - 1] || null;

  /* primeira rodada */
  let pares = [];
  const ordem = ordemSeeds(tamanho);
  for (let i = 0; i < ordem.length; i += 2) pares.push([porSeed(ordem[i]), porSeed(ordem[i + 1])]);
  if (regras.chave.emparelhamento === "grupos") pares = evitarMesmoGrupo(pares);
  const manual = regras.chave.emparelhamento === "manual";

  const descreve = (t) =>
    !t ? FOLGA : t.pendente ? t.nome : t.nome;
  const origem = (t) =>
    !t
      ? "folga"
      : t.via === "direto"
        ? `${t.pos}º do grupo ${t.grupo}`
        : t.via === "melhor"
          ? `${t.rank}º melhor ${t.pos}º`
          : t.via === "repescagem"
            ? "Repescagem"
            : "Convidado";

  const rodadas = [];
  let anteriores = null;

  fases.forEach((fase, r) => {
    const qtd = Math.max(1, fase.tamanho / 2);
    const jogos = [];
    for (let i = 0; i < qtd; i += 1) {
      const jogoId = idJogo(fase, i);
      const salvo = acharJogo(partidas, ano, fase.id, jogoId);
      let sugA;
      let sugB;
      let origemA;
      let origemB;
      if (r === 0) {
        const [a, b] = pares[i] || [];
        sugA = manual && a ? "" : descreve(a);
        sugB = manual && b ? "" : descreve(b);
        origemA = manual ? "" : origem(a);
        origemB = manual ? "" : origem(b);
        if (manual && !a) sugA = FOLGA;
        if (manual && !b) sugB = FOLGA;
      } else {
        const ja = anteriores[i * 2];
        const jb = anteriores[i * 2 + 1];
        sugA = ja?.vencedor || `Vencedor ${ja?.codigo}`;
        sugB = jb?.vencedor || `Vencedor ${jb?.codigo}`;
        origemA = `Vencedor ${ja?.codigo}`;
        origemB = `Vencedor ${jb?.codigo}`;
      }
      // time salvo à mão vale mais que o sugerido
      // "Folga" escolhida à mão também vale
      const escolhido = (t) => t && (!isPlaceholder(t) || t === FOLGA);
      const timeA = salvo && escolhido(salvo.timeA) ? salvo.timeA : sugA;
      const timeB = salvo && escolhido(salvo.timeB) ? salvo.timeB : sugB;
      const jogo = {
        fase: fase.id,
        faseNome: fase.nome,
        jogoId,
        codigo: fase.id === "FINAL" ? "Final" : `${fase.prefixo.toUpperCase()}${i + 1}`,
        timeA,
        timeB,
        sugeridoA: sugA,
        sugeridoB: sugB,
        origemA,
        origemB,
        manualA: Boolean(salvo && escolhido(salvo.timeA) && salvo.timeA !== sugA),
        manualB: Boolean(salvo && escolhido(salvo.timeB) && salvo.timeB !== sugB),
        placarA: salvo?.placarA || "",
        placarB: salvo?.placarB || "",
        linkedMatchId: salvo?.linkedMatchId || null,
        salvo: Boolean(salvo),
        folga: false,
        vencedor: null,
        perdedor: null,
      };
      // vaga vazia: os dois lados sem time (Folga x Folga, ou Folga x nada)
      const vazioA = timeA === FOLGA || (manual && r === 0 && !timeA);
      const vazioB = timeB === FOLGA || (manual && r === 0 && !timeB);
      if ((timeA === FOLGA || timeB === FOLGA) && vazioA && vazioB) {
        jogo.folga = true;
        jogo.vazio = true;
        jogo.vencedor = FOLGA;
      } else if (timeA === FOLGA && !isPlaceholder(timeB)) {
        jogo.folga = true;
        jogo.vencedor = timeB;
      } else if (timeB === FOLGA && !isPlaceholder(timeA)) {
        jogo.folga = true;
        jogo.vencedor = timeA;
      } else if (!isPlaceholder(timeA) && !isPlaceholder(timeB)) {
        const { lado } = resultado(jogo.placarA, jogo.placarB);
        if (lado === "A") {
          jogo.vencedor = timeA;
          jogo.perdedor = timeB;
        } else if (lado === "B") {
          jogo.vencedor = timeB;
          jogo.perdedor = timeA;
        }
      }
      jogos.push(jogo);
    }
    rodadas.push({ fase, jogos });
    anteriores = jogos;
  });

  /* disputa de 3º lugar (perdedores das semis) */
  let terceiro = null;
  const semis = rodadas.find((r) => r.fase.id === "SEMIS");
  if (regras.chave.terceiroLugar && semis) {
    const salvo = acharJogo(partidas, ano, "TERCEIRO", "t1");
    const sugA = semis.jogos[0]?.perdedor || "Perdedor S1";
    const sugB = semis.jogos[1]?.perdedor || "Perdedor S2";
    const timeA = salvo && !isPlaceholder(salvo.timeA) ? salvo.timeA : sugA;
    const timeB = salvo && !isPlaceholder(salvo.timeB) ? salvo.timeB : sugB;
    const { lado } = resultado(salvo?.placarA, salvo?.placarB);
    terceiro = {
      fase: "TERCEIRO",
      faseNome: "Disputa de 3º lugar",
      jogoId: "t1",
      codigo: "3º lugar",
      timeA,
      timeB,
      sugeridoA: sugA,
      sugeridoB: sugB,
      origemA: "Perdedor S1",
      origemB: "Perdedor S2",
      placarA: salvo?.placarA || "",
      placarB: salvo?.placarB || "",
      linkedMatchId: salvo?.linkedMatchId || null,
      salvo: Boolean(salvo),
      vencedor:
        !isPlaceholder(timeA) && !isPlaceholder(timeB)
          ? lado === "A"
            ? timeA
            : lado === "B"
              ? timeB
              : null
          : null,
    };
  }

  const final = rodadas[rodadas.length - 1]?.jogos[0];
  return {
    tamanho,
    rodadas,
    terceiro,
    campeao: final?.vencedor || null,
    vice: final?.vencedor ? (final.vencedor === final.timeA ? final.timeB : final.timeA) : null,
  };
};
