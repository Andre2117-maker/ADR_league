import React, { useMemo, useRef, useState } from "react";
import "./penaltyMap.css";

/* ==========================================================================
   MAPA DO GOL (pênaltis)
   O gol visto de frente, do lado de quem bate.
   O ponto de cada cobrança fica salvo na própria cobrança:
     penalties.A[i] = { result, playerId, externalName, spot: { x, y } }
   x e y vão de 0 a 1 (proporção da área do desenho), então o desenho pode
   mudar de tamanho sem perder as marcações.

   Exporta:
     <PenaltySpotPicker result onPick />      → admin: toque onde foi o chute
     <PenaltyGoalView kicks activeKey onHover /> → página: pontos com hover
     spotZone(spot)                            → "Canto esquerdo · alto"...
   ========================================================================== */

/* desenho: 300 x 170 */
const W = 300;
const H = 170;
const POST_L = 60;
const POST_R = 240;
const BAR = 36;
const GROUND = 140;
const WOOD = 5; // espessura da trave (para "na trave")

const toPx = (spot) => ({ x: spot.x * W, y: spot.y * H });

export const hasSpot = (k) =>
  Boolean(k?.spot && Number.isFinite(k.spot.x) && Number.isFinite(k.spot.y));

/** Onde foi a bola, em palavras (visto por quem bate) */
export const spotZone = (spot) => {
  if (!spot) return "";
  const { x, y } = toPx(spot);
  const nearPost =
    (Math.abs(x - POST_L) <= WOOD || Math.abs(x - POST_R) <= WOOD) &&
    y >= BAR - WOOD &&
    y <= GROUND;
  const nearBar =
    Math.abs(y - BAR) <= WOOD && x >= POST_L - WOOD && x <= POST_R + WOOD;
  if (nearPost || nearBar) return "Na trave";
  if (y < BAR) return "Por cima";
  if (x < POST_L) return "Pra fora · esquerda";
  if (x > POST_R) return "Pra fora · direita";
  const w = (POST_R - POST_L) / 3;
  const col = x < POST_L + w ? "esquerdo" : x < POST_L + 2 * w ? "meio" : "direito";
  const h = (GROUND - BAR) / 3;
  const row = y < BAR + h ? "alto" : y < BAR + 2 * h ? "meia altura" : "rasteiro";
  return col === "meio" ? `Meio · ${row}` : `Canto ${col} · ${row}`;
};

/** a bola foi na direção do gol? (dentro da moldura) */
export const spotOnTarget = (spot) => {
  if (!spot) return false;
  const { x, y } = toPx(spot);
  return x > POST_L && x < POST_R && y > BAR && y <= GROUND;
};

/** texto do resultado: gol / defendido / pra fora / na trave */
export const kickOutcomeText = (k) => {
  if (k?.result === "goal") return "Gol";
  if (k?.result !== "miss") return "Não cobrou";
  if (!hasSpot(k)) return "Perdeu";
  const z = spotZone(k.spot);
  if (z === "Na trave") return "Na trave";
  return spotOnTarget(k.spot) ? "Defendido" : z;
};

/* ---------- desenho do gol (comum aos dois) ---------- */
const GoalArt = () => (
  <g className="pm-art">
    <rect className="pm-sky" x="0" y="0" width={W} height={GROUND} />
    <rect className="pm-grass" x="0" y={GROUND} width={W} height={H - GROUND} />
    <path
      className="pm-grass-lines"
      d={`M0 ${GROUND + 10}H${W}M0 ${GROUND + 21}H${W}`}
    />
    {/* rede */}
    <g className="pm-net">
      {Array.from({ length: 11 }).map((_, i) => {
        const x = POST_L + ((POST_R - POST_L) / 12) * (i + 1);
        return <path key={`v${i}`} d={`M${x} ${BAR}V${GROUND}`} />;
      })}
      {Array.from({ length: 6 }).map((_, i) => {
        const y = BAR + ((GROUND - BAR) / 7) * (i + 1);
        return <path key={`h${i}`} d={`M${POST_L} ${y}H${POST_R}`} />;
      })}
    </g>
    {/* divisões de canto (bem leves) */}
    <path
      className="pm-zones"
      d={`M${POST_L + 60} ${BAR}V${GROUND}M${POST_L + 120} ${BAR}V${GROUND}M${POST_L} ${BAR + 34.67}H${POST_R}M${POST_L} ${BAR + 69.33}H${POST_R}`}
    />
    {/* traves */}
    <path
      className="pm-frame"
      d={`M${POST_L} ${GROUND}V${BAR}H${POST_R}V${GROUND}`}
    />
    <path className="pm-line" d={`M8 ${GROUND}H${W - 8}`} />
  </g>
);

