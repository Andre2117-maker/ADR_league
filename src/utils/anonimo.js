/* ==========================================================================
   ANÔNIMO POR TEMPORADA
   O jogador guarda em "anonimoPorTemporada" se estava anônimo em cada ano:
     anonimoPorTemporada: { "2026": true, "2027": false }
   Assim, se ele voltar (ou sair) numa temporada nova, as tabelas e os
   rankings das temporadas antigas continuam como eram.
   Temporada sem registro usa o "isAnonymous" de hoje (como era antes).
   ========================================================================== */
import { CURRENT_SEASON, FIRST_SEASON } from "./matchStats";

/** o jogador estava anônimo nessa temporada? (sem temporada = situação de hoje) */
export const anonEm = (p, season) => {
  if (!p) return false;
  const mapa = p.anonimoPorTemporada;
  const k = season === undefined || season === null ? "" : String(season);
  if (k && /^\d{4}$/.test(k) && mapa && Object.prototype.hasOwnProperty.call(mapa, k)) {
    return Boolean(mapa[k]);
  }
  return Boolean(p.isAnonymous);
};

/** campos para salvar quando o anônimo é ligado/desligado na temporada atual.
    Antes de mudar, "congela" as temporadas passadas sem registro com a
    situação antiga, pra elas não mudarem junto. */
export const camposTrocaAnonimo = (p, novo, season = CURRENT_SEASON) => {
  const mapa = { ...(p?.anonimoPorTemporada || {}) };
  const antes = Boolean(p?.isAnonymous);
  for (let y = Number(FIRST_SEASON); y < Number(season); y++) {
    if (!Object.prototype.hasOwnProperty.call(mapa, String(y))) mapa[String(y)] = antes;
  }
  mapa[String(season)] = Boolean(novo);
  return { isAnonymous: Boolean(novo), anonimoPorTemporada: mapa };
};

/** campos para marcar/desmarcar o anônimo de UMA temporada (correção manual) */
export const camposAnonimoNaTemporada = (p, season, valor) => {
  const mapa = { ...(p?.anonimoPorTemporada || {}), [String(season)]: Boolean(valor) };
  const out = { anonimoPorTemporada: mapa };
  if (String(season) === String(CURRENT_SEASON)) out.isAnonymous = Boolean(valor);
  return out;
};
