import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  useNavigate,
  useParams,
  useSearchParams,
  Link,
} from "react-router-dom";
import FutCard from "../Playerpage/FutCard/FutCard";
import {
  computeRetrospective,
  seasonsIn,
  matchSeason,
  seasonStatMatch,
} from "../../utils/seasonStats";
import { exportNodeImage } from "../../utils/exportImage";
import { getShirtNumber, useClubMode } from "../../utils/Shirtnumber";
import { playerSide } from "../../utils/matchStats";
import { useAwards, awardsForPlayer } from "../../services/hallAwards";
import { anonEm } from "../../utils/anonimo";
import "./retrospectiva.css";
import "./retroShare.css";
import Footer from "../../components/Footer";

const SLIDE_MS = 6500;

const firstName = (p) => p?.nickname || String(p?.name || "").split(" ")[0];
const photoOf = (p, mode) =>
  (mode === "idr" ? p?.photoIDR1 || p?.photo : p?.photo) ||
  "/players/default.png";
const fmtDate = (d) =>
  String(d || "")
    .slice(0, 10)
    .split("-")
    .reverse()
    .join("/");

/* Posição favorita: goleiro se jogou mais da metade no gol; senão a 1ª do cadastro */
const favPosition = (p, t) => {
  if (t.games > 0 && t.gkGames / t.games >= 0.5) return "Goleiro";
  const pos = p?.positions?.[0] || p?.position || "";
  return pos ? String(pos) : "Linha";
};

const slugOf = (txt) =>
  String(txt)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .toLowerCase();

/* Ícones da arte de compartilhar (sem emoji) */
const ShareIco = ({ d }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={d} />
  </svg>
);
const IC = {
  ball: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8l3.6 2.6-1.4 4.2H9.8l-1.4-4.2zM12 8V3.2M15.6 10.6l4.3-1.4M14.2 14.8l2.7 3.7M9.8 14.8l-2.7 3.7M8.4 10.6L4.1 9.2",
  assist: "M4 18c4-8 9-11 16-12M15 4l5 2-2 5",
  table: "M4 5h16M4 12h16M4 19h16M8 5v14",
  trophy: "M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7M10 17h4",
  pin: "M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11zM12 7.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z",
};

/* ==========================================================================
   ARTE PARA COMPARTILHAR (formato stories 9:16)
   ========================================================================== */
