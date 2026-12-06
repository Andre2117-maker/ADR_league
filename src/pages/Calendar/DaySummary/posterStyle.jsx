import React, { useEffect, useState } from "react";
import logoAdr from "../../../assets/logo.png";
import logoIdr from "../../../assets/IDR.png";

/* ==========================================================================
   ESTILO DOS PÔSTERES (Giro do dia, Seleção do dia e Líderes)
   Cada pôster ganha a classe "ps-<estilo>" e o visual de cada tema fica
   no posterThemes.css. Ao abrir a janela, o estilo começa igual ao tema
   do site; o admin pode trocar antes de gerar a imagem.
   ========================================================================== */

export const POSTER_STYLES = [
  { id: "adr", label: "ADR", hint: "Preto e dourado" },
  { id: "idr", label: "IDR", hint: "Jornal" },
  { id: "classic", label: "Classic", hint: "Figurinha" },
  { id: "aero", label: "Aero", hint: "Vidro azul" },
  { id: "original", label: "Original", hint: "Papel e areia" },
];

/* escudo de cada estilo (os mesmos da barra do site) */
export const POSTER_LOGO = {
  adr: logoAdr,
  idr: logoIdr,
  classic: "/logo-classic.png",
  aero: "/logo-aero.png",
  original: "/logo.png",
};

/* cor de fundo de cada estilo (o PNG sai com ela por trás) */
export const POSTER_BG = {
  adr: "#050505",
  idr: "#ffffff",
  classic: "#1d1222",
  aero: "#074a80",
  original: "#ffffff",
};

/* qual tema o site está usando agora */
export const temaDoSite = () => {
  const tem = (c) =>
    document.body.classList.contains(c) ||
    document.documentElement.classList.contains(c) ||
    Boolean(document.getElementById("root")?.querySelector(`:scope > .${c}`));
  if (tem("theme-aero")) return "aero";
  if (tem("theme-classic")) return "classic";
  if (tem("theme-idr")) return "idr";
  // o IDR às vezes fica num wrapper mais para dentro da página
  if (document.querySelector(".theme-idr .main-wrapper, .theme-idr main"))
    return "idr";
  return "adr";
};

/* estado do estilo: volta para o tema do site toda vez que a janela abre */
export const usePosterStyle = (open) => {
  const [style, setStyle] = useState("adr");
  useEffect(() => {
    if (open) setStyle(temaDoSite());
  }, [open]);
  return [style, setStyle];
};

/* fileira de botões para escolher o estilo */
export function StylePicker({ value, onChange }) {
  return (
    <div className="gd-styles" role="radiogroup" aria-label="Estilo">
      <span className="gd-styles-label">Estilo</span>
      <div className="gd-styles-row">
        {POSTER_STYLES.map((s) => (
          <button
            key={s.id}
            type="button"
            role="radio"
            aria-checked={value === s.id}
            className={`gd-style-btn sw-${s.id} ${value === s.id ? "on" : ""}`}
            onClick={() => onChange(s.id)}
            title={s.hint}
          >
            <i className="gd-style-swatch" aria-hidden="true" />
            {s.label}
          </button>
        ))}
      </div>
    </div>
  );
}
