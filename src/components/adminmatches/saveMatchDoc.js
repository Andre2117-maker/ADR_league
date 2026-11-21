import {
  updateDoc,
  doc,
  addDoc,
  collection,
  serverTimestamp,
  query,
  orderBy,
  getDocs,
  writeBatch,
} from "firebase/firestore";
import { db } from "../../firebase";

/**
 * Grava a partida. Partida nova entra na ordem certa (por data) e só
 * reescreve o "order" de quem mudou de posição. Retorna o id salvo.
 */
export default async function saveMatchDoc(data, existingId = null) {
  if (existingId) {
    await updateDoc(doc(db, "matches", existingId), {
      ...data,
      updatedAt: serverTimestamp(),
    });
    return existingId;
  }

  const matchesRef = collection(db, "matches");
  const snap = await getDocs(query(matchesRef, orderBy("order", "asc")));
  const all = snap.docs.map((d) => ({ id: d.id, ...d.data() }));

  const entry = { ...data };
  all.push(entry);
  all.sort((a, b) =>
    a.date !== b.date
      ? new Date(a.date) - new Date(b.date)
      : (a.order || 999) - (b.order || 999),
  );

  const newDoc = await addDoc(matchesRef, {
    ...data,
    updatedAt: serverTimestamp(),
    createdAt: serverTimestamp(),
  });
  entry.id = newDoc.id;

  const changed = all
    .map((m, i) => ({ id: m.id, order: i + 1, prev: m.order }))
    .filter((m) => m.prev !== m.order);
  for (let i = 0; i < changed.length; i += 400) {
    const batch = writeBatch(db);
    changed
      .slice(i, i + 400)
      .forEach((m) => batch.update(doc(db, "matches", m.id), { order: m.order }));
    // eslint-disable-next-line no-await-in-loop
    await batch.commit();
  }
  return newDoc.id;
}
