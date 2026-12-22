import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Link } from "react-router-dom";
import { collection, getDocs } from "firebase/firestore";
import { db } from "../../firebase";
import "./statics.css";

import LeaderBoard, { rankGoalkeepers } from "./LeaderBoard/LeaderBoard";
import AllTimeTable from "./AllTimeTable/ALLTimeTable";
import Footer from "../../components/Footer";
import ClubRecords from "./ClubRecords/ClubRecords";

// abas, cabeçalhos e o destaque do último jogo
import {
  StatsTabs,
  TabIntro,
  QuickStats,
  useStatsTab,
} from "./StatsTabs/StatsTabs";
import MatchSpotlight, {
  summarizeMatch,
  dayISO,
} from "./MatchSpotlight/MatchSpotlight";
import { useFriendlyStats } from "../../data/useFriendlyStats";
import TopThree from "./TopThree/TopThree";

// Regras únicas de estatística (mesmas do dashboard do jogador)
import {
  CURRENT_SEASON,
  manualStatsOf,
  SEASON_STAT_TYPES,
  matchType,
  isOfficialMatch,
  matchYear,
  playerSide,
  countMatchGoals,
} from "../../utils/matchStats";
import { anonEm } from "../../utils/anonimo";

// Função auxiliar para identificar se o nome do time na tabela é O ADR
const isADRTeam = (teamName) => {
  if (!teamName) return false;
  const norm = String(teamName).trim().toUpperCase();
  return (
    norm === "ADR" ||
    norm === "O ADR" ||
    norm.startsWith("ADR ") ||
    norm.endsWith(" ADR") ||
    norm.includes("AMIGOS DO RENZO")
  );
};

// Avalia o resultado de um jogo de campeonato para O ADR
const evaluateADRMatch = (jogo) => {
  const adrIsA = isADRTeam(jogo.timeA);
  const adrIsB = isADRTeam(jogo.timeB);
  if (!adrIsA && !adrIsB) return null;

  const myRaw = String(adrIsA ? jogo.placarA : jogo.placarB)
    .trim()
    .toUpperCase();
  const oppRaw = String(adrIsA ? jogo.placarB : jogo.placarA)
    .trim()
    .toUpperCase();
  const opponentName = adrIsA ? jogo.timeB : jogo.timeA;

  if (myRaw === "" && oppRaw === "") return null;

  if (myRaw === "W" || oppRaw === "L") {
    return {
      outcome: "W",
      goalsFor: 0,
      goalsAgainst: 0,
      opponentName,
      scoreStr: `${myRaw} x ${oppRaw}`,
    };
  }
  if (oppRaw === "W" || myRaw === "L") {
    return {
      outcome: "L",
      goalsFor: 0,
      goalsAgainst: 0,
      opponentName,
      scoreStr: `${myRaw} x ${oppRaw}`,
    };
  }

  const gFor = parseInt(myRaw, 10) || 0;
  const gAgainst = parseInt(oppRaw, 10) || 0;

  let penFor = 0;
  let penAgainst = 0;
  if (myRaw.includes("(") && oppRaw.includes("(")) {
    penFor = parseInt(myRaw.split("(")[1], 10) || 0;
    penAgainst = parseInt(oppRaw.split("(")[1], 10) || 0;
  }

  let outcome = "D";
  if (gFor > gAgainst || penFor > penAgainst) outcome = "W";
  else if (gAgainst > gFor || penAgainst > penFor) outcome = "L";

  return {
    outcome,
    goalsFor: gFor,
    goalsAgainst: gAgainst,
    opponentName,
    scoreStr: `${myRaw} x ${oppRaw}`,
  };
};

