import React from "react";

/* Ícones SVG do admin de partidas (herdam a cor do texto) */
const PATHS = {
  ball: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8l3.6 2.6-1.4 4.2H9.8l-1.4-4.2zM12 8V3.2M15.6 10.6l4.3-1.4M14.2 14.8l2.7 3.7M9.8 14.8l-2.7 3.7M8.4 10.6L4.1 9.2",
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
  up: "M12 19V5M6 11l6-6 6 6",
  down: "M12 5v14M6 13l6 6 6-6",
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4",
  upload: "M12 15V4M7 9l5-5 5 5M5 15v4h14v-4",
  save: "M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6",
  list: "M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01",
  trophy: "M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7M10 17h4",
  bolt: "M13 3L5 13.5h6L10 21l8-10.5h-6z",
  assist: "M4 18c4-8 9-11 16-12M15 4l5 2-2 5",
  gear: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1",
  shirt: "M8.5 3.5L3.5 6.5l2 4 2-1V20h9V9.5l2 1 2-4-5-3a3.5 3.5 0 0 1-7 0z",
  clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2",
  pause: "M8.5 5v14M15.5 5v14",
  grip: "M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01",
  warn: "M12 4l9 16H3zM12 10v4M12 17h.01",
  cone: "M9.5 4h5l4 15h-13zM7.6 11h8.8M6.7 15h10.6M3 20h18",
  users: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c.6-3.4 3.2-5.5 6.5-5.5s5.9 2.1 6.5 5.5M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14.8c2 .7 3.2 2.6 3.5 5.2",
  star: "M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.8l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z",
  pin: "M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11zM12 7.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z",
  lock: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
  chevL: "M15 5l-7 7 7 7",
  chevR: "M9 5l7 7-7 7",
  heal: "M9 4h6v5h5v6h-5v5H9v-5H4V9h5z",
  brain: "M12 5v14M8 5.5a3 3 0 0 0-3 3 3 3 0 0 0-1 5 3 3 0 0 0 3 4.5h5M16 5.5a3 3 0 0 1 3 3 3 3 0 0 1 1 5 3 3 0 0 1-3 4.5h-5",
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
