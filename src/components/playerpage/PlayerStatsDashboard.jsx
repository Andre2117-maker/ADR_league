import React, { useState, useMemo } from "react";
import "../../styles/Playerpage/playerdashboard.css";
import { PenaltyGoalView, hasSpot, spotZone } from "../PenaltyMap/PenaltyMap";

/* lado do chute (visto de quem bate): o gol vai de 20% a 80% da largura */
const kickSide = (spot) =>
  spot.x < 0.4 ? "Esquerda" : spot.x > 0.6 ? "Direita" : "Meio";

/* onde o jogador mais bate: zona e lado preferidos */
const penaltyHabits = (kicks = []) => {
  const marked = kicks.filter(hasSpot);
  if (!marked.length) return null;
  const tally = (fn, list = marked) => {
    const c = {};
    list.forEach((k) => {
      const key = fn(k.spot);
      c[key] = (c[key] || 0) + 1;
    });
    return Object.entries(c).sort((a, b) => b[1] - a[1])[0];
  };
  const [zone, zoneN] = tally(spotZone);
  const [side, sideN] = tally(kickSide);
  const goals = marked.filter((k) => k.result === "goal");
  const best = goals.length ? tally(spotZone, goals) : null;
  return {
    total: marked.length,
    zone,
    zoneN,
    side,
    sidePct: Math.round((sideN / marked.length) * 100),
    bestZone: best?.[0] || "",
    bestN: best?.[1] || 0,
  };
};
import {
  isOfficialMatch,
  playerSide,
  playerGkLine,
  matchYear,
  CURRENT_SEASON,
} from "../../utils/matchStats";

// ==========================================
// ÍCONES MINIMALISTAS (traço fino, herdam a cor do tema)
// ==========================================
const ICONS = {
  whistle: (
    <>
      <circle cx="9" cy="14" r="5" />
      <path d="M13.5 11.5L21 9v5l-6.5 1" />
      <path d="M9 9V6" />
    </>
  ),
  ball: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8l3.5 2.5-1.3 4h-4.4l-1.3-4z" />
      <path d="M12 8V3M15.5 10.5L20 9M14.2 14.5l3 3.5M9.8 14.5l-3 3.5M8.5 10.5L4 9" />
    </>
  ),
  goal: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="1.5" />
      <path d="M3 10h18M8 10v9M16 10v9" />
    </>
  ),
  plus: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.5v9M7.5 12h9" />
    </>
  ),
  hat: (
    <>
      <path d="M7 16V8a2 2 0 012-2h6a2 2 0 012 2v8" />
      <path d="M3 16h18M7 12h10" />
    </>
  ),
  bolt: <path d="M13 3L5 14h6l-1 7 8-11h-6z" />,
  flame: (
    <path d="M12 3c.8 3.6 5 5 5 10a5 5 0 01-10 0c0-2 1-3.2 2-4 0 2 .8 3 2 3 0-3-1.2-5 1-9z" />
  ),
  check: <path d="M5 12.5l4.5 4.5L19 7" />,
  equal: <path d="M5 9h14M5 15h14" />,
  cross: <path d="M6 6l12 12M18 6L6 18" />,
  star: (
    <path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6L3.3 9.3l6.1-.7z" />
  ),
  percent: (
    <>
      <circle cx="7" cy="7" r="2.5" />
      <circle cx="17" cy="17" r="2.5" />
      <path d="M19 5L5 19" />
    </>
  ),
  bars: <path d="M5 19v-8M12 19V5M19 19v-6" />,
  target: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="1" />
    </>
  ),
  // bola com seta voltando: gol contra
  owngoal: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M15.5 8.5l-7 7M8.5 10.5v5h5" />
    </>
  ),
  shield: <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />,
  down: <path d="M12 4v13M7 12.5l5 5 5-5" />,
  yellow: (
    <rect
      x="7"
      y="4"
      width="10"
      height="16"
      rx="1.5"
      fill="#ffd600"
      stroke="none"
    />
  ),
  red: (
    <rect
      x="7"
      y="4"
      width="10"
      height="16"
      rx="1.5"
      fill="#e4002b"
      stroke="none"
    />
  ),
};

