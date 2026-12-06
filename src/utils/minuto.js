/* ==========================================================================
   MINUTO DO LANCE
   Formato salvo: 12'  ou  12'34"  (minuto ' e segundos ")
   Acréscimo: 45+2'  ou  45+2'10"
   Lê também os formatos antigos: "12", "12'", "45+2'".
   ========================================================================== */

/** "45+2'10\"" -> { min: 45, extra: 2, sec: 10 }  (null se vazio/inválido) */
export const lerMinuto = (raw) => {
  const s = String(raw ?? "")
    .replace(/\s+/g, "")
    .replace(/[’`´]/g, "'")
    .replace(/[”″]/g, '"');
  if (!s) return null;
  const m = s.match(/^(\d{1,3})(?:\+(\d{1,2}))?'*(?:(\d{1,2})"?)?$/);
  if (!m) return null;
  return {
    min: Number(m[1]),
    extra: m[2] ? Number(m[2]) : 0,
    sec: m[3] !== undefined ? Math.min(59, Number(m[3])) : null,
  };
};

/** Junta as partes no formato salvo. */
export const montarMinuto = ({ min, extra = 0, sec = null } = {}) => {
  if (min === null || min === undefined || min === "" || Number.isNaN(Number(min))) return "";
  const base = `${Number(min)}${Number(extra) ? `+${Number(extra)}` : ""}'`;
  return sec === null || sec === undefined || sec === ""
    ? base
    : `${base}${String(Number(sec)).padStart(2, "0")}"`;
};

/** Texto para mostrar (aceita qualquer formato, nunca duplica o '). */
export const formatarMinuto = (raw) => {
  const p = lerMinuto(raw);
  return p ? montarMinuto(p) : String(raw ?? "").trim();
};

/** Número para ordenar os lances (minuto + acréscimo + segundos). */
export const ordemMinuto = (raw) => {
  const p = lerMinuto(raw);
  if (!p) return parseFloat(String(raw ?? "")) || 0;
  return p.min + p.extra / 100 + (p.sec || 0) / 6000;
};
