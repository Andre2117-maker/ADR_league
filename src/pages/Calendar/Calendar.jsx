import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import MatchCard from "./MatchCard/MatchCard";
import Footer from "../../components/Footer";
import DaySummaryExport from "./DaySummary/DaySummaryExport";
import DreamTeamExport from "./DaySummary/DreamTeamExport";
import LeadersExport from "./DaySummary/LeadersExport";
import {
  CURRENT_SEASON,
  matchDayISO,
  matchYear,
} from "../../utils/matchStats";
import "./calendar.css";

function Calendar({
  matches,
  isAdmin,
  setMatchToEdit,
  onDeleteMatch,
  players,
}) {
  const navigate = useNavigate();
  const localDate = new Date();
  const currentMonthIndex = localDate.getMonth();

  // Temporadas que têm partidas (+ a atual, mesmo vazia)
  const seasons = useMemo(() => {
    const set = new Set([CURRENT_SEASON]);
    (matches || []).forEach((m) => {
      const y = matchYear(m);
      if (y) set.add(y);
    });
    return [...set].sort((a, b) => b - a);
  }, [matches]);

  // Abre na temporada atual; se ela ainda não tem jogos, na mais recente com jogos
  const [season, setSeason] = useState(null);
  const temJogos = (y) => (matches || []).some((m) => matchYear(m) === y);
  const shownSeason =
    season ??
    (temJogos(CURRENT_SEASON)
      ? CURRENT_SEASON
      : seasons.find((y) => temJogos(y)) || CURRENT_SEASON);
  const seasonIdx = seasons.indexOf(shownSeason);

  // Estados de Filtro
  const [selectedMonth, setSelectedMonth] = useState(currentMonthIndex); // 0 a 11, ou 'ALL'

  const goSeason = (y) => {
    if (!y) return;
    setSeason(y);
    setSelectedMonth("ALL");
  };
  const [selectedComp, setSelectedComp] = useState("TODAS AS COMPETIÇÕES");

  const baseMesesNav = [
    "JAN",
    "FEV",
    "MAR",
    "ABR",
    "MAI",
    "JUN",
    "JUL",
    "AGO",
    "SET",
    "OUT",
    "NOV",
    "DEZ",
  ];

  // Rotaciona o array para que o mês atual seja sempre o índice 0 na tela
  const mesesNav = [
    ...baseMesesNav.slice(currentMonthIndex),
    ...baseMesesNav.slice(0, currentMonthIndex),
  ];
  const mesesFull = [
    "JANEIRO",
    "FEVEREIRO",
    "MARÇO",
    "ABRIL",
    "MAIO",
    "JUNHO",
    "JULHO",
    "AGOSTO",
    "SETEMBRO",
    "OUTUBRO",
    "NOVEMBRO",
    "DEZEMBRO",
  ];

  // Funções de Admin
  const handleAddMatch = () => {
    setMatchToEdit(null);
    navigate("/admin");
  };

  const handleEditMatch = (match) => {
    setMatchToEdit(match);
    navigate("/admin", { state: { matchData: match } });
  };

  const handleDeleteMatch = (id) => {
    if (window.confirm("Deseja realmente eliminar esta partida?")) {
      onDeleteMatch(id);
    }
  };

  // Lógica de Filtro
  const filteredMatches = matches.filter((m) => {
    const day = matchDayISO(m);
    if (!day) return false;
    if (matchYear(m) !== shownSeason) return false;
    const matchMonth = parseInt(day.split("-")[1], 10) - 1;

    const passMonth = selectedMonth === "ALL" || matchMonth === selectedMonth;
    const passComp =
      selectedComp === "TODAS AS COMPETIÇÕES" || m.type === selectedComp;

    return passMonth && passComp;
  });

  // Identifica o índice do mês real a partir da sigla
  const getMonthIndexFromSigla = (sigla) => {
    const map = {
      JAN: 0,
      FEV: 1,
      MAR: 2,
      ABR: 3,
      MAI: 4,
      JUN: 5,
      JUL: 6,
      AGO: 7,
      SET: 8,
      OUT: 9,
      NOV: 10,
      DEZ: 11,
    };
    return map[sigla];
  };

  return (
    <div className={`psg-page-container`}>
      <div className="psg-calendar-wrapper">
        {/* Cabeçalho */}
        <div className="psg-header">
          <div className="psg-season-nav">
            <span
              role="button"
              tabIndex={0}
              className={`psg-season-arrow ${seasonIdx >= seasons.length - 1 ? "is-off" : ""}`}
              aria-label="Temporada anterior"
              onClick={() => goSeason(seasons[seasonIdx + 1])}
              onKeyDown={(e) => e.key === "Enter" && goSeason(seasons[seasonIdx + 1])}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M15 5l-7 7 7 7" />
              </svg>
            </span>
            <h1 className="psg-season-title">
              {shownSeason} <small>Temporada</small>
            </h1>
            <span
              role="button"
              tabIndex={0}
              className={`psg-season-arrow ${seasonIdx <= 0 ? "is-off" : ""}`}
              aria-label="Próxima temporada"
              onClick={() => goSeason(seasons[seasonIdx - 1])}
              onKeyDown={(e) => e.key === "Enter" && goSeason(seasons[seasonIdx - 1])}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M9 5l7 7-7 7" />
              </svg>
            </span>
          </div>

          <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
            {isAdmin && (
              <button onClick={handleAddMatch} className="psg-add-btn">
                + ADD PARTIDA
              </button>
            )}
          </div>
        </div>

        {/* Navegação de Meses */}
        <div className="psg-month-nav">
          <span
            className={selectedMonth === "ALL" ? "active" : ""}
            onClick={() => setSelectedMonth("ALL")}
          >
            TODA A TEMPORADA
          </span>
          {mesesNav.map((sigla) => {
            const mIndex = getMonthIndexFromSigla(sigla);
            return (
              <span
                key={sigla}
                className={selectedMonth === mIndex ? "active" : ""}
                onClick={() => setSelectedMonth(mIndex)}
              >
                {sigla}
              </span>
            );
          })}
        </div>

        {/* Navegação de Competições */}
        <div className="psg-comp-nav">
          {[
            "TODAS AS COMPETIÇÕES",
            "TREINO",
            "AMISTOSO",
            "CAMPEONATO",
            "EVENTO",
          ].map((comp) => (
            <span
              key={comp}
              className={selectedComp === comp ? "active" : ""}
              onClick={() => setSelectedComp(comp)}
            >
              {comp}
            </span>
          ))}
        </div>

        {/* Título do Mês Atual */}
        <h2 className="psg-month-title">
          {selectedMonth === "ALL"
            ? "TODA A TEMPORADA"
            : mesesFull[selectedMonth]}
          <small>
            <b>{filteredMatches.length}</b>{" "}
            {filteredMatches.length === 1 ? "partida" : "partidas"}
          </small>

          <span className="cal-export-btns">
            {isAdmin && (
              <DaySummaryExport
                matches={matches}
                players={players}
                isAdmin={isAdmin}
              />
            )}
            {/* Seleção do dia (o próprio componente decide quem vê o botão) */}
            <DreamTeamExport
              matches={matches}
              players={players}
              isAdmin={isAdmin}
            />
          </span>
          <span>
            <LeadersExport
              matches={matches}
              players={players}
              isAdmin={isAdmin}
            />
          </span>
        </h2>

        {/* Grid de Cards (key reinicia a animação ao trocar filtros) */}
        {filteredMatches.length > 0 ? (
          <div
            className="psg-cards-grid"
            key={`${selectedMonth}-${selectedComp}`}
          >
            {filteredMatches.map((match) => (
              <MatchCard
                key={match.id}
                match={match}
                isAdmin={isAdmin}
                onEdit={handleEditMatch}
                onDelete={handleDeleteMatch}
                onNavigate={(id) => navigate(`/match/${id}`)}
              />
            ))}
          </div>
        ) : (
          <div className="psg-no-matches">
            <p>Nenhum jogo agendado para este período.</p>
          </div>
        )}
      </div>
      <Footer />
    </div>
  );
}

export default Calendar;
