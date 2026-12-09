import React, { useId } from "react";

/* ==========================================================================
   MAQUETE DO CAMPO (visto de cima) — personalizável por arena
   Fica no documento da arena:
     maquete: { tipo: "grama" | "quadra" | "areia" | "terrao", cores: {...} }
   ========================================================================== */

export const PISOS = {
  grama: {
    label: "Grama",
    hint: "De verdade ou sintética",
    cores: { fora: "#1d3b26", piso: "#2f8f46", piso2: "#287d3d", linhas: "#ffffff" },
    campos: [
      ["piso", "Grama"],
      ["piso2", "Faixas da grama"],
      ["fora", "Em volta"],
      ["linhas", "Linhas"],
    ],
  },
  quadra: {
    label: "Quadra",
    hint: "Futsal / quadra simples",
    cores: {
      fora: "#1e4f8a",
      piso: "#2f7fc4",
      area: "#d24b3c",
      circulo: "#d24b3c",
      linhas: "#ffffff",
    },
    campos: [
      ["piso", "Quadra"],
      ["area", "Áreas"],
      ["circulo", "Círculo central"],
      ["fora", "Em volta"],
      ["linhas", "Linhas"],
    ],
  },
  futsal: {
    label: "Poliesportiva",
    hint: "Futsal, basquete e vôlei",
    cores: {
      fora: "#2f7d4f",
      piso: "#2c6fb3",
      garrafao: "#c8463a",
      linhas: "#ffffff",
      basquete: "#f2c230",
      volei: "#ff7a3d",
    },
    campos: [
      ["piso", "Quadra"],
      ["quadraMenor", "Quadra menor (basquete)"],
      ["fora", "Em volta"],
      ["garrafao", "Garrafão"],
      ["linhas", "Linhas do futsal"],
      ["basquete", "Linhas do basquete"],
      ["volei", "Linhas do vôlei"],
    ],
  },
  areia: {
    label: "Areia",
    hint: "Futebol de areia",
    cores: { fora: "#c9a46a", piso: "#e8cf9a", piso2: "#d9b97c", linhas: "#2f6fd6" },
    campos: [
      ["piso", "Areia"],
      ["piso2", "Marcas na areia"],
      ["fora", "Em volta"],
      ["linhas", "Fitas / linhas"],
    ],
  },
  terrao: {
    label: "Terrão",
    hint: "Campo todo f*dido",
    cores: { fora: "#5b4a33", piso: "#5f8a3a", piso2: "#8a6a43", linhas: "#e8e2d0" },
    campos: [
      ["piso", "O que sobrou de grama"],
      ["piso2", "Terra / buracos"],
      ["fora", "Em volta"],
      ["linhas", "Linhas (apagadas)"],
    ],
  },
};

/* variantes: grama (de verdade / sintética) e terrão (terra / areia) */
export const VARIANTES = {
  grama: {
    pergunta: "Que grama é?",
    padrao: "sintetica",
    opcoes: {
      natural: {
        label: "De verdade",
        nome: "Grama natural",
        hint: "Campo de grama de verdade",
        cores: { fora: "#26391f", piso: "#3d8538", piso2: "#34742f", linhas: "#f4f4ee" },
      },
      sintetica: {
        label: "Society / sintético",
        nome: "Grama sintética",
        hint: "Society / sintético",
        cores: { ...PISOS.grama.cores },
      },
    },
  },
  terrao: {
    pergunta: "Que chão é?",
    padrao: "terra",
    opcoes: {
      terra: {
        label: "Terra",
        nome: "Terrão",
        hint: "Campo todo f*dido, na terra",
        cores: { ...PISOS.terrao.cores },
      },
      areia: {
        label: "Areia",
        nome: "Terrão de areia",
        hint: "Campo todo f*dido, cheio de areia",
        cores: { fora: "#8c7650", piso: "#6c8a3c", piso2: "#dcc38c", linhas: "#f5efe0" },
        campos: [
          ["piso", "O que sobrou de grama"],
          ["piso2", "Areia / buracos"],
          ["fora", "Em volta"],
          ["linhas", "Linhas (apagadas)"],
        ],
      },
    },
  },
};
export const GRAMAS = VARIANTES.grama.opcoes;

