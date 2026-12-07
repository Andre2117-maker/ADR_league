/* ==========================================================================
   REGRAS ÚNICAS DE ESTATÍSTICA (colocar em src/utils/matchStats.js)
   Use estas funções em qualquer lugar que conte gols, jogos ou goleiro,
   assim a aba Estatísticas, o dashboard e os rankings dão sempre o mesmo número.
   ========================================================================== */
import { getGkStats } from "./goalkeeperStats";

/* ==========================================================================
   TEMPORADA ATUAL — o ÚNICO lugar para trocar o ano.
   Tabela da Home, Scout, Estatísticas, setas de sobe/desce, página do
   jogador, Elenco, Calendário e Temporadas leem daqui.
   Em 2028: troque só esta linha.
   ========================================================================== */
export const CURRENT_SEASON = "2027";

/** primeira temporada do clube (para listas de anos) */
export const FIRST_SEASON = 2023;

/** ["2027", "2026", ..., "2023"] — da atual até a primeira */
export const seasonYears = (from = FIRST_SEASON) => {
  const out = [];
  for (let y = Number(CURRENT_SEASON); y >= from; y -= 1) out.push(String(y));
  return out;
};

/** Tipos de partida que entram nos rankings da temporada (artilharia, assistências) */
export const SEASON_STAT_TYPES = ["TREINO", "EVENTO"];

export const matchType = (m) => String(m?.type || "TREINO").toUpperCase();

/** "Contar como partida oficial": partidas antigas (sem o campo) contam */
export const isOfficialMatch = (m) => m?.isOfficial !== false;

/* dia da partida "AAAA-MM-DD" (aceita "2026-11-12", "12/11/2026", Timestamp, Date) */
const pad2 = (n) => String(n).padStart(2, "0");
export const matchDayISO = (m) => {
  const d = m?.date;
  if (!d) return "";
  if (typeof d === "string") {
    const iso = d.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
    const br = d.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (br) return `${br[3]}-${pad2(br[2])}-${pad2(br[1])}`;
  }
  const dt =
    typeof d?.toDate === "function"
      ? d.toDate()
      : d?.seconds
        ? new Date(d.seconds * 1000)
        : new Date(d);
  return Number.isNaN(dt.getTime())
    ? ""
    : `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
};

/* QUANDO CADA TEMPORADA COMEÇA (opcional)
   Sem nada aqui, a temporada é o ano da data da partida.
   Se a temporada começar antes de 1º de janeiro (ex.: treinos de 2027 já
   em dezembro de 2026), coloque o dia de início:
     { 2027: "2026-12-06" }
   Partidas a partir desse dia contam para 2027. */
export const SEASON_STARTS = {
  // 2027: "2026-12-06",
};

/** temporada de um dia "AAAA-MM-DD" */
export const seasonOfDay = (day) => {
  if (!day) return "";
  const y = Number(day.slice(0, 4));
  const next = SEASON_STARTS[y + 1];
  if (next && day >= next) return String(y + 1);
  const own = SEASON_STARTS[y];
  if (own && day < own) return String(y - 1);
  return String(y);
};

/** temporada da partida */
export const matchYear = (m) => seasonOfDay(matchDayISO(m));

/** a partida é da temporada atual? (partida sem data fica de fora) */
export const isCurrentSeason = (m) => matchYear(m) === CURRENT_SEASON;

/** só as partidas da temporada atual */
export const currentSeasonMatches = (matches = []) =>
  (matches || []).filter(isCurrentSeason);

/** números lançados à mão no jogador para a temporada (padrão: a atual) */
export const manualStatsOf = (player, season = CURRENT_SEASON) =>
  player?.statsBySeason?.[String(season)] || {};

/** Quem jogou por um lado: titulares + quem entrou (actualParticipants) */
export const participantsOf = (m, side) => {
  const key = side === "A" ? "actualParticipantsA" : "actualParticipantsB";
  const team = side === "A" ? m?.teamA : m?.teamB;
  const list =
    Array.isArray(m?.[key]) && m[key].length ? m[key] : team?.players || [];
  return list.map(String);
};

/** "A", "B" ou null */
export const playerSide = (m, playerId) => {
  const id = String(playerId);
  if (participantsOf(m, "A").includes(id)) return "A";
  if (participantsOf(m, "B").includes(id)) return "B";
  return null;
};

export const countMatchGoals = (m) => {
  let a = 0;
  let b = 0;
  (m?.events || []).forEach((e) => {
    if ((e.type === "GOAL" && e.team === "A") || (e.type === "OWN_GOAL" && e.team === "B")) a += 1;
    if ((e.type === "GOAL" && e.team === "B") || (e.type === "OWN_GOAL" && e.team === "A")) b += 1;
  });
  return { a, b };
};

/**
 * Linha de goleiro do jogador nesta partida (respeita trocas de goleiro).
 * Retorna { side, conceded, cleanSheet } ou null se ele não foi ao gol.
 */
export const playerGkLine = (m, playerId) => {
  const id = String(playerId);
  const gk = getGkStats(m);
  for (const side of ["A", "B"]) {
    const line = (gk?.[side] || []).find((g) => g.id && String(g.id) === id);
    if (line) return { side, conceded: line.conceded, cleanSheet: line.cleanSheet };
  }
  return null;
};