const SharePoster = React.forwardRef(function SharePoster(
  { player, mode, season, r, titles },
  ref,
) {
  const t = r.totals;
  const fr = r.friendlies || { games: 0, goals: 0, assists: 0 };
  const ch = r.championships || { games: 0, goals: 0, assists: 0 };
  const goals = t.goals + (fr.goals || 0) + (ch.goals || 0);
  const assists = t.assists + (fr.assists || 0) + (ch.assists || 0);
  const shirt = getShirtNumber(player, mode, "");
  const club = mode === "idr" ? "IDR" : "O ADR";
  const pos = r.ranking?.position;
  const partner = r.partner;


  return (
    <div ref={ref} className={`rtsh-poster ${mode === "idr" ? "is-idr" : ""}`}>
      <div className="rtsh-head">
        <span className="rtsh-club">{club}</span>
        <span className="rtsh-season">
          RETROSPECTIVA <b>{season}</b>
        </span>
      </div>

      <div className="rtsh-hero">
        <img className="rtsh-photo" src={photoOf(player, mode)} alt="" crossOrigin="anonymous" />
        {shirt !== "" && <span className="rtsh-shirt">{shirt}</span>}
        <div className="rtsh-id">
          <strong className="rtsh-name">{firstName(player)}</strong>
          <span className="rtsh-pos">
            <ShareIco d={IC.pin} />
            {favPosition(player, t)}
          </span>
        </div>
      </div>

      <div className="rtsh-stats">
        <div className="rtsh-stat">
          <ShareIco d={IC.ball} />
          <b>{goals}</b>
          <span>gols</span>
        </div>
        <div className="rtsh-stat">
          <ShareIco d={IC.assist} />
          <b>{assists}</b>
          <span>assistências</span>
        </div>
        <div className="rtsh-stat">
          <ShareIco d={IC.table} />
          <b>{pos ? `${pos}º` : "-"}</b>
          <span>{pos && r.ranking?.of ? `de ${r.ranking.of} na tabela` : "na tabela"}</span>
        </div>
      </div>

      <div className="rtsh-row">
        <div className="rtsh-box rtsh-partner">
          <span className="rtsh-label">Parceiro favorito</span>
          {partner ? (
            <div className="rtsh-partner-in">
              <img src={photoOf(partner.player, mode)} alt="" crossOrigin="anonymous" />
              <span>
                <b>{firstName(partner.player)}</b>
                <small>{partner.wins} vitórias juntos</small>
              </span>
            </div>
          ) : (
            <p className="rtsh-none">Sem parceiro fixo</p>
          )}
        </div>

        <div className="rtsh-box rtsh-titles">
          <span className="rtsh-label">Títulos</span>
          <div className="rtsh-titles-in">
            <b>{titles.length}</b>
            <ShareIco d={IC.trophy} />
          </div>
          {titles.length > 0 && (
            <small>
              {titles
                .slice(0, 2)
                .map((a) => a.title)
                .join(" · ")}
              {titles.length > 2 ? ` +${titles.length - 2}` : ""}
            </small>
          )}
        </div>
      </div>

      <div className="rtsh-games">
        <div>
          <b>{t.games}<i>p</i></b>
          <span>treinos</span>
        </div>
        <div>
          <b>{ch.games || 0}<i>p</i></b>
          <span>campeonatos</span>
        </div>
        <div>
          <b>{fr.games || 0}<i>p</i></b>
          <span>amistosos</span>
        </div>
      </div>

      <div className="rtsh-foot">
        {club} · TEMPORADA {season}
      </div>
    </div>
  );
});

