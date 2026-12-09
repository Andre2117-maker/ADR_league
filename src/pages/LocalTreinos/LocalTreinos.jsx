import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import {
  collection,
  getDocs,
  doc,
  setDoc,
  addDoc,
  deleteDoc,
} from "firebase/firestore";
import { db } from "../../firebase";
import {
  Maquete,
  MaqueteEditor,
  maqueteDe,
  pisoInfo,
  medidasDe,
  medidasTexto,
} from "./Maquete";
import "./LocalTreinos.css";

/* ==========================================================================
   LOCALIDADES — as arenas onde o ADR joga
   Cada arena é um documento em `locais`:
     { name, dono, endereco, descricao, cor, fotos: [url, ...] }
   (campos antigos nome / imagemBanner / apresentacaoImg / imagem continuam
    valendo: entram como nome e fotos)
   As partidas ligam pela arena pelo campo `venue` (ou `location`) da partida.

   FOTOS: cada foto é um documento em `locais/{id}/fotos`:
     { src, order }   (src = link ou a própria imagem enviada, comprimida)
   Assim as fotos tiradas no celular podem ser enviadas direto, sem
   Firebase Storage. Arenas antigas sem essa lista usam `fotos`/banner.

   DONO: `donoId` (jogador do elenco) e/ou `dono` (nome escrito).
   ========================================================================== */

const PALETTE = [
  "#d4af37",
  "#3b82f6",
  "#22c55e",
  "#ef4444",
  "#a855f7",
  "#f97316",
  "#14b8a6",
  "#ec4899",
];

const MONTHS = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];
const WEEK = ["D", "S", "T", "Q", "Q", "S", "S"];

const norm = (s) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

