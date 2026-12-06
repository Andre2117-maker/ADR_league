import React, { useEffect, useState } from "react";
import { shareOrDownload } from "../../../utils/exportImage";

/* ==========================================================================
   IMAGEM PRONTA (Giro do dia e Seleção do dia)
   A imagem é gerada antes e aparece aqui; o compartilhar/baixar acontece
   num toque novo. No celular, o compartilhar só abre logo depois de um
   toque: se a geração demora, o toque "vence" e nada acontece.
   No iPhone também dá para tocar e segurar a imagem -> "Salvar imagem".
   ========================================================================== */
const podeCompartilhar = (blob, filename) => {
  try {
    const f = new File([blob], filename, { type: "image/png" });
    return Boolean(navigator.canShare?.({ files: [f] }));
  } catch {
    return false;
  }
};

export default function ExportResult({ blob, filename, title, onClose }) {
  const [url, setUrl] = useState("");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);

  const compartilha = podeCompartilhar(blob, filename);

  const agir = async (share) => {
    setMsg("");
    try {
      const r = await shareOrDownload(blob, { filename, title, share });
      if (r === "shared") setMsg("Compartilhado!");
      if (r === "downloaded") setMsg("Imagem baixada!");
    } catch (e) {
      console.error(e);
      setMsg("Não deu. Toque e segure a imagem para salvar.");
    }
  };

  return (
    <div className="gd-result" role="dialog" aria-label="Imagem pronta">
      <p className="gd-result-head">Imagem pronta</p>
      {url && <img className="gd-result-img" src={url} alt="Prévia da imagem gerada" />}
      <p className="gd-result-tip">
        No celular, também dá para tocar e segurar a imagem e escolher
        “Salvar imagem”.
      </p>
      <div className="gd-result-actions">
        {compartilha && (
          <button type="button" className="gd-download" onClick={() => agir(true)}>
            COMPARTILHAR
          </button>
        )}
        <button
          type="button"
          className={compartilha ? "gd-result-ghost" : "gd-download"}
          onClick={() => agir(false)}
        >
          BAIXAR
        </button>
        <button type="button" className="gd-result-ghost" onClick={onClose}>
          VOLTAR E EDITAR
        </button>
      </div>
      {msg && <p className="gd-msg">{msg}</p>}
    </div>
  );
}