const varianteDe = (tipo, v) => {
  const V = VARIANTES[tipo];
  if (!V) return null;
  return V.opcoes[v] ? v : V.padrao;
};
const coresPadrao = (tipo, variante) => {
  const V = VARIANTES[tipo];
  return V ? V.opcoes[varianteDe(tipo, variante)].cores : PISOS[tipo].cores;
};

/* linhas de marcação que dá pra tirar, por tipo */
const M_CAMPO = [
  ["borda", "Linhas laterais e de fundo"],
  ["meio", "Linha do meio"],
  ["circulo", "Círculo central"],
  ["areas", "Grande área"],
  ["pequenas", "Pequena área"],
  ["marcas", "Marcas (centro e pênalti)"],
  ["gols", "Gols"],
];
export const MARCACOES = {
  grama: [...M_CAMPO.slice(0, 5), ["meialua", "Meia-lua"], ["escanteio", "Arcos de escanteio"], ...M_CAMPO.slice(5)],
  quadra: [
    ["borda", "Linhas laterais e de fundo"],
    ["meio", "Linha do meio"],
    ["circulo", "Círculo central"],
    ["areas", "Áreas"],
    ["marcas", "Marcas (centro e pênalti)"],
    ["gols", "Gols"],
  ],
  futsal: [
    ["borda", "Linhas laterais e de fundo"],
    ["meio", "Linha do meio"],
    ["circulo", "Círculo central"],
    ["areas", "Áreas do futsal"],
    ["marcas", "Marcas (centro e pênalti)"],
    ["gols", "Gols"],
    ["basquete", "Linhas do basquete"],
    ["garrafao", "Garrafão pintado"],
    ["volei", "Linhas do vôlei"],
    ["rede", "Postes da rede"],
  ],
  areia: M_CAMPO,
  terrao: M_CAMPO,
};

export const maqueteDe = (arena) => {
  const m = arena?.maquete;
  if (!m || !PISOS[m.tipo]) return null;
  // maquetes antigas: grama = sintética, terrão = terra
  const variante = varianteDe(m.tipo, m.variante);
  return {
    tipo: m.tipo,
    variante,
    ocultas: Array.isArray(m.ocultas) ? m.ocultas : [],
    cores: { ...coresPadrao(m.tipo, variante), ...(m.cores || {}) },
  };
};

/* nome e descrição do piso para mostrar na página */
export const pisoInfo = (mq) => {
  if (!mq) return null;
  const V = VARIANTES[mq.tipo];
  if (V) {
    const g = V.opcoes[varianteDe(mq.tipo, mq.variante)];
    return { label: g.nome, hint: g.hint };
  }
  return { label: PISOS[mq.tipo].label, hint: PISOS[mq.tipo].hint };
};

/* ---------- o desenho ---------- */
/* medidas em metros -> proporção do desenho */
export const medidasDe = (m) => {
  const comp = Number(String(m?.comp ?? "").replace(",", "."));
  const larg = Number(String(m?.larg ?? "").replace(",", "."));
  if (!(comp > 0) || !(larg > 0)) return null;
  const [c, l] = comp >= larg ? [comp, larg] : [larg, comp];
  return { comp: c, larg: l, area: Math.round(c * l) };
};

const fmtM = (n) => String(Math.round(n * 10) / 10).replace(".", ",");
export const medidasTexto = (m) => {
  const d = medidasDe(m);
  return d ? `${fmtM(d.comp)} × ${fmtM(d.larg)} m` : "";
};