const pad2 = (n) => String(n).padStart(2, "0");
const dayISO = (m) => {
  const d = m?.date;
  if (!d) return "";
  if (typeof d === "string") {
    const iso = d.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (iso) return iso[0];
    const br = d.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (br) return `${br[3]}-${pad2(br[2])}-${pad2(br[1])}`;
  }
  const dt =
    typeof d?.toDate === "function"
      ? d.toDate()
      : d?.seconds
        ? new Date(d.seconds * 1000)
        : new Date(d);
  return Number.isNaN(dt.getTime())
    ? ""
    : `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
};
const fmtDay = (iso) => (iso ? iso.split("-").reverse().join("/") : "—");

const scoreOf = (m) => {
  let a = 0;
  let b = 0;
  (m.events || []).forEach((e) => {
    if ((e.type === "GOAL" && e.team === "A") || (e.type === "OWN_GOAL" && e.team === "B")) a++;
    if ((e.type === "GOAL" && e.team === "B") || (e.type === "OWN_GOAL" && e.team === "A")) b++;
  });
  return [a, b];
};

const nameOf = (l) => l?.name || l?.nome || "Arena";
const photosOf = (l) => {
  const list = [
    ...(Array.isArray(l?.fotos) ? l.fotos : []),
    l?.imagemBanner,
    l?.apresentacaoImg,
    l?.imagem,
  ]
    .map((u) => String(u || "").trim())
    .filter(Boolean);
  return [...new Set(list)];
};

/* ---------- fotos enviadas: reduz e comprime antes de salvar ----------
   O Firestore aceita até ~1 MB por documento: a foto sai em JPEG com o
   lado maior até 1600px e a qualidade vai baixando até caber. */
const MAX_CHARS = 900000;
const compressImage = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Não deu para ler a foto."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Arquivo não é uma imagem."));
      img.onload = () => {
        let side = 1600;
        for (let tries = 0; tries < 8; tries += 1) {
          const k = Math.min(1, side / Math.max(img.width, img.height));
          const c = document.createElement("canvas");
          c.width = Math.round(img.width * k);
          c.height = Math.round(img.height * k);
          c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
          for (let q = 0.82; q >= 0.5; q -= 0.08) {
            const url = c.toDataURL("image/jpeg", q);
            if (url.length <= MAX_CHARS) return resolve(url);
          }
          side = Math.round(side * 0.8);
        }
        reject(new Error("Foto grande demais."));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });

const fotosCol = (id) => collection(db, "locais", id, "fotos");

const loadPhotoDocs = async (id) => {
  const snap = await getDocs(fotosCol(id));
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter((p) => p.src)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
};

/* ---------- ícones ---------- */
const Ico = ({ d, className = "" }) => (
  <svg className={`lc-ico ${className}`} viewBox="0 0 24 24" aria-hidden="true">
    <path d={d} />
  </svg>
);
const I = {
  left: "M15 5l-7 7 7 7",
  right: "M9 5l7 7-7 7",
  pin: "M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21zM12 12.2a2.6 2.6 0 1 0 0-5.2 2.6 2.6 0 0 0 0 5.2z",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0",
  ball: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7.5l3.5 2.5-1.3 4h-4.4l-1.3-4z",
  edit: "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4",
  calStart: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M8 14h3",
  calEnd: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M13 16h3",
  expand: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
  close: "M6 6l12 12M18 6L6 18",
  camera: "M4 8h3l2-3h6l2 3h3v11H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  plus: "M12 5v14M5 12h14",
  trash: "M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13",
  up: "M12 19V5M6 11l6-6 6 6",
  down: "M12 5v14M6 13l6 6 6-6",
};

/* ==========================================================================
   MINI CALENDÁRIO: um ponto por arena em cada dia que teve jogo
   ========================================================================== */
function MiniCalendar({ byDay, colorOf, selected, onPickArena }) {
  const today = new Date();
  const [ym, setYm] = useState({ y: today.getFullYear(), m: today.getMonth() });
  const todayIso = `${today.getFullYear()}-${pad2(today.getMonth() + 1)}-${pad2(today.getDate())}`;

  const cells = useMemo(() => {
    const first = new Date(ym.y, ym.m, 1);
    const start = new Date(ym.y, ym.m, 1 - first.getDay());
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      return {
        iso: `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`,
        day: d.getDate(),
        out: d.getMonth() !== ym.m,
      };
    });
  }, [ym]);

  const move = (n) =>
    setYm(({ y, m }) => {
      const d = new Date(y, m + n, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });

  const monthGames = cells
    .filter((c) => !c.out)
    .reduce((a, c) => a + (byDay[c.iso]?.length || 0), 0);

  return (
    <div className="lc-cal">
      <div className="lc-cal-head">
        <span className="lc-cal-month">
          {MONTHS[ym.m]} de {ym.y}
        </span>
        <div className="lc-cal-nav">
          <button type="button" onClick={() => move(-1)} aria-label="Mês anterior">
            <Ico d={I.up} />
          </button>
          <button type="button" onClick={() => move(1)} aria-label="Próximo mês">
            <Ico d={I.down} />
          </button>
        </div>
      </div>

      <div className="lc-cal-grid">
        {WEEK.map((w, i) => (
          <span key={i} className="lc-cal-wd">
            {w}
          </span>
        ))}
        {cells.map((c) => {
          const games = byDay[c.iso] || [];
          const arenas = [...new Set(games.map((g) => g.key))];
          const isSel = selected && arenas.includes(selected);
          return (
            <span
              key={c.iso}
              className={`lc-cal-day ${c.out ? "is-out" : ""} ${c.iso === todayIso ? "is-today" : ""} ${games.length ? "has-games" : ""} ${isSel ? "is-sel" : ""}`}
              title={
                games.length
                  ? games.map((g) => `${g.label}${g.type ? ` · ${g.type}` : ""}`).join("\n")
                  : undefined
              }
              onClick={() => arenas[0] && onPickArena(arenas[0])}
            >
              <b>{c.day}</b>
              {arenas.length > 0 && (
                <i className="lc-cal-dots">
                  {arenas.slice(0, 4).map((k) => (
                    <em key={k} style={{ background: colorOf(k) }} />
                  ))}
                </i>
              )}
            </span>
          );
        })}
      </div>

      <p className="lc-cal-foot">
        {monthGames
          ? `${monthGames} ${monthGames === 1 ? "partida" : "partidas"} neste mês`
          : "Nenhuma partida neste mês"}
      </p>
    </div>
  );
}

/* ==========================================================================
   GALERIA: foto grande + miniaturas (sem fotos = nada)
   ========================================================================== */
function Gallery({ photos }) {
  const [i, setI] = useState(0);
  const [full, setFull] = useState(false);
  const sig = photos.join("|");
  useEffect(() => setI(0), [sig]);

  const n = photos.length;
  const go = (d) => setI((x) => (x + d + n) % n);

  // tela cheia: setas do teclado, Esc fecha, trava a rolagem da página
  useEffect(() => {
    if (!full) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") setFull(false);
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [full, n]); // eslint-disable-line react-hooks/exhaustive-deps

  // arrastar o dedo para os lados troca a foto (celular)
  const touch = useRef(null);
  const swipe = {
    onTouchStart: (e) => (touch.current = e.touches[0].clientX),
    onTouchEnd: (e) => {
      if (touch.current == null || n < 2) return;
      const dx = e.changedTouches[0].clientX - touch.current;
      if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
      touch.current = null;
    },
  };

  if (!n) return null;
  const cur = photos[Math.min(i, n - 1)];

  const arrows = n > 1 && (
    <>
      <button type="button" className="lc-gallery-arrow is-left" onClick={(e) => { e.stopPropagation(); go(-1); }} aria-label="Foto anterior">
        <Ico d={I.left} />
      </button>
      <button type="button" className="lc-gallery-arrow is-right" onClick={(e) => { e.stopPropagation(); go(1); }} aria-label="Próxima foto">
        <Ico d={I.right} />
      </button>
    </>
  );

  return (
    <div className="lc-gallery">
      {/* foto inteira (sem corte) com a própria foto borrada atrás */}
      <div className="lc-gallery-main" {...swipe} onClick={() => setFull(true)}>
        <div className="lc-gallery-blur" style={{ backgroundImage: `url("${cur}")` }} aria-hidden="true" />
        <img src={cur} alt="" />
        {arrows}
        <button
          type="button"
          className="lc-gallery-expand"
          onClick={(e) => {
            e.stopPropagation();
            setFull(true);
          }}
          aria-label="Ver em tela cheia"
          title="Ver em tela cheia"
        >
          <Ico d={I.expand} />
        </button>
        {n > 1 && (
          <span className="lc-gallery-count">
            {i + 1} / {n}
          </span>
        )}
      </div>

      {n > 1 && (
        <div className="lc-gallery-thumbs">
          {photos.map((p, k) => (
            <button
              key={p.slice(-40) + k}
              type="button"
              className={`lc-thumb ${k === i ? "is-on" : ""}`}
              onClick={() => setI(k)}
              aria-label={`Foto ${k + 1}`}
            >
              <img src={p} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      )}

      {full &&
        createPortal(
          <div className="lc-lightbox" role="dialog" aria-label="Fotos da arena" onClick={() => setFull(false)} {...swipe}>
            <img src={cur} alt="" onClick={(e) => e.stopPropagation()} />
            {arrows}
            <button type="button" className="lc-lightbox-close" onClick={() => setFull(false)} aria-label="Fechar">
              <Ico d={I.close} />
            </button>
            {n > 1 && (
              <span className="lc-gallery-count">
                {i + 1} / {n}
              </span>
            )}
          </div>,
          document.body,
        )}
    </div>
  );
}

/* ==========================================================================
   EDIÇÃO (admin)
   ========================================================================== */
function ArenaEditor({ arena, photos, players = [], onCancel, onSave, busy }) {
  const [f, setF] = useState(() => ({
    name: nameOf(arena) === "Arena" && !arena.id ? "" : nameOf(arena),
    dono: arena.dono || "",
    donoId: arena.donoId || "",
    endereco: arena.endereco || "",
    descricao: arena.descricao || "",
    cor: arena.cor || PALETTE[0],
    maquete: maqueteDe(arena),
    medidas: { comp: arena.medidas?.comp ?? "", larg: arena.medidas?.larg ?? "" },
  }));
  // lista única de fotos: { id? (já salva), src }
  const [pics, setPics] = useState(() =>
    photos.map((p) => (typeof p === "string" ? { src: p } : p)),
  );
  const [ownerMode, setOwnerMode] = useState(
    arena.donoId ? "player" : arena.dono ? "other" : "none",
  );
  const [url, setUrl] = useState("");
  const [sending, setSending] = useState(0);
  const [msg, setMsg] = useState("");
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const elenco = [...players]
    .filter((p) => !p.isAnonymous && p.name)
    .sort((a, b) => String(a.name).localeCompare(String(b.name), "pt-BR"));

  const addUrl = () => {
    const u = url.trim();
    if (!u) return;
    setPics((l) => [...l, { src: u }]);
    setUrl("");
  };

  const addFiles = async (files) => {
    const list = [...(files || [])].filter((fl) => fl.type.startsWith("image/"));
    if (!list.length) return;
    setMsg("");
    setSending((n) => n + list.length);
    for (const fl of list) {
      try {
        const src = await compressImage(fl);
        setPics((l) => [...l, { src, isNew: true }]);
      } catch (err) {
        setMsg(`${fl.name}: ${err.message}`);
      } finally {
        setSending((n) => n - 1);
      }
    }
  };

  const movePhoto = (n, dir) =>
    setPics((l) => {
      const list = [...l];
      const j2 = n + dir;
      if (j2 < 0 || j2 >= list.length) return l;
      [list[n], list[j2]] = [list[j2], list[n]];
      return list;
    });

  return (
    <div className="lc-editor">
      <h3 className="lc-editor-title">{arena.id ? "Editar arena" : "Nova arena"}</h3>
      <div className="lc-form">
        <label>
          <span>Nome</span>
          <input value={f.name} onChange={set("name")} placeholder="Ex.: Reinado do Furtado" />
        </label>

        <label>
          <span>Dono</span>
          <select
            value={
              ownerMode === "player" ? f.donoId : ownerMode === "other" ? "__OUTRO__" : ""
            }
            onChange={(e) => {
              const v = e.target.value;
              if (v === "__OUTRO__") {
                setOwnerMode("other");
                setF({ ...f, donoId: "", dono: ownerMode === "other" ? f.dono : "" });
              } else if (!v) {
                setOwnerMode("none");
                setF({ ...f, donoId: "", dono: "" });
              } else {
                const p = elenco.find((x) => String(x.id) === v);
                setOwnerMode("player");
                setF({ ...f, donoId: v, dono: p?.name || "" });
              }
            }}
          >
            <option value="">Sem dono informado</option>
            <optgroup label="Jogadores do elenco">
              {elenco.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </optgroup>
            <option value="__OUTRO__">Outra pessoa (escrever o nome)</option>
          </select>
          {ownerMode === "other" && (
            <input
              className="lc-owner-free"
              value={f.dono}
              onChange={set("dono")}
              placeholder="Nome do dono (quem não é do elenco)"
            />
          )}
        </label>

        <label className="is-wide">
          <span>Endereço</span>
          <input value={f.endereco} onChange={set("endereco")} placeholder="Rua, bairro (opcional)" />
        </label>
        <label className="is-wide">
          <span>Descrição</span>
          <textarea rows={4} value={f.descricao} onChange={set("descricao")} placeholder="Como é o lugar, o piso, a quadra..." />
        </label>
        <div className="lc-field is-wide">
          <span>Cor no calendário</span>
          <div className="lc-colors">
            {PALETTE.map((c) => (
              <button
                key={c}
                type="button"
                className={`lc-color ${f.cor === c ? "is-on" : ""}`}
                style={{ background: c }}
                onClick={() => setF({ ...f, cor: c })}
                aria-label={`Cor ${c}`}
              />
            ))}
            <label className="lc-color-custom" title="Outra cor">
              <input type="color" value={f.cor} onChange={set("cor")} aria-label="Outra cor" />
            </label>
          </div>
        </div>

        <div className="lc-field is-wide">
          <span>Medidas do campo (se souber)</span>
          <div className="lc-dims">
            <label>
              <input
                inputMode="decimal"
                value={f.medidas.comp}
                onChange={(e) => setF({ ...f, medidas: { ...f.medidas, comp: e.target.value } })}
                placeholder="Comprimento"
              />
              <em>m</em>
            </label>
            <b>×</b>
            <label>
              <input
                inputMode="decimal"
                value={f.medidas.larg}
                onChange={(e) => setF({ ...f, medidas: { ...f.medidas, larg: e.target.value } })}
                placeholder="Largura"
              />
              <em>m</em>
            </label>
            {medidasDe(f.medidas) && (
              <small>{medidasDe(f.medidas).area} m² · a maquete segue essa proporção</small>
            )}
          </div>
        </div>

        <div className="lc-field is-wide">
          <span>Maquete do campo</span>
          <MaqueteEditor
            value={f.maquete}
            onChange={(m) => setF({ ...f, maquete: m })}
            medidas={f.medidas}
          />
        </div>

        <div className="lc-photos-edit is-wide">
          <span>Fotos ({pics.length})</span>

          {/* enviar do celular / computador */}
          <label
            className="lc-drop"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              addFiles(e.dataTransfer.files);
            }}
          >
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => {
                addFiles(e.target.files);
                e.target.value = "";
              }}
            />
            <Ico d={I.camera} />
            <b>{sending ? `Preparando ${sending} foto(s)...` : "Enviar fotos"}</b>
            <small>Toque para escolher da galeria ou arraste as fotos aqui</small>
          </label>
          {msg && <p className="lc-msg">{msg}</p>}

          {pics.map((p, n) => (
            <div key={(p.id || "") + n} className="lc-photo-row">
              <img src={p.src} alt="" />
              <code>
                {p.src.startsWith("data:")
                  ? p.isNew
                    ? "Foto nova (enviada daqui)"
                    : "Foto enviada"
                  : p.src}
              </code>
              <button type="button" onClick={() => movePhoto(n, -1)} aria-label="Subir"><Ico d={I.up} /></button>
              <button type="button" onClick={() => movePhoto(n, 1)} aria-label="Descer"><Ico d={I.down} /></button>
              <button
                type="button"
                className="is-danger"
                onClick={() => setPics((l) => l.filter((_, k) => k !== n))}
                aria-label="Remover foto"
              >
                <Ico d={I.trash} />
              </button>
            </div>
          ))}

          <div className="lc-photo-add">
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addUrl()}
              placeholder="...ou cole o link de uma foto"
            />
            <button type="button" onClick={addUrl} disabled={!url.trim()}>
              <Ico d={I.plus} /> Link
            </button>
          </div>
        </div>
      </div>

      <div className="lc-editor-actions">
        <button type="button" className="lc-btn is-ghost" onClick={onCancel} disabled={busy}>
          Cancelar
        </button>
        <button
          type="button"
          className="lc-btn"
          onClick={() => onSave(f, pics)}
          disabled={busy || sending > 0 || !f.name.trim()}
        >
          {busy ? "Salvando..." : "Salvar"}
        </button>
      </div>
    </div>
  );
}

/* ==========================================================================
   PÁGINA
   ========================================================================== */
export default function LocalTreinos({
  isAdmin = false,
  matches = [],
  players = [],
}) {
  const [locais, setLocais] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeKey, setActiveKey] = useState(null);
  const [editing, setEditing] = useState(null); // arena | {} (nova) | null
  const [busy, setBusy] = useState(false);
  const [photoDocs, setPhotoDocs] = useState({}); // { [arenaId]: [{id, src, order}] }

  const load = async () => {
    try {
      const snap = await getDocs(collection(db, "locais"));
      setLocais(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    } catch (err) {
      console.error("Erro ao buscar locais:", err);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load();
  }, []);

  /* arenas cadastradas + cor de cada uma */
  const arenas = useMemo(
    () =>
      locais.map((l, i) => ({
        ...l,
        key: norm(nameOf(l)),
        label: nameOf(l),
        color: l.cor || PALETTE[i % PALETTE.length],
      })),
    [locais],
  );
  const byKey = useMemo(
    () => Object.fromEntries(arenas.map((a) => [a.key, a])),
    [arenas],
  );

  /* partidas por arena e por dia */
  const { perArena, byDay } = useMemo(() => {
    const per = {};
    const days = {};
    (matches || []).forEach((m) => {
      const venue = m.venue || m.location || "";
      const key = norm(venue);
      const iso = dayISO(m);
      if (!key || !iso) return;
      per[key] = per[key] || [];
      per[key].push({ ...m, _day: iso });
      days[iso] = days[iso] || [];
      days[iso].push({
        key,
        label: byKey[key]?.label || venue,
        type: String(m.type || "TREINO").toLowerCase(),
      });
    });
    Object.values(per).forEach((l) => l.sort((a, b) => a._day.localeCompare(b._day)));
    return { perArena: per, byDay: days };
  }, [matches, byKey]);

  const colorOf = (k) => byKey[k]?.color || "#7a7a7a";

  // abre na arena com mais jogos
  useEffect(() => {
    if (activeKey || !arenas.length) return;
    const top = [...arenas].sort(
      (a, b) => (perArena[b.key]?.length || 0) - (perArena[a.key]?.length || 0),
    )[0];
    setActiveKey(top.key);
  }, [arenas, perArena, activeKey]);

  const active = byKey[activeKey];

  /* fotos da arena aberta (lista própria; se vazia, usa as antigas) */
  useEffect(() => {
    if (!active?.id || photoDocs[active.id]) return;
    loadPhotoDocs(active.id)
      .then((list) => setPhotoDocs((m) => ({ ...m, [active.id]: list })))
      .catch((err) => {
        console.warn("Fotos da arena:", err);
        setPhotoDocs((m) => ({ ...m, [active.id]: [] }));
      });
  }, [active?.id, photoDocs]);

  const photosFor = (a) => {
    const docs = photoDocs[a?.id];
    return docs && docs.length ? docs : photosOf(a).map((src) => ({ src }));
  };
  const owner = active?.donoId
    ? players.find((p) => String(p.id) === String(active.donoId))
    : null;
  const games = (active && perArena[active.key]) || [];
  const types = games.reduce((acc, g) => {
    const t = String(g.type || "TREINO").toUpperCase();
    acc[t] = (acc[t] || 0) + 1;
    return acc;
  }, {});
  const TYPE_LABEL = { TREINO: "Treinos", AMISTOSO: "Amistosos", CAMPEONATO: "Campeonato", EVENTO: "Eventos" };

  /* ---------- salvar (admin) ---------- */
  const save = async (f, pics) => {
    setBusy(true);
    try {
      const data = {
        name: f.name.trim(),
        dono: f.dono.trim(),
        donoId: f.donoId || "",
        endereco: f.endereco.trim(),
        descricao: f.descricao.trim(),
        cor: f.cor,
        maquete: f.maquete || null,
        medidas: medidasDe(f.medidas)
          ? { comp: medidasDe(f.medidas).comp, larg: medidasDe(f.medidas).larg }
          : null,
        // as fotos agora ficam na lista própria (locais/{id}/fotos)
        fotos: [],
        imagemBanner: "",
        apresentacaoImg: "",
        imagem: "",
      };
      let id = editing?.id;
      if (id) await setDoc(doc(db, "locais", id), data, { merge: true });
      else id = (await addDoc(collection(db, "locais"), data)).id;

      // fotos: apaga as removidas, salva a ordem e grava as novas
      const before = id === editing?.id ? await loadPhotoDocs(id) : [];
      const keep = new Set(pics.filter((p) => p.id).map((p) => p.id));
      await Promise.all(
        before.filter((p) => !keep.has(p.id)).map((p) => deleteDoc(doc(db, "locais", id, "fotos", p.id))),
      );
      for (let n = 0; n < pics.length; n += 1) {
        const p = pics[n];
        if (p.id) await setDoc(doc(db, "locais", id, "fotos", p.id), { order: n }, { merge: true });
        else await addDoc(fotosCol(id), { src: p.src, order: n });
      }

      setPhotoDocs((m) => {
        const { [id]: _drop, ...rest } = m;
        return rest;
      });
      setEditing(null);
      setActiveKey(norm(data.name));
      await load();
    } catch (err) {
      console.error(err);
      alert(
        err?.code === "permission-denied"
          ? "O Firestore bloqueou: libere a gravação em locais/{id}/fotos nas regras."
          : "Não foi possível salvar a arena.",
      );
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="lc-page">
        <p className="lc-loading">Carregando arenas...</p>
      </div>
    );
  }

  return (
    <div className="lc-page">
      <header className="lc-header">
        <span className="lc-kicker">Onde o ADR joga</span>
        <h1 className="lc-title">Localidades</h1>
        <p className="lc-intro">
          As arenas onde a gente já jogou, quantas partidas teve em cada uma e o
          calendário com a cor de cada lugar.
        </p>
      </header>

      {/* ---------- arenas + calendário ---------- */}
      <section className="lc-top">
        <div className="lc-arenas">
          {arenas.length === 0 && <p className="lc-empty">Nenhuma arena cadastrada ainda.</p>}
          {arenas.map((a) => {
            const n = perArena[a.key]?.length || 0;
            return (
              <button
                key={a.id}
                type="button"
                className={`lc-arena ${a.key === activeKey ? "is-on" : ""}`}
                style={{ "--lc-arena": a.color }}
                onClick={() => {
                  setActiveKey(a.key);
                  setEditing(null);
                }}
              >
                <i className="lc-arena-dot" />
                <span className="lc-arena-name">{a.label}</span>
                <span className="lc-arena-count">
                  <b>{n}</b> {n === 1 ? "partida" : "partidas"}
                </span>
              </button>
            );
          })}
          {isAdmin && (
            <button type="button" className="lc-arena is-new" onClick={() => setEditing({})}>
              <Ico d={I.plus} /> Nova arena
            </button>
          )}
        </div>

        <MiniCalendar
          byDay={byDay}
          colorOf={colorOf}
          selected={activeKey}
          onPickArena={(k) => byKey[k] && setActiveKey(k)}
        />
      </section>

      {/* ---------- edição ---------- */}
      {isAdmin && editing && (
        <ArenaEditor
          key={editing.id || "nova"}
          arena={editing}
          photos={editing.id ? photosFor(editing) : []}
          players={players}
          onCancel={() => setEditing(null)}
          onSave={save}
          busy={busy}
        />
      )}

      {/* ---------- arena escolhida ---------- */}
      {active && !editing && (
        <section className="lc-detail" style={{ "--lc-arena": active.color }}>
          <div className="lc-detail-head">
            <div>
              <span className="lc-kicker">Arena</span>
              <h2 className="lc-detail-name">{active.label}</h2>
            </div>
            {isAdmin && (
              <button type="button" className="lc-btn is-ghost" onClick={() => setEditing(active)}>
                <Ico d={I.edit} /> Editar
              </button>
            )}
          </div>

          <Gallery photos={photosFor(active).map((p) => p.src)} />

          {maqueteDe(active) && (
            <div className="lc-pitch">
              <Maquete
                tipo={maqueteDe(active).tipo}
                variante={maqueteDe(active).variante}
                ocultas={maqueteDe(active).ocultas}
                cores={maqueteDe(active).cores}
                medidas={active.medidas}
                cotas
              />
              <div className="lc-pitch-info">
                <span className="lc-kicker">O campo</span>
                <b>{pisoInfo(maqueteDe(active)).label}</b>
                <small>{pisoInfo(maqueteDe(active)).hint}</small>
                {medidasDe(active.medidas) && (
                  <span className="lc-pitch-dims">
                    {medidasTexto(active.medidas)}
                    <i>{medidasDe(active.medidas).area} m²</i>
                  </span>
                )}
              </div>
            </div>
          )}

          <div className="lc-facts">
            <div className="lc-fact is-big">
              <Ico d={I.ball} />
              <b>{games.length}</b>
              <span>{games.length === 1 ? "partida jogada" : "partidas jogadas"}</span>
            </div>
            {owner ? (
              <Link to={`/player/${owner.id}`} className="lc-fact is-owner">
                <span className="lc-owner-photo">
                  <img src={owner.photo || "/players/default.png"} alt="" />
                </span>
                <b>{owner.nickname || owner.name}</b>
                <span>Dono</span>
              </Link>
            ) : (
              active.dono && (
                <div className="lc-fact">
                  <Ico d={I.user} />
                  <b>{active.dono}</b>
                  <span>Dono</span>
                </div>
              )
            )}
            {!maqueteDe(active) && medidasDe(active.medidas) && (
              <div className="lc-fact">
                <b>{medidasTexto(active.medidas)}</b>
                <span>Medidas · {medidasDe(active.medidas).area} m²</span>
              </div>
            )}
            {active.endereco && (
              <div className="lc-fact">
                <Ico d={I.pin} />
                <b>{active.endereco}</b>
                <span>Endereço</span>
              </div>
            )}
            {games.length > 0 && (
              <div className="lc-fact">
                <Ico d={I.calStart} />
                <b>{fmtDay(games[0]._day)}</b>
                <span>Primeiro jogo</span>
              </div>
            )}
            {games.length > 0 && (
              <div className="lc-fact">
                <Ico d={I.calEnd} />
                <b>{fmtDay(games[games.length - 1]._day)}</b>
                <span>Último jogo</span>
              </div>
            )}
          </div>

          {Object.keys(types).length > 0 && (
            <div className="lc-types">
              {Object.entries(types).map(([t, n]) => (
                <span key={t} className="lc-type">
                  <b>{n}</b> {TYPE_LABEL[t] || t}
                </span>
              ))}
            </div>
          )}

          {active.descricao && <p className="lc-desc">{active.descricao}</p>}

          {games.length > 0 && (
            <div className="lc-last">
              <span className="lc-kicker">Últimas partidas aqui</span>
              <ul>
                {[...games]
                  .reverse()
                  .slice(0, 5)
                  .map((g) => (
                    <li key={g.id}>
                      <Link to={`/match/${g.id}`}>
                        <span>{fmtDay(g._day)}</span>
                        <b>
                          {g.teamA?.name || "Time A"} {scoreOf(g)[0]} ×{" "}
                          {scoreOf(g)[1]} {g.teamB?.name || "Time B"}
                        </b>
                        <small>{String(g.type || "TREINO").toLowerCase()}</small>
                      </Link>
                    </li>
                  ))}
              </ul>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
