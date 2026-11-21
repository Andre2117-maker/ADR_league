/* ==========================================================================
   AMISTOSO EM VÁRIOS JOGOS: o que a página mostra em cada aba "JOGO N"
   - só os lances daquele jogo (gols, cartões, substituições)
   - titulares = quem estava em campo quando o jogo começou
   - goleiro = quem estava no gol quando o jogo começou
   - campo: usa a escalação salva do jogo e completa o que faltar sozinho
   ========================================================================== */
const GK_ROLES = ["GK", "GOL", "GOLEIRO", "G", "GL"];
const isGkRole = (role) => GK_ROLES.includes(String(role || "").toUpperCase());

export const gameOf = (e) => Number(e?.game) || 1;

const noMinute = (m) =>
  m === undefined ||
  m === null ||
  String(m).replace(/'/g, "").trim() === "" ||
  parseFloat(m) === 0;

/**
 * Trocas feitas antes do jogo começar: substituições/troca de goleiro
 * no início do jogo, sem minuto (ou 0'), antes de qualquer outro lance.
 * Elas mudam quem é titular daquele jogo e não aparecem como "entrou/saiu".
 */
export const pregameChanges = (events = [], gameNo) => {
  const set = new Set();
  for (const e of events.filter((ev) => gameOf(ev) === gameNo)) {
    if ((e.type === "SUB" || e.type === "GK_CHANGE") && noMinute(e.minute))
      set.add(e);
    else break;
  }
  return set;
};

/** A partida foi salva no formato "vários jogos"? */
export const isMultiGameMatch = (match) =>
  !!match?.multiGame || (match?.events || []).some((e) => gameOf(e) > 1);

/** Quem estava em campo e no gol quando o jogo N começou (time A ou B). */
export const lineupAtGameStart = (match, side, gameNo) => {
  const team = side === "B" ? match.teamB : match.teamA;
  const onField = (team?.players || []).map(String);
  let gk = team?.goalkeeperId ? String(team.goalkeeperId) : null;

  const pre = pregameChanges(match.events, gameNo);
  (match.events || [])
    .filter((e) => (gameOf(e) < gameNo || pre.has(e)) && e.team === side)
    .forEach((e) => {
      if (e.type === "SUB") {
        const i = onField.indexOf(String(e.playerOutId));
        if (i >= 0) onField.splice(i, 1);
        if (e.playerInId && !onField.includes(String(e.playerInId)))
          onField.push(String(e.playerInId));
        if (gk && String(e.playerOutId) === gk && e.playerInId)
          gk = String(e.playerInId);
      }
      if (e.type === "GK_CHANGE" && e.playerInId) gk = String(e.playerInId);
    });

  return { onField, gk: gk && onField.includes(gk) ? gk : onField[0] || null };
};

/**
 * Escalação do campo para o jogo: mantém o que foi salvo (se a pessoa
 * estava em campo naquele jogo) e completa os slots vazios com os
 * titulares que sobraram. Goleiro vai sempre pro slot do gol.
 */
export const fillTactical = (slots = [], saved = {}, onField = [], gk = null, gameEvents = []) => {
  // saved pode ser uma lista de fontes, em ordem de prioridade
  const sources = Array.isArray(saved) ? saved : [saved];
  const enteredHere = gameEvents
    .filter((e) => e.type === "SUB" && e.playerInId)
    .map((e) => String(e.playerInId));
  const valid = new Set([...onField, ...enteredHere]);
  const slotIds = new Set(slots.map((s) => s.id));

  const tactical = {};
  const used = new Set();
  sources.forEach((src) =>
    Object.entries(src || {}).forEach(([slotId, pid]) => {
      const id = pid ? String(pid) : "";
      if (!slotIds.has(slotId) || tactical[slotId]) return;
      if (!valid.has(id) || used.has(id)) return;
      tactical[slotId] = id;
      used.add(id);
    }),
  );

  // quem entrou no lugar de alguém conta como "já em campo" (o card vira)
  gameEvents
    .filter((e) => e.type === "SUB")
    .forEach((e) => {
      if (used.has(String(e.playerInId))) used.add(String(e.playerOutId));
      if (used.has(String(e.playerOutId))) used.add(String(e.playerInId));
    });

  const free = onField.filter((id) => !used.has(id));
  const gkSlot = slots.find((s) => isGkRole(s.role));
  if (gkSlot && !tactical[gkSlot.id] && gk && free.includes(gk)) {
    tactical[gkSlot.id] = gk;
    free.splice(free.indexOf(gk), 1);
  }
  slots.forEach((s) => {
    if (tactical[s.id] || isGkRole(s.role) || !free.length) return;
    tactical[s.id] = free.shift();
  });
  return tactical;
};

/** Titulares do jogo + todo mundo que jogou em algum momento (reservas). */
const withBench = (match, side, onField) => {
  const team = side === "B" ? match.teamB : match.teamA;
  const all = [
    ...(team?.players || []).map(String),
    ...(match.events || [])
      .filter((e) => e.type === "SUB" && e.team === side && e.playerInId)
      .map((e) => String(e.playerInId)),
  ];
  return [...new Set([...onField, ...all])];
};

/**
 * Partida "vista" de um jogo só. As funções do campo e do elenco
 * recebem isto no lugar da partida inteira e nada mais muda nelas.
 */
export const buildGameView = (match, gameNo) => {
  const pre = pregameChanges(match.events, gameNo);
  const events = (match.events || []).filter(
    (e) => gameOf(e) === gameNo && !pre.has(e),
  );
  const A = lineupAtGameStart(match, "A", gameNo);
  const B = lineupAtGameStart(match, "B", gameNo);
  let a = 0;
  let b = 0;
  events.forEach((e) => {
    if (e.type === "GOAL") e.team === "A" ? a++ : b++;
    if (e.type === "OWN_GOAL") e.team === "A" ? b++ : a++;
  });
  return {
    view: {
      ...match,
      events,
      // titulares do jogo primeiro; o resto do elenco do dia fica de reserva
      teamA: {
        ...match.teamA,
        players: withBench(match, "A", A.onField),
        goalkeeperId: A.gk,
      },
      teamB: match.teamB?.players?.length
        ? {
            ...match.teamB,
            players: withBench(match, "B", B.onField),
            goalkeeperId: B.gk,
          }
        : match.teamB,
    },
    startA: A,
    score: { a, b },
  };
};

/**
 * Campo do jogo N: começa pela escalação salva naquele jogo e, onde não
 * tiver nada salvo, herda a posição do jogo anterior (quem entrou no
 * lugar de alguém fica na posição dele).
 * getSlots(formacao) -> slots | gameAt(i) -> { formation, tactical }
 */
export const tacticalForGame = (match, gameNo, getSlots, gameAt) => {
  let prev = {};
  let out = {};
  for (let n = 1; n <= gameNo; n += 1) {
    const g = gameAt(n - 1) || {};
    const slots = getSlots(g.formation || "5_JOG_2-1-1");
    const { startA } = buildGameView(match, n);
    const pre = pregameChanges(match.events, n);

    // posição herdada: segue as trocas do jogo anterior e as de antes deste
    const swaps = (match.events || []).filter(
      (e) =>
        e.type === "SUB" &&
        e.team === "A" &&
        ((gameOf(e) === n - 1 && !pregameChanges(match.events, n - 1).has(e)) ||
          pre.has(e)),
    );
    const inherited = {};
    Object.entries(prev).forEach(([slot, pid]) => {
      let id = String(pid);
      swaps.forEach((e) => {
        if (String(e.playerOutId) === id && e.playerInId) id = String(e.playerInId);
      });
      inherited[slot] = id;
    });

    const gameEvents = (match.events || []).filter(
      (e) => gameOf(e) === n && !pre.has(e) && e.team === "A",
    );
    out = fillTactical(
      slots,
      [g.tactical || {}, inherited],
      startA.onField,
      startA.gk,
      gameEvents,
    );
    prev = out;
  }
  return out;
};
