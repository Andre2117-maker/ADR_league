/* ==========================================================================
   FOTO ANÔNIMA POR GÊNERO
   Jogador sem foto recebe a silhueta do gênero dele.
   Pra trocar as imagens, é só mudar os caminhos abaixo (pasta public).
   ========================================================================== */
export const FOTO_ANONIMA = {
  Male: "/players/Anonimo/AnonimoM.png",
  Female: "/players/Anonimo/AnonimoF.png",
  Other: "/players/Anonimo/AnonimoM.png",
};

/* os 3 campos de foto do jogador (ADR e as duas do IDR) */
export const CAMPOS_FOTO = ["photo", "photoIDR1", "photoIDR2"];

export const fotoAnonimaDe = (gender) =>
  FOTO_ANONIMA[gender] || FOTO_ANONIMA.Male;

/* a foto é uma das anônimas (ou está vazia)? */
export const ehFotoAnonima = (url) =>
  !url || Object.values(FOTO_ANONIMA).includes(url) || /anonimo/i.test(url);

/* campos que precisam ser preenchidos/trocados num jogador.
   Só mexe em foto vazia ou que já é anônima: foto de verdade nunca é tocada. */
export const camposAnonimosPara = (player, gender = player.gender) => {
  const alvo = fotoAnonimaDe(gender || "Male");
  const mudar = {};
  CAMPOS_FOTO.forEach((campo) => {
    const atual = player[campo];
    if (ehFotoAnonima(atual) && atual !== alvo) mudar[campo] = alvo;
  });
  return mudar;
};
