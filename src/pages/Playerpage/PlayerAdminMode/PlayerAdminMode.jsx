import React, { useState, useMemo } from "react";
import "./playeradmin.css";
import {
  AchIcon,
  ACH_ICON_KEYS,
  ACH_ICON_LABELS,
} from "../../../components/playerpage/achIcons";
import "../hallLink.css";
import {
  useAwards,
  awardsForPlayer,
  awardIconToAch,
  itemsForYear,
  giveAward,
  clearAward,
  isDuplicateOfHall,
  SEED,
} from "../../../services/hallAwards";
import { CURRENT_SEASON, seasonYears } from "../../../utils/matchStats";
import {
  anonEm,
  camposTrocaAnonimo,
  camposAnonimoNaTemporada,
} from "../../../utils/anonimo";

const ALL_POSITIONS = [
  "GOL",
  "FIX",
  "ALE",
  "ALD",
  "PIV",
  "ZAG",
  "LE",
  "LD",
  "VOL",
  "MEI",
  "PE",
  "PD",
  "ATA",
];

const QUICK_ICONS = ACH_ICON_KEYS;

const PlayerAdminMode = ({
  player,
  onSave,
  onCancel,
  SKILLS_ORDER = ["velocidade", "corpo", "chute", "mira", "passe", "defesa"],
}) => {
  const [formData, setFormData] = useState(() => ({
    ...player,

    country: player?.country || "",
    height: player?.height ?? "",

    skills: {
      velocidade: 50,
      corpo: 50,
      chute: 50,
      mira: 50,
      passe: 50,
      defesa: 50,
      ...(player?.skills || {}),
    },

    positions: player?.positions || (player?.position ? [player.position] : []),

    achievements: player?.achievements || [],
    isAnonymous: Boolean(player?.isAnonymous),
  }));

  const [selectedYear, setSelectedYear] = useState(CURRENT_SEASON);
  const [newAch, setNewAch] = useState({
    icon: "trophy",
    title: "",
  });

  // ---------- Hall da Fama (salva na hora em awards/{ano}) ----------
  const awardsData = useAwards();
  const thisYear = new Date().getFullYear();
  const [toHall, setToHall] = useState(false);
  const [hallYear, setHallYear] = useState(thisYear);
  const [hallDetail, setHallDetail] = useState("");
  const [hallBusy, setHallBusy] = useState(false);

  const hallYears = useMemo(() => {
    const set = new Set(
      [
        ...Object.keys(awardsData),
        ...Object.keys(SEED),
        thisYear,
        thisYear - 1,
      ].map(Number),
    );
    return [...set].sort((a, b) => b - a);
  }, [awardsData, thisYear]);

  const hallTitles = useMemo(
    () => itemsForYear(awardsData, hallYear).map((it) => it.title),
    [awardsData, hallYear],
  );

  const playerHall = useMemo(
    () => awardsForPlayer(awardsData, player),
    [awardsData, player],
  );

  const addToHall = async () => {
    if (!newAch.title.trim() || hallBusy) return;
    setHallBusy(true);
    try {
      await giveAward(
        hallYear,
        {
          title: newAch.title.trim(),
          icon: newAch.icon,
          detail: hallDetail.trim(),
        },
        player,
      );
      setNewAch({ icon: "trophy", title: "" });
      setHallDetail("");
    } catch (err) {
      console.error(err);
      alert(
        "Não foi possível salvar no Hall da Fama. Verifique as permissões do Firestore.",
      );
    } finally {
      setHallBusy(false);
    }
  };

  const removeFromHall = async (a) => {
    if (
      !window.confirm(
        `Tirar "${a.title} ${a.year}" de ${player.name}? Some também do Hall da Fama.`,
      )
    )
      return;
    setHallBusy(true);
    try {
      await clearAward(a.year, a.id);
    } catch (err) {
      console.error(err);
      alert("Não foi possível remover do Hall da Fama.");
    } finally {
      setHallBusy(false);
    }
  };

  // Estatísticas da temporada selecionada
  const currentSeasonStats = formData.statsBySeason?.[selectedYear] || {
    goals: 0,
    assists: 0,
    games: 0,
  };

  // Calcula Overall em tempo real
  const liveOverall = useMemo(() => {
    if (!SKILLS_ORDER || SKILLS_ORDER.length === 0) return 50;

    const sum = SKILLS_ORDER.reduce(
      (acc, key) => acc + Number(formData.skills?.[key] ?? 50),
      0,
    );

    return Math.round(sum / SKILLS_ORDER.length);
  }, [formData.skills, SKILLS_ORDER]);

  // Resumo das estatísticas manuais
  const manualTotalsSummary = useMemo(() => {
    const seasons = formData.statsBySeason || {};

    let g = 0;
    let a = 0;
    let m = 0;

    Object.keys(seasons).forEach((yr) => {
      const s = seasons[yr] || {};

      g += Number(s.goals || 0);
      a += Number(s.assists || 0);
      m += Number(s.matches ?? s.games ?? 0);
    });

    return { g, a, m };
  }, [formData.statsBySeason]);

  // Atualização de estatísticas por temporada
  const handleSeasonChange = (field, value) => {
    const numVal = Math.max(0, Number(value) || 0);

    const updatedSeasonObj = {
      ...currentSeasonStats,
      [field]: numVal,
    };

    if (field === "games") {
      updatedSeasonObj.matches = numVal;
    }

    const updatedStatsBySeason = {
      ...(formData.statsBySeason || {}),
      [selectedYear]: updatedSeasonObj,
    };

    setFormData({
      ...formData,
      statsBySeason: updatedStatsBySeason,
    });
  };

  // Seleção de posições
  const handlePositionToggle = (pos) => {
    const currentPositions = formData.positions || [];

    const updatedPositions = currentPositions.includes(pos)
      ? currentPositions.filter((p) => p !== pos)
      : [...currentPositions, pos];

    setFormData({
      ...formData,
      positions: updatedPositions,
      position: updatedPositions[0] || "",
    });
  };

  // Atualização de habilidades
  const handleSkillChange = (skillKey, val) => {
    const clamped = Math.min(100, Math.max(0, Number(val) || 0));

    setFormData({
      ...formData,
      skills: {
        ...formData.skills,
        [skillKey]: clamped,
      },
    });
  };

  // Adicionar conquista
  const addAchievement = () => {
    if (!newAch.title.trim()) return;

    const updated = [
      ...(formData.achievements || []),
      {
        icon: newAch.icon || "trophy",
        title: newAch.title.trim(),
      },
    ];

    setFormData({
      ...formData,
      achievements: updated,
    });

    setNewAch({
      icon: "trophy",
      title: "",
    });
  };

  // Remover conquista
  const removeAchievement = (index) => {
    const updated = (formData.achievements || []).filter((_, i) => i !== index);

    setFormData({
      ...formData,
      achievements: updated,
    });
  };

  // SALVAR
  const handleSave = () => {
    const seasons = formData.statsBySeason || {};

    let totalManualGoals = 0;
    let totalManualAssists = 0;
    let totalManualMatches = 0;

    Object.keys(seasons).forEach((year) => {
      const s = seasons[year] || {};

      totalManualGoals += Number(s.goals || 0);
      totalManualAssists += Number(s.assists || 0);
      totalManualMatches += Number(s.matches ?? s.games ?? 0);
    });

    const dataToSave = {
      ...formData,

      number:
        formData.number !== "" && formData.number !== undefined
          ? Number(formData.number)
          : "",

      numberIDR:
        formData.numberIDR !== "" &&
        formData.numberIDR !== undefined &&
        formData.numberIDR !== null
          ? Number(formData.numberIDR)
          : "",

      numberClassic:
        formData.numberClassic !== "" &&
        formData.numberClassic !== undefined &&
        formData.numberClassic !== null
          ? Number(formData.numberClassic)
          : "",

      // NOVOS CAMPOS
      country: (formData.country || "").trim(),

      height:
        formData.height !== "" &&
        formData.height !== undefined &&
        formData.height !== null
          ? Number(formData.height)
          : "",

      titlesADR: Number(formData.titlesADR || 0),

      manualGoals: totalManualGoals,
      manualAssists: totalManualAssists,
      manualMatches: totalManualMatches,

      goals: 0,
      assists: 0,
      games: 0,

      statsBySeason: seasons,
    };

    onSave(dataToSave);
  };

  // Conversão da data para o input
  const formattedDateForInput = useMemo(() => {
    if (!formData.birthDate) return "";

    if (formData.birthDate.includes("/")) {
      const parts = formData.birthDate.split("/");

      if (parts.length === 3) {
        return `${parts[2]}-${parts[1]}-${parts[0]}`;
      }
    }

    return formData.birthDate;
  }, [formData.birthDate]);

  return (
    <div className="adm-container">
      <div className="adm-card">
        {/* TOPO */}
        <header className="adm-top-bar">
          <div className="adm-top-titles">
            <span className="adm-kicker">PAINEL DE GESTÃO TÉCNICA • O ADR</span>

            <h1 className="adm-main-title">
              Editar Atleta: <span>{formData.name || player.name}</span>
            </h1>
          </div>

          <div
            className="adm-ovr-preview-box"
            title="Overall Calculado em Tempo Real"
          >
            <span className="adm-ovr-num">{liveOverall}</span>

            <span className="adm-ovr-label">OVR</span>
          </div>
        </header>

        {/* 1. DADOS PESSOAIS */}
        <section className="adm-section">
          <div className="adm-section-header">
            <h3 className="adm-title">1. Dados Pessoais & Status no Clube</h3>

            <label
              className={`adm-status-toggle ${
                formData.isAnonymous ? "is-anon" : "is-active"
              }`}
            >
              <input
                type="checkbox"
                checked={!formData.isAnonymous}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    ...camposTrocaAnonimo(formData, !e.target.checked),
                  })
                }
              />

              <span className="adm-status-dot" />

              <span>
                {formData.isAnonymous
                  ? "Oculto / Anônimo (fora da tabela)"
                  : "Ativo na tabela oficial"}
              </span>
            </label>
          </div>

          {/* anônimo em cada temporada (as tabelas antigas usam isso) */}
          <div className="adm-anon-seasons">
            <span>Anônimo por temporada</span>
            <div>
              {seasonYears().map((y) => {
                const on = anonEm(formData, y);
                return (
                  <button
                    key={y}
                    type="button"
                    className={`adm-anon-season ${on ? "is-on" : ""}`}
                    onClick={() =>
                      setFormData({
                        ...formData,
                        ...camposAnonimoNaTemporada(formData, y, !on),
                      })
                    }
                    title={on ? `Anônimo em ${y}` : `Ativo em ${y}`}
                  >
                    {y}
                    <small>{on ? "anônimo" : "ativo"}</small>
                  </button>
                );
              })}
            </div>
            <p>
              Cada temporada guarda se ele estava anônimo. Se ele voltar ou
              sair num ano novo, as tabelas dos anos anteriores não mudam.
            </p>
          </div>

          <div className="adm-grid-personal">
            <div className="adm-input-group">
              <label>Nome de Exibição</label>
              <input
                type="text"
                value={formData.name || ""}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    name: e.target.value,
                  })
                }
                placeholder="Nome do Atleta"
              />
            </div>

            <div className="adm-input-group">
              <label>Nº da camisa (ADR)</label>
              <input
                type="number"
                min="0"
                value={formData.number ?? ""}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    number: e.target.value,
                  })
                }
                placeholder="Ex: 10"
              />
            </div>

            <div className="adm-input-group">
              <label>Nº da camisa (IDR)</label>
              <input
                type="number"
                min="0"
                value={formData.numberIDR ?? ""}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    numberIDR: e.target.value,
                  })
                }
                placeholder="Vazio = usa o número do ADR"
              />
            </div>

            <div className="adm-input-group">
              <label>Nº da camisa (ADR Classic)</label>
              <input
                type="number"
                min="0"
                value={formData.numberClassic ?? ""}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    numberClassic: e.target.value,
                  })
                }
                placeholder="Vazio = usa o número do ADR"
              />
            </div>

            <div className="adm-input-group">
              <label>Aniversário</label>
              <input
                type="date"
                value={formattedDateForInput}
                onChange={(e) => {
                  const dateVal = e.target.value;

                  if (!dateVal) {
                    setFormData({
                      ...formData,
                      birthDate: "",
                    });
                    return;
                  }

                  const [year, month, day] = dateVal.split("-");

                  setFormData({
                    ...formData,
                    birthDate: `${day}/${month}/${year}`,
                  });
                }}
              />
            </div>

            <div className="adm-input-group">
              <label>Perna Dominante</label>
              <select
                className="adm-select-field"
                value={formData.strongFoot || "Destro"}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    strongFoot: e.target.value,
                  })
                }
              >
                <option value="Destro">Destro</option>
                <option value="Canhoto">Canhoto</option>
                <option value="Ambidestro">Ambidestro</option>
              </select>
            </div>

            <div className="adm-input-group">
              <label>Títulos do ADR</label>
              <input
                type="number"
                min="0"
                value={formData.titlesADR ?? 0}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    titlesADR: Math.max(0, Number(e.target.value) || 0),
                  })
                }
              />
            </div>

            {/* NOVO CAMPO: PAÍS */}
            <div className="adm-input-group">
              <label>País</label>
              <input
                type="text"
                value={formData.country || ""}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    country: e.target.value,
                  })
                }
                placeholder="Ex: Brasil"
              />
            </div>

            {/* NOVO CAMPO: ALTURA */}
            <div className="adm-input-group">
              <label>Altura (cm)</label>
              <input
                type="number"
                min="1"
                max="250"
                step="1"
                value={formData.height ?? ""}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    height: e.target.value,
                  })
                }
                placeholder="Ex: 180"
              />
            </div>
          </div>

          {/* POSIÇÕES */}
          <div className="adm-positions-block">
            <div className="adm-positions-header">
              <label className="adm-positions-label">
                Posições de Atuação (A 1ª selecionada será a principal)
              </label>

              {formData.positions?.length > 0 && (
                <span className="adm-pos-selected-summary">
                  Selecionadas:{" "}
                  <strong>{formData.positions.join(" • ")}</strong>
                </span>
              )}
            </div>

            <div className="adm-positions-grid">
              {ALL_POSITIONS.map((pos) => {
                const isChecked = (formData.positions || []).includes(pos);

                const isPrimary = formData.positions?.[0] === pos;

                return (
                  <button
                    key={pos}
                    type="button"
                    onClick={() => handlePositionToggle(pos)}
                    className={`adm-pos-pill ${isChecked ? "active" : ""} ${
                      isPrimary ? "primary-pos" : ""
                    }`}
                  >
                    <span className="pos-code">{pos}</span>
                    {isPrimary && (
                      <span className="pos-main-star">
                        <AchIcon icon="star" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* 2. HISTÓRICO POR TEMPORADA */}
        <section className="adm-section">
          <div className="adm-section-header">
            <div>
              <h3 className="adm-title">2. Ajuste Manual por Temporada</h3>

              <p className="adm-sub-hint">
                Some gols/jogos antigos que não estão cadastrados nas súmulas.
              </p>
            </div>

            <select
              className="adm-season-select"
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
            >
              {seasonYears(2024).map((y) => (
                <option key={y} value={y}>
                  TEMPORADA {y}
                </option>
              ))}
            </select>
          </div>

          <div className="adm-grid-stats">
            <div className="adm-input-group stat-card-input">
              <label>Gols manuais ({selectedYear})</label>
              <input
                type="number"
                min="0"
                value={currentSeasonStats.goals ?? 0}
                onChange={(e) => handleSeasonChange("goals", e.target.value)}
              />
            </div>

            <div className="adm-input-group stat-card-input">
              <label>Assists manuais ({selectedYear})</label>
              <input
                type="number"
                min="0"
                value={currentSeasonStats.assists ?? 0}
                onChange={(e) => handleSeasonChange("assists", e.target.value)}
              />
            </div>

            <div className="adm-input-group stat-card-input">
              <label>Jogos manuais ({selectedYear})</label>
              <input
                type="number"
                min="0"
                value={
                  currentSeasonStats.games ?? currentSeasonStats.matches ?? 0
                }
                onChange={(e) => handleSeasonChange("games", e.target.value)}
              />
            </div>
          </div>

          <div className="adm-manual-totals-strip">
            <span>Soma Manual Total (Todas as Temporadas):</span>

            <strong>
              {manualTotalsSummary.g} Gols • {manualTotalsSummary.a} Assists •{" "}
              {manualTotalsSummary.m} Jogos
            </strong>
          </div>
        </section>

        {/* 3. HABILIDADES */}
        <section className="adm-section">
          <div className="adm-section-header">
            <h3 className="adm-title">3. Atributos Técnicos (Carta & Radar)</h3>

            <button
              type="button"
              className="adm-reset-skills-btn"
              onClick={() => {
                const balanced = {};

                SKILLS_ORDER.forEach((k) => (balanced[k] = 70));

                setFormData({
                  ...formData,
                  skills: balanced,
                });
              }}
            >
              Padrão 70
            </button>
          </div>

          <div className="adm-grid-skills">
            {SKILLS_ORDER.map((s) => {
              const val = Number(formData.skills?.[s] ?? 50);

              const tierClass =
                val >= 85
                  ? "tier-elite"
                  : val >= 75
                    ? "tier-gold"
                    : val >= 60
                      ? "tier-silver"
                      : "tier-bronze";

              return (
                <div key={s} className={`adm-skill-item ${tierClass}`}>
                  <div className="adm-skill-top">
                    <label>{s.toUpperCase()}</label>

                    <input
                      type="number"
                      min="0"
                      max="100"
                      className="adm-skill-num-input"
                      value={val}
                      onChange={(e) => handleSkillChange(s, e.target.value)}
                    />
                  </div>

                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={val}
                    onChange={(e) => handleSkillChange(s, e.target.value)}
                  />

                  <div className="adm-skill-bar-bg">
                    <div
                      className="adm-skill-bar-fill"
                      style={{ width: `${val}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 4. CONQUISTAS */}
        <section className="adm-section">
          <h3 className="adm-title">4. Troféus & Conquistas Individuais</h3>

          <div className="adm-quick-icons-bar">
            <span>Ícones rápidos:</span>

            {QUICK_ICONS.map((ic) => (
              <button
                key={ic}
                type="button"
                className={`adm-emoji-btn ${
                  newAch.icon === ic ? "selected" : ""
                }`}
                onClick={() => setNewAch({ ...newAch, icon: ic })}
                title={ACH_ICON_LABELS[ic]}
                aria-label={ACH_ICON_LABELS[ic]}
              >
                <AchIcon icon={ic} />
              </button>
            ))}
          </div>

          <div className="adm-ach-inputs">
            <span className="adm-ach-icon" title="Ícone escolhido">
              <AchIcon icon={newAch.icon} />
            </span>

            <input
              className="adm-ach-title"
              placeholder="Ex: Artilheiro da Copa ADR 2026..."
              value={newAch.title}
              onChange={(e) =>
                setNewAch({
                  ...newAch,
                  title: e.target.value,
                })
              }
              onKeyDown={(e) =>
                e.key === "Enter" && (toHall ? addToHall() : addAchievement())
              }
              list={toHall ? "adm-hall-titles" : undefined}
            />

            <button
              type="button"
              onClick={toHall ? addToHall : addAchievement}
              className="adm-btn-add"
              disabled={hallBusy}
            >
              {toHall
                ? hallBusy
                  ? "SALVANDO..."
                  : "+ DAR PRÊMIO"
                : "+ ADICIONAR"}
            </button>
          </div>

          {/* onde a conquista vai: só no jogador ou no Hall da Fama */}
          <div className="adm-hall-row">
            <label className="adm-hall-toggle">
              <input
                type="checkbox"
                checked={toHall}
                onChange={(e) => setToHall(e.target.checked)}
              />
              <span>É prêmio do Hall da Fama</span>
            </label>

            {toHall && (
              <>
                <select
                  className="adm-hall-year"
                  value={hallYear}
                  onChange={(e) => setHallYear(Number(e.target.value))}
                  aria-label="Temporada"
                >
                  {hallYears.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
                <input
                  className="adm-hall-detail"
                  placeholder="Detalhe (ex: 18 gols)"
                  value={hallDetail}
                  onChange={(e) => setHallDetail(e.target.value)}
                />
                <datalist id="adm-hall-titles">
                  {hallTitles.map((t) => (
                    <option key={t} value={t} />
                  ))}
                </datalist>
                <p className="adm-hall-hint">
                  Escolha um prêmio que já existe no ano (ex: Artilheiro) ou
                  digite um novo. Salva na hora e aparece no Hall da Fama.
                </p>
              </>
            )}
          </div>

          <div className="adm-ach-list">
            {/* prêmios do Hall da Fama: apagar aqui apaga lá também */}
            {playerHall.map((a) => (
              <div
                key={`hall-${a.year}-${a.id}`}
                className="adm-ach-item is-hall"
                style={{ "--award-color": a.color }}
              >
                <div className="adm-ach-info">
                  <span className="adm-ach-badge-icon">
                    <AchIcon icon={awardIconToAch(a.icon)} />
                  </span>
                  <span className="adm-ach-badge-text">
                    {a.title} {a.year}
                    {a.detail ? ` · ${a.detail}` : ""}
                  </span>
                  <span className="adm-hall-tag">Hall da Fama</span>
                </div>

                <button
                  type="button"
                  className="adm-ach-del"
                  onClick={() => removeFromHall(a)}
                  disabled={hallBusy}
                  title="Tirar o prêmio (some do Hall também)"
                  aria-label="Tirar o prêmio"
                >
                  <svg
                    className="ach-ico"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path d="M6 6l12 12M18 6 6 18" />
                  </svg>
                </button>
              </div>
            ))}

            {formData.achievements?.length > 0 ? (
              formData.achievements.map((ach, idx) => (
                <div
                  key={idx}
                  className={`adm-ach-item ${
                    isDuplicateOfHall(ach, playerHall) ? "is-duplicate" : ""
                  }`}
                  title={
                    isDuplicateOfHall(ach, playerHall)
                      ? "Repetida: já aparece pelo Hall da Fama (pode apagar)"
                      : undefined
                  }
                >
                  <div className="adm-ach-info">
                    <span className="adm-ach-badge-icon">
                      <AchIcon icon={ach.icon} />
                    </span>

                    <span className="adm-ach-badge-text">{ach.title}</span>
                  </div>

                  <button
                    type="button"
                    className="adm-ach-del"
                    onClick={() => removeAchievement(idx)}
                    title="Remover conquista"
                    aria-label="Remover conquista"
                  >
                    <svg
                      className="ach-ico"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <path d="M6 6l12 12M18 6 6 18" />
                    </svg>
                  </button>
                </div>
              ))
            ) : playerHall.length ? null : (
              <p className="adm-empty-ach">
                Nenhuma conquista cadastrada para este atleta.
              </p>
            )}
          </div>
        </section>

        {/* BOTÕES FINAIS */}
        <footer className="adm-actions">
          <button type="button" className="adm-btn-cancel" onClick={onCancel}>
            CANCELAR
          </button>

          <button type="button" className="adm-btn-save" onClick={handleSave}>
            SALVAR ALTERAÇÕES
          </button>
        </footer>
      </div>
    </div>
  );
};

export default PlayerAdminMode;
