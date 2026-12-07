import React from "react";

/* Ícones SVG do admin de partidas (herdam a cor do texto) */
const PATHS = {
  ball: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8.2l3.2 2.3-1.2 3.7h-4l-1.2-3.7z",
  swap: "M7 7h11l-3-3M17 17H6l3 3",
  glove: "M8 21v-6.5L5.5 11a1.6 1.6 0 0 1 2.4-2.1L9 10V5.5a1.4 1.4 0 0 1 2.8 0V10V4.5a1.4 1.4 0 0 1 2.8 0V10V5.5a1.4 1.4 0 0 1 2.8 0V14a7 7 0 0 1-1.4 4.2L15 21z",
  card: "M8 3.5h8a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1z",
  plus: "M12 5v14M5 12h14",
  x: "M6.5 6.5l11 11M17.5 6.5l-11 11",
  check: "M5 12.5l4.5 4.5L19 7.5",
  flag: "M6 21V4M6 4.5h11l-2.5 4 2.5 4H6",
  play: "M8 5.5v13l10.5-6.5z",
  trash: "M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5c.8-3.8 3.8-6 7.5-6s6.7 2.2 7.5 6",
};

export default function AmIcon({ n, className = "" }) {
  return (
    <svg
      className={`am-ico ${className}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[n]} />
    </svg>
  );
}