export function Maquete({
  tipo = "grama",
  variante,
  cores = {},
  ocultas = [],
  medidas,
  cotas = false,
  className = "",
}) {
  const uid = useId().replace(/:/g, "");
  const natural = tipo === "grama" && variante === "natural";
  const terraoAreia = tipo === "terrao" && variante === "areia";
  const off = new Set(ocultas || []);
  const on = (k) => !off.has(k);
  const c = { ...(PISOS[tipo] ? coresPadrao(tipo, variante) : {}), ...cores };
  // quadra menor sem cor própria = mesma cor da quadra
  if (!c.quadraMenor) c.quadraMenor = c.piso;
  const L = c.linhas;
  const isPoli = tipo === "futsal"; // chave antiga, rótulo "Poliesportiva"
  const isCourt = tipo === "quadra" || isPoli;

  // campo de 176 de largura; a altura segue as medidas (se tiver)
  const d = medidasDe(medidas);
  const FH = d ? Math.min(124, Math.max(64, (176 * d.larg) / d.comp)) : 100;
  const VH = FH + 20;
  const X0 = 12;
  const X1 = 188;
  const Y0 = 10;
  const Y1 = 10 + FH;
  const W = X1 - X0;
  const H = Y1 - Y0;
  const midX = (X0 + X1) / 2;
  const midY = (Y0 + Y1) / 2;

  // cotas (linhas de medida estilo planta) ficam fora do desenho
  const comCotas = cotas && !!d;
  const CR = comCotas ? 24 : 0;
  const CB = comCotas ? 20 : 0;

  const lineProps = {
    fill: "none",
    stroke: L,
    strokeWidth: 1.4,
    strokeLinejoin: "round",
    ...(tipo === "terrao" ? { strokeDasharray: "9 3 4 5 14 4", opacity: 0.75 } : {}),
    ...(tipo === "areia" ? { strokeWidth: 1.8 } : {}),
  };

  return (
    <svg
      className={`lc-maquete ${comCotas ? "has-cotas" : ""} ${className}`}
      viewBox={`0 0 ${200 + CR} ${VH + CB}`}
      role="img"
      aria-label={`Campo de ${PISOS[tipo]?.label || "jogo"}`}
    >
      <defs>
        {/* grama: faixas de corte */}
        {natural ? (
          /* grama de verdade: faixas largas de corte, quadriculado leve e falhas */
          <pattern id={`g${uid}`} width="44" height="44" patternUnits="userSpaceOnUse">
            <rect width="22" height="44" fill={c.piso} />
            <rect x="22" width="22" height="44" fill={c.piso2} />
            <rect width="44" height="22" fill="#000" opacity="0.05" />
            <path
              d="M6 9l1-2 1 2M30 31l1-2 1 2M14 37l1-2 1 2M37 14l1-2 1 2"
              fill="none"
              stroke="#000"
              strokeWidth="0.5"
              opacity="0.18"
            />
            <ellipse cx="33" cy="6" rx="2.4" ry="1.2" fill="#8a7a3c" opacity="0.18" />
          </pattern>
        ) : (
          /* sintética: faixas estreitas certinhas e granulado de borracha */
          <pattern id={`g${uid}`} width="16" height="8" patternUnits="userSpaceOnUse">
            <rect width="8" height="8" fill={c.piso} />
            <rect x="8" width="8" height="8" fill={c.piso2} />
            <circle cx="2" cy="2" r="0.35" fill="#111" opacity="0.45" />
            <circle cx="6" cy="6" r="0.3" fill="#111" opacity="0.45" />
            <circle cx="11" cy="3" r="0.35" fill="#111" opacity="0.45" />
            <circle cx="14" cy="7" r="0.3" fill="#111" opacity="0.45" />
          </pattern>
        )}
        {/* areia: grãos e ondinhas */}
        <pattern id={`a${uid}`} width="16" height="16" patternUnits="userSpaceOnUse">
          <rect width="16" height="16" fill={c.piso} />
          <circle cx="3" cy="4" r="0.7" fill={c.piso2} />
          <circle cx="11" cy="2" r="0.5" fill={c.piso2} />
          <circle cx="8" cy="10" r="0.8" fill={c.piso2} />
          <circle cx="14" cy="13" r="0.5" fill={c.piso2} />
          <path d="M0 15c3-2 5-2 8 0s5 2 8 0" fill="none" stroke={c.piso2} strokeWidth="0.6" />
        </pattern>
        {/* terrão de areia: manchas de areia granulada */}
        <pattern id={`t${uid}`} width="12" height="12" patternUnits="userSpaceOnUse">
          <rect width="12" height="12" fill={c.piso2} />
          <circle cx="2" cy="3" r="0.6" fill="#000" opacity="0.14" />
          <circle cx="8" cy="1.5" r="0.45" fill="#000" opacity="0.14" />
          <circle cx="6" cy="8" r="0.7" fill="#000" opacity="0.14" />
          <circle cx="10.5" cy="10" r="0.45" fill="#fff" opacity="0.25" />
        </pattern>
        <clipPath id={`c${uid}`}>
          <rect x={X0} y={Y0} width={W} height={H} />
        </clipPath>
      </defs>

      {/* em volta */}
      <rect width="200" height={VH} fill={c.fora} rx={comCotas ? 5 : 0} />

      {/* piso */}
      {tipo === "grama" && <rect x={X0} y={Y0} width={W} height={H} fill={`url(#g${uid})`} />}
      {isCourt && <rect x={X0} y={Y0} width={W} height={H} fill={c.piso} />}
      {tipo === "areia" && <rect x={X0} y={Y0} width={W} height={H} fill={`url(#a${uid})`} />}
      {tipo === "terrao" && (
        <g clipPath={`url(#c${uid})`}>
          <rect x={X0} y={Y0} width={W} height={H} fill={c.piso} />
          <g transform={`translate(0 ${Y0}) scale(1 ${FH / 100}) translate(0 -10)`}>
          {/* terra careca: nas áreas, no meio e uns buracos */}
          <g fill={terraoAreia ? `url(#t${uid})` : c.piso2}>
            <path d="M12 38c9-6 22-4 26 6s3 22-6 28-18 3-20-2z" />
            <path d="M188 34c-10-3-24 2-26 13s4 24 12 27 14-2 14-6z" />
            <path d="M84 50c6-9 26-10 33-2s4 21-7 24-27-1-29-9 0-9 3-13z" />
            <ellipse cx="55" cy="25" rx="9" ry="4" transform="rotate(-18 55 25)" />
            <ellipse cx="142" cy="92" rx="11" ry="5" transform="rotate(14 142 92)" />
            <ellipse cx="128" cy="22" rx="5" ry="3" />
            <ellipse cx="62" cy="96" rx="6" ry="3" />
            <circle cx="160" cy="62" r="2.5" />
            <circle cx="40" cy="80" r="2" />
            <path
              d="M100 10c-3 10 4 20-2 30"
              stroke={terraoAreia ? `url(#t${uid})` : c.piso2}
              strokeWidth="3"
              fill="none"
            />
            {terraoAreia && (
              <>
                <path d="M60 52c8-5 18-2 18 6s-12 10-18 6-6-8 0-12z" />
                <path d="M128 60c9-3 20 2 18 10s-14 8-20 3-4-11 2-13z" />
              </>
            )}
          </g>
          {/* tufos de grama alta */}
          <g fill="none" stroke={c.piso} strokeWidth="0.8" opacity="0.9">
            <path d="M70 70l1-3 1 3 1-4 1 4" />
            <path d="M150 40l1-3 1 3 1-4 1 4" />
            <path d="M30 100l1-3 1 3 1-4 1 4" />
          </g>
          </g>
        </g>
      )}

      {/* poliesportiva: quadra menor (basquete 28x15) pintada */}
      {isPoli && (
        <rect
          x={midX - 14 * (W / 40)}
          y={midY - 7.5 * (H / 20)}
          width={28 * (W / 40)}
          height={15 * (H / 20)}
          fill={c.quadraMenor}
        />
      )}

      {/* quadra: áreas (D do futsal) e círculo pintados */}
      {tipo === "quadra" && (
        <g>
          {on("areas") && (
            <>
              <path
                d={`M${X0} ${midY - 22}A22 22 0 0 1 ${X0 + 22} ${midY} A22 22 0 0 1 ${X0} ${midY + 22}z`}
                fill={c.area}
              />
              <path
                d={`M${X1} ${midY - 22}A22 22 0 0 0 ${X1 - 22} ${midY} A22 22 0 0 0 ${X1} ${midY + 22}z`}
                fill={c.area}
              />
            </>
          )}
          {on("circulo") && <circle cx={midX} cy={midY} r="15" fill={c.circulo} />}
        </g>
      )}

      {/* linhas */}
      <g {...lineProps}>
        {on("borda") && <rect x={X0} y={Y0} width={W} height={H} />}
        {on("meio") && <path d={`M${midX} ${Y0}V${Y1}`} />}
        {on("circulo") && <circle cx={midX} cy={midY} r="15" />}
        {isCourt ? (
          on("areas") && (
            <>
              <path d={`M${X0} ${midY - 22}A22 22 0 0 1 ${X0 + 22} ${midY} A22 22 0 0 1 ${X0} ${midY + 22}`} />
              <path d={`M${X1} ${midY - 22}A22 22 0 0 0 ${X1 - 22} ${midY} A22 22 0 0 0 ${X1} ${midY + 22}`} />
            </>
          )
        ) : (
          <>
            {on("areas") && (
              <>
                <rect x={X0} y={midY - 26} width="26" height="52" />
                <rect x={X1 - 26} y={midY - 26} width="26" height="52" />
              </>
            )}
            {on("pequenas") && (
              <>
                <rect x={X0} y={midY - 12} width="9" height="24" />
                <rect x={X1 - 9} y={midY - 12} width="9" height="24" />
              </>
            )}
            {natural && on("meialua") && (
              <>
                <path d={`M${X0 + 26} ${midY - 9}A13 13 0 0 1 ${X0 + 26} ${midY + 9}`} />
                <path d={`M${X1 - 26} ${midY - 9}A13 13 0 0 0 ${X1 - 26} ${midY + 9}`} />
              </>
            )}
            {natural && on("escanteio") && (
              <path d={`M${X0} ${Y0 + 4}A4 4 0 0 0 ${X0 + 4} ${Y0}M${X1 - 4} ${Y0}A4 4 0 0 0 ${X1} ${Y0 + 4}M${X0} ${Y1 - 4}A4 4 0 0 1 ${X0 + 4} ${Y1}M${X1 - 4} ${Y1}A4 4 0 0 1 ${X1} ${Y1 - 4}`} />
            )}
          </>
        )}
      </g>
      {on("marcas") && (
        <g fill={L} opacity={tipo === "terrao" ? 0.7 : 1}>
          <circle cx={midX} cy={midY} r="1.4" />
          <circle cx={X0 + 18} cy={midY} r="1.2" />
          <circle cx={X1 - 18} cy={midY} r="1.2" />
        </g>
      )}

      {isPoli && <Poli c={c} on={on} X0={X0} X1={X1} Y0={Y0} Y1={Y1} />}

      {/* gols */}
      {on("gols") && (
        <g fill="none" stroke={L} strokeWidth="1.4">
          <rect x={X0 - 6} y={midY - 7} width="6" height="14" />
          <rect x={X1} y={midY - 7} width="6" height="14" />
        </g>
      )}

      {comCotas && (
        <Cotas X0={X0} X1={X1} Y0={Y0} Y1={Y1} VH={VH} comp={d.comp} larg={d.larg} />
      )}
    </svg>
  );
}