/* bolinha de cada cobrança */
const KickMark = ({ k, active, onEnter, onLeave, onTap }) => {
  const { x, y } = toPx(k.spot);
  const ok = k.result === "goal";
  return (
    <g
      className={`pm-kick ${ok ? "is-goal" : "is-miss"} team-${String(k.team || "a").toLowerCase()} ${active ? "is-active" : ""}`}
      transform={`translate(${x} ${y})`}
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
      onClick={onTap}
    >
      <circle className="pm-hit" r="13" />
      <circle className="pm-dot" r="7" />
      {ok ? (
        <path className="pm-sym" d="M-3.2 0.2l2.2 2.2 4-4.4" />
      ) : (
        <path className="pm-sym" d="M-2.8 -2.8l5.6 5.6M2.8 -2.8l-5.6 5.6" />
      )}
      {k.round ? (
        <text className="pm-num" y="-10.5" textAnchor="middle">
          {k.round}
        </text>
      ) : null}
    </g>
  );
};

/* ==========================================================================
   ADMIN: escolher o ponto
   ========================================================================== */
export function PenaltySpotPicker({ result = "goal", onPick, initialSpot = null }) {
  const svgRef = useRef(null);
  const [hover, setHover] = useState(null);

  const pointFrom = (e) => {
    const svg = svgRef.current;
    if (!svg) return null;
    const r = svg.getBoundingClientRect();
    const cx = (e.touches?.[0]?.clientX ?? e.clientX) - r.left;
    const cy = (e.touches?.[0]?.clientY ?? e.clientY) - r.top;
    const x = Math.min(1, Math.max(0, cx / r.width));
    const y = Math.min(1, Math.max(0, cy / r.height));
    return { x: Math.round(x * 1000) / 1000, y: Math.round(y * 1000) / 1000 };
  };

  return (
    <div className={`pm-wrap pm-picker ${result === "goal" ? "for-goal" : "for-miss"}`}>
      <svg
        ref={svgRef}
        className="pm-svg"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label="Toque onde a bola foi"
        onMouseMove={(e) => setHover(pointFrom(e))}
        onMouseLeave={() => setHover(null)}
        onClick={(e) => {
          const p = pointFrom(e);
          if (p) onPick(p);
        }}
      >
        <GoalArt />
        {initialSpot && !hover && (
          <KickMark k={{ spot: initialSpot, result, team: "A" }} active />
        )}
        {hover && (
          <g transform={`translate(${hover.x * W} ${hover.y * H})`} className="pm-ghost">
            <circle r="7" />
          </g>
        )}
      </svg>
      <p className="pm-hint">
        {hover
          ? spotZone(hover)
          : initialSpot
            ? `Marcado: ${spotZone(initialSpot)} · toque para mudar`
            : "Toque onde a bola foi (visto de quem bate)"}
      </p>
    </div>
  );
}

/* ==========================================================================
   PÁGINA: mostrar as cobranças
   kicks: [{ key, spot, result, team: "A"|"B", round, name, teamName }]
   ========================================================================== */
export function PenaltyGoalView({
  kicks = [],
  activeKey = null,
  onHover,
  className = "",
  compact = false,
}) {
  const [localKey, setLocalKey] = useState(null);
  const list = useMemo(() => kicks.filter(hasSpot), [kicks]);
  const key = activeKey ?? localKey;
  const active = list.find((k) => k.key === key);

  const set = (k) => {
    setLocalKey(k);
    if (onHover) onHover(k);
  };

  return (
    <div
      className={`pm-wrap pm-view ${compact ? "is-compact" : ""} ${active ? "has-active" : ""} ${className}`}
    >
      <svg
        className="pm-svg"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label="Onde foram as cobranças"
        onClick={(e) => {
          if (e.target === e.currentTarget) set(null);
        }}
      >
        <GoalArt />
        {/* a ativa vai por último (fica por cima) */}
        {[...list]
          .sort((a, b) => (a.key === key) - (b.key === key))
          .map((k) => (
            <KickMark
              key={k.key}
              k={k}
              active={k.key === key}
              onEnter={() => set(k.key)}
              onLeave={() => set(null)}
              onTap={(e) => {
                e.stopPropagation();
                set(k.key === key ? null : k.key);
              }}
            />
          ))}
      </svg>

      {active && (
        <div
          className={`pm-tip ${active.result === "goal" ? "is-goal" : "is-miss"}`}
          style={{
            left: `${Math.min(86, Math.max(14, active.spot.x * 100))}%`,
            top: `${active.spot.y * 100}%`,
          }}
          role="status"
        >
          <b>
            {active.round ? `${active.round}ª · ` : ""}
            {active.name || "Cobrança"}
          </b>
          {active.teamName && <small>{active.teamName}</small>}
          <span>
            {kickOutcomeText(active)} · {spotZone(active.spot)}
          </span>
        </div>
      )}
    </div>
  );
}

export default PenaltyGoalView;
