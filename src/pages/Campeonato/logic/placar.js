/* ==========================================================================
   PLACAR
   Aceita gols ("3"), W.O. ("W" contra "L") e pênaltis entre parênteses
   ("1(4)" contra "1(3)"). Usado nos grupos e no mata-mata.
   ========================================================================== */

const limpar = (v) => String(v ?? "").trim().toUpperCase();

/** Gols do placar ("2(4)" -> 2). null se não for número. */
export const golsDe = (v) => {
  const m = limpar(v).match(/^(\d+)/);
  return m ? Number(m[1]) : null;
};

/** Pênaltis do placar ("2(4)" -> 4). null se não tiver. */
export const penaltisDe = (v) => {
  const m = limpar(v).match(/\((\d+)\)/);
  return m ? Number(m[1]) : null;
};

export const isWO = (a, b) => {
  const A = limpar(a);
  const B = limpar(b);
  return A === "W" || A === "L" || B === "W" || B === "L";
};

/**
 * Resultado de um placar.
 * lado: "A" | "B" | "EMPATE" | null (incompleto)
 */
export const resultado = (placarA, placarB) => {
  const A = limpar(placarA);
  const B = limpar(placarB);
  if (!A && !B) return { lado: null, wo: false };

  if (A === "W" || B === "L") return { lado: "A", wo: true };
  if (B === "W" || A === "L") return { lado: "B", wo: true };

  const gA = golsDe(A);
  const gB = golsDe(B);
  if (gA === null || gB === null) return { lado: null, wo: false };
  if (gA > gB) return { lado: "A", wo: false };
  if (gB > gA) return { lado: "B", wo: false };

  const pA = penaltisDe(A);
  const pB = penaltisDe(B);
  if (pA !== null && pB !== null && pA !== pB)
    return { lado: pA > pB ? "A" : "B", wo: false, penaltis: true };

  return { lado: "EMPATE", wo: false };
};

/** Placar válido para salvar? */
export const placarValido = (a, b) => {
  const A = limpar(a);
  const B = limpar(b);
  if (!A || !B) return false;
  if (A === "W") return B === "L";
  if (B === "W") return A === "L";
  if (A === "L" || B === "L") return false;
  return /^\d+(\(\d+\))?$/.test(A) && /^\d+(\(\d+\))?$/.test(B);
};

export const normalizarPlacar = limpar;