/* ---------- cotas: comprimento embaixo, largura à direita ---------- */
function Cotas({ X0, X1, Y0, Y1, VH, comp, larg }) {
  const t1 = `${fmtM(comp)} m`;
  const t2 = `${fmtM(larg)} m`;
  const gap = (t) => t.length * 2.3 + 4; // meia largura do vão do texto
  const tick = (x, y) => <path d={`M${x - 2.2} ${y + 2.2}L${x + 2.2} ${y - 2.2}`} strokeWidth="1.1" />;

  // comprimento
  const yb = VH + 12;
  const mx = (X0 + X1) / 2;
  // largura
  const xr = 200 + 13;
  const my = (Y0 + Y1) / 2;

  return (
    <g className="lc-cotas" stroke="currentColor" fill="none" strokeWidth="0.7">
      {/* linhas de chamada */}
      <path d={`M${X0} ${VH + 3}V${yb + 4}M${X1} ${VH + 3}V${yb + 4}`} opacity="0.55" />
      <path d={`M203 ${Y0}H${xr + 4}M203 ${Y1}H${xr + 4}`} opacity="0.55" />

      {/* linha de cota do comprimento */}
      <path d={`M${X0} ${yb}H${mx - gap(t1)}M${mx + gap(t1)} ${yb}H${X1}`} />
      {tick(X0, yb)}
      {tick(X1, yb)}
      <text x={mx} y={yb + 2.6} textAnchor="middle" className="lc-cota-txt">
        {t1}
      </text>

      {/* linha de cota da largura */}
      <path d={`M${xr} ${Y0}V${my - gap(t2)}M${xr} ${my + gap(t2)}V${Y1}`} />
      {tick(xr, Y0)}
      {tick(xr, Y1)}
      <text
        x={xr}
        y={my}
        transform={`rotate(-90 ${xr} ${my})`}
        dy="2.6"
        textAnchor="middle"
        className="lc-cota-txt"
      >
        {t2}
      </text>
    </g>
  );
}

