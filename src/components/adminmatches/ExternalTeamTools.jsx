import React, { useMemo, useState } from "react";
import AmIcon from "./AmIcon";
import { CARD_REASONS } from "./adminMatchesUtils";

/**
 * Time adversário (amistoso / campeonato).
 * - Elenco adversário (opcional): nomes e números, viram botões na hora do lance
 *   e aparecem na página da partida.
 * - Emprestados do ADR: nossos jogadores que jogaram pelo outro time.
 *   Os lances deles contam no perfil do jogador.
 * - Sem nada disso, os lances continuam funcionando sem nome.
 */
export default function ExternalTeamTools({
  side,
  team,
  events,
  players = [],
  takenIds = new Set(),
  onUpdateTeam,
  onSetGkName,
  onAddEvent,
  onRemoveEvent,
  onOpenGk,
}) {
  const roster = team.externalRoster || [];
  const loanedIds = team.loanedIds || [];
  const byId = useMemo(
    () => Object.fromEntries(players.map((p) => [p.id, p])),
    [players],
  );

  /* ---------- elenco adversário ---------- */
  const [newNum, setNewNum] = useState("");
  const [newName, setNewName] = useState("");
  const addRoster = () => {
    const name = newName.trim();
    if (!name) return;
    if (roster.some((r) => r.name.toLowerCase() === name.toLowerCase())) return;
    onUpdateTeam({
      externalRoster: [...roster, { name, number: newNum.trim() }],
    });
    setNewName("");
    setNewNum("");
  };
  const removeRoster = (name) =>
    onUpdateTeam({ externalRoster: roster.filter((r) => r.name !== name) });

  /* ---------- emprestados ---------- */
  const [loanPick, setLoanPick] = useState("");
  const loanOptions = players.filter(
    (p) => !takenIds.has(p.id) && !loanedIds.includes(p.id) && !p.isAnonymous,
  );
  const addLoan = (id) => {
    if (!id) return;
    onUpdateTeam({ loanedIds: [...loanedIds, id] });
    setLoanPick("");
  };
  const removeLoan = (id) =>
    onUpdateTeam({ loanedIds: loanedIds.filter((x) => x !== id) });

  /* ---------- lance ---------- */
  // who: null (sem nome) | { playerId } (emprestado) | { name } (elenco / digitado)
  const [who, setWho] = useState(null);
  const [typed, setTyped] = useState("");
  const [assist, setAssist] = useState("");

  const knownNames = useMemo(() => {
    const set = new Set(roster.map((r) => r.name));
    events.forEach((e) => e.externalName && set.add(e.externalName));
    return [...set].sort();
  }, [events, roster]);

  const [pendingCard, setPendingCard] = useState(null);
  const [cardReason, setCardReason] = useState("");

  const add = (type, reason = "") => {
    // cartão: primeiro pede o motivo (aparece ao tocar no cartão na página)
    if ((type === "YELLOW" || type === "RED") && pendingCard !== type) {
      setPendingCard(type);
      return;
    }
    const sel = typed.trim() ? { name: typed.trim() } : who || {};
    onAddEvent(
      type,
      { playerId: sel.playerId || null, name: sel.name || "" },
      type === "GOAL" ? assist.trim() || null : null,
      reason,
    );
    setWho(null);
    setTyped("");
    setAssist("");
    setPendingCard(null);
    setCardReason("");
  };

  const listId = `ext-names-${side}`;
  const isSel = (w) =>
    !typed &&
    who &&
    ((w.playerId && who.playerId === w.playerId) ||
      (w.name && who.name === w.name));

  return (
    <div className="amx-ext">
      {/* ELENCO ADVERSÁRIO */}
      <label className="am-label">Elenco adversário (opcional)</label>
      <p className="am-hint">
        Sabe os nomes? Adicione e eles aparecem na página da partida. Não
        sabe? Pode pular.
      </p>
      <div className="am-inline amx-roster-add">
        <input
          className="am-input amx-roster-num"
          placeholder="Nº"
          inputMode="numeric"
          value={newNum}
          onChange={(e) => setNewNum(e.target.value.slice(0, 3))}
        />
        <input
          className="am-input"
          placeholder="Nome do jogador"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && addRoster()}
        />
        <button
          type="button"
          className="am-btn am-btn-primary"
          disabled={!newName.trim()}
          onClick={addRoster}
          aria-label="Adicionar ao elenco"
        >
          <AmIcon n="plus" />
        </button>
      </div>
      {roster.length > 0 && (
        <div className="amx-roster">
          {roster.map((r) => (
            <span key={r.name} className="amx-roster-chip">
              {r.number && <small>{r.number}</small>}
              {r.name}
              {team.externalGoalkeeperName === r.name && <AmIcon n="glove" />}
              <button
                type="button"
                onClick={() => removeRoster(r.name)}
                aria-label={`Remover ${r.name}`}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="am-divider" />

      {/* EMPRESTADOS */}
      <label className="am-label">Emprestados do ADR</label>
      <p className="am-hint">
        Jogador nosso que jogou pelo time adversário. Gols e cartões dele
        contam no perfil dele.
      </p>
      <select
        className="am-input"
        value={loanPick}
        onChange={(e) => addLoan(e.target.value)}
      >
        <option value="">Escolher jogador...</option>
        {loanOptions.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
      {loanedIds.length > 0 && (
        <div className="amx-roster">
          {loanedIds.map((id) => (
            <span key={id} className="amx-roster-chip is-loan">
              {byId[id]?.photo && <img src={byId[id].photo} alt="" />}
              {byId[id]?.name || "Jogador"}
              <em>emprestado</em>
              <button
                type="button"
                onClick={() => removeLoan(id)}
                aria-label="Remover empréstimo"
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="am-divider" />

      {/* GOLEIRO */}
      <label className="am-label">Goleiro titular do adversário (opcional)</label>
      <div className="am-inline">
        <input
          className="am-input"
          placeholder="Nome do goleiro (se souber)"
          list={listId}
          value={team.externalGoalkeeperName || ""}
          onChange={(e) => onSetGkName(e.target.value)}
        />
        <button type="button" className="am-chip" onClick={onOpenGk}>
          Trocar
        </button>
      </div>
      {roster.length > 0 && (
        <div className="amx-roster">
          {roster.map((r) => (
            <button
              key={r.name}
              type="button"
              className={`amx-roster-chip ${team.externalGoalkeeperName === r.name ? "on" : ""}`}
              onClick={() =>
                onSetGkName(team.externalGoalkeeperName === r.name ? "" : r.name)
              }
            >
              <AmIcon n="glove" />
              {r.name}
            </button>
          ))}
        </div>
      )}

      <div className="am-divider" />

      {/* LANCE */}
      <label className="am-label">Lance do adversário</label>
      <p className="am-hint">
        Toque em quem fez (ou digite). Sem escolher ninguém, o lance fica como
        "Jogador adversário".
      </p>
      {(loanedIds.length > 0 || roster.length > 0) && (
        <div className="amx-roster amx-who">
          {loanedIds.map((id) => (
            <button
              key={id}
              type="button"
              className={`amx-roster-chip is-loan ${isSel({ playerId: id }) ? "on" : ""}`}
              onClick={() =>
                setWho(isSel({ playerId: id }) ? null : { playerId: id })
              }
            >
              {(byId[id]?.name || "Jogador").split(" ")[0]}
              <em>emp.</em>
            </button>
          ))}
          {roster.map((r) => (
            <button
              key={r.name}
              type="button"
              className={`amx-roster-chip ${isSel({ name: r.name }) ? "on" : ""}`}
              onClick={() => setWho(isSel({ name: r.name }) ? null : { name: r.name })}
            >
              {r.number && <small>{r.number}</small>}
              {r.name}
            </button>
          ))}
        </div>
      )}
      <input
        className="am-input"
        placeholder="Ou digite nome / camisa (opcional)"
        list={listId}
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
      />
      <input
        className="am-input"
        placeholder="Assistência (opcional, só para gol)"
        list={listId}
        value={assist}
        onChange={(e) => setAssist(e.target.value)}
      />
      <datalist id={listId}>
        {knownNames.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>

      <div className="amx-ext-actions">
        <button type="button" className="amp-act amp-goal" onClick={() => add("GOAL")}>
          <AmIcon n="ball" /> Gol
        </button>
        <button type="button" className="amp-act amp-og" onClick={() => add("OWN_GOAL")}>
          GC
        </button>
        <button
          type="button"
          className="amp-act amp-yellow"
          onClick={() => add("YELLOW")}
          aria-label="Cartão amarelo"
        >
          <AmIcon n="card" className="am-ico-yellow" />
        </button>
        <button
          type="button"
          className="amp-act amp-red"
          onClick={() => add("RED")}
          aria-label="Cartão vermelho"
        >
          <AmIcon n="card" className="am-ico-red" />
        </button>
      </div>

      {pendingCard && (
        <div className="amp-card-box">
          <div className="amp-card-title">
            {pendingCard === "YELLOW" ? "Amarelo" : "Vermelho"} · motivo (opcional)
          </div>
          <div className="am-chips">
            {CARD_REASONS.map((r) => (
              <button key={r} type="button" className="am-chip" onClick={() => add(pendingCard, r)}>
                {r}
              </button>
            ))}
          </div>
          <div className="am-inline">
            <input
              className="am-input"
              placeholder="Outro motivo..."
              autoFocus
              value={cardReason}
              onChange={(e) => setCardReason(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && add(pendingCard, cardReason.trim())}
            />
            <button
              type="button"
              className="am-btn am-btn-primary"
              onClick={() => add(pendingCard, cardReason.trim())}
              aria-label="Confirmar cartão"
            >
              <AmIcon n="check" />
            </button>
            <button
              type="button"
              className="am-btn am-btn-ghost"
              onClick={() => setPendingCard(null)}
              aria-label="Cancelar"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {events.length > 0 && (
        <div className="amx-ext-list">
          {events.map((e) => (
            <span key={e.id} className={`amx-tag t-${e.type}`}>
              {e.minute && <b>{e.minute}</b>}
              {e.type === "GOAL" && <AmIcon n="ball" />}
              {e.type === "OWN_GOAL" && "GC"}
              {(e.type === "YELLOW" || e.type === "RED") && (
                <AmIcon
                  n="card"
                  className={e.type === "RED" ? "am-ico-red" : "am-ico-yellow"}
                />
              )}
              {e.type === "GK_CHANGE" && <AmIcon n="glove" />}{" "}
              {e.playerId && e.playerId !== "EXTERNO"
                ? byId[e.playerId]?.name || "Emprestado"
                : e.externalName || "Sem nome"}
              {e.reason && (e.type === "YELLOW" || e.type === "RED") && (
                <small> · {e.reason}</small>
              )}
              {e.type === "GOAL" && e.assistId && (
                <small> · assist. {byId[e.assistId]?.name || e.assistId}</small>
              )}
              <button type="button" onClick={() => onRemoveEvent(e.id)} aria-label="Remover">
                ×
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
