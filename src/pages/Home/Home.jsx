import React, { useState, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { renderNodeBlob, shareOrDownload } from "../../utils/exportImage";
import {
  currentSeasonMatches,
  manualStatsOf,
} from "../../utils/matchStats";
import "./home.css";

// Componentes
import MatchesCarousel from "./MatchesCarousel/MatchesCarousel";
import SquadCarousel from "./SquadCarousel/SquadCarousel";
import RankingTable from "../../components/RankingTable";
import PlayerScoutPanel from "../../components/ScoutPanel/PlayerScoutPanel";
import TopGoalkeepersCard from "../../components/TopGoalkeepers/TopGoalkeepersCard";
import TopScorersCard from "../../components/TopScorers/TopScorersCard";
import TopAssistsCard from "../../components/TopAssists/TopAssistsCard";
import AwardsCard from "./Awards/AwardsCard";
import BirthdaySchedule from "./BirthdaySchedule/BirthdaySchedule";
import Footer from "../../components/Footer";
import BirthdayAlert from "./BirthdayAlert/BirthdayAlert";
import MatchAlert from "./matchalert/MatchAlert";
import ClubExplore from "../ClubExplore/ClubExplore";
import HeadToHead from "./HeadToHead/HeadToHead";

/* ==========================================================================
   EXPORTAÇÃO DA TABELA
   Usa o mesmo motor do Giro do dia (html-to-image): o próprio navegador
   "fotografa" a tabela, então ela sai com o CSS do tema que estiver ativo
   (ADR, IDR, Classic ou Aero) — degradês, cores modernas, sombras, fontes.
   ========================================================================== */
const TEMAS = ["idr", "classic", "aero"];

// Descobre o tema olhando o próprio elemento e os pais dele (não a página inteira)
const temaDoElemento = (el) =>
  TEMAS.find(
    (t) =>
      el.closest(`.theme-${t}`) ||
      document.body.classList.contains(`theme-${t}`) ||
      document.documentElement.classList.contains(`theme-${t}`),
  ) || "adr";

// Pega a cor de fundo de verdade (primeiro pai com fundo não transparente)
const fundoDoElemento = (el) => {
  for (let n = el; n; n = n.parentElement) {
    const bg = getComputedStyle(n).backgroundColor;
    const transparente =
      !bg || bg === "transparent" || /rgba\([^)]*,\s*0\)$/.test(bg);
    if (!transparente) return bg;
  }
  return "#050505";
};