/* ---------- poliesportiva: basquete (28x15) e vôlei (18x9) dentro do futsal (40x20) ---------- */
function Poli({ c, on, X0, X1, Y0, Y1 }) {
  const sx = (X1 - X0) / 40;
  const sy = (Y1 - Y0) / 20;
  const midX = (X0 + X1) / 2;
  const midY = (Y0 + Y1) / 2;

  // basquete
  const bx0 = midX - 14 * sx;
  const bx1 = midX + 14 * sx;
  const by0 = midY - 7.5 * sy;
  const by1 = midY + 7.5 * sy;
  const kw = 2.45 * sy; // meia largura do garrafão
  const kd = 5.8 * sx; // profundidade do garrafão
  const ft = 1.8; // raio do círculo de lance livre (m)
  const r3 = 6.75;
  const y3 = 6.6 * sy;
  const x3 = 2.99 * sx; // onde a reta do 3 pontos vira arco
  const hoop = 1.575 * sx;

  const lado = (dir) => {
    const b = dir > 0 ? bx0 : bx1;
    const sweep = dir > 0 ? 1 : 0;
    const k = b + dir * kd;
    const bq = on("basquete");
    return (
      <g key={dir}>
        {(on("garrafao") || bq) && (
          <rect
            x={Math.min(b, k)}
            y={midY - kw}
            width={kd}
            height={kw * 2}
            fill={on("garrafao") ? c.garrafao : "none"}
            stroke={bq ? c.basquete : "none"}
          />
        )}
        {bq && (
          <>
        <path
          d={`M${k} ${midY - ft * sy}A${ft * sx} ${ft * sy} 0 0 ${sweep} ${k} ${midY + ft * sy}`}
        />
        <path
          d={`M${b} ${midY - y3}H${b + dir * x3}A${r3 * sx} ${r3 * sy} 0 0 ${sweep} ${b + dir * x3} ${midY + y3}H${b}`}
        />
        {/* tabela e aro */}
        <path d={`M${b + dir * 1.2 * sx} ${midY - 0.9 * sy}V${midY + 0.9 * sy}`} strokeWidth="1.3" />
        <circle cx={b + dir * hoop} cy={midY} r={0.45 * sx} />
          </>
        )}
      </g>
    );
  };

  // vôlei
  const vx0 = midX - 9 * sx;
  const vy0 = midY - 4.5 * sy;

  return (
    <g fill="none" strokeLinejoin="round">
      {on("volei") && (
      <g stroke={c.volei} strokeWidth="1">
        <rect x={vx0} y={vy0} width={18 * sx} height={9 * sy} />
        <path d={`M${midX - 3 * sx} ${vy0}V${vy0 + 9 * sy}M${midX + 3 * sx} ${vy0}V${vy0 + 9 * sy}`} />
      </g>
      )}
      <g stroke={c.basquete} strokeWidth="1">
        {on("basquete") && (
          <>
            <rect x={bx0} y={by0} width={28 * sx} height={15 * sy} />
            <circle cx={midX} cy={midY} r={1.8 * sy} />
          </>
        )}
        {lado(1)}
        {lado(-1)}
      </g>
      {/* postes da rede */}
      {on("rede") && (
        <g fill={c.volei}>
          <circle cx={midX} cy={Y0 - 3} r="1.6" />
          <circle cx={midX} cy={Y1 + 3} r="1.6" />
        </g>
      )}
    </g>
  );
}

