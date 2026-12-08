import React, { useEffect, useMemo, useState } from "react";
import { formatarMinuto } from "../../../utils/minuto";
import { getShirtNumber, useClubMode } from "../../../utils/Shirtnumber";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";

/* ==========================================================================
   ELENCO DO ADVERSÁRIO (amistoso / campeonato)
   - jogadores cadastrados no admin (nome e número)
   - emprestados do ADR (com foto e link pro perfil)
   - gols e cartões do jogo aberto
   Usa as mesmas classes da lista do ADR (lu-*), então segue o tema.
   ========================================================================== */
const isExt = (id) => !id || id === "EXTERNO" || id === "OPONENTE_EXTERNO";

const BallIco = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="10" fill="#fff" stroke="#111" strokeWidth="1" />
    <path d="M12 7.6l3.6 2.6-1.4 4.2H9.8L8.4 10.2z" fill="#111" />
  </svg>
);

const GloveIco = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
    <path d="M8.2 3.4c.8 0 1.4.6 1.4 1.4v4.3h.6V3.6c0-.8.6-1.4 1.4-1.4s1.4.6 1.4 1.4v5.5h.6V4.4c0-.8.6-1.4 1.4-1.4s1.4.6 1.4 1.4v5.8h.6V6.6c0-.8.6-1.4 1.4-1.4s1.4.6 1.4 1.4v7.2c0 3.3-2.7 6-6 6h-1.5c-2 0-3.8-1-4.9-2.6L4 12.6c-.5-.7-.3-1.6.4-2.1.6-.4 1.5-.3 2 .3l.4.5V4.8c0-.8.6-1.4 1.4-1.4z" />
  </svg>
);

const isYellow = (t) => t === "YELLOW" || t === "YELLOW_CARD";
const isRed = (t) => t === "RED" || t === "RED_CARD";
const minTxt = (m) => formatarMinuto(m);