function Home({ players, matches, getBestPartner, isAdmin }) {
  // tabela, artilharia, goleiros e scout: só a temporada atual
  // (o ano fica em src/utils/matchStats.js → CURRENT_SEASON)
  const seasonMatches = useMemo(() => currentSeasonMatches(matches), [matches]);
  const [hoveredPlayer, setHoveredPlayer] = useState(null);
  const navigate = useNavigate();

  // --- Lógica de Ordenação e Stats ---
  const sortedMatchesByDate = useMemo(() => {
    return [...seasonMatches].sort(
      (a, b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0),
    );
  }, [seasonMatches]);

  const handlePlayerClick = (player) => {
    navigate(`/player/${player.id}`);
  };

  const getPlayerStats = useCallback(
    (playerId) => {
      const defaultReturn = {
        form: [],
        winRate: 0,
        goals: 0,
        assists: 0,
        games: 0,
        wins: 0,
        losses: 0,
        draws: 0,
        points: 0,
      };

      if (!sortedMatchesByDate || sortedMatchesByDate.length === 0)
        return defaultReturn;

      const params = new URLSearchParams(window.location.search);
      const limite = Number(params.get("limit")) || 9999;

      // --- CORREÇÃO AQUI: INCLUIR TREINOS E EVENTOS OFICIAIS ---
      // Agora o sistema aceita TREINOS e também EVENTOS que estejam marcados como oficiais (isOfficial !== false)
      const validMatches = sortedMatchesByDate
        .filter((m) => {
          const type = String(m.type || "TREINO").toUpperCase();
          const isTreino = type === "TREINO";
          const isOfficialEvent = type === "EVENTO" && m.isOfficial !== false;
          return isTreino || isOfficialEvent;
        })
        .slice(-limite);

      // Filtra apenas onde o jogador participou DENTRO DAS PARTIDAS VÁLIDAS
      const playerMatches = validMatches.filter(
        (m) =>
          m.teamA?.players?.some((id) => String(id) === String(playerId)) ||
          m.teamB?.players?.some((id) => String(id) === String(playerId)) ||
          m.actualParticipantsA?.some(
            (id) => String(id) === String(playerId),
          ) ||
          m.actualParticipantsB?.some((id) => String(id) === String(playerId)),
      );

      if (playerMatches.length === 0) return defaultReturn;

      let totalGoals = 0;
      let totalAssists = 0;
      let totalWins = 0;
      let totalLosses = 0;
      let totalDraws = 0;

      playerMatches.forEach((m) => {
        const isTeamA =
          m.teamA?.players?.some((id) => String(id) === String(playerId)) ||
          m.actualParticipantsA?.some((id) => String(id) === String(playerId));
        const playerTeam = isTeamA ? "A" : "B";
        const pIdStr = String(playerId);

        // Gols e Assistências
        m.events?.forEach((e) => {
          if (e.type === "GOAL" && String(e.playerId) === pIdStr) {
            totalGoals++;
          }

          const ehEventoAssist =
            e.type === "ASSIST" && String(e.playerId) === pIdStr;
          const ehCampoNoGol =
            e.type === "GOAL" && String(e.assistId) === pIdStr;

          if (ehEventoAssist || ehCampoNoGol) {
            totalAssists++;
          }
        });

        // Placar
        const goalsA =
          m.events?.filter(
            (e) =>
              (e.type === "GOAL" && e.team === "A") ||
              (e.type === "OWN_GOAL" && e.team === "B"),
          ).length || 0;
        const goalsB =
          m.events?.filter(
            (e) =>
              (e.type === "GOAL" && e.team === "B") ||
              (e.type === "OWN_GOAL" && e.team === "A"),
          ).length || 0;

        const winner = m.penaltiesWinner || m.winner;
        let result = "";

        if (winner) {
          result = String(winner).toUpperCase() === playerTeam ? "W" : "L";
        } else {
          if (goalsA === goalsB) result = "D";
          else if (
            (goalsA > goalsB && isTeamA) ||
            (goalsB > goalsA && !isTeamA)
          )
            result = "W";
          else result = "L";
        }

        if (result === "W") totalWins++;
        else if (result === "D") totalDraws++;
        else if (result === "L") totalLosses++;
      });

      // Cálculo da Forma (últimos 5 jogos válidos)
      const form = playerMatches.slice(-5).map((m) => {
        const isTeamA =
          m.teamA?.players?.some((id) => String(id) === String(playerId)) ||
          m.actualParticipantsA?.some((id) => String(id) === String(playerId));
        const playerTeam = isTeamA ? "A" : "B";
        const goalsA =
          m.events?.filter(
            (e) =>
              (e.type === "GOAL" && e.team === "A") ||
              (e.type === "OWN_GOAL" && e.team === "B"),
          ).length || 0;
        const goalsB =
          m.events?.filter(
            (e) =>
              (e.type === "GOAL" && e.team === "B") ||
              (e.type === "OWN_GOAL" && e.team === "A"),
          ).length || 0;
        const winner = m.penaltiesWinner || m.winner;

        if (winner)
          return String(winner).toUpperCase() === playerTeam ? "W" : "L";
        if (goalsA === goalsB) return "D";
        return (goalsA > goalsB && isTeamA) || (goalsB > goalsA && !isTeamA)
          ? "W"
          : "L";
      });

      return {
        form,
        winRate: Math.round((totalWins / playerMatches.length) * 100) || 0,
        goals: totalGoals,
        assists: totalAssists,
        games: playerMatches.length,
        wins: totalWins,
        losses: totalLosses,
        draws: totalDraws,
        points: totalWins * 3 + totalDraws * 1,
      };
    },
    [sortedMatchesByDate],
  );

  const playersWithSeasonStats = useMemo(() => {
    return players.map((p) => {
      const stats = getPlayerStats(p.id);
      const manual26 = manualStatsOf(p);

      return {
        ...p,
        points: stats.points,
        goals: stats.goals + Number(manual26.goals || 0),
        assists: stats.assists + Number(manual26.assists || 0),
        games: stats.games + Number(manual26.matches || manual26.games || 0),
        wins: stats.wins,
        losses: stats.losses,
        form: stats.form,
      };
    });
  }, [players, getPlayerStats]);

  const sorted = [...playersWithSeasonStats].sort(
    (a, b) =>
      b.points - a.points ||
      b.goals - a.goals ||
      b.assists - a.assists ||
      a.name.localeCompare(b.name, "pt-BR"),
  );

  const sortedByGoals = [...playersWithSeasonStats].sort(
    (a, b) => b.goals - a.goals,
  );

  const sortedByAssists = [...playersWithSeasonStats].sort(
    (a, b) => b.assists - a.assists,
  );

  const [exportando, setExportando] = useState(false);

  const exportTabela = async () => {
    const element = document.getElementById("tabela-content");
    if (!element || exportando) return;

    const tema = temaDoElemento(element);
    setExportando(true);
    try {
      const blob = await renderNodeBlob(element, {
        background: fundoDoElemento(element),
        scale: 2,
      });
      await shareOrDownload(blob, {
        filename: tema === "adr" ? "tabela-adr.png" : `tabela-${tema}.png`,
        title: "Classificação geral",
      });
    } catch (err) {
      console.error("Erro ao exportar tabela:", err);
      alert("Não foi possível exportar a tabela. Tente de novo.");
    } finally {
      setExportando(false);
    }
  };

  const getTotalAssists = (playerId) => {
    return seasonMatches.reduce(
      (acc, m) =>
        acc +
        (m.events?.filter(
          (e) =>
            (e.type === "ASSIST" && String(e.playerId) === String(playerId)) ||
            (e.type === "GOAL" && String(e.assistId) === String(playerId)),
        ).length || 0),
      0,
    );
  };

  const amistososAgendados = [
    {
      title: "AMISTOSO",
      teamA: { name: "Amigos do Renzo", logo: "/logo.png" },
      teamB: {
        name: "RATOS DE CAMPO",
        logo: "/times rivais/RATOSDECAMPO.png",
      },
      date: "20/04",
      time: "19:00",
      location: "Quinta das Laranjeiras",
    },
  ];

  return (
    <div className="main-wrapper">
      <MatchesCarousel matches={matches} players={players} />

      <MatchAlert matches={amistososAgendados} isAdmin={isAdmin} />

      <BirthdaySchedule players={players} />

      <BirthdayAlert players={players} />

      <div className="home-layout">
        <aside className="side-cards">
          <button
            className="export-btn"
            onClick={exportTabela}
            disabled={exportando}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 3v12m0 0l-4.5-4.5M12 15l4.5-4.5M4 17v3h16v-3" />
            </svg>
            {exportando ? "Gerando..." : "Exportar tabela"}
          </button>
          <TopScorersCard players={sortedByGoals} limit={3} />
          <TopAssistsCard players={sortedByAssists} limit={3} />
          <TopGoalkeepersCard
            players={players}
            matches={seasonMatches}
            limit={5}
          />
        </aside>

        <main className="main-content-area">
          <div className="ranking-section" id="tabela-content">
            <RankingTable
              sortedPlayers={sorted}
              getPlayerStats={getPlayerStats}
              getTotalAssists={getTotalAssists}
              onSelectPlayer={handlePlayerClick}
              setHoveredPlayer={
                window.innerWidth > 1024 ? setHoveredPlayer : () => {}
              }
              isAdmin={isAdmin}
              matches={seasonMatches}
            />
          </div>
          <div className="awards-section">
            <AwardsCard isAdmin={isAdmin} />
          </div>
        </main>

        {window.innerWidth > 1024 && (
          <aside className="details-panel">
            <PlayerScoutPanel
              player={hoveredPlayer}
              matches={seasonMatches}
              stats={hoveredPlayer ? getPlayerStats(hoveredPlayer.id) : null}
              bestPartner={
                hoveredPlayer ? getBestPartner(hoveredPlayer.id) : "Nenhum"
              }
            />
          </aside>
        )}
      </div>

      {/* CONFRONTO DIRETO ALEATÓRIO */}
      <HeadToHead players={players} matches={matches} />

      {/* ARQUIVO DO CLUBE: Hall Histórico · Transparência · Legends */}
      <ClubExplore />

      <SquadCarousel players={players} onSelectPlayer={handlePlayerClick} />

      <Footer />
    </div>
  );
}

export default Home;
