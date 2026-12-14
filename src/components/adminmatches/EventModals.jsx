import React, { useMemo, useRef, useState } from "react";
import Modal from "./Modal";
import AmIcon from "./AmIcon";
import { norm, CARD_REASONS } from "./adminMatchesUtils";
import { lerMinuto, montarMinuto, formatarMinuto } from "../../utils/minuto";
import "./minuteModal.css";

/* ==========================================================================
   ASSISTÊNCIA — toque no nome de quem deu o passe (ou "Sem assistência")
   ========================================================================== */
export function AssistModal({ scorerName, candidates, onPick, onClose }) {
  const [q, setQ] = useState("");
  const list = useMemo(
    () => candidates.filter((p) => !q || norm(p.name).includes(norm(q))),
    [candidates, q],
  );

  return (
    <Modal title="Quem deu a assistência?" subtitle={`Gol de ${scorerName}`} onClose={onClose}>
      <button type="button" className="am-btn am-btn-block am-btn-ghost amx-noassist" onClick={() => onPick(null)}>
        Sem assistência
      </button>

      {candidates.length > 8 && (
        <input
          className="am-input"
          type="search"
          placeholder="Buscar..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      )}

      <div className="amx-grid">
        {list.map((p) => (
          <button key={p.id} type="button" className="amx-pick" onClick={() => onPick(p.id)}>
            {p.shirt !== undefined && p.shirt !== "" && <small>#{p.shirt}</small>}
            {p.name}
          </button>
        ))}
        {list.length === 0 && <p className="am-muted">Ninguém encontrado.</p>}
      </div>
    </Modal>
  );
}

/* ==========================================================================
   MINUTO — um quadrado para o minuto (') e outro para os segundos (")
   Segundos são opcionais. Acréscimo abre um terceiro quadrado (45 + 2).
   ========================================================================== */
const soNumero = (v, max) => {
  const n = String(v ?? "").replace(/\D/g, "").slice(0, max);
  return n;
};

export function MinuteModal({ title = "Minuto do lance", initial = "", suggestion, onSave, onClose }) {
  const ini = lerMinuto(initial) || { min: "", extra: 0, sec: null };
  const [min, setMin] = useState(ini.min === "" ? "" : String(ini.min));
  const [extra, setExtra] = useState(ini.extra ? String(ini.extra) : "");
  const [comExtra, setComExtra] = useState(Boolean(ini.extra));
  const [sec, setSec] = useState(ini.sec === null ? "" : String(ini.sec).padStart(2, "0"));
  const secRef = useRef(null);

  const valor = montarMinuto({
    min: min === "" ? "" : Number(min),
    extra: comExtra && extra ? Number(extra) : 0,
    sec: sec === "" ? null : Math.min(59, Number(sec)),
  });

  const save = (v = valor) => onSave(v);

  const teclas = (e) => {
    if (e.key === "Enter") save();
  };

  return (
    <Modal
      title={title}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="am-btn am-btn-ghost" onClick={() => onSave("")}>
            Sem minuto
          </button>
          <button type="button" className="am-btn am-btn-primary" onClick={() => save()}>
            Salvar
          </button>
        </>
      }
    >
      <div className="amx-time">
        <label className="amx-time-box">
          <input
            type="text"
            inputMode="numeric"
            autoFocus
            placeholder="00"
            aria-label="Minutos"
            value={min}
            onChange={(e) => {
              const v = soNumero(e.target.value, 3);
              setMin(v);
              // digitou 2 números no minuto: pula pros segundos
              if (v.length === 2 && !comExtra) secRef.current?.focus();
            }}
            onKeyDown={teclas}
          />
          <span className="amx-time-mark">'</span>
          <small>min</small>
        </label>

        {comExtra && (
          <>
            <span className="amx-time-plus">+</span>
            <label className="amx-time-box is-extra">
              <input
                type="text"
                inputMode="numeric"
                placeholder="0"
                aria-label="Acréscimo"
                value={extra}
                onChange={(e) => setExtra(soNumero(e.target.value, 2))}
                onKeyDown={teclas}
              />
              <small>acrésc.</small>
            </label>
          </>
        )}

        <label className="amx-time-box">
          <input
            ref={secRef}
            type="text"
            inputMode="numeric"
            placeholder="00"
            aria-label="Segundos"
            value={sec}
            onChange={(e) => {
              const v = soNumero(e.target.value, 2);
              setSec(v && Number(v) > 59 ? "59" : v);
            }}
            onBlur={() => sec.length === 1 && setSec(sec.padStart(2, "0"))}
            onKeyDown={teclas}
          />
          <span className="amx-time-mark">"</span>
          <small>seg</small>
        </label>
      </div>

      <p className="amx-time-preview">
        Vai ficar: <b>{valor || "sem minuto"}</b>
      </p>

      <div className="am-chips">
        <button
          type="button"
          className={`am-chip ${comExtra ? "on" : ""}`}
          onClick={() => {
            setComExtra((v) => !v);
            if (comExtra) setExtra("");
          }}
        >
          + Acréscimo
        </button>
        {sec !== "" && (
          <button type="button" className="am-chip" onClick={() => setSec("")}>
            Sem segundos
          </button>
        )}
        {suggestion && (
          <button type="button" className="am-chip on" onClick={() => save(formatarMinuto(String(suggestion)))}>
            Agora ({formatarMinuto(String(suggestion))})
          </button>
        )}
      </div>
    </Modal>
  );
}

/* ==========================================================================
   SUBSTITUIÇÃO e TROCA DE GOLEIRO
   mode="sub": quem sai (em campo) / quem entra (fora de campo)
   mode="gk" : quem vai pro gol (em campo) ou nome do goleiro adversário
   ========================================================================== */
export function SubModal({
  mode = "sub",
  side,
  teamName,
  onField,
  bench,
  currentGkId,
  external = false,
  initialOutId = "",
  onConfirm,
  onClose,
}) {
  const [outId, setOutId] = useState(initialOutId || "");
  const [inId, setInId] = useState("");
  const [reason, setReason] = useState("Tática");
  const [takesGoal, setTakesGoal] = useState(true);
  const [extName, setExtName] = useState("");
  const [error, setError] = useState("");

  const outIsGk = !!currentGkId && outId === currentGkId;

  if (mode === "gk") {
    const candidates = onField.filter((p) => p.id !== currentGkId);
    const confirm = () => {
      if (external) {
        return onConfirm({
          playerInId: null,
          externalName: extName.trim() || "Goleiro adversário",
        });
      }
      if (!inId) return setError("Escolha quem vai pro gol.");
      return onConfirm({ playerInId: inId, externalName: null });
    };

    return (
      <Modal
        title={`Troca de goleiro · ${teamName}`}
        subtitle="Os gols a partir daqui contam para o novo goleiro."
        onClose={onClose}
        footer={
          <>
            <button type="button" className="am-btn am-btn-ghost" onClick={onClose}>
              Cancelar
            </button>
            <button type="button" className="am-btn am-btn-primary" onClick={confirm}>
              Confirmar
            </button>
          </>
        }
      >
        {external ? (
          <input
            className="am-input"
            autoFocus
            placeholder="Nome do goleiro (opcional)"
            value={extName}
            onChange={(e) => setExtName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && confirm()}
          />
        ) : (
          <div className="amx-grid">
            {candidates.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`amx-pick ${inId === p.id ? "is-on" : ""}`}
                onClick={() => setInId(p.id)}
              >
                {p.name}
              </button>
            ))}
            {candidates.length === 0 && <p className="am-muted">Ninguém em campo.</p>}
          </div>
        )}
        {error && <p className="am-error">{error}</p>}
      </Modal>
    );
  }

  const confirm = () => {
    if (!outId || !inId) return setError("Escolha quem sai e quem entra.");
    if (outId === inId) return setError("Quem sai e quem entra não podem ser a mesma pessoa.");
    return onConfirm({ playerOutId: outId, playerInId: inId, reason, takesGoal: outIsGk && takesGoal });
  };

  return (
    <Modal
      title={`Substituição · ${teamName}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="am-btn am-btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button type="button" className="am-btn am-btn-primary" onClick={confirm}>
            Confirmar
          </button>
        </>
      }
    >
      <label className="am-label am-label-out"><AmIcon n="down" /> Sai</label>
      <select className="am-input" value={outId} onChange={(e) => setOutId(e.target.value)}>
        <option value="">Quem sai...</option>
        {onField.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
            {p.id === currentGkId ? " (goleiro)" : ""}
          </option>
        ))}
      </select>

      <label className="am-label am-label-in"><AmIcon n="up" /> Entra</label>
      <select className="am-input" value={inId} onChange={(e) => setInId(e.target.value)}>
        <option value="">Quem entra...</option>
        {bench.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>

      {outIsGk && (
        <label className="am-switch">
          <input type="checkbox" checked={takesGoal} onChange={(e) => setTakesGoal(e.target.checked)} />
          <span>
            <b>Quem entra assume o gol</b>
            <small>Registra a troca de goleiro junto</small>
          </span>
        </label>
      )}

      <label className="am-label">Motivo</label>
      <div className="am-seg">
        {["Tática", "Lesão"].map((r) => (
          <button key={r} type="button" className={reason === r ? "on" : ""} onClick={() => setReason(r)}>
            {r === "Lesão" ? <><AmIcon n="heal" /> Lesão</> : <><AmIcon n="brain" /> Tática</>}
          </button>
        ))}
      </div>

      {error && <p className="am-error">{error}</p>}
    </Modal>
  );
}

/* ==========================================================================
   ESCOLHER JOGADOR (lance rápido) — grade de nomes ou nome livre (adversário)
   ========================================================================== */
export function PickPlayerModal({ title, subtitle, candidates, external = false, suggestions = [], roster = [], loaned = [], onPick, onClose }) {
  const [q, setQ] = useState("");
  const [ext, setExt] = useState("");
  const list = useMemo(
    () => candidates.filter((p) => !q || norm(p.name).includes(norm(q))),
    [candidates, q],
  );

  if (external) {
    return (
      <Modal title={title} subtitle={subtitle} onClose={onClose}>
        <button
          type="button"
          className="am-btn am-btn-block am-btn-primary amx-noname"
          onClick={() => onPick(null, "")}
        >
          Registrar sem nome
        </button>
        {(loaned.length > 0 || roster.length > 0) && (
          <>
            <label className="am-label">Quem fez</label>
            <div className="am-chips">
              {loaned.map((p) => (
                <button key={p.id} type="button" className="am-chip amx-loan-chip" onClick={() => onPick(p.id, "")}>
                  {p.name.split(" ")[0]} <em>emprestado</em>
                </button>
              ))}
              {roster.map((r) => (
                <button key={r.name} type="button" className="am-chip" onClick={() => onPick(null, r.name)}>
                  {r.number ? `${r.number} · ` : ""}
                  {r.name}
                </button>
              ))}
            </div>
          </>
        )}
        <label className="am-label">Ou digite o nome / camisa</label>
        <div className="am-inline">
          <input
            className="am-input"
            autoFocus
            placeholder="Ex: Camisa 10"
            value={ext}
            onChange={(e) => setExt(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && ext.trim() && onPick(null, ext.trim())}
          />
          <button type="button" className="am-btn am-btn-primary" disabled={!ext.trim()} onClick={() => onPick(null, ext.trim())} aria-label="Confirmar">
            <AmIcon n="check" />
          </button>
        </div>
        {suggestions.length > 0 && (
          <div className="am-chips">
            {suggestions.map((n) => (
              <button key={n} type="button" className="am-chip" onClick={() => onPick(null, n)}>
                {n}
              </button>
            ))}
          </div>
        )}
      </Modal>
    );
  }

  return (
    <Modal title={title} subtitle={subtitle} onClose={onClose}>
      {candidates.length > 8 && (
        <input className="am-input" type="search" placeholder="Buscar..." value={q} onChange={(e) => setQ(e.target.value)} />
      )}
      <div className="amx-grid">
        {list.map((p) => (
          <button key={p.id} type="button" className="amx-pick" onClick={() => onPick(p.id, null)}>
            {p.shirt !== undefined && p.shirt !== "" && <small>#{p.shirt}</small>}
            {p.name}
          </button>
        ))}
        {list.length === 0 && <p className="am-muted">Ninguém escalado neste time.</p>}
      </div>
    </Modal>
  );
}

/* ==========================================================================
   NOVO LOCAL
   ========================================================================== */
export function VenueModal({ onSave, onClose }) {
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!name.trim() || saving) return;
    setSaving(true);
    await onSave(name.trim());
    setSaving(false);
  };

  return (
    <Modal
      title="Novo local"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="am-btn am-btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button type="button" className="am-btn am-btn-primary" onClick={save} disabled={!name.trim() || saving}>
            {saving ? "Salvando..." : "Salvar"}
          </button>
        </>
      }
    >
      <input
        className="am-input"
        autoFocus
        placeholder="Ex: Arena ADR"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && save()}
      />
    </Modal>
  );
}

/* Motivo do cartão (lance rápido e adversário) */
export function CardReasonModal({ type, who, onSave, onClose }) {
  const [text, setText] = useState("");
  return (
    <Modal
      title={`${type === "RED" ? "Vermelho" : "Amarelo"}${who ? ` · ${who}` : ""}`}
      subtitle="Motivo do cartão (opcional). Aparece ao tocar no cartão na página da partida."
      onClose={onClose}
      footer={
        <>
          <button type="button" className="am-btn am-btn-ghost" onClick={() => onSave("")}>
            Sem motivo
          </button>
          <button type="button" className="am-btn am-btn-primary" onClick={() => onSave(text.trim())}>
            Salvar
          </button>
        </>
      }
    >
      <div className="am-chips">
        {CARD_REASONS.map((r) => (
          <button key={r} type="button" className="am-chip" onClick={() => onSave(r)}>
            {r}
          </button>
        ))}
      </div>
      <input
        className="am-input"
        placeholder="Outro motivo..."
        autoFocus
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && onSave(text.trim())}
      />
    </Modal>
  );
}