export default function Statics({ players = [], matches = [] }) {
  const [partidasCamp, setPartidasCamp] = useState([]);
  const [configsCamp, setConfigsCamp] = useState({});

  // Busca os dados da aba Campeonato no Firebase para montar o histórico d'O ADR
  useEffect(() => {
    const fetchChampionshipHistory = async () => {
      try {
        const [partidasSnap, configsSnap] = await Promise.all([
          getDocs(collection(db, "partidas_campeonato")),
          getDocs(collection(db, "campeonatos_config")),
        ]);

        const listaPartidas = partidasSnap.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));

        const mapaConfigs = {};
        configsSnap.forEach((d) => {
          mapaConfigs[d.id] = d.data();
        });

        setPartidasCamp(listaPartidas);
        setConfigsCamp(mapaConfigs);
      } catch (err) {
        console.error("Erro ao carregar histórico de campeonatos:", err);
      }
    };

    fetchChampionshipHistory();
  }, []);

  // 1. Ordenação das partidas (Igual à Home)
  const sortedMatchesByDate = useMemo(() => {
    if (!matches) return [];
    return [...matches].sort(
      (a, b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0),
    );
  }, [matches]);

  // CHAMADA DO HOOK DE AMISTOSOS (Original mantido)
  const friendlyStats = useFriendlyStats(sortedMatchesByDate);

  // NOVO: Cálculo automático da Campanha d'O ADR em Campeonatos
  const championshipSummary = useMemo(() => {
    // Filtra todos os jogos finalizados onde O ADR jogou na coleção partidas_campeonato
    const adrBracketGames = partidasCamp.filter(
      (p) => p.finalizado && (isADRTeam(p.timeA) || isADRTeam(p.timeB)),
    );

    // Também verifica se existem partidas salvas no calendário geral com type === "CAMPEONATO"
    const calendarCampGames = sortedMatchesByDate.filter(
      (m) => String(m.type || "").toUpperCase() === "CAMPEONATO",
    );

    let totalGames = 0;
    let wins = 0;
    let draws = 0;
    let losses = 0;
    let goalsFor = 0;
    let goalsAgainst = 0;

    // Agrupa por edição/ano para descobrir até que fase O ADR chegou em cada torneio
    const editionsMap = {};

    adrBracketGames.forEach((jogo) => {
      const evalResult = evaluateADRMatch(jogo);
      if (!evalResult) return;

      totalGames++;
      goalsFor += evalResult.goalsFor;
      goalsAgainst += evalResult.goalsAgainst;
      if (evalResult.outcome === "W") wins++;
      else if (evalResult.outcome === "D") draws++;
      else losses++;

      const anoKey = String(jogo.ano || "2026");
      if (!editionsMap[anoKey]) {
        editionsMap[anoKey] = {
          ano: anoKey,
          titulo:
            configsCamp[anoKey]?.nome ||
            configsCamp[anoKey]?.titulo ||
            Object.values(configsCamp).find((c) => String(c?.ano) === anoKey)
              ?.titulo ||
            `Campeonato ${anoKey}`,
          jogos: 0,
          vitorias: 0,
          empates: 0,
          derrotas: 0,
          golsPro: 0,
          golsContra: 0,
          highestStageWeight: 1,
          stageLabel: "Fase de Grupos",
          stageBadgeClass: "stage-groups",
          ultimoConfronto: null,
        };
      }

      const ed = editionsMap[anoKey];
      ed.jogos++;
      ed.golsPro += evalResult.goalsFor;
      ed.golsContra += evalResult.goalsAgainst;
      if (evalResult.outcome === "W") ed.vitorias++;
      else if (evalResult.outcome === "D") ed.empates++;
      else ed.derrotas++;

      const faseUpper = String(jogo.fase || "GRUPOS").toUpperCase();

      // Pesos das fases: 1=Grupos, 2=Oitavas, 3=Quartas, 4=Semifinal, 5=Vice-Campeão, 6=Campeão
      if (faseUpper === "FINAL") {
        ed.ultimoConfronto = `Final: O ADR ${evalResult.scoreStr} ${evalResult.opponentName}`;
        if (evalResult.outcome === "W") {
          ed.highestStageWeight = 6;
          ed.stageLabel = "Campeão";
          ed.stageBadgeClass = "stage-champion";
        } else {
          ed.highestStageWeight = Math.max(ed.highestStageWeight, 5);
          if (ed.highestStageWeight === 5) {
            ed.stageLabel = "Vice-Campeão";
            ed.stageBadgeClass = "stage-runnerup";
          }
        }
      } else if (faseUpper === "SEMIS" || faseUpper === "SEMIFINAL") {
        if (ed.highestStageWeight < 4) {
          ed.highestStageWeight = 4;
          ed.stageLabel = "Semifinalista";
          ed.stageBadgeClass = "stage-semi";
          ed.ultimoConfronto = `Semis: O ADR ${evalResult.scoreStr} ${evalResult.opponentName}`;
        }
      } else if (faseUpper === "QUARTAS") {
        if (ed.highestStageWeight < 3) {
          ed.highestStageWeight = 3;
          ed.stageLabel = "Quartas de Final";
          ed.stageBadgeClass = "stage-quarters";
        }
      } else if (faseUpper === "OITAVAS") {
        if (ed.highestStageWeight < 2) {
          ed.highestStageWeight = 2;
          ed.stageLabel = "Oitavas de Final";
          ed.stageBadgeClass = "stage-eighths";
        }
      }
    });

    // Caso não haja jogos na coleção partidas_campeonato, contabiliza os jogos type==="CAMPEONATO" do calendário
    if (adrBracketGames.length === 0 && calendarCampGames.length > 0) {
      calendarCampGames.forEach((m) => {
        totalGames++;
        const gA =
          m.events?.filter(
            (e) =>
              (e.type === "GOAL" && e.team === "A") ||
              (e.type === "OWN_GOAL" && e.team === "B"),
          ).length || 0;
        const gB =
          m.events?.filter(
            (e) =>
              (e.type === "GOAL" && e.team === "B") ||
              (e.type === "OWN_GOAL" && e.team === "A"),
          ).length || 0;
        goalsFor += gA;
        goalsAgainst += gB;
        if (gA > gB) wins++;
        else if (gB > gA) losses++;
        else draws++;
      });
    }

    const editionsList = Object.values(editionsMap).sort((a, b) =>
      String(b.ano).localeCompare(String(a.ano)),
    );

    // Descobre a Melhor Campanha histórica entre todas as edições
    let bestCampaign = {
      stageLabel: "Sem registros",
      ano: "—",
      titulo: "Aguardando torneios",
      highestStageWeight: 0,
    };

    editionsList.forEach((ed) => {
      if (ed.highestStageWeight > bestCampaign.highestStageWeight) {
        bestCampaign = ed;
      }
    });

    const titulosCount = editionsList.filter(
      (ed) => ed.highestStageWeight === 6,
    ).length;
    const finaisCount = editionsList.filter(
      (ed) => ed.highestStageWeight >= 5,
    ).length;

    const aproveitamento =
      totalGames > 0
        ? Math.round(((wins * 3 + draws) / (totalGames * 3)) * 100)
        : 0;

    return {
      totalGames,
      wins,
      draws,
      losses,
      goalsFor,
      goalsAgainst,
      saldoGols: goalsFor - goalsAgainst,
      aproveitamento,
      titulosCount,
      finaisCount,
      bestCampaign,
      editionsList,
    };
  }, [partidasCamp, configsCamp, sortedMatchesByDate]);

  // 2. Temporada mostrada na aba "Temporada" (começa na atual; dá para ver
  //    as anteriores pelos botões de ano)
  const [viewSeason, setViewSeason] = useState(CURRENT_SEASON);
  const seasonOptions = useMemo(() => {
    const set = new Set([CURRENT_SEASON]);
    sortedMatchesByDate.forEach((m) => {
      if (SEASON_STAT_TYPES.includes(matchType(m)) && isOfficialMatch(m)) {
        const y = matchYear(m);
        if (y && y <= CURRENT_SEASON) set.add(y);
      }
    });
    return [...set].sort((a, b) => b.localeCompare(a));
  }, [sortedMatchesByDate]);

  //    Partidas que valem: treino + evento, oficiais, da temporada escolhida
  const seasonMatches = useMemo(
    () =>
      sortedMatchesByDate.filter(
        (m) =>
          SEASON_STAT_TYPES.includes(matchType(m)) &&
          isOfficialMatch(m) &&
          matchYear(m) === viewSeason,
      ),
    [sortedMatchesByDate, viewSeason],
  );

  const getPlayerStats = useCallback(
    (playerId) => {
      const defaultReturn = { goals: 0, assists: 0, points: 0, games: 0 };
      if (!seasonMatches.length) return defaultReturn;

      // Conta também quem entrou como substituto (actualParticipants)
      const playerMatches = seasonMatches.filter((m) =>
        playerSide(m, playerId),
      );

      let totalGoals = 0;
      let totalAssists = 0;
      let totalWins = 0;
      let totalDraws = 0;

      playerMatches.forEach((m) => {
        const playerTeam = playerSide(m, playerId);
        const isTeamA = playerTeam === "A";
        const pIdStr = String(playerId);

        m.events?.forEach((e) => {
          if (e.type === "GOAL" && String(e.playerId) === pIdStr) totalGoals++;
          if (
            (e.type === "ASSIST" && String(e.playerId) === pIdStr) ||
            (e.type === "GOAL" && String(e.assistId) === pIdStr)
          ) {
            totalAssists++;
          }
        });

        const { a: goalsA, b: goalsB } = countMatchGoals(m);

        const winner = m.penaltiesWinner || m.winner;
        let result = "";
        if (winner)
          result = String(winner).toUpperCase() === playerTeam ? "W" : "L";
        else if (goalsA === goalsB) result = "D";
        else
          result =
            (goalsA > goalsB && isTeamA) || (goalsB > goalsA && !isTeamA)
              ? "W"
              : "L";

        if (result === "W") totalWins++;
        else if (result === "D") totalDraws++;
      });

      return {
        goals: totalGoals,
        assists: totalAssists,
        points: totalWins * 3 + totalDraws * 1,
        games: playerMatches.length,
      };
    },
    [seasonMatches],
  );

  // 3. Processamento Final original (Mantido sem alterações)
  const playersWithFullStats = useMemo(() => {
    return players
      .filter((p) => !anonEm(p, viewSeason))
      .map((p) => {
        const stats = getPlayerStats(p.id);
        const manual26 = manualStatsOf(p, viewSeason);

        return {
          ...p,
          points: stats.points,
          goals: stats.goals + Number(manual26.goals || 0),
          assists: stats.assists + Number(manual26.assists || 0),
          games: stats.games + Number(manual26.matches || manual26.games || 0),
        };
      });
  }, [players, getPlayerStats, viewSeason]);

  // 4. Listas Ordenadas para os Cards originais
  const sortedByGoals = useMemo(
    () =>
      [...playersWithFullStats].sort(
        (a, b) => b.goals - a.goals || b.points - a.points,
      ),
    [playersWithFullStats],
  );

  const sortedByAssists = useMemo(
    () =>
      [...playersWithFullStats].sort(
        (a, b) => b.assists - a.assists || b.points - a.points,
      ),
    [playersWithFullStats],
  );

  /* ---------- categorias (top 10 de cada) ---------- */
  const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
  const boardGoals = sortedByGoals
    .filter((p) => p.goals > 0)
    .slice(0, 10)
    .map((p) => ({
      player: p,
      value: p.goals,
      valueLabel: p.goals === 1 ? "gol" : "gols",
      sub: `${plural(p.games, "jogo", "jogos")} · ${(p.goals / Math.max(1, p.games)).toFixed(2).replace(".", ",")} por jogo`,
    }));
  const boardAssists = sortedByAssists
    .filter((p) => p.assists > 0)
    .slice(0, 10)
    .map((p) => ({
      player: p,
      value: p.assists,
      valueLabel: p.assists === 1 ? "assist." : "assists",
      sub: `${plural(p.games, "jogo", "jogos")} · ${plural(p.goals, "gol", "gols")}`,
    }));
  const boardGk = rankGoalkeepers(players, seasonMatches, viewSeason)
    .slice(0, 10)
    .map((g) => ({
      player: g.player,
      value: g.mgs.toFixed(2).replace(".", ","),
      valueLabel: "sofridos/jogo",
      sub: `${plural(g.games, "jogo", "jogos")} · ${plural(g.cleanSheets, "sem sofrer", "sem sofrer")} · ${plural(g.against, "gol", "gols")}`,
    }));

  /* ---------- abas ---------- */
  const [tab, setTab] = useStatsTab();
  const TAB_LABELS = {
    temporada: { label: "Temporada", hint: `Treinos de ${CURRENT_SEASON}` },
    amistosos: { label: "Amistosos", hint: "Contra outros times" },
    campeonatos: { label: "Campeonatos", hint: "Torneios" },
    historia: { label: "História", hint: "Todos os tempos" },
  };

  /* ---------- temporada: números rápidos ---------- */
  const seasonGoals = seasonMatches.reduce((acc, m) => {
    const { a, b } = countMatchGoals(m);
    return acc + a + b;
  }, 0);
  const seasonQuick = [
    { label: "Jogos", value: seasonMatches.length },
    { label: "Gols", value: seasonGoals },
    {
      label: "Gols por jogo",
      value: seasonMatches.length
        ? (seasonGoals / seasonMatches.length).toFixed(1).replace(".", ",")
        : "0",
    },
    {
      label: "Artilheiro",
      value: boardGoals[0]?.value ?? "—",
      sub: boardGoals[0]?.player?.name || "Ninguém ainda",
    },
    {
      label: "Garçom",
      value: boardAssists[0]?.value ?? "—",
      sub: boardAssists[0]?.player?.name || "Ninguém ainda",
    },
  ];

  /* ---------- amistosos: último jogo, forma e campanha ---------- */
  const byDay = (a, b) =>
    (dayISO(a) || "").localeCompare(dayISO(b) || "") ||
    (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0);
  const friendlyMatchesAll = sortedMatchesByDate.filter(
    (m) => matchType(m) === "AMISTOSO",
  );
  const friendlyList = [...friendlyMatchesAll].sort(byDay).map(summarizeMatch);
  const fCount = (o) => friendlyList.filter((f) => f.outcome === o).length;
  const fGf = friendlyList.reduce((a, f) => a + f.gf, 0);
  const fGa = friendlyList.reduce((a, f) => a + f.ga, 0);
  const friendlyQuick = [
    { label: "Jogos", value: friendlyList.length },
    { label: "Vitórias", value: fCount("W"), tone: "is-win" },
    { label: "Empates", value: fCount("D") },
    { label: "Derrotas", value: fCount("L"), tone: "is-loss" },
    { label: "Gols feitos", value: fGf, sub: `${fGa} sofridos` },
    {
      label: "Saldo",
      value: fGf - fGa > 0 ? `+${fGf - fGa}` : fGf - fGa,
      sub: friendlyList.length ? `Maior: ${friendlyStats.bestCampaign}` : "",
      tone: fGf - fGa >= 0 ? "is-win" : "is-loss",
    },
  ];

  /* ---------- campeonatos: último jogo ----------
     1º os jogos de campeonato lançados no calendário (têm logo e escalação);
     se não houver, o último jogo do ADR na chave do campeonato. */
  const campMatchesAll = sortedMatchesByDate.filter(
    (m) => matchType(m) === "CAMPEONATO",
  );
  const campCalendar = [...campMatchesAll].sort(byDay).map(summarizeMatch);
  const FASE_ORDEM = { GRUPOS: 1, OITAVAS: 2, QUARTAS: 3, SEMIS: 4, SEMIFINAL: 4, FINAL: 5 };
  const FASE_NOME = { GRUPOS: "Fase de grupos", OITAVAS: "Oitavas", QUARTAS: "Quartas", SEMIS: "Semifinal", SEMIFINAL: "Semifinal", FINAL: "Final" };
  const campBracket = partidasCamp
    .filter((p) => p.finalizado && (isADRTeam(p.timeA) || isADRTeam(p.timeB)))
    .map((p) => ({ p, ev: evaluateADRMatch(p) }))
    .filter((x) => x.ev)
    .sort(
      (a, b) =>
        String(a.p.ano || "").localeCompare(String(b.p.ano || "")) ||
        (FASE_ORDEM[String(a.p.fase || "GRUPOS").toUpperCase()] || 0) -
          (FASE_ORDEM[String(b.p.fase || "GRUPOS").toUpperCase()] || 0),
    )
    .map(({ p, ev }) => ({
      id: p.id,
      date: "",
      adrSide: "A",
      adr: { name: "ADR", logo: "/logo.png" },
      opp: { name: ev.opponentName || "Adversário", logo: p.logoAdversario || "" },
      gf: ev.goalsFor,
      ga: ev.goalsAgainst,
      pens: "",
      outcome: ev.outcome,
      match: null,
      fase: String(p.fase || "GRUPOS").toUpperCase(),
      ano: p.ano,
    }));
  const campSource = campCalendar.length ? campCalendar : campBracket;
  const campLast = campSource[campSource.length - 1];
  const campForm = campSource.slice(-5);
  const campLastPhase = campLast?.fase
    ? `${FASE_NOME[campLast.fase] || campLast.fase}${campLast.ano ? ` ${campLast.ano}` : ""}`
    : "";

  if (!players.length)
    return <div className="statics-container">Carregando...</div>;

  return (
    <div>
      <div className="statics-container">
        <StatsTabs value={tab} onChange={setTab} labels={TAB_LABELS} />

        {/* ==================== TEMPORADA (treinos do ano) ==================== */}
        {tab === "temporada" && (
          <div className="stt-panel">
            <TabIntro
              kicker="Treinos e eventos oficiais"
              title={`Temporada ${viewSeason}`}
              text={
                viewSeason === CURRENT_SEASON
                  ? "Quem está decidindo neste ano: artilharia, assistências e goleiros. A tabela de pontos fica na página inicial."
                  : `Como terminou ${viewSeason}: artilharia, assistências e goleiros. A tabela final fica em Outras Temporadas.`
              }
            />
            {seasonOptions.length > 1 && (
              <div className="stt-seasons" role="tablist" aria-label="Temporada">
                {seasonOptions.map((y) => (
                  <button
                    key={y}
                    type="button"
                    role="tab"
                    aria-selected={viewSeason === y}
                    className={`stt-season ${viewSeason === y ? "is-on" : ""}`}
                    onClick={() => setViewSeason(y)}
                  >
                    {y}
                    {y === CURRENT_SEASON && <small>atual</small>}
                  </button>
                ))}
              </div>
            )}
            <QuickStats items={seasonQuick} />
            <div className="statics-boards">
              <LeaderBoard
                kicker={`Temporada ${viewSeason} · O ADR`}
                title="Artilharia"
                subtitle="Top 10 goleadores"
                rows={boardGoals}
                emptyText="Ninguém marcou ainda nesta temporada."
              />
              <LeaderBoard
                kicker={`Temporada ${viewSeason} · O ADR`}
                title="Assistências"
                subtitle="Top 10 garçons"
                rows={boardAssists}
                side="right"
                emptyText="Nenhuma assistência registrada ainda."
              />
              <LeaderBoard
                kicker={`Temporada ${viewSeason} · O ADR`}
                title="Paredões"
                subtitle="Top 10 goleiros"
                rows={boardGk}
                emptyText="Ainda não há goleiros com jogos suficientes."
                info="Só treinos. Entra quem jogou no gol pelo menos 25% dos jogos do goleiro que mais jogou (mínimo 2). A ordem usa a média de gols sofridos ajustada pela média da liga; desempate por jogos sem sofrer gol."
              />
            </div>
          </div>
        )}

        {/* ==================== AMISTOSOS ==================== */}
        {tab === "amistosos" && (
          <div className="stt-panel">
            <TabIntro
              kicker="Contra outros times"
              title="Amistosos"
              text="O último jogo contra outro time, com a escalação que começou, e a campanha do ADR em todos os amistosos."
            />
            <MatchSpotlight
              kind="Amistoso"
              last={friendlyList[friendlyList.length - 1]}
              form={friendlyList.slice(-5)}
              players={players}
              emptyText="Nenhum amistoso registrado ainda."
            />
            <h3 className="stt-sub">Campanha em amistosos</h3>
            <QuickStats items={friendlyQuick} />
            <h3 className="stt-sub">Destaques em amistosos</h3>
            <TopThree matches={friendlyMatchesAll} players={players} />
          </div>
        )}

        {/* ==================== CAMPEONATOS ==================== */}
        {tab === "campeonatos" && (
          <div className="stt-panel">
            <TabIntro
              kicker="Torneios"
              title="Campeonatos"
              text="O último jogo do ADR em campeonato e até onde o time chegou em cada edição."
            />
            <MatchSpotlight
              kind="Jogo de campeonato"
              last={campLast}
              form={campForm}
              players={players}
              extraLabel={campLastPhase}
              emptyText="Nenhum jogo de campeonato registrado ainda."
            />

            {campCalendar.length > 0 && (
              <>
                <h3 className="stt-sub">Destaques em campeonatos</h3>
                <TopThree matches={campMatchesAll} players={players} />
              </>
            )}

            <Link to="/campeonato" className="stt-link-card">
              <span>
                <b>Ir para a área do Campeonato</b>
                <small>Grupos, chave do mata-mata e todos os jogos da edição</small>
              </span>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </Link>

            <h3 className="stt-sub">Campanha em campeonatos</h3>
            <div className="camp-summary-wrapper">
              {/* LINHA DE DESTAQUE: MELHOR CAMPANHA + KPIS GERAIS */}
              <div className="camp-summary-top-grid">
                {/* Card Principal: Melhor Campanha */}
                <div className="camp-highlight-card best-campaign-card">
                  <span className="camp-card-kicker">
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M8.5 3h7l-1.8 5.5h-3.4z" />
                      <circle cx="12" cy="14.5" r="5.5" />
                      <path d="m12 11.8.9 1.8 2 .3-1.45 1.4.35 2-1.8-.95-1.8.95.35-2-1.45-1.4 2-.3z" />
                    </svg>
                    Melhor campanha do ADR
                  </span>
                  <div className="best-campaign-main">
                    <strong className="best-stage-text">
                      {championshipSummary.bestCampaign.stageLabel}
                    </strong>
                    <span className="best-edition-badge">
                      Edição {championshipSummary.bestCampaign.ano}
                    </span>
                  </div>
                  <p className="best-campaign-sub">
                    {championshipSummary.bestCampaign.ultimoConfronto ||
                      championshipSummary.bestCampaign.titulo}
                  </p>
                </div>

                {/* Card KPI: Aproveitamento e Finais */}
                <div className="camp-highlight-card kpi-stats-card">
                  <div className="camp-kpi-item">
                    <span className="kpi-label">TORNEIOS</span>
                    <strong className="kpi-num">
                      {championshipSummary.editionsList.length}
                    </strong>
                  </div>
                  <div className="camp-kpi-divider"></div>
                  <div className="camp-kpi-item">
                    <span className="kpi-label">FINAIS ALCANÇADAS</span>
                    <strong className="kpi-num gold">
                      {championshipSummary.finaisCount}
                    </strong>
                  </div>
                  <div className="camp-kpi-divider"></div>
                  <div className="camp-kpi-item">
                    <span className="kpi-label">APROVEITAMENTO</span>
                    <strong className="kpi-num">
                      {championshipSummary.aproveitamento}%
                    </strong>
                  </div>
                </div>
              </div>

              {/* BARRA DE RETROSPECTO EM TORNEIOS (J, V, E, D, GP, GC) */}
              <div className="camp-record-strip">
                <div className="record-pill">
                  <span>JOGOS</span>
                  <strong>{championshipSummary.totalGames}</strong>
                </div>
                <div className="record-pill win">
                  <span>VITÓRIAS</span>
                  <strong>{championshipSummary.wins}</strong>
                </div>
                <div className="record-pill draw">
                  <span>EMPATES</span>
                  <strong>{championshipSummary.draws}</strong>
                </div>
                <div className="record-pill loss">
                  <span>DERROTAS</span>
                  <strong>{championshipSummary.losses}</strong>
                </div>
                <div className="record-pill">
                  <span>GOLS PRÓ</span>
                  <strong>{championshipSummary.goalsFor}</strong>
                </div>
                <div className="record-pill">
                  <span>SALDO</span>
                  <strong
                    className={
                      championshipSummary.saldoGols > 0
                        ? "text-win"
                        : championshipSummary.saldoGols < 0
                          ? "text-loss"
                          : ""
                    }
                  >
                    {championshipSummary.saldoGols > 0
                      ? `+${championshipSummary.saldoGols}`
                      : championshipSummary.saldoGols}
                  </strong>
                </div>
              </div>

              {/* HISTÓRICO POR EDIÇÃO: QUAL FASE CHEGOU EM CADA ANO */}
              {championshipSummary.editionsList.length > 0 && (
                <div className="camp-editions-list">
                  <h3 className="editions-list-title">
                    Histórico de Participações & Fase Alcançada
                  </h3>
                  <div className="editions-cards-grid">
                    {championshipSummary.editionsList.map((ed) => (
                      <div key={ed.ano} className="edition-history-card">
                        <div className="edition-card-top">
                          <div>
                            <span className="edition-year-tag">
                              TEMPORADA {ed.ano}
                            </span>
                            <h4 className="edition-name">{ed.titulo}</h4>
                          </div>
                          <span
                            className={`edition-stage-badge ${ed.stageBadgeClass}`}
                          >
                            {ed.stageLabel}
                          </span>
                        </div>

                        <div className="edition-mini-stats">
                          <span>
                            <strong>{ed.jogos}</strong> J
                          </span>
                          <span className="dot-sep">•</span>
                          <span className="text-win">
                            <strong>{ed.vitorias}</strong> V
                          </span>
                          <span className="dot-sep">•</span>
                          <span>
                            <strong>{ed.empates}</strong> E
                          </span>
                          <span className="dot-sep">•</span>
                          <span className="text-loss">
                            <strong>{ed.derrotas}</strong> D
                          </span>
                          <span className="dot-sep">•</span>
                          <span>
                            GP: <strong>{ed.golsPro}</strong> / GC:{" "}
                            <strong>{ed.golsContra}</strong>
                          </span>
                        </div>

                        {ed.ultimoConfronto && (
                          <div className="edition-last-match">
                            {ed.ultimoConfronto}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================== HISTÓRIA (todos os tempos) ==================== */}
        {tab === "historia" && (
          <div className="stt-panel">
            <TabIntro
              kicker="Todos os tempos"
              title="História"
              text="As lendas do clube: o ranking somando todas as temporadas e o livro dos recordes."
            />
            <h3 className="stt-sub">Ranking histórico</h3>
            <AllTimeTable matches={matches} players={players} />

            <Link to="/temporadas" className="stt-link-card">
              <span>
                <b>Tabelas das temporadas passadas</b>
                <small>Classificação final, campeão e regras de cada ano</small>
              </span>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </Link>

            <ClubRecords players={players} matches={matches} />
          </div>
        )}
      </div>
      <Footer />
    </div>
  );
}