/* ---------- editor (admin): tipo + cores, com prévia ---------- */
export function MaqueteEditor({ value, onChange, medidas }) {
  const tipo = value?.tipo || "";
  const V = VARIANTES[tipo];
  const variante = V ? varianteDe(tipo, value?.variante) : null;
  const ocultas = Array.isArray(value?.ocultas) ? value.ocultas : [];
  const cores = tipo ? { ...coresPadrao(tipo, variante), ...(value?.cores || {}) } : {};

  const montar = (t, v, cs, oc) => ({
    tipo: t,
    ...(VARIANTES[t] ? { variante: varianteDe(t, v) } : {}),
    cores: cs,
    ocultas: oc,
  });
  // trocar o tipo zera tudo; trocar a variante só volta as cores
  const setTipo = (t) =>
    onChange(t ? montar(t, null, { ...coresPadrao(t, null) }, []) : null);
  const setVariante = (v) => onChange(montar(tipo, v, { ...coresPadrao(tipo, v) }, ocultas));
  const setCor = (k, v) => onChange(montar(tipo, variante, { ...cores, [k]: v }, ocultas));
  const resetCores = () => onChange(montar(tipo, variante, { ...coresPadrao(tipo, variante) }, ocultas));
  const toggle = (k) =>
    onChange(
      montar(
        tipo,
        variante,
        cores,
        ocultas.includes(k) ? ocultas.filter((x) => x !== k) : [...ocultas, k]
      )
    );

  const marcacoes = (MARCACOES[tipo] || []).filter(
    ([k]) => !(["meialua", "escanteio"].includes(k) && variante !== "natural")
  );

  return (
    <div className="lc-mq-edit">
      <div className="lc-mq-types">
        <button
          type="button"
          className={`lc-mq-type ${!tipo ? "is-on" : ""}`}
          onClick={() => setTipo("")}
        >
          Sem maquete
        </button>
        {Object.entries(PISOS).map(([k, p]) => (
          <button
            key={k}
            type="button"
            className={`lc-mq-type ${tipo === k ? "is-on" : ""}`}
            onClick={() => setTipo(k)}
          >
            <b>{p.label}</b>
            <small>{p.hint}</small>
          </button>
        ))}
      </div>

      {V && (
        <div className="lc-mq-sub">
          <span>{V.pergunta}</span>
          {Object.entries(V.opcoes).map(([k, g]) => (
            <button
              key={k}
              type="button"
              className={`lc-mq-subbtn ${variante === k ? "is-on" : ""}`}
              onClick={() => setVariante(k)}
            >
              {g.label}
            </button>
          ))}
        </div>
      )}

      {tipo && (
        <div className="lc-mq-body">
          <Maquete
            tipo={tipo}
            variante={variante}
            cores={cores}
            ocultas={ocultas}
            medidas={medidas}
            cotas
          />
          <div className="lc-mq-colors">
            {(V?.opcoes[variante]?.campos || PISOS[tipo].campos).map(([k, label]) => (
              <label key={k} className="lc-mq-color">
                <span className="lc-mq-swatch" style={{ background: cores[k] || cores.piso }}>
                  <input
                    type="color"
                    value={cores[k] || cores.piso}
                    onChange={(e) => setCor(k, e.target.value)}
                    aria-label={label}
                  />
                </span>
                <span>{label}</span>
              </label>
            ))}
            <button type="button" className="lc-mq-reset" onClick={resetCores}>
              Voltar às cores padrão
            </button>
          </div>
        </div>
      )}

      {tipo && marcacoes.length > 0 && (
        <div className="lc-mq-marks">
          <span>Linhas de marcação (clique pra tirar ou pôr)</span>
          <div>
            {marcacoes.map(([k, label]) => {
              const ligado = !ocultas.includes(k);
              return (
                <button
                  key={k}
                  type="button"
                  className={`lc-mq-mark ${ligado ? "is-on" : ""}`}
                  onClick={() => toggle(k)}
                  aria-pressed={ligado}
                >
                  <i aria-hidden="true">
                    {ligado ? (
                      <svg viewBox="0 0 12 12">
                        <path d="M2.5 6.2l2.3 2.3 4.7-5" fill="none" stroke="currentColor" strokeWidth="1.8" />
                      </svg>
                    ) : null}
                  </i>
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