/* Encaixa a arte (360x640) no espaço do slide sem mudar o tamanho exportado */
function FitStage({ children }) {
  const box = useRef(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const fit = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w && h) setScale(Math.min(1.2, w / 360, h / 640));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={box} className="rtsh-stage">
      <div
        className="rtsh-scaler"
        style={{ width: 360 * scale, height: 640 * scale }}
      >
        <div
          className="rtsh-zoom"
          style={{ transform: `scale(${scale})`, transformOrigin: "top left" }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

/* Número que "conta" até o valor quando o slide aparece */
function CountUp({ value, active, decimals = 0 }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (!active) {
      setShown(0);
      return undefined;
    }
    const target = Number(value) || 0;
    const start = performance.now();
    let raf;
    const tick = (now) => {
      const p = Math.min(1, (now - start) / 900);
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(target * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, active]);
  return <>{decimals ? shown.toFixed(decimals) : Math.round(shown)}</>;
}

/* ==========================================================================
   TELA 1: ESCOLHER JOGADOR
   ========================================================================== */
function RetroPicker({ players, matches, season, seasons, setSeason }) {
  const mode = useClubMode();
  const [q, setQ] = useState("");

  const list = useMemo(() => {
    // Só a temporada escolhida, com as mesmas partidas da tabela (TREINO + EVENTO)
    const seasonMatches = matches.filter(
      (m) => seasonStatMatch(m) && matchSeason(m) === String(season),
    );
    return players
      .filter((p) => !anonEm(p, season))
      .map((p) => ({
        p,
        games: seasonMatches.filter((m) => playerSide(m, p.id)).length,
      }))
      .filter((x) => x.games > 0)
      .filter(
        (x) => !q || String(x.p.name).toLowerCase().includes(q.toLowerCase()),
      )
      .sort(
        (a, b) =>
          b.games - a.games ||
          String(a.p.name).localeCompare(String(b.p.name), "pt-BR"),
      );
  }, [players, matches, season, q]);

  return (
    <div>
      <div className="rt-page">
        <header className="rt-hero">
          <span className="rt-kicker">
            {mode === "idr" ? "IDR" : "O ADR"} · FIM DE TEMPORADA
          </span>
          <h1 className="rt-hero-title">
            Retrospectiva <b>{season}</b>
          </h1>
          <p className="rt-hero-sub">
            Escolha um jogador e veja a temporada dele em stories.
          </p>

          {seasons.length > 1 && (
            <div className="rt-seasons">
              {seasons.map((y) => (
                <button
                  key={y}
                  type="button"
                  className={y === season ? "on" : ""}
                  onClick={() => setSeason(y)}
                >
                  {y}
                </button>
              ))}
            </div>
          )}

          <input
            className="rt-search"
            type="search"
            placeholder="Buscar jogador..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </header>

        <div className="rt-grid">
          {list.map(({ p, games }) => {
            const shirt = getShirtNumber(p, mode, "");
            return (
              <Link
                key={p.id}
                to={`/retrospectiva/${p.id}?temporada=${season}`}
                className="rt-player"
              >
                <span className="rt-player-photo">
                  <img src={photoOf(p, mode)} alt="" />
                </span>
                <span className="rt-player-info">
                  <strong>{firstName(p)}</strong>
                  <small>
                    {shirt !== "" ? `#${shirt} · ` : ""}
                    {games} jogos
                  </small>
                </span>
                <span className="rt-player-go" aria-hidden="true">
                  <svg viewBox="0 0 24 24">
                    <path d="M9 5l7 7-7 7" />
                  </svg>
                </span>
              </Link>
            );
          })}
          {list.length === 0 && (
            <p className="rt-empty">Nenhum jogador com jogos em {season}.</p>
          )}
        </div>
      </div>
      <Footer />
    </div>
  );
}

/* ==========================================================================
   TELA 2: STORIES
   ========================================================================== */
function RetroStory({ player, players, matches, season }) {
  const navigate = useNavigate();
  const mode = useClubMode();
  const [idx, setIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const holdTimer = useRef(null);
  const held = useRef(false);
  const cardRef = useRef(null);
  const shareRef = useRef(null);
  const awardsData = useAwards();

  const r = useMemo(
    () => computeRetrospective(player, players, matches, season),
    [player, players, matches, season],
  );
  const t = r.totals;
  const name = firstName(player);

  // títulos (prêmios do Hall da Fama) só desta temporada
  const seasonTitles = useMemo(
    () =>
      (awardsForPlayer(awardsData, player) || []).filter(
        (a) => String(a.year) === String(season),
      ),
    [awardsData, player, season],
  );

  /* ---------- Monta os slides conforme o que o jogador fez ---------- */
  const slides = useMemo(() => {
    const s = [];
    const extGames = (r.friendlies?.games || 0) + (r.championships?.games || 0);
    if (t.games === 0 && extGames === 0) {
      s.push({
        key: "empty",
        tone: "gold",
        render: () => (
          <>
            <span className="rt-k">RETROSPECTIVA {season}</span>
            <h2 className="rt-h">
              {name} não entrou em campo em {season}.
            </h2>
            <p className="rt-p">Escolha outra temporada na tela anterior.</p>
          </>
        ),
      });
      return s;
    }

    s.push({
      key: "intro",
      tone: "gold",
      render: () => (
        <>
          <span className="rt-k">RETROSPECTIVA {season}</span>
          <div className="rt-avatar">
            <img src={photoOf(player, mode)} alt="" />
          </div>
          <h2 className="rt-h rt-h-xl">{name}</h2>
          <p className="rt-p">Essa foi a sua temporada, em números.</p>
        </>
      ),
    });

    if (t.games > 0)
      s.push({
        key: "games",
        tone: "green",
        render: (active) => (
          <>
            <span className="rt-k">VOCÊ ENTROU EM CAMPO</span>
            <div className="rt-big">
              <CountUp value={t.games} active={active} />
            </div>
            <span className="rt-unit">JOGOS</span>
            {r.attendance.days > 0 && (
              <div className="rt-facts">
                <div>
                  <b>
                    {r.attendance.present}/{r.attendance.days}
                  </b>
                  <span>dias de treino</span>
                </div>
                <div>
                  <b>{r.attendance.rate}%</b>
                  <span>de presença</span>
                </div>
                <div>
                  <b>{r.attendance.bestStreak}</b>
                  <span>treinos seguidos</span>
                </div>
              </div>
            )}
          </>
        ),
      });

    if (t.goals + t.assists > 0) {
      s.push({
        key: "goals",
        tone: "gold",
        render: (active) => (
          <>
            <span className="rt-k">BOLA NA REDE</span>
            <div className="rt-duo">
              <div>
                <div className="rt-big">
                  <CountUp value={t.goals} active={active} />
                </div>
                <span className="rt-unit">GOLS</span>
              </div>
              <div>
                <div className="rt-big rt-big-blue">
                  <CountUp value={t.assists} active={active} />
                </div>
                <span className="rt-unit">ASSISTÊNCIAS</span>
              </div>
            </div>
            <div className="rt-facts">
              <div>
                <b>{t.goalsPerGame}</b>
                <span>gols por jogo</span>
              </div>
              {r.ranking.scorerPos && (
                <div>
                  <b>{r.ranking.scorerPos}º</b>
                  <span>na artilharia</span>
                </div>
              )}
              {(t.hatTricks > 0 || t.braces > 0) && (
                <div>
                  <b>{t.hatTricks > 0 ? t.hatTricks : t.braces}</b>
                  <span>{t.hatTricks > 0 ? "hat-tricks" : "dobradinhas"}</span>
                </div>
              )}
            </div>
          </>
        ),
      });
    }

    if (t.gkGames > 0) {
      s.push({
        key: "gk",
        tone: "blue",
        render: (active) => (
          <>
            <span className="rt-k">DEBAIXO DAS TRAVES</span>
            <div className="rt-big">
              <CountUp value={t.gkGames} active={active} />
            </div>
            <span className="rt-unit">JOGOS NO GOL</span>
            <div className="rt-facts">
              <div>
                <b>{t.cleanSheets}</b>
                <span>sem sofrer gol</span>
              </div>
              <div>
                <b>{(t.conceded / t.gkGames).toFixed(2)}</b>
                <span>sofridos por jogo</span>
              </div>
            </div>
          </>
        ),
      });
    }

    if (r.bestMonth && r.bestMonth.goals + r.bestMonth.assists > 0) {
      const m = r.bestMonth;
      s.push({
        key: "month",
        tone: "purple",
        render: () => (
          <>
            <span className="rt-k">SEU MELHOR MÊS</span>
            <h2 className="rt-h rt-h-xl">{m.name}</h2>
            <div className="rt-facts">
              <div>
                <b>{m.goals}</b>
                <span>gols</span>
              </div>
              <div>
                <b>{m.assists}</b>
                <span>assistências</span>
              </div>
              <div>
                <b>
                  {m.wins}/{m.games}
                </b>
                <span>vitórias</span>
              </div>
            </div>
          </>
        ),
      });
    }

    if (r.partner) {
      const p = r.partner;
      s.push({
        key: "partner",
        tone: "green",
        render: () => (
          <>
            <span className="rt-k">SEU PARCEIRO DE VITÓRIAS</span>
            <div className="rt-avatar rt-avatar-sm">
              <img src={photoOf(p.player, mode)} alt="" />
            </div>
            <h2 className="rt-h">{firstName(p.player)}</h2>
            <p className="rt-p">
              Juntos no mesmo time: <b>{p.wins} vitórias</b> em {p.games} jogos
              ({Math.round(p.rate * 100)}%).
            </p>
          </>
        ),
      });
    }

    if (r.nemesis && r.nemesis.losses > 0) {
      const n = r.nemesis;
      s.push({
        key: "nemesis",
        tone: "red",
        render: () => (
          <>
            <span className="rt-k">SEU CARRASCO</span>
            <div className="rt-avatar rt-avatar-sm">
              <img src={photoOf(n.player, mode)} alt="" />
            </div>
            <h2 className="rt-h">{firstName(n.player)}</h2>
            <p className="rt-p">
              Te venceu <b>{n.losses} vezes</b> em {n.games} jogos um contra o
              outro.
            </p>
          </>
        ),
      });
    }

    /* Contra outros times: amistosos e campeonatos numa página só deles */
    const comps = [
      { key: "fr", label: "AMISTOSOS", c: r.friendlies },
      { key: "ch", label: "CAMPEONATOS", c: r.championships },
    ].filter((x) => x.c && x.c.games > 0);
    if (comps.length) {
      s.push({
        key: "external",
        tone: "purple",
        render: () => (
          <>
            <span className="rt-k">CONTRA OUTROS TIMES</span>
            <h2 className="rt-h">
              Vestindo a camisa {mode === "idr" ? "do IDR" : "do ADR"}
            </h2>
            <div className="rt-comps">
              {comps.map(({ key, label, c }) => (
                <div key={key} className="rt-comp">
                  <div className="rt-comp-head">
                    <span>{label}</span>
                    <b>
                      {c.games} {c.games === 1 ? "jogo" : "jogos"}
                    </b>
                  </div>
                  <div className="rt-comp-wdl">
                    <span className="w">
                      <b>{c.wins}</b>V
                    </span>
                    {c.draws > 0 && (
                      <span className="d">
                        <b>{c.draws}</b>E
                      </span>
                    )}
                    <span className="l">
                      <b>{c.losses}</b>D
                    </span>
                  </div>
                  <div className="rt-comp-stats">
                    <span>
                      <b>{c.goals}</b> gols
                    </span>
                    <span>
                      <b>{c.assists}</b> assist.
                    </span>
                    {c.cleanSheets > 0 && (
                      <span>
                        <b>{c.cleanSheets}</b> sem sofrer
                      </span>
                    )}
                  </div>
                  {c.opponents.length > 0 && (
                    <p className="rt-comp-opp">
                      {c.opponents.length === 1
                        ? "Contra "
                        : `${c.opponents.length} adversários: `}
                      {c.opponents.slice(0, 4).join(", ")}
                      {c.opponents.length > 4 ? "..." : ""}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </>
        ),
      });
    }

    const bm = r.bestMatch;
    if (bm && (bm.goals + bm.assists > 0 || bm.cleanSheet)) {
      const parts = [];
      if (bm.goals)
        parts.push(`${bm.goals} ${bm.goals === 1 ? "gol" : "gols"}`);
      if (bm.assists)
        parts.push(
          `${bm.assists} ${bm.assists === 1 ? "assistência" : "assistências"}`,
        );
      if (bm.cleanSheet) parts.push("sem sofrer gol");
      s.push({
        key: "match",
        tone: "gold",
        render: () => (
          <>
            <span className="rt-k">O JOGO DA SUA TEMPORADA</span>
            <span className="rt-date">{fmtDate(bm.date)}</span>
            <div className="rt-score">
              <span>{bm.teamA}</span>
              <b>{bm.score}</b>
              <span>{bm.teamB}</span>
            </div>
            <p className="rt-p">
              Você fez <b>{parts.join(" e ")}</b>
              {bm.outcome === "W" ? " e saiu com a vitória." : "."}
            </p>
          </>
        ),
      });
    }

    if (t.games > 0)
      s.push({
        key: "record",
        tone: "gold",
        render: (active) => (
          <>
            <span className="rt-k">O BALANÇO</span>
            <div className="rt-wdl">
              <div className="w">
                <b>
                  <CountUp value={t.wins} active={active} />
                </b>
                <span>V</span>
              </div>
              {/* No ADR não tem empate (vai pros pênaltis); só aparece se existir */}
              {t.draws > 0 && (
                <div className="d">
                  <b>
                    <CountUp value={t.draws} active={active} />
                  </b>
                  <span>E</span>
                </div>
              )}
              <div className="l">
                <b>
                  <CountUp value={t.losses} active={active} />
                </b>
                <span>D</span>
              </div>
            </div>
            <div className="rt-facts">
              <div>
                <b>{t.points}</b>
                <span>pontos</span>
              </div>
              <div>
                <b>{t.winRate}%</b>
                <span>aproveitamento</span>
              </div>
              {r.ranking.position && (
                <div>
                  <b>
                    {r.ranking.position}º/{r.ranking.of}
                  </b>
                  <span>na tabela</span>
                </div>
              )}
            </div>
            {t.bestWinStreak >= 3 && (
              <p className="rt-p">
                Maior sequência de vitórias: <b>{t.bestWinStreak} seguidas</b>.
              </p>
            )}
          </>
        ),
      });

    s.push({
      key: "card",
      tone: "gold",
      exportKind: "card",
      render: () => (
        <>
          <span className="rt-k">SEU CARD {season}</span>
          <div className="rt-card-stage">
            <FutCard
              ref={cardRef}
              player={player}
              mode={mode}
              season={season}
              stats={{ games: t.games, goals: t.goals, assists: t.assists }}
              gkShare={t.games ? t.gkGames / t.games : 0}
            />
          </div>
        </>
      ),
    });

    /* Última aba: arte pronta pra compartilhar */
    s.push({
      key: "share",
      tone: "gold",
      final: true,
      exportKind: "share",
      render: () => (
        <>
          <span className="rt-k">PRA COMPARTILHAR</span>
          <FitStage>
            <SharePoster
              player={player}
              mode={mode}
              season={season}
              r={r}
              titles={seasonTitles}
            />
          </FitStage>
          {/* cópia sem zoom, fora da tela, só pra gerar a imagem certinha */}
          {createPortal(
            <div className="rtsh-export-host" aria-hidden="true">
              <SharePoster
                ref={shareRef}
                player={player}
                mode={mode}
                season={season}
                r={r}
                titles={seasonTitles}
              />
            </div>,
            document.body,
          )}
        </>
      ),
    });
    return s;
  }, [r, t, player, mode, season, name, seasonTitles]);

  const last = slides.length - 1;
  const current = slides[Math.min(idx, last)];

  const go = (delta) => {
    setMsg("");
    setIdx((i) => Math.max(0, Math.min(last, i + delta)));
  };

  /* Teclado */
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
      if (e.key === "Escape") navigate(`/retrospectiva?temporada=${season}`);
      if (e.key === " ") {
        e.preventDefault();
        setPaused((p) => !p);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [last, season]);

  /* Trava a rolagem da página por trás */
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  /* Toque: rápido = navegar; segurar = pausar */
  const onPointerDown = () => {
    held.current = false;
    clearTimeout(holdTimer.current);
    holdTimer.current = setTimeout(() => {
      held.current = true;
      setPaused(true);
    }, 220);
  };

  const onPointerUp = (e) => {
    clearTimeout(holdTimer.current);
    if (held.current) {
      setPaused(false);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    go(x < rect.width * 0.3 ? -1 : 1);
  };

  const stop = (e) => e.stopPropagation();

  const handleExport = async () => {
    setBusy(true);
    setMsg("");
    try {
      const slug = slugOf(name);
      const isShare = current.exportKind === "share";
      const node = isShare ? shareRef.current : cardRef.current;
      const res = await exportNodeImage(node, {
        filename: `${isShare ? "retrospectiva" : "card"}-${slug}-${season}.png`,
        background: null,
        title: `Retrospectiva ${season} de ${player.name}`,
      });
      if (res === "downloaded") setMsg("Imagem baixada!");
      if (res === "shared") setMsg("Compartilhado!");
    } catch (err) {
      console.error("Erro ao gerar o card:", err);
      setMsg("Não foi possível gerar a imagem.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`rt-story-overlay ${mode === "idr" ? "is-idr" : ""}`}>
      <div className={`rt-story tone-${current.tone}`}>
        {/* Barras de progresso */}
        <div className="rt-bars" onPointerDown={stop} onPointerUp={stop}>
          {slides.map((s, i) => (
            <span key={s.key} className="rt-bar">
              <span
                key={i === idx ? `run-${idx}` : `bar-${i}`}
                className={`rt-bar-fill ${i < idx ? "done" : ""} ${i === idx && !s.final ? "run" : ""} ${
                  i === idx && s.final ? "done" : ""
                } ${paused ? "paused" : ""}`}
                style={{ animationDuration: `${SLIDE_MS}ms` }}
                onAnimationEnd={() => i === idx && go(1)}
              />
            </span>
          ))}
        </div>

        {/* Topo: quem é + fechar */}
        <div className="rt-top" onPointerDown={stop} onPointerUp={stop}>
          <span className="rt-top-who">
            <img src={photoOf(player, mode)} alt="" />
            <span>
              <b>{name}</b>
              <small>Retrospectiva {season}</small>
            </span>
          </span>
          <button
            type="button"
            className="rt-close"
            onClick={() => navigate(`/retrospectiva?temporada=${season}`)}
            aria-label="Fechar"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        {/* Conteúdo do slide (área de toque) */}
        <div
          className="rt-slide-area"
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerLeave={() => clearTimeout(holdTimer.current)}
        >
          <div key={current.key} className="rt-slide">
            {current.render(true)}
          </div>
        </div>

        {/* Ações dos slides com imagem pra baixar (card e arte final) */}
        {current.exportKind && (
          <div className="rt-actions" onPointerDown={stop} onPointerUp={stop}>
            <button
              type="button"
              className="rt-btn rt-btn-main"
              onClick={handleExport}
              disabled={busy}
            >
              {busy
                ? "GERANDO..."
                : current.exportKind === "share"
                  ? "BAIXAR / COMPARTILHAR RETROSPECTIVA"
                  : "BAIXAR / COMPARTILHAR CARD"}
            </button>
            {current.final && (
              <button type="button" className="rt-btn" onClick={() => setIdx(0)}>
                Ver de novo
              </button>
            )}
            {msg && <p className="rt-msg">{msg}</p>}
          </div>
        )}

        {paused && <span className="rt-paused">PAUSADO</span>}
      </div>
    </div>
  );
}

/* ==========================================================================
   PÁGINA
   rotas: /retrospectiva  e  /retrospectiva/:id   (?temporada=2026 opcional)
   ========================================================================== */
export default function Retrospectiva({ players = [], matches = [] }) {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();

  const seasons = useMemo(() => seasonsIn(matches), [matches]);
  const season =
    params.get("temporada") || seasons[0] || String(new Date().getFullYear());
  const setSeason = (y) => setParams({ temporada: y });

  const player = id ? players.find((p) => String(p.id) === String(id)) : null;

  if (id && !player) {
    return (
      <div className="rt-page">
        <p className="rt-empty">Carregando jogador...</p>
      </div>
    );
  }

  if (player) {
    return (
      <RetroStory
        key={`${player.id}-${season}`}
        player={player}
        players={players}
        matches={matches}
        season={season}
      />
    );
  }

  return (
    <RetroPicker
      players={players}
      matches={matches}
      season={season}
      seasons={seasons}
      setSeason={setSeason}
    />
  );
}
