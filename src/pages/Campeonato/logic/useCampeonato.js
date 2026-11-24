/* ==========================================================================
   HOOK: carrega o campeonato e calcula tabela, classificados e chave
   ========================================================================== */
import { useCallback, useEffect, useMemo, useState } from "react";
import { carregarCampeonato } from "./campeonatoApi";
import { normalizarRegras } from "./regras";
import { montarTabela } from "./tabela";
import { calcularClassificacao } from "./classificacao";
import { montarChave } from "./chave";

export default function useCampeonato() {
  const [partidas, setPartidas] = useState([]);
  const [configs, setConfigs] = useState({});
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState(null);
  const [ano, setAno] = useState(String(new Date().getFullYear()));

  const recarregar = useCallback(async () => {
    try {
      const d = await carregarCampeonato();
      setPartidas(d.partidas);
      setConfigs(d.configs);
      setErro(null);
    } catch (e) {
      console.error("Erro ao carregar o campeonato:", e);
      setErro("Não foi possível carregar o campeonato.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    recarregar();
  }, [recarregar]);

  const anos = useMemo(() => {
    const set = new Set([
      ...partidas.map((p) => String(p.ano)).filter((a) => /^\d{4}$/.test(a)),
      ...Object.keys(configs),
    ]);
    if (!set.size) set.add(String(new Date().getFullYear()));
    return [...set].sort((a, b) => b - a);
  }, [partidas, configs]);

  // ano escolhido sumiu? vai pro mais recente
  useEffect(() => {
    if (!anos.includes(ano)) setAno(anos[0]);
  }, [anos, ano]);

  const config = useMemo(() => configs[ano] || {}, [configs, ano]);
  const regras = useMemo(() => normalizarRegras(config), [config]);
  const tabela = useMemo(
    () => montarTabela(config, partidas, ano, regras),
    [config, partidas, ano, regras],
  );
  const classificacao = useMemo(
    () => calcularClassificacao(tabela, regras, partidas, ano),
    [tabela, regras, partidas, ano],
  );
  const chave = useMemo(
    () => montarChave(classificacao, regras, partidas, ano),
    [classificacao, regras, partidas, ano],
  );

  const resumo = useMemo(() => {
    const jogos = partidas.filter((p) => String(p.ano) === ano);
    const feitos = jogos.filter((p) => p.finalizado || (p.placarA && p.placarB));
    const gols = feitos.reduce((s, p) => {
      const a = parseInt(p.placarA, 10);
      const b = parseInt(p.placarB, 10);
      return s + (Number.isNaN(a) ? 0 : a) + (Number.isNaN(b) ? 0 : b);
    }, 0);
    return {
      total: jogos.length,
      feitos: feitos.length,
      gols,
      grupos: Object.keys(config.grupos || {}).length,
    };
  }, [partidas, ano, config]);

  return {
    loading,
    erro,
    ano,
    setAno,
    anos,
    configs,
    config,
    regras,
    partidas,
    tabela,
    classificacao,
    chave,
    resumo,
    recarregar,
  };
}