const Icon = ({ name }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    {ICONS[name]}
  </svg>
);

// Célula do grid (ícone, rótulo, valor e uma linha opcional de apoio)
const StatCell = ({ icon, label, value, sub, children, wide, text }) => (
  <div className={`psd-cell ${wide ? "is-wide" : ""} ${text ? "is-text" : ""}`}>
    <span className="psd-cell-icon">
      <Icon name={icon} />
    </span>
    <span className="psd-cell-label">{label}</span>
    {children ? children : <span className="psd-cell-value">{value}</span>}
    {sub && <span className="psd-cell-sub">{sub}</span>}
  </div>
);

// Mostra "/" quando o valor é zero (estilo scout minimalista)
const orSlash = (n) => (Number(n) > 0 ? n : "/");

// Função auxiliar para extrair informações cronológicas da partida
const getMatchChronoInfo = (m) => {
  const rawDate = m.date ? String(m.date).split("T")[0] : "";
  const dayTimestamp = rawDate ? new Date(`${rawDate}T12:00:00`).getTime() : 0;
  const matchOrder = Number(m.order ?? m.matchNumber ?? 0);
  const createdMs = m.createdAt?.seconds
    ? m.createdAt.seconds * 1000
    : typeof m.createdAt === "number"
      ? m.createdAt
      : dayTimestamp;

  return { dayTimestamp, matchOrder, createdMs };
};

// Função interna blindada para calcular o resultado exato d'O ADR (Sem empate em treino)
const calculateMatchOutcome = (m, pIdStr) => {
  const isTeamA = playerSide(m, pIdStr) === "A";
  const mType = String(m.type || "TREINO").toUpperCase();
  const isTreino = mType === "TREINO";

  const sA =
    m.events?.filter(
      (e) =>
        (e.type === "GOAL" && e.team === "A") ||
        (e.type === "OWN_GOAL" && e.team === "B"),
    ).length || 0;

  const sB =
    m.events?.filter(
      (e) =>
        (e.type === "GOAL" && e.team === "B") ||
        (e.type === "OWN_GOAL" && e.team === "A"),
    ).length || 0;

  let result = "L";

  // 1. Gol de Ouro
  if (m.goldenGoalWinner) {
    const teamAWonGG = String(m.goldenGoalWinner).toUpperCase() === "A";
    result = (teamAWonGG && isTeamA) || (!teamAWonGG && !isTeamA) ? "W" : "L";
  }
  // 2. Tempo Normal
  else if (sA > sB) {
    result = isTeamA ? "W" : "L";
  } else if (sB > sA) {
    result = !isTeamA ? "W" : "L";
  }
  // 3. Empate -> Pênaltis ou Regra de Treino
  else {
    const newPensA =
      m.penalties?.A?.length > 0
        ? m.penalties.A.filter((p) => p.result === "goal").length
        : null;
    const newPensB =
      m.penalties?.B?.length > 0
        ? m.penalties.B.filter((p) => p.result === "goal").length
        : null;
    const pensA = newPensA !== null ? newPensA : Number(m.penaltiesScoreA) || 0;
    const pensB = newPensB !== null ? newPensB : Number(m.penaltiesScoreB) || 0;

    if (pensA !== pensB) {
      const teamAWonPens = pensA > pensB;
      result =
        (teamAWonPens && isTeamA) || (!teamAWonPens && !isTeamA) ? "W" : "L";
    } else if (m.penaltiesWinner || m.winner) {
      const wRaw = String(m.penaltiesWinner || m.winner)
        .trim()
        .toUpperCase();
      const teamAWon =
        wRaw === "A" ||
        wRaw === "TEAMA" ||
        wRaw === "TEAM_A" ||
        wRaw === "TIME A";
      result = (teamAWon && isTeamA) || (!teamAWon && !isTeamA) ? "W" : "L";
    } else if (isTreino) {
      result = isTeamA ? "W" : "L";
    } else {
      result = "D";
    }
  }

  return {
    result,
    scoreText: `${sA}x${sB}`,
    isTeamA,
  };
};

