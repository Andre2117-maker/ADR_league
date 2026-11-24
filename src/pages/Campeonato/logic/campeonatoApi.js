/* ==========================================================================
   FIREBASE DO CAMPEONATO
   - campeonatos_config/{ano}: nome, subtítulo, grupos e regras da temporada
   - partidas_campeonato/{id}: cada jogo (grupos, repescagem e mata-mata)
   ========================================================================== */
import {
  collection,
  getDocs,
  doc,
  setDoc,
  deleteDoc,
  deleteField,
} from "firebase/firestore";
import { db } from "../../../firebase";

const ehAno = (id) => /^\d{4}$/.test(String(id));

/** Carrega tudo. Configs salvas no formato antigo ("2026_TITULO") viram a do ano. */
export const carregarCampeonato = async () => {
  const [partidasSnap, configsSnap] = await Promise.all([
    getDocs(collection(db, "partidas_campeonato")),
    getDocs(collection(db, "campeonatos_config")),
  ]);
  const partidas = partidasSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

  const configs = {};
  const antigas = [];
  configsSnap.forEach((d) => {
    if (ehAno(d.id)) configs[d.id] = { ...d.data(), _docId: d.id };
    else antigas.push({ ...d.data(), _docId: d.id });
  });
  antigas.forEach((c) => {
    const ano = String(c.ano || "");
    if (!ehAno(ano)) return;
    // completa a config do ano com o que só existia na antiga
    configs[ano] = {
      nome: c.titulo,
      ...c,
      ...(configs[ano] || {}),
      grupos:
        configs[ano]?.grupos && Object.keys(configs[ano].grupos).length
          ? configs[ano].grupos
          : c.grupos,
      _legado: c._docId,
    };
  });
  return { partidas, configs };
};

/** Salva a config da temporada (merge: não apaga o que não foi enviado). */
export const salvarConfig = (ano, dados) => {
  const { _docId, _legado, ...limpo } = dados;
  return setDoc(doc(db, "campeonatos_config", String(ano)), limpo, { merge: true });
};

export const apagarConfig = (ano) => deleteDoc(doc(db, "campeonatos_config", String(ano)));

/** ID do documento de um jogo de mata-mata / repescagem / 3º lugar. */
export const idJogoChave = (ano, fase, jogoId) =>
  `${ano}_${fase}_${jogoId}`.replace(/\s+/g, "").toUpperCase();

/** ID do documento de um jogo de grupo (mesmo padrão de sempre). */
export const idJogoGrupo = (ano, grupo, t1, t2) =>
  `${ano}_GRUPO${grupo}_${t1}_${t2}`.replace(/\s+/g, "").toUpperCase();

export const salvarJogo = (id, dados) =>
  setDoc(doc(db, "partidas_campeonato", id), dados, { merge: true });

/** Volta o jogo para os times automáticos (tira os escolhidos à mão). */
export const limparTimesDoJogo = (id) =>
  setDoc(
    doc(db, "partidas_campeonato", id),
    { timeA: deleteField(), timeB: deleteField() },
    { merge: true },
  );

/** Pega o ID de uma partida a partir de um link ou do próprio ID. */
export const extrairIdPartida = (valor) => {
  const v = String(valor ?? "").trim();
  if (!v) return null;
  const semQuery = v.split(/[?#]/)[0];
  const partes = semQuery.split("/").filter(Boolean);
  return partes[partes.length - 1] || null;
};
