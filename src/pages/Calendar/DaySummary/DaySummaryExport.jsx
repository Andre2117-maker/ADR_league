import React, {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { renderNodeBlob } from "../../../utils/exportImage";
import ExportResult from "./ExportResult";
import { seasonOfDay } from "../../../utils/matchStats";
import "./daysummary.css";
import "./posterThemes.css";
import { POSTER_BG, POSTER_LOGO, StylePicker, usePosterStyle } from "./posterStyle";

/* ==========================================================================
   "GIRO DO DIA": resumo das partidas de um dia como imagem — 1080 x 1440 (3:4)
   O pôster tem tamanho fixo (540 x 720 na tela, exportado em 2x).

   Como os jogos são distribuídos:
   - Se os placares enchem o pôster, eles se dividem por igual (sem foto).
   - Se sobra espaço (poucos jogos), a foto entra para preencher o vazio:
       bottom : jogos em 2 colunas e a foto embaixo
       side   : jogos numa coluna e a foto ao lado
       topside: 1º e último jogo em cima, o resto numa coluna e a foto ao lado
       auto   : 2 colunas + foto embaixo (só quando sobra espaço)
   - Se não couber, os DOIS ÚLTIMOS jogos viram placares menores
     (depois os 4 últimos, e assim por diante). Os outros mantêm o tamanho.

   Só aparece para admin:
     {isAdmin && <DaySummaryExport matches={matches} players={players} isAdmin={isAdmin} />}
   ========================================================================== */

const dayOf = (m) => {
  const d = m?.date;
  if (!d) return "";
  if (typeof d === "string") {
    const iso = d.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (iso) return iso[0];
    const br = d.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (br)
      return `${br[3]}-${br[2].padStart(2, "0")}-${br[1].padStart(2, "0")}`;
  }
  const dt =
    typeof d?.toDate === "function"
      ? d.toDate()
      : d?.seconds
        ? new Date(d.seconds * 1000)
        : new Date(d);
  if (Number.isNaN(dt.getTime())) return "";
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
};

const fmtDay = (iso) => iso.split("-").reverse().join("/");

const scoreOf = (m) => {
  let a = 0;
  let b = 0;
  (m.events || []).forEach((e) => {
    if (e.type === "GOAL") e.team === "A" ? a++ : b++;
    if (e.type === "OWN_GOAL") e.team === "A" ? b++ : a++;
  });
  return { a, b };
};

const penaltiesOf = (m) => {
  const had = (m.penalties?.A?.length || 0) + (m.penalties?.B?.length || 0) > 0;
  if (!had) return null;
  const count = (arr) =>
    (arr || []).filter((p) => (p?.result || p) === "goal").length;
  return { a: count(m.penalties.A), b: count(m.penalties.B) };
};

/* Quem representa cada time no card: capitão > goleiro > primeiro da lista */
const faceOf = (team, byId) => {
  const ids = [team?.captainId, team?.goalkeeperId, ...(team?.players || [])]
    .filter(Boolean)
    .map(String);
  for (const id of ids) {
    const p = byId[id];
    if (p?.photo) return { src: p.photo };
  }
  return null;
};

const ORDINAIS = [
  "",
  "PRIMEIRO",
  "SEGUNDO",
  "TERCEIRO",
  "QUARTO",
  "QUINTO",
  "SEXTO",
  "SÉTIMO",
  "OITAVO",
  "NONO",
  "DÉCIMO",
];

const LAYOUTS = [
  { id: "auto", label: "Automático" },
  { id: "bottom", label: "Foto embaixo" },
  { id: "side", label: "Foto ao lado" },
  { id: "topside", label: "2 em cima + foto" },
];

/* Medidas do pôster (px na tela; a imagem sai em 2x) */
const CARD_H = 64; // placar normal
const MINI_H = 42; // placar reduzido (os últimos, quando não cabe)
const GAP = 20; // linha entre fileiras (2px + 9px de cada lado)
const GAP_COL = 16; // linha entre placares na coluna ao lado da foto
const PHOTO_MIN = 120; // só põe foto se sobrar pelo menos isso

const SCORERS_H = 18; // faixa com quem fez os gols, embaixo do placar

const stackH = (rowsFull, rowsMini, gap = GAP, cardH = CARD_H) =>
  rowsFull * cardH +
  rowsMini * MINI_H +
  Math.max(0, rowsFull + rowsMini - 1) * gap;

const colH = (n, cardH = CARD_H) => n * cardH + Math.max(0, n - 1) * GAP_COL;

/* Grade de 2 colunas: quantos jogos ficam no tamanho normal.
   Ordem de tentativa: tudo normal → linhas mais justas → 2 últimos menores
   → (justas) → 4 últimos menores → ... */
const GAP_TIGHT = 10;
const planGrid = (n, avail, cardH = CARD_H) => {
  for (let mini = 0; mini < n + 2; mini += 2) {
    const m = Math.min(mini, n);
    const normal = n - m;
    for (const gap of [GAP, GAP_TIGHT]) {
      if (stackH(Math.ceil(normal / 2), Math.ceil(m / 2), gap, cardH) <= avail)
        return { normal, tight: gap === GAP_TIGHT };
    }
  }
  return { normal: 0, tight: true };
};

const pairs = (arr) => {
  const out = [];
  for (let i = 0; i < arr.length; i += 2) out.push(arr.slice(i, i + 2));
  return out;
};

export default function DaySummaryExport({
  matches = [],
  players = [],
  date,
  isAdmin = false,
  buttonLabel = "Exportar giro do dia",
}) {
  const [open, setOpen] = useState(false);
  const [style, setStyle] = usePosterStyle(open);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const posterRef = useRef(null);
  const fileRef = useRef(null);

  const byId = useMemo(
    () => Object.fromEntries(players.map((p) => [String(p.id), p])),
    [players],
  );
  const nameOf = (id, ext) => {
    if (!id || id === "EXTERNO") return ext || "Convidado";
    const p = byId[String(id)];
    return p
      ? p.nickname || String(p.name || "").split(" ")[0]
      : ext || "Jogador";
  };

  /* ---------- Dia ---------- */
  const days = useMemo(
    () => [...new Set(matches.map(dayOf).filter(Boolean))].sort().reverse(),
    [matches],
  );
  const [day, setDay] = useState("");
  useEffect(() => {
    if (open) setDay(date && days.includes(date) ? date : days[0] || "");
  }, [open, date, days]);

  const dayMatches = useMemo(
    () =>
      matches
        .filter((m) => dayOf(m) === day)
        .sort(
          (a, b) =>
            (Number(a.order) || 0) - (Number(b.order) || 0) ||
            (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0),
        ),
    [matches, day],
  );

  const seasonDayNumber = useMemo(() => {
    if (!day) return 0;
    const season = seasonOfDay(day);
    const sameYear = days.filter((d) => seasonOfDay(d) === season).sort();
    return sameYear.indexOf(day) + 1;
  }, [days, day]);

  /* ---------- Opções ---------- */
  const [titleMode, setTitleMode] = useState("month");
  const [customTitle, setCustomTitle] = useState("");
  const [layoutChoice, setLayoutChoice] = useState("auto");
  const [showScorers, setShowScorers] = useState(true);
  const [photo, setPhoto] = useState(null); // foto escolhida (fica só no aparelho)
  const [photoPos, setPhotoPos] = useState(50); // posição vertical da foto (0-100)

  const autoTitle =
    titleMode === "season"
      ? `GIRO DO ${ORDINAIS[seasonDayNumber] || `${seasonDayNumber}º`} DIA`
      : `GIRO DO DIA ${day ? Number(day.slice(8, 10)) : ""}`;
  const title = titleMode === "custom" ? customTitle || autoTitle : autoTitle;

  /* A foto vira uma imagem "embutida" (data URL), reduzida para no máximo
     1600 px. Link temporário (blob:) some na hora de gerar o PNG. */
  const pickPhoto = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = 1600;
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * k);
        canvas.height = Math.round(img.height * k);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        setPhoto(canvas.toDataURL("image/jpeg", 0.9));
        setPhotoPos(50);
      };
      img.onerror = () => setMsg("Não consegui abrir essa foto.");
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  // Espaço livre para os jogos (depende do tamanho do título)
  const areaRef = useRef(null);
  const [avail, setAvail] = useState(500);
  useLayoutEffect(() => {
    const el = areaRef.current;
    if (!open || !el) return;
    const h = el.clientHeight;
    if (h && Math.abs(h - avail) > 1) setAvail(h);
  });

  // 1º passo: só gera a imagem (o compartilhar vem num toque novo)
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!open) setResult(null);
  }, [open]);
  const handleExport = async () => {
    setBusy(true);
    setMsg("");
    try {
      const blob = await renderNodeBlob(posterRef.current, {
        background: POSTER_BG[style],
        scale: 2,
      });
      setResult(blob);
    } catch (err) {
      console.error("Erro ao gerar a giro do dia:", err);
      setMsg("Não foi possível gerar a imagem.");
    } finally {
      setBusy(false);
    }
  };


  /* ---------- Card de uma partida ---------- */
  const scorersOf = (m, side) => {
    const list = [];
    (m.events || []).forEach((e) => {
      if (e.type === "GOAL" && e.team === side)
        list.push(nameOf(e.playerId, e.externalName));
      if (e.type === "OWN_GOAL" && e.team !== side)
        list.push(`${nameOf(e.playerId, e.externalName)} (GC)`);
    });
    // "Biel, Biel, André" -> "Biel (2), André"
    const count = {};
    list.forEach((n) => (count[n] = (count[n] || 0) + 1));
    return Object.entries(count)
      .map(([n, c]) => (c > 1 ? `${n} (${c})` : n))
      .join(", ");
  };

  const MatchCard = ({ m, n, mini = false }) => {
    const s = scoreOf(m);
    const pen = penaltiesOf(m);
    const left = faceOf(m.teamA, byId);
    const isExternalB = m.teamB?.logo && !(m.teamB?.players || []).length;
    const right = isExternalB
      ? { src: m.teamB.logo, logo: true }
      : faceOf(m.teamB, byId);
    const comNomes = showScorers && !mini;
    const scA = comNomes ? scorersOf(m, "A") : "";
    const scB = comNomes ? scorersOf(m, "B") : "";

    return (
      <div className={`gd-match ${comNomes ? "has-scorers" : ""}`}>
      <div className={`gd-card ${mini ? "is-mini" : ""}`}>
        <div className="gd-face">
          {left ? (
            <img src={left.src} alt="" />
          ) : (
            <span className="gd-noface" />
          )}
        </div>
        <div className="gd-center">
          <span className="gd-label">{n}º JOGO</span>
          <div className="gd-score">
            <span className="gd-side">
              <b>{s.a}</b>
            </span>
            <i />
            <span className="gd-side">
              <b>{s.b}</b>
            </span>
          </div>
          {pen && (
            <span className="gd-pen">
              {pen.a} x {pen.b}
            </span>
          )}
        </div>
        <div className="gd-face">
          {right ? (
            <img
              src={right.src}
              alt=""
              className={right.logo ? "is-logo" : ""}
            />
          ) : (
            <span className="gd-noface" />
          )}
        </div>
      </div>
      {comNomes && (
        <div className="gd-scorers">
          <span>{scA}</span>
          <span>{scB}</span>
        </div>
      )}
      </div>
    );
  };

  /* Foto do dia (ou o cartão dourado do ADR quando não tem foto) */
  const PhotoBox = () => (
    <div className={`gd-photo ${photo ? "" : "is-empty"}`}>
      {photo ? (
        <div
          className="gd-photo-img"
          role="img"
          aria-label="Foto do dia"
          style={{
            backgroundImage: `url("${photo}")`,
            backgroundPosition: `50% ${photoPos}%`,
          }}
        />
      ) : (
        <img className="gd-photo-logo" src={POSTER_LOGO[style]} alt="" />
      )}
    </div>
  );

  const list = dayMatches.map((m, i) => ({ m, n: i + 1 }));
  const total = list.length;
  // Dia com muitos jogos (13+): título numa linha só, para sobrar espaço aos placares
  const titleSize =
    total > 12 ? 46 : title.length > 22 ? 62 : title.length > 16 ? 74 : 86;

  /* ---------- Escolhe a distribuição ---------- */
  const cardH = showScorers ? CARD_H + SCORERS_H : CARD_H;
  const fitsSide = total >= 1 && colH(total, cardH) <= avail;
  const fitsTopside =
    total >= 3 && cardH + GAP + colH(total - 2, cardH) <= avail;

  let mode = "grid";
  if (layoutChoice === "side" && fitsSide) mode = "side";
  if (layoutChoice === "topside" && fitsTopside) mode = "topside";
  const fellBack =
    layoutChoice !== "auto" && layoutChoice !== "bottom" && mode === "grid";

  const grid = planGrid(total, avail, cardH);
  const normalItems = list.slice(0, grid.normal);
  const miniItems = list.slice(grid.normal);
  const gridRows = [
    ...pairs(normalItems).map((r) => ({ items: r, mini: false })),
    ...pairs(miniItems).map((r) => ({ items: r, mini: true })),
  ];
  const usedH = stackH(
    Math.ceil(normalItems.length / 2),
    Math.ceil(miniItems.length / 2),
    grid.tight ? GAP_TIGHT : GAP,
    cardH,
  );
  // Foto só entra se sobrar espaço de verdade
  const gridPhoto =
    miniItems.length === 0 && !grid.tight && avail - usedH - GAP >= PHOTO_MIN;

  const Row = ({ items, mini }) => (
    <div className={`gd-row ${items.length === 1 ? "single" : ""}`}>
      {items.map(({ m, n }) => (
        <MatchCard key={m.id || n} m={m} n={n} mini={mini} />
      ))}
    </div>
  );

  let body;
  if (mode === "side" || mode === "topside") {
    const top = mode === "topside" ? [list[0], list[total - 1]] : [];
    const column = top.length ? list.slice(1, -1) : list;
    body = (
      <div className={`gd-body layout-${mode}`}>
        {top.length > 0 && (
          <div className="gd-slot is-fixed">
            <Row items={top} />
          </div>
        )}
        <div className="gd-split">
          <div className="gd-column">
            {column.map(({ m, n }) => (
              <div className="gd-slot" key={m.id || n}>
                <MatchCard m={m} n={n} />
              </div>
            ))}
          </div>
          <PhotoBox />
        </div>
      </div>
    );
  } else {
    body = (
      <div
        className={`gd-body layout-grid ${gridPhoto ? "with-photo" : "is-even"} ${grid.tight ? "is-tight" : ""}`}
      >
        {gridRows.map((r, i) => (
          <div className={`gd-slot ${r.mini ? "is-mini" : ""}`} key={i}>
            <Row items={r.items} mini={r.mini} />
          </div>
        ))}
        {gridPhoto && <PhotoBox />}
      </div>
    );
  }

  const modal = open
    ? createPortal(
        <div className="gd-overlay" onClick={() => setOpen(false)}>
          <div
            className="gd-modal"
            role="dialog"
            aria-label="Giro do dia"
            onClick={(e) => e.stopPropagation()}
          >
            <header className="gd-modal-head">
              <span>Giro do dia</span>
              <button
                type="button"
                className="gd-x"
                onClick={() => setOpen(false)}
                aria-label="Fechar"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </header>

            <div className="gd-controls">
              <StylePicker value={style} onChange={setStyle} />
              <label>
                <span>Dia</span>
                <select value={day} onChange={(e) => setDay(e.target.value)}>
                  {days.map((d) => (
                    <option key={d} value={d}>
                      {fmtDay(d)} ·{" "}
                      {matches.filter((m) => dayOf(m) === d).length} jogos
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>Título</span>
                <select
                  value={titleMode}
                  onChange={(e) => setTitleMode(e.target.value)}
                >
                  <option value="month">
                    Giro do dia {day ? Number(day.slice(8, 10)) : ""}
                  </option>
                  <option value="season">Giro do {seasonDayNumber}º dia</option>
                  <option value="custom">Escrever o meu</option>
                </select>
              </label>
              {titleMode === "custom" && (
                <input
                  type="text"
                  className="gd-title-input"
                  placeholder="Ex: GIRO DA FINAL"
                  value={customTitle}
                  maxLength={30}
                  onChange={(e) => setCustomTitle(e.target.value.toUpperCase())}
                />
              )}

              {/* Layout */}
              <div className="gd-layouts" role="radiogroup" aria-label="Layout">
                {LAYOUTS.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    role="radio"
                    aria-checked={layoutChoice === l.id}
                    className={layoutChoice === l.id ? "on" : ""}
                    onClick={() => setLayoutChoice(l.id)}
                  >
                    <span
                      className={`gd-lay-ico ico-${l.id === "auto" ? "bottom" : l.id}`}
                      aria-hidden="true"
                    >
                      <i />
                      <i />
                      <i />
                    </span>
                    {l.label}
                  </button>
                ))}
              </div>

              {total > 0 &&
                (fellBack ||
                  miniItems.length > 0 ||
                  (mode === "grid" && !gridPhoto)) && (
                  <p className="gd-note">
                    {miniItems.length > 0
                      ? `Não coube tudo: os ${miniItems.length} últimos jogos ficaram menores.`
                      : fellBack
                        ? "Esse layout não coube com tantos jogos; usei a grade."
                        : mode === "grid"
                          ? "Os jogos preenchem o pôster, então a foto não entra."
                          : ""}
                  </p>
                )}

              {/* Foto */}
              <div className="gd-photo-tools">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={pickPhoto}
                />
                <button type="button" onClick={() => fileRef.current?.click()}>
                  {photo ? "Trocar foto" : "Escolher foto"}
                </button>
                {photo && (
                  <>
                    <label className="gd-range">
                      <span>Posição</span>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        value={photoPos}
                        onChange={(e) => setPhotoPos(Number(e.target.value))}
                      />
                    </label>
                    <button
                      type="button"
                      className="ghost"
                      onClick={() => setPhoto(null)}
                    >
                      Tirar foto
                    </button>
                  </>
                )}
                <label className="gd-check">
                  <input
                    type="checkbox"
                    checked={showScorers}
                    onChange={(e) => setShowScorers(e.target.checked)}
                  />
                  <span>Mostrar quem fez os gols</span>
                </label>
              </div>
            </div>

            {/* PRÉVIA (é exatamente o que vira imagem) */}
            <div className="gd-preview">
              <div className="gd-scaler">
                <div className={`gd-poster ps-${style}`} ref={posterRef}>
                  <span className="gd-rule" />
                  <h1
                    className="gd-title"
                    style={{
                      fontSize: `calc(${titleSize}px * var(--ps-title-k, 1))`,
                    }}
                  >
                    {title}
                  </h1>
                  <span className="gd-rule" />
                  <div className="gd-brand">
                    <span>
                      <i className="gd-diamond" /> ADR LEAGUE
                    </span>
                    <span className="gd-date">{day ? fmtDay(day) : ""}</span>
                    <span>
                      ADR LEAGUE <i className="gd-diamond" />
                    </span>
                  </div>
                  <span className="gd-rule" />

                  <div className="gd-area" ref={areaRef}>
                    {dayMatches.length ? (
                      body
                    ) : (
                      <p className="gd-empty">Nenhuma partida neste dia.</p>
                    )}
                  </div>

                  <span className="gd-rule gd-rule-end" />
                </div>
              </div>
            </div>

            <button
              type="button"
              className="gd-download"
              onClick={handleExport}
              disabled={busy || !dayMatches.length}
            >
              {busy ? "GERANDO A IMAGEM..." : "GERAR IMAGEM"}
            </button>
            {msg && <p className="gd-msg">{msg}</p>}
            {result && (
              <ExportResult
                blob={result}
                filename={`giro-${day}-${style}.png`}
                title={title}
                onClose={() => setResult(null)}
              />
            )}
          </div>
        </div>,
        document.body,
      )
    : null;

  // Só admin exporta
  if (!isAdmin) return null;

  return (
    <>
      <button
        type="button"
        className="gd-open"
        onClick={() => setOpen(true)}
        disabled={!days.length}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 3v12m0 0l-4.5-4.5M12 15l4.5-4.5M4 17v3h16v-3" />
        </svg>
        {buttonLabel}
      </button>
      {modal}
    </>
  );
}