const PlayerStatsDashboard = ({ player, matches }) => {
  const [selectedSeason, setSelectedSeason] = useState("ALL");
  const [matchFilter, setMatchFilter] = useState("ALL_TYPES");
  const [showAbsences, setShowAbsences] = useState(false);

  // Temporadas que existem nas partidas (em vez de 2025/2026 fixos)
  const seasonOptions = useMemo(() => {
    const years = new Set([CURRENT_SEASON]); // a atual aparece mesmo sem jogos
    (matches || []).forEach((m) => {
      const y = matchYear(m); // temporada da partida (respeita SEASON_STARTS)
      if (y) years.add(y);
    });
    Object.keys(player?.statsBySeason || {}).forEach((y) =>
      years.add(String(y)),
    );
    return [...years].sort((a, b) => b.localeCompare(a));
  }, [matches, player]);

  const stats = useMemo(() => {
    if (!player || !matches) return null;

    const pIdStr = String(player.id);
    const isAnonymousPlayer = Boolean(player.isAnonymous);

    let filtered = {
      goals: 0,
      assists: 0,
      yellow: 0,
      red: 0,
      matchesCount: 0,
      gamesAsGK: 0,
      cleanSheets: 0,
      goalsAgainst: 0,
      hatTricks: 0,
      braces: 0,
      ownGoals: 0,
      pens: 0, // pênaltis cobrados (disputa)
      pensGoal: 0,
      pensMiss: 0,
    };
    const penKicks = []; // cobranças com ponto marcado (mini mapa)

    let activeDays = {};

    // 1. LÓGICA DE DIAS DE EVENTO E PRESENÇA
    matches.forEach((m) => {
      if (!m.date) return;
      const isSelectedSeason =
        selectedSeason === "ALL" || matchYear(m) === String(selectedSeason);
      const isSelectedType =
        matchFilter === "ALL_TYPES" || m.type === matchFilter;

      if (isSelectedSeason && isSelectedType) {
        const rawDate = m.date?.split("T")[0] || "S/D";
        if (rawDate !== "S/D") {
          if (!activeDays[rawDate]) {
            activeDays[rawDate] = { played: false };
          }
          const participated = Boolean(playerSide(m, pIdStr));
          if (participated) {
            activeDays[rawDate].played = true;
          }
        }
      }
    });

    const sortedDatesDesc = Object.keys(activeDays).sort(
      (a, b) => new Date(b) - new Date(a),
    );

    let totalActiveDays = sortedDatesDesc.length;
    let missedDaysList = [];

    sortedDatesDesc.forEach((dateString) => {
      if (!activeDays[dateString].played) {
        const displayDate = dateString.split("-").reverse().join("/");
        missedDaysList.push(displayDate);
      }
    });

    let currentMissedStreak = 0;
    for (const dateStr of sortedDatesDesc) {
      if (!activeDays[dateStr].played) {
        currentMissedStreak++;
      } else {
        break;
      }
    }

    const attendedDays = totalActiveDays - missedDaysList.length;
    const attendanceRate =
      totalActiveDays > 0
        ? Math.round((attendedDays / totalActiveDays) * 100)
        : 100;

    // 2. FILTRAR E ORDENAR PARTIDAS DO JOGADOR EM ORDEM CRONOLÓGICA
    const pMatchesChrono = matches
      .filter((m) => {
        // Jogou (titular ou entrou) e a partida conta como oficial
        if (!playerSide(m, pIdStr)) return false;
        if (!isOfficialMatch(m)) return false;

        const isSelectedSeason =
          selectedSeason === "ALL" || matchYear(m) === String(selectedSeason);
        const isSelectedType =
          matchFilter === "ALL_TYPES" || m.type === matchFilter;

        return isSelectedSeason && isSelectedType;
      })
      .sort((a, b) => {
        const infoA = getMatchChronoInfo(a);
        const infoB = getMatchChronoInfo(b);
        if (infoA.dayTimestamp !== infoB.dayTimestamp) {
          return infoA.dayTimestamp - infoB.dayTimestamp;
        }
        if (infoA.matchOrder !== infoB.matchOrder) {
          return infoA.matchOrder - infoB.matchOrder;
        }
        return infoA.createdMs - infoB.createdMs;
      });

    let recentResults = [];
    let winsCount = 0;
    let lossesCount = 0;
    let drawsCount = 0;
    let currentUnbeaten = 0;
    let maxUnbeatenStreak = 0;

    pMatchesChrono.forEach((m) => {
      filtered.matchesCount++;

      // PÊNALTIS (disputa): cobranças deste jogador
      ["A", "B"].forEach((side) => {
        (m.penalties?.[side] || []).forEach((k, i) => {
          if (!k || typeof k !== "object") return;
          if (String(k.playerId) !== pIdStr) return;
          if (k.result !== "goal" && k.result !== "miss") return;
          filtered.pens++;
          if (k.result === "goal") filtered.pensGoal++;
          else filtered.pensMiss++;
          if (hasSpot(k)) {
            penKicks.push({
              ...k,
              team: side,
              round: i + 1,
              key: `${m.id}-${side}-${i}`,
              name: m.date
                ? String(m.date).slice(0, 10).split("-").reverse().join("/")
                : "Pênalti",
              teamName: `${i + 1}ª cobrança`,
            });
          }
        });
      });

      const rawDate = m.date?.split("T")[0] || "S/D";
      const displayDate =
        rawDate !== "S/D" ? rawDate.split("-").reverse().join("/") : "S/D";

      const outcome = calculateMatchOutcome(m, pIdStr);
      const result = outcome.result;
      const scoreText = outcome.scoreText;

      if (result === "W") {
        winsCount++;
        currentUnbeaten++;
      } else if (result === "D") {
        drawsCount++;
        currentUnbeaten++;
      } else {
        lossesCount++;
        currentUnbeaten = 0;
      }

      if (currentUnbeaten > maxUnbeatenStreak) {
        maxUnbeatenStreak = currentUnbeaten;
      }

      recentResults.push({
        result,
        date: displayDate,
        scoreText,
        order: m.order || "",
      });

      // Estatísticas como Goleiro: cada gol conta para quem estava no gol
      // na hora (titular + trocas de goleiro). Partidas antigas: o titular leva todos.
      const gkLine = playerGkLine(m, pIdStr);
      if (gkLine) {
        filtered.gamesAsGK++;
        filtered.goalsAgainst += gkLine.conceded;
        if (gkLine.cleanSheet) filtered.cleanSheets++;
      }

      let goalsInThisMatch = 0;

      m.events?.forEach((e) => {
        const isAuthor = String(e.playerId) === pIdStr;
        const isAssist = String(e.assistId) === pIdStr;

        if (e.type === "GOAL" && isAuthor) {
          filtered.goals++;
          goalsInThisMatch++;
        }
        if (
          (e.type === "GOAL" && isAssist) ||
          (e.type === "ASSIST" && isAuthor)
        ) {
          filtered.assists++;
        }
        if (e.type === "OWN_GOAL" && isAuthor) filtered.ownGoals++;
        if (isAuthor) {
          if (e.type === "YELLOW" || e.type === "YELLOW_CARD")
            filtered.yellow++;
          if (e.type === "RED" || e.type === "RED_CARD") filtered.red++;
        }
      });

      if (goalsInThisMatch >= 3) filtered.hatTricks++;
      else if (goalsInThisMatch === 2) filtered.braces++;
    });

    // 3. DADOS MANUAIS
    const isAllSeason = selectedSeason === "ALL";
    const showManual = matchFilter === "ALL_TYPES" || matchFilter === "TREINO";

    let mGoals = 0;
    let mAssists = 0;
    let mMatches = 0;

    if (showManual) {
      if (isAllSeason) {
        mGoals = Number(player.manualGoals || 0);
        mAssists = Number(player.manualAssists || 0);
        mMatches = Number(player.manualMatches || 0);
      } else {
        const seasonMap = player.statsBySeason?.[selectedSeason] || {};
        mGoals = Number(seasonMap.goals || 0);
        mAssists = Number(seasonMap.assists || 0);
        mMatches = Number(seasonMap.matches || 0);
      }
    }

    const totalMatches = filtered.matchesCount + mMatches;
    const totalGoals = filtered.goals + mGoals;
    const totalAssists = filtered.assists + mAssists;
    const totalParticipation = totalGoals + totalAssists;

    const pointsEarned = winsCount * 3 + drawsCount * 1;
    const winRate =
      filtered.matchesCount > 0
        ? Math.round(
            ((winsCount * 3 + drawsCount) / (filtered.matchesCount * 3)) * 100,
          )
        : 0;

    const cleanSheetRate =
      filtered.gamesAsGK > 0
        ? Math.round((filtered.cleanSheets / filtered.gamesAsGK) * 100)
        : 0;

    const lastFiveForm = recentResults.slice(-5).reverse();

    return {
      display: {
        matches: totalMatches,
        goals: totalGoals,
        assists: totalAssists,
        participation: totalParticipation,
        goalsPerGame:
          totalMatches > 0 ? (totalGoals / totalMatches).toFixed(2) : "0.00",
        assistsPerGame:
          totalMatches > 0 ? (totalAssists / totalMatches).toFixed(2) : "0.00",
        partPerGame:
          totalMatches > 0
            ? (totalParticipation / totalMatches).toFixed(2)
            : "0.00",
        yellow: filtered.yellow,
        red: filtered.red,
        wins: winsCount,
        draws: drawsCount,
        losses: lossesCount,
        points: pointsEarned,
        winRate,
        hatTricks: filtered.hatTricks,
        braces: filtered.braces,
        ownGoals: filtered.ownGoals,
        pens: filtered.pens,
        pensGoal: filtered.pensGoal,
        pensMiss: filtered.pensMiss,
        pensRate: filtered.pens
          ? Math.round((filtered.pensGoal / filtered.pens) * 100)
          : 0,
        penKicks,
        maxUnbeatenStreak,
        lastFiveForm,
        gamesAsGK: filtered.gamesAsGK,
        cleanSheets: filtered.cleanSheets,
        goalsAgainst: filtered.goalsAgainst,
        cleanSheetRate,
        mgs:
          filtered.gamesAsGK > 0
            ? (filtered.goalsAgainst / filtered.gamesAsGK).toFixed(2)
            : "0.00",
      },
      absences: {
        totalDays: totalActiveDays,
        attendedDays,
        attendanceRate,
        missedList: missedDaysList,
        currentMissedStreak,
        isAnonymous: isAnonymousPlayer,
      },
    };
  }, [player, matches, selectedSeason, matchFilter]);

  if (!stats) return null;

  const d = stats.display;
  const a = stats.absences;

  return (
    <div className="psd-dashboard">
      {/* 1. TÍTULO E FILTROS */}
      <h3 className="psd-title">ESTATÍSTICAS</h3>

      <div className="psd-filters">
        <select
          className="psd-type-select"
          value={matchFilter}
          onChange={(e) => setMatchFilter(e.target.value)}
        >
          <option value="ALL_TYPES">Todas as competições</option>
          <option value="TREINO">Treinos</option>
          <option value="AMISTOSO">Amistosos</option>
          <option value="CAMPEONATO">Campeonatos</option>
          <option value="EVENTO">Evento</option>
        </select>

        <select
          className="psd-season-select"
          value={selectedSeason}
          onChange={(e) => setSelectedSeason(e.target.value)}
        >
          <option value="ALL">Todas as temporadas</option>
          {seasonOptions.map((y) => (
            <option key={y} value={y}>
              Temporada {y}
            </option>
          ))}
        </select>
      </div>

      {/* 2. NÚMEROS PRINCIPAIS */}
      <div className="psd-grid cols-3">
        <StatCell icon="whistle" label="Jogos disputados" value={d.matches} />
        <StatCell
          icon="ball"
          label="Gols"
          value={d.goals}
          sub={`${d.goalsPerGame} / jogo`}
        />
        <StatCell
          icon="goal"
          label="Assistências"
          value={d.assists}
          sub={`${d.assistsPerGame} / jogo`}
        />

        <StatCell
          icon="plus"
          label="Participações (G+A)"
          value={d.participation}
          sub={`${d.partPerGame} / jogo`}
        />
        <StatCell icon="hat" label="Hat-tricks" value={orSlash(d.hatTricks)} />
        <StatCell icon="bolt" label="Dobradinhas" value={orSlash(d.braces)} />

        <StatCell
          icon="yellow"
          label="Cartões amarelos"
          value={orSlash(d.yellow)}
        />
        <StatCell icon="red" label="Cartões vermelhos" value={orSlash(d.red)} />
        <StatCell
          icon="owngoal"
          label="Gols contra"
          value={orSlash(d.ownGoals)}
        />
      </div>

      {/* 3. RESULTADOS */}
      <h4 className="psd-section-title">RESULTADOS</h4>
      <div className="psd-grid cols-3">
        <StatCell icon="check" label="Vitórias" value={d.wins} />
        <StatCell icon="equal" label="Empates" value={d.draws} />
        <StatCell icon="cross" label="Derrotas" value={d.losses} />

        <StatCell icon="star" label="Pontos" value={d.points} />
        <StatCell
          icon="percent"
          label="Aproveitamento"
          value={`${d.winRate}%`}
        />
        <StatCell
          icon="flame"
          label="Maior sequência invicta"
          value={orSlash(d.maxUnbeatenStreak)}
        />
        <StatCell icon="bars" label="Últimos 5 jogos" wide>
          {d.lastFiveForm.length > 0 ? (
            <div className="psd-bubbles">
              {d.lastFiveForm.map((item, idx) => (
                <span
                  key={idx}
                  className={`form-bubble ${
                    item.result === "W"
                      ? "is-win"
                      : item.result === "D"
                        ? "is-draw"
                        : "is-loss"
                  }`}
                  title={`${item.date} — Placar: ${item.scoreText}`}
                >
                  {item.result === "W" ? "V" : item.result === "D" ? "E" : "D"}
                </span>
              ))}
            </div>
          ) : (
            <span className="psd-cell-value">/</span>
          )}
          <span className="psd-cell-sub">1º = mais recente</span>
        </StatCell>
      </div>

      {/* 4. PÊNALTIS (disputas) — só aparece se já cobrou */}
      {d.pens > 0 && (
        <>
          <h4 className="psd-section-title">PÊNALTIS</h4>
          <div className="psd-grid cols-3">
            <StatCell
              icon="target"
              label="Pênaltis cobrados"
              value={d.pens}
              sub={`${d.pensRate}% de acerto`}
            />
            <StatCell icon="check" label="Convertidos" value={orSlash(d.pensGoal)} />
            <StatCell icon="cross" label="Perdidos" value={orSlash(d.pensMiss)} />
            {(() => {
              const h = penaltyHabits(d.penKicks);
              if (!h)
                return (
                  <StatCell icon="goal" label="Onde ele bate" wide text>
                    <span className="psd-cell-sub psd-pen-hint">
                      Nenhuma cobrança dele tem o ponto marcado no mapa do gol.
                      Para marcar: abra a partida no admin, vá em Pênaltis e
                      toque em cada cobrança já lançada.
                    </span>
                  </StatCell>
                );
              return (
                <>
                  <StatCell
                    icon="target"
                    label="Onde mais bate"
                    text
                    value={h.zone}
                    sub={`${h.zoneN} de ${h.total} ${h.total === 1 ? "cobrança marcada" : "cobranças marcadas"}`}
                  />
                  <StatCell
                    icon="target"
                    label="Lado preferido"
                    text
                    value={h.side}
                    sub={`${h.sidePct}% das cobranças`}
                  />
                  <StatCell
                    icon="check"
                    label="Onde mais converte"
                    text
                    value={h.bestZone || "/"}
                    sub={h.bestN ? `${h.bestN} ${h.bestN === 1 ? "gol" : "gols"} ali` : "Nenhum gol marcado no mapa"}
                  />
                </>
              );
            })()}
            {d.penKicks.length > 0 && (
              <StatCell icon="goal" label="Onde ele bate" wide>
                <PenaltyGoalView kicks={d.penKicks} compact className="psd-penmap" />
                <span className="psd-cell-sub">
                  Visto de quem bate · passe o mouse num ponto
                </span>
              </StatCell>
            )}
          </div>
        </>
      )}

      {/* 5. GOLEIRO (só aparece se já jogou no gol) */}
      {d.gamesAsGK > 0 && (
        <>
          <h4 className="psd-section-title">GOLEIRO</h4>
          <div className="psd-grid cols-4">
            <StatCell icon="goal" label="Jogos no gol" value={d.gamesAsGK} />
            <StatCell
              icon="shield"
              label="Clean sheets"
              value={orSlash(d.cleanSheets)}
            />
            <StatCell icon="down" label="Média sofridos" value={d.mgs} />
            <StatCell
              icon="percent"
              label="Jogos sem sofrer"
              value={`${d.cleanSheetRate}%`}
            />
          </div>
        </>
      )}

      {/* 5. ASSIDUIDADE E STATUS DA TABELA */}
      <h4 className="psd-section-title">FREQUÊNCIA</h4>
      <div className="psd-absence-panel">
        <div
          className="psd-absence-header"
          onClick={() => setShowAbsences(!showAbsences)}
        >
          <div className="psd-absence-info-left">
            <span className="psd-absence-title">
              Assiduidade · {a.attendanceRate}% de presença
            </span>
            <span className="psd-absence-sub">
              Esteve em <strong className="txt-ok">{a.attendedDays}</strong> de{" "}
              <strong>{a.totalDays}</strong> dias de evento (
              <strong
                className={a.missedList.length > 0 ? "txt-danger" : "txt-ok"}
              >
                {a.missedList.length} faltas
              </strong>
              )
            </span>
          </div>

          <div className="psd-absence-info-right">
            {a.isAnonymous ? (
              <span className="psd-rule-status-badge status-anonymous">
                Atleta anônimo (isento de faltas)
              </span>
            ) : (
              <span
                className={`psd-rule-status-badge ${
                  a.currentMissedStreak > 3
                    ? "status-out"
                    : a.currentMissedStreak === 3
                      ? "status-risk"
                      : "status-ok"
                }`}
              >
                {a.currentMissedStreak > 3
                  ? `Fora da tabela (${a.currentMissedStreak} faltas seg.)`
                  : a.currentMissedStreak === 3
                    ? "No limite (3 faltas seg.)"
                    : "Ativo na tabela"}
              </span>
            )}
            <span className={`psd-expand-arrow ${showAbsences ? "open" : ""}`}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M9 5l7 7-7 7" />
              </svg>
            </span>
          </div>
        </div>

        {showAbsences && (
          <div className="psd-absence-content">
            {a.isAnonymous ? (
              <div className="psd-absence-perfect">
                Este perfil está oculto como anônimo e não sofre penalidades por
                inatividade.
              </div>
            ) : a.missedList.length > 0 ? (
              <div className="psd-missed-chips-grid">
                {a.missedList.map((date, idx) => (
                  <span key={idx} className="psd-absence-chip">
                    {date}
                  </span>
                ))}
              </div>
            ) : (
              <div className="psd-absence-perfect">
                Presença 100%! Não faltou a nenhum dia de evento.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default PlayerStatsDashboard;