export default function OpponentRoster({ match, players = [] }) {
  const clubMode = useClubMode();
  const team = match?.teamB || {};
  const roster = team.externalRoster || [];
  const loanedIds = team.loanedIds || [];
  const events = match?.events || [];
  const [openCard, setOpenCard] = useState(null);

  // balão fecha ao rolar, redimensionar ou tocar fora
  useEffect(() => {
    if (!openCard) return undefined;
    const close = () => setOpenCard(null);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    document.addEventListener("click", close);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
      document.removeEventListener("click", close);
    };
  }, [openCard]);

  // goleiro(s) do adversário: titular informado + quem assumiu o gol
  const gkNames = useMemo(() => {
    const set = new Set();
    if (team.externalGoalkeeperName) set.add(team.externalGoalkeeperName);
    events
      .filter((e) => e.type === "GK_CHANGE" && e.team === "B" && e.externalName)
      .forEach((e) => set.add(e.externalName));
    return set;
  }, [events, team.externalGoalkeeperName]);

  const rows = useMemo(() => {
    const byId = Object.fromEntries(players.map((p) => [String(p.id), p]));
    const tally = (match) => {
      const evs = events.filter((e) => e.team === "B" && match(e));
      return {
        goals: evs.filter((e) => e.type === "GOAL").length,
        og: evs.filter((e) => e.type === "OWN_GOAL").length,
        yellow: evs.filter((e) => isYellow(e.type)).length,
        red: evs.filter((e) => isRed(e.type)).length,
        cards: evs.filter((e) => isYellow(e.type) || isRed(e.type)),
      };
    };

    const loaned = loanedIds
      .map((id) => byId[String(id)])
      .filter(Boolean)
      .map((p) => ({
        key: p.id,
        player: p,
        name: p.nickname || p.name,
        number: getShirtNumber(p, clubMode, ""),
        ...tally((e) => String(e.playerId) === String(p.id)),
      }));

    // nomes do elenco + nomes digitados na hora que não estavam no elenco
    const names = [...roster];
    gkNames.forEach((n) => {
      if (!names.some((r) => r.name === n)) names.push({ name: n, number: "" });
    });
    events
      .filter((e) => e.team === "B" && isExt(e.playerId) && e.externalName)
      .forEach((e) => {
        if (!names.some((r) => r.name === e.externalName))
          names.push({ name: e.externalName, number: "" });
      });
    const named = names.map((r) => ({
      key: r.name,
      name: r.name,
      number: r.number,
      isGK: gkNames.has(r.name),
      ...tally((e) => isExt(e.playerId) && e.externalName === r.name),
    }));

    const anon = tally((e) => isExt(e.playerId) && !e.externalName);
    // goleiro primeiro
    named.sort((a, b) => Number(b.isGK) - Number(a.isGK));
    return { loaned, named, anon };
  }, [events, roster, loanedIds, players, gkNames]);

  const { loaned, named, anon } = rows;
  const anonHas = anon.goals + anon.og + anon.yellow + anon.red > 0;
  if (!loaned.length && !named.length && !anonHas) return null;

  // cartões: toque mostra minuto e motivo
  // cartões: um ícone por tipo (com a quantidade); o toque abre o balão
  const Cards = ({ r }) =>
    ["YELLOW", "RED"].map((type) => {
      const list = r.cards.filter((c) =>
        type === "RED" ? isRed(c.type) : isYellow(c.type),
      );
      if (!list.length) return null;
      const k = `${r.key}-${type}`;
      const red = type === "RED";
      return (
        <button
          key={k}
          type="button"
          className={`fr-card-btn ${red ? "red" : "yellow"}`}
          aria-label={`${list.length} ${red ? "cartão vermelho" : "cartão amarelo"}, ver motivo`}
          aria-expanded={openCard?.key === k}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (openCard?.key === k) return setOpenCard(null);
            const rect = e.currentTarget.getBoundingClientRect();
            setOpenCard({ key: k, red, list, rect });
          }}
        >
          <span className={`lu-card ${red ? "red" : "yellow"}`} />
          {list.length > 1 && <b>{list.length}</b>}
        </button>
      );
    });

  const Badges = ({ r }) => (
    <span className="lu-badges">
      {r.goals > 0 && (
        <span className="lu-b goal" title={`${r.goals} gol(s)`}>
          <BallIco />
          {r.goals > 1 && <b>{r.goals}</b>}
        </span>
      )}
      {r.og > 0 && <span className="lu-b og">GC</span>}
      <Cards r={r} />
    </span>
  );

  // balão fora do quadro (no body), para nenhum tema cortar
  const popover =
    openCard &&
    createPortal(
      <div
        className={`fr-card-pop ${openCard.red ? "red" : "yellow"}`}
        role="status"
        style={{
          top: Math.min(openCard.rect.bottom + 8, window.innerHeight - 20),
          right: Math.max(8, window.innerWidth - openCard.rect.right - 6),
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {openCard.list.map((c, i) => (
          <div key={i} className="fr-card-pop-item">
            <b>
              {openCard.red ? "Vermelho" : "Amarelo"}
              {minTxt(c.minute) && ` · ${minTxt(c.minute)}`}
            </b>
            <span>{c.reason || "Motivo não informado"}</span>
          </div>
        ))}
      </div>,
      document.body,
    );

  return (
    <>
    {popover}
    <section className="lu-wrap fr-opp-roster" aria-label="Elenco do adversário">
      <div className="lu-grid is-single">
        <div className="lu-team side-b">
          <header className="lu-head">
            <span className="lu-dot" />
            <span className="lu-team-name">
              {team.externalName || team.name || "Adversário"}
            </span>
          </header>

          {named.length > 0 && (
            <>
              <h4 className="lu-title">
                Elenco <span>{named.length}</span>
              </h4>
              <ul className="lu-list">
                {named.map((r) => (
                  <li key={r.key} className="lu-row side-b">
                    <div className="lu-link">
                      <span className="lu-num">{r.number || "–"}</span>
                      <span className="lu-photo fr-opp-initial">
                        {r.name.charAt(0).toUpperCase()}
                      </span>
                      <span className="lu-who">
                        <span className="lu-name">{r.name}</span>
                        <span className="lu-meta">
                          <span className="lu-role">{r.isGK ? "GOL" : "ADV"}</span>
                          {r.isGK && (
                            <span className="lu-sub gk fr-opp-gk">
                              <GloveIco />
                            </span>
                          )}
                        </span>
                      </span>
                      <Badges r={r} />
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}

          {loaned.length > 0 && (
            <>
              <h4 className="lu-title">
                Emprestados do ADR <span>{loaned.length}</span>
              </h4>
              <ul className="lu-list">
                {loaned.map((r) => (
                  <li key={r.key} className="lu-row side-b">
                    <Link to={`/player/${r.player.id}`} className="lu-link">
                      <span className="lu-num">{r.number ?? "–"}</span>
                      <span className="lu-photo">
                        <img src={r.player.photo || "/players/default.png"} alt="" loading="lazy" />
                      </span>
                      <span className="lu-who">
                        <span className="lu-name">{r.name}</span>
                        <span className="lu-meta">
                          <span className="lu-role">EMPRESTADO</span>
                        </span>
                      </span>
                      <Badges r={r} />
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}

          {anonHas && (
            <ul className="lu-list">
              <li className="lu-row side-b">
                <div className="lu-link">
                  <span className="lu-num">–</span>
                  <span className="lu-photo fr-opp-initial">?</span>
                  <span className="lu-who">
                    <span className="lu-name">Sem nome</span>
                    <span className="lu-meta">
                      <span className="lu-role">ADV</span>
                    </span>
                  </span>
                  <Badges r={anon} />
                </div>
              </li>
            </ul>
          )}
        </div>
      </div>
    </section>
    </>
  );
}
