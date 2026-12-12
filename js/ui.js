/**
 * UI.JS
 * Actualización de recursos, renderizado de tarjetas con Terrain Skills y Leader Skills,
 * formación previa 3x3 y tablero de combate con gestos (Tocar, Deslizar ↑/↓, Mover),
 * SP individual, Fusion, daño flotante, colores por elemento y vista previa de daño.
 */

import {
  getState,
  TEAM_COUNT,
  getTeams,
  getActiveTeam,
  getActiveTeamIndex,
  getActiveTeamMembers,
  getActiveTeamLeaderId,
  getUnitGridPos,
  countTeamMembers,
  setActiveTeam,
  setTeamLeader,
  deployUnit,
  undeployUnit,
  hasClearedStage
} from './state.js?v=2026-12-12a7';
import { ACTS, STAGE_LEVELS, isStageUnlocked } from './data-stages.js?v=2026-12-12a7';
import {
  getCharacterTemplate,
  getGridCoordinates,
  getElementalMultiplier,
  ELEMENT_ICONS,
  ELEMENT_COLORS,
  MAX_INTIMACY_LEVEL
} from './data-characters.js?v=2026-12-12a7';
import {
  calculateUnitStats,
  levelUpUnit,
  giftIntimacyEssence,
  intimacyGiftCost,
  intimacyHeartsLeft,
  intimacyHeartsToMax,
  ascendUnitWithShards,
  ascensionShardCost,
  shardsToMaxStars,
  MAX_STARS
} from './progression.js?v=2026-12-12a7';
import {
  handleAllyCellClick,
  performAllyNormalAttack,
  triggerAllyUltimate,
  performAllyCharge,
  evaluateEffectiveAllyStats,
  toggleEnemyTargetLock,
  moveOrSwapAlly,
  getPatternCells,
  getDamagePreview,
  skillHasNoEnemyTarget,
  drainDurationMsFor,
  notifyHpBarSettled
} from './combat.js?v=2026-12-12a7';
import {
  playLevelUp,
  playAscend,
  playHeart,
  playHeartLevelUp,
  playError,
  playDeploy,
  playConfirm,
  playRarity,
  playLoot,
  playModalOpen,
  playModalClose
} from './sfx.js?v=2026-12-12a7';

let selectedFormationCharId = null;
let activePointerSession = null;
// Filtros del Cuartel: se conservan entre repintados y partidas.
const ROSTER_PREFS_KEY = 'astral_echoes_roster_prefs_v1';

function loadRosterFilters() {
  const base = { rarity: 'all', element: 'all', level: 'desc' };
  try {
    const raw = JSON.parse(localStorage.getItem(ROSTER_PREFS_KEY) || 'null');
    if (!raw || typeof raw !== 'object') return base;
    if (['all', 'SSR', 'SR', 'R'].includes(raw.rarity)) base.rarity = raw.rarity;
    if (raw.element === 'all' || Object.keys(ELEMENT_ICONS).includes(raw.element)) base.element = raw.element;
    if (['desc', 'asc'].includes(raw.level)) base.level = raw.level;
  } catch (err) {
    console.error('No se pudieron leer los filtros del Cuartel:', err);
  }
  return base;
}

function saveRosterFilters() {
  try {
    localStorage.setItem(ROSTER_PREFS_KEY, JSON.stringify(rosterFilters));
  } catch (err) {
    console.error('No se pudieron guardar los filtros del Cuartel:', err);
  }
}

let rosterFilters = loadRosterFilters();
// Última vez que terminó un arrastre de formación: evita el clic de retirada.
let formationDragEndAt = 0;
let deferredBattleRender = null;

const SWIPE_ACTION_PX = 26;
const cutinNodes = new Map();

/** Ancho a partir del cual la app usa la vista compacta de móvil. */
const MOBILE_LAYOUT_QUERY = '(max-width: 760px)';

function isMobileLayout() {
  return window.matchMedia(MOBILE_LAYOUT_QUERY).matches;
}
const lootOrbNodes = new Map();
const orbTargets = new Map();
// Barras con drenaje progresivo: clave -> recorrido en curso y último valor visto.
const hpDrainAnims = new Map();
const hpLastShown = new Map();
let hpDrainRaf = null;
let orbSyncTimer = null;
const DEATH_ANIM_MS = 950;
let lastBattleRef = null;

const COL_LABELS = {
  REAR: 'Retaguardia',
  MIDDLE: 'Centro',
  VANGUARD: 'Vanguardia'
};

const COL_HINTS = {
  REAR: '🛡️ +DEF',
  MIDDLE: '💚 +CUR',
  VANGUARD: '⚔️ +ATK'
};

/**
 * Actualiza los contadores de recursos en la barra superior y el pity del gacha.
 */
export function updateTopBar() {
  const state = getState();
  const rankEl = document.getElementById('player-rank');
  const staminaEl = document.getElementById('res-stamina');
  const goldEl = document.getElementById('res-gold');
  const gemsEl = document.getElementById('res-gems');
  const affectionEl = document.getElementById('res-affection');
  const pityEl = document.getElementById('pity-counter');

  if (rankEl) rankEl.textContent = `Rango Astral ${state.playerRank}`;
  if (staminaEl) staminaEl.textContent = `${state.resources.stamina}/${state.resources.maxStamina}`;
  if (goldEl) goldEl.textContent = state.resources.gold.toLocaleString();
  if (gemsEl) gemsEl.textContent = state.resources.gems.toLocaleString();
  if (affectionEl) affectionEl.textContent = state.resources.affectionEssence;
  if (pityEl) pityEl.textContent = `${state.pityCounter}/50`;
}

/**
 * Renderiza a la personaje representante (Líder activo) en la pantalla de inicio.
 */
export function renderLobbySecretary() {
  const state = getState();
  const container = document.getElementById('lobby-secretary');
  if (!container) return;

  const tpl = getCharacterTemplate(state.secretaryId) || getCharacterTemplate('char_seraphina');
  const owned = state.ownedUnits.find((u) => u.charId === tpl.id);
  const intimacyLvl = owned ? owned.intimacyLevel : 1;

  container.dataset.element = tpl.element;
  container.innerHTML = `
    <span class="rarity-badge rarity-${tpl.rarity}">${tpl.rarity} · ${ELEMENT_ICONS[tpl.element]} ${tpl.element}</span>
    <div class="secretary-art">${tpl.avatar}</div>
    <h3>${tpl.name}</h3>
    <small style="color: var(--text-muted)">${tpl.title} · Vínculo Nv.${intimacyLvl}/${MAX_INTIMACY_LEVEL}</small>
    <small style="color: #e8c77b">👑 Líder: ${tpl.leaderSkill.desc}</small>
    <p class="secretary-quote">"${tpl.lobbyQuote}"</p>
  `;
}

/**
 * Unidades del Cuartel en orden de pintado: primero el equipo activo (siempre,
 * aunque el filtro no las incluya) y después el resto según el filtro y el orden.
 */
function getRosterDisplayUnits() {
  const state = getState();
  const all = state.ownedUnits.filter((u) => getCharacterTemplate(u.charId));
  const teamIds = getActiveTeamMembers().map((m) => m.charId);

  const naturalRank = (u) => all.indexOf(u);

  const inTeam = teamIds.map((id) => all.find((u) => u.charId === id)).filter(Boolean);
  const matchesFilter = (u) => {
    const tpl = getCharacterTemplate(u.charId);
    if (rosterFilters.rarity !== 'all' && tpl.rarity !== rosterFilters.rarity) return false;
    if (rosterFilters.element !== 'all' && tpl.element !== rosterFilters.element) return false;
    return true;
  };

  const others = all.filter((u) => !teamIds.includes(u.charId) && matchesFilter(u));
  others.sort((a, b) => {
    if (rosterFilters.level === 'asc') return a.level - b.level || naturalRank(a) - naturalRank(b);
    return b.level - a.level || naturalRank(a) - naturalRank(b);
  });

  return [...inTeam, ...others];
}

/**
 * Barra de filtros del Cuartel: rareza, tipo y orden por nivel.
 */
function renderRosterToolbar() {
  const box = document.getElementById('roster-toolbar');
  if (!box) return;

  const all = getState().ownedUnits.filter((u) => getCharacterTemplate(u.charId));
  const countOf = (pred) => all.filter(pred).length;
  const option = (value, label, selected) =>
    `<option value="${value}"${value === selected ? ' selected' : ''}>${label}</option>`;

  const rarityOptions = [
    option('all', `Todas (${all.length})`, rosterFilters.rarity),
    option('SSR', `SSR (${countOf((u) => getCharacterTemplate(u.charId).rarity === 'SSR')})`, rosterFilters.rarity),
    option('SR', `SR (${countOf((u) => getCharacterTemplate(u.charId).rarity === 'SR')})`, rosterFilters.rarity),
    option('R', `R (${countOf((u) => getCharacterTemplate(u.charId).rarity === 'R')})`, rosterFilters.rarity)
  ].join('');

  const elementOptions = [
    option('all', 'Todos', rosterFilters.element),
    ...Object.entries(ELEMENT_ICONS).map(([element, icon]) =>
      option(element, `${icon} ${element}`, rosterFilters.element)
    )
  ].join('');

  const levelOptions = [
    option('desc', 'Mejor a peor', rosterFilters.level),
    option('asc', 'Peor a mejor', rosterFilters.level)
  ].join('');

  box.innerHTML = `
    <div class="roster-toolbar-head">
      <span class="roster-toolbar-title">🛡️ <strong>${all.length}</strong> personajes</span>
      <span class="roster-toolbar-hint">Filtra para encontrar antes a tus personajes.</span>
    </div>
    <div class="roster-toolbar-filters">
      <label class="roster-field">Rareza<select id="roster-filter-rarity">${rarityOptions}</select></label>
      <label class="roster-field">Tipo<select id="roster-filter-element">${elementOptions}</select></label>
      <label class="roster-field">Nivel<select id="roster-filter-level">${levelOptions}</select></label>
    </div>`;

  const bindFilter = (id, key) => {
    const el = box.querySelector(id);
    if (!el) return;
    el.addEventListener('change', () => {
      rosterFilters[key] = el.value;
      saveRosterFilters();
      renderRoster();
    });
  };
  bindFilter('#roster-filter-rarity', 'rarity');
  bindFilter('#roster-filter-element', 'element');
  bindFilter('#roster-filter-level', 'level');
}

/**
 * Arrastre de tarjetas: mantener pulsado y mover con el dedo o el ratón.
 * Al soltar se guarda el orden visible en la partida.
 */
/**
 * Pulsación larga sobre una casilla ocupada del tablero 3x3 para mover al
 * personaje a otra casilla. Si la casilla destino está ocupada, se intercambian.
 */
function bindFormationSlotDrag(slot, occupant, slotIndex) {
  if (!occupant) return;

  const LONG_PRESS_MS = 420;
  let timer = null;
  let active = false;
  let startX = 0;
  let startY = 0;
  let pointerId = null;
  let dropIndex = null;

  const cancelTimer = () => {
    if (timer) clearTimeout(timer);
    timer = null;
  };

  const clearTargets = () => {
    document.querySelectorAll('#formation-mini-grid .formation-slot.drag-target').forEach((el) => {
      el.classList.remove('drag-target');
    });
  };

  // Escuchamos en el documento: el tablero puede repintarse y el puntero no
  // debe quedarse pegado a la casilla de origen.
  const onMove = (e) => {
    if (!active || (pointerId !== null && e.pointerId !== pointerId)) return;
    e.preventDefault();
    const grid = document.getElementById('formation-mini-grid');
    const node = document.elementFromPoint(e.clientX, e.clientY);
    const target = node && node.closest ? node.closest('.formation-slot') : null;
    clearTargets();
    dropIndex = null;
    if (!grid || !target || target === slot || target.parentElement !== grid) return;
    dropIndex = Number(target.dataset.slot);
    target.classList.add('drag-target');
  };

  const onTouchMove = (e) => {
    if (active) e.preventDefault();
  };

  const finish = () => {
    cancelTimer();
    if (!active) return;
    active = false;
    formationDragEndAt = Date.now();
    slot.classList.remove('is-dragging');
    document.body.classList.remove('formation-reordering');
    clearTargets();
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerup', finish);
    document.removeEventListener('pointercancel', finish);
    document.removeEventListener('touchmove', onTouchMove);

    if (dropIndex !== null && dropIndex !== slotIndex) {
      const res = deployUnit(occupant.charId, dropIndex);
      if (!res.ok) {
        playError();
        showModal('Aviso táctico', `<p>${res.msg}</p>`);
        return;
      }
      playConfirm();
    }
    renderRoster();
  };

  const startDrag = () => {
    timer = null;
    active = true;
    slot.classList.add('is-dragging');
    document.body.classList.add('formation-reordering');
    document.addEventListener('pointermove', onMove, { passive: false });
    document.addEventListener('pointerup', finish);
    document.addEventListener('pointercancel', finish);
    document.addEventListener('touchmove', onTouchMove, { passive: false });
    playConfirm();
  };

  slot.addEventListener('pointerdown', (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    startX = e.clientX;
    startY = e.clientY;
    pointerId = e.pointerId;
    cancelTimer();
    timer = setTimeout(startDrag, LONG_PRESS_MS);
  });

  // Un movimiento corto antes de tiempo cancela la pulsación larga (es scroll).
  slot.addEventListener('pointermove', (e) => {
    if (active) return;
    if (Math.abs(e.clientX - startX) > 8 || Math.abs(e.clientY - startY) > 8) cancelTimer();
  });

  slot.addEventListener('pointerup', cancelTimer);
  slot.addEventListener('pointercancel', cancelTimer);
  slot.addEventListener('pointerleave', () => {
    if (!active) cancelTimer();
  });
}

/**
 * Renderiza el Cuartel de unidades del jugador y el editor de formación 3x3.
 */
export function renderRoster() {
  renderFormationEditor();
  renderRosterToolbar();

  const grid = document.getElementById('roster-grid');
  grid.innerHTML = '';

  for (const unit of getRosterDisplayUnits()) {
    const tpl = getCharacterTemplate(unit.charId);
    if (!tpl) continue;
    const stats = calculateUnitStats(unit);
    const nextCost = unit.level * 200;
    const gridPos = getUnitGridPos(unit.charId);
    const isDeployed = gridPos !== null && gridPos >= 0;
    const coords = isDeployed ? getGridCoordinates(gridPos) : null;
    const isLeader = getActiveTeamLeaderId() === unit.charId;
    const ascendCost = unit.stars < MAX_STARS ? ascensionShardCost(unit.stars) : 0;
    const shardsLeft = shardsToMaxStars(unit);

    const card = document.createElement('div');
    card.className = `char-card${isLeader ? ' is-leader' : ''}`;
    card.dataset.element = tpl.element;
    card.dataset.charId = unit.charId;
    card.innerHTML = `
      <div class="char-card-top">
        <span class="rarity-badge rarity-${tpl.rarity}">${tpl.rarity} · ${ELEMENT_ICONS[tpl.element]} ${tpl.element}</span>
        <span style="color: var(--accent-gold)">${'★'.repeat(unit.stars)}</span>
      </div>
      <div class="char-parade">
        <div class="char-portrait">${tpl.avatar}</div>
        <div class="char-ident">
          <strong>${isLeader ? '<span class="leader-crown" title="Líder del equipo activo">👑</span> ' : ''}${tpl.name}</strong> <small style="color:var(--text-muted)">(Nv.${unit.level})</small>
          <div class="char-stats-mini">
            <span>❤️ HP ${stats.hp}</span>
            <span>⚔️ ATK ${stats.atk}</span>
            <span>🛡️ DEF ${stats.def}</span>
            <span>💚 CUR ${stats.heal}</span>
          </div>
        </div>
      </div>
      <div class="char-body">
        <div class="char-terrain">🏔️ ${tpl.terrainSkill.desc}</div>
        <div class="char-skill">✨ <strong>${tpl.skillName}</strong> (${tpl.skillCost} SP): ${tpl.skillDesc}</div>
        <div class="char-leader">👑 ${tpl.leaderSkill.desc}</div>
        <div class="shard-row">🧩 Fragmentos: <strong>${unit.shards}</strong>${
          unit.stars < MAX_STARS
            ? ` · Ascender: ${ascendCost} · Faltan ${Math.max(0, shardsLeft - unit.shards)} para el máximo`
            : ' · Ascensión al máximo'
        }</div>
      </div>
      <div class="char-card-actions">
        <div class="char-card-row">
          <button class="btn-primary lvl-btn" data-lvl="${unit.charId}" title="Subir al nivel ${unit.level + 1} por ${nextCost} de oro">
            <span class="lvl-btn-main">⬆️ Nivel</span>
            <span class="lvl-btn-cost">💰 ${nextCost}</span>
          </button>
          <button class="btn-accent lvl-btn" data-ascend="${unit.charId}" ${
            unit.stars >= MAX_STARS || unit.shards < ascendCost ? 'disabled' : ''
          }>${unit.stars >= MAX_STARS ? '★ Estrellas<br />al máximo' : `<span class="lvl-btn-main">⭐ Ascender</span><span class="lvl-btn-cost">🧩 ${ascendCost}</span>`}</button>
        </div>
        <div class="char-card-row">
          <button class="btn-ghost deploy-btn" data-deploy="${unit.charId}">${isDeployed ? COL_LABELS[coords.colName] : 'Desplegar'}</button>
          <button class="btn-ghost" data-ult="${unit.charId}" title="Ver la habilidad definitiva">📖</button>
          <button class="btn-ghost" data-sec="${unit.charId}" ${isDeployed ? '' : 'disabled'} title="${isDeployed ? 'Fijar como Líder del equipo activo' : 'Solo un personaje del equipo activo puede ser Líder'}">👑</button>
        </div>
      </div>
    `;

    card.querySelector('[data-lvl]').addEventListener('click', (e) => {
      e.stopPropagation();
      handleLevelUp(unit.charId);
    });
    card.querySelector('[data-ascend]').addEventListener('click', (e) => {
      e.stopPropagation();
      handleAscend(unit.charId);
    });
    card.querySelector('[data-ult]').addEventListener('click', (e) => {
      e.stopPropagation();
      showUltimateInfo(tpl);
    });
    card.querySelector('[data-deploy]').addEventListener('click', (e) => {
      e.stopPropagation();
      selectForDeploy(unit.charId);
    });
    card.querySelector('[data-sec]').addEventListener('click', (e) => {
      e.stopPropagation();
      setActiveLeader(unit.charId);
    });

    // En móvil la carta es un resumen: al tocarla se abre la ficha con las acciones.
    card.addEventListener('click', (e) => {
      if (!isMobileLayout()) return;
      if (e.target.closest('button')) return;
      openCharacterSheet(unit.charId);
    });

    grid.appendChild(card);
  }
}

/* ==========================================================================
ACCIONES COMPARTIDAS — las usan las cartas de escritorio y la ficha de móvil
========================================================================== */

/**
 * Sube un nivel a la unidad. Con fromSheet la ficha abierta se repinta con los datos nuevos.
 */
function handleLevelUp(charId, fromSheet = false) {
  const res = levelUpUnit(charId);
  if (!res.ok) {
    playError();
    showModal('Recursos insuficientes', `<p>${res.msg}</p>`);
    return;
  }
  playLevelUp();
  updateTopBar();
  renderRoster();
  if (fromSheet && isMobileLayout()) openCharacterSheet(charId);
}

/**
 * Gasta fragmentos para subir estrellas y avisa del nuevo nivel de estrellas.
 */
function handleAscend(charId) {
  const tpl = getCharacterTemplate(charId);
  const res = ascendUnitWithShards(charId);
  if (!res.ok) {
    playError();
    showModal('Fragmentos insuficientes', `<p>${res.msg}</p>`);
    return;
  }
  playAscend();
  // La siguiente ascensión cuesta más: se refresca la carta completa.
  renderRoster();
  showModal(
    '¡Ascensión completada!',
    `<p><strong>${tpl ? tpl.name : 'La unidad'}</strong> subió a <strong>${res.newStars}★</strong> y sus estadísticas mejoraron.</p>`
  );
}

/**
 * Marca una unidad para colocarla en el tablero de formación.
 */
function selectForDeploy(charId) {
  selectedFormationCharId = charId;
  playDeploy();
  closeModal();
  renderFormationEditor();
  if (isMobileLayout()) {
    const panel = document.getElementById('formation-editor-panel');
    if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

/**
 * Fija la unidad como Líder (representante del Inicio).
 */
function setActiveLeader(charId) {
  const tpl = getCharacterTemplate(charId);
  const res = setTeamLeader(charId);
  if (!res.ok) {
    playError();
    showModal('Líder no válido', `<p>${res.msg}</p>`);
    return;
  }
  playConfirm();
  renderLobbySecretary();
  renderRoster();
  showModal(
    'Líder actualizado',
    `<p><strong>${tpl.name}</strong> ahora es el Líder del equipo ${getActiveTeamIndex() + 1} y aplica <strong>${tpl.leaderSkill.desc}</strong> en combate.</p>`
  );
}

/**
 * Ficha completa de un personaje en móvil: datos, y aquí sí, los botones de acción.
 */
export function openCharacterSheet(charId) {
  const state = getState();
  const unit = state.ownedUnits.find((u) => u.charId === charId);
  const tpl = getCharacterTemplate(charId);
  if (!unit || !tpl) return;

  const stats = calculateUnitStats(unit);
  const nextCost = unit.level * 200;
  const gridPos = getUnitGridPos(charId);
  const isDeployed = gridPos !== null && gridPos >= 0;
  const coords = isDeployed ? getGridCoordinates(gridPos) : null;
  const ascendCost = unit.stars < MAX_STARS ? ascensionShardCost(unit.stars) : 0;
  const canAscend = unit.stars < MAX_STARS && unit.shards >= ascendCost;
  const isLeader = getActiveTeamLeaderId() === charId;

  showModal(
    `${tpl.avatar} ${tpl.name}`,
    `
    <div class="char-sheet">
      <div class="char-sheet-top">
        <span class="rarity-badge rarity-${tpl.rarity}">${tpl.rarity} · ${ELEMENT_ICONS[tpl.element]} ${tpl.element}</span>
        <span style="color:var(--accent-gold)">${'★'.repeat(unit.stars)}</span>
        <span class="char-sheet-level">Nv.${unit.level}${isLeader ? ' · 👑 Líder' : ''}</span>
      </div>
      <div class="char-stats-mini">
        <span>❤️ HP ${stats.hp}</span>
        <span>⚔️ ATK ${stats.atk}</span>
        <span>🛡️ DEF ${stats.def}</span>
        <span>💚 CUR ${stats.heal}</span>
      </div>
      <div class="char-sheet-lines">
        <div class="char-terrain">🏔️ ${tpl.terrainSkill.desc}</div>
        <div class="char-skill">✨ <strong>${tpl.skillName}</strong> (${tpl.skillCost} SP): ${tpl.skillDesc}</div>
        <div class="char-leader">👑 ${tpl.leaderSkill.desc}</div>
        <div class="shard-row">🧩 Fragmentos: <strong>${unit.shards}</strong>${
          unit.stars < MAX_STARS
            ? ` · Ascender: ${ascendCost} · Faltan ${Math.max(0, shardsToMaxStars(unit) - unit.shards)} para el máximo`
            : ' · Ascensión al máximo'
        }</div>
        <div class="shard-row">📌 ${isDeployed ? `En el tablero: ${COL_LABELS[coords.colName]}` : 'Sin desplegar'}</div>
      </div>
      <div class="sheet-actions">
        <button class="btn-primary" data-sheet-lvl>⬆️ Nivel · 💰 ${nextCost}</button>
        <button class="btn-accent" data-sheet-asc ${canAscend ? '' : 'disabled'}>${
          unit.stars >= MAX_STARS ? '★ Estrellas al máximo' : `⭐ Ascender · 🧩 ${ascendCost}`
        }</button>
        <button class="btn-ghost" data-sheet-deploy>🧭 ${isDeployed ? 'Mover en el tablero' : 'Desplegar'}</button>
        <button class="btn-ghost" data-sheet-ult>📖 Definitiva</button>
        <button class="btn-ghost" data-sheet-sec ${isLeader || !isDeployed ? 'disabled' : ''}>👑 ${
          isLeader ? 'Ya es Líder' : isDeployed ? 'Fijar Líder' : 'Solo del equipo activo'
        }</button>
      </div>
    </div>`,
    'modal-sheet'
  );

  const box = document.getElementById('modal-content');
  box.querySelector('[data-sheet-lvl]').addEventListener('click', () => handleLevelUp(charId, true));
  box.querySelector('[data-sheet-asc]').addEventListener('click', () => handleAscend(charId));
  box.querySelector('[data-sheet-deploy]').addEventListener('click', () => selectForDeploy(charId));
  box.querySelector('[data-sheet-ult]').addEventListener('click', () => showUltimateInfo(tpl));
  box.querySelector('[data-sheet-sec]').addEventListener('click', () => setActiveLeader(charId));
}

/**
 * Muestra el detalle de la habilidad definitiva: coste, potencia y zona de impacto.
 */
function showUltimateInfo(tpl) {
  const zone = new Set(getPatternCells(tpl.skillPattern));
  const cells = Array.from(
    { length: 9 },
    (_, i) => `<div class="ult-cell ${zone.has(i) ? 'on' : ''}"></div>`
  ).join('');

  showModal(
    `${tpl.avatar} ${tpl.name} — Definitiva`,
    `<div class="ult-preview">
      <div class="ult-grid">${cells}</div>
      <div>
        <p style="margin:0 0 .4rem"><strong>✨ ${tpl.skillName}</strong></p>
        <p style="margin:0 0 .3rem">Coste: <strong>${tpl.skillCost} SP</strong> · Potencia: <strong>${Math.round(
          tpl.skillPower * 100
        )}%</strong> del ATK</p>
        <p style="margin:0 0 .3rem">${tpl.skillDesc}</p>
        <p style="margin:0;font-size:.82rem;color:var(--text-muted)">Las casillas doradas muestran la zona que golpea. Terreno: ${tpl.terrainSkill.desc}</p>
      </div>
    </div>`
  );
}

/**
 * Renderiza el editor interactivo de formación 3x3 previa al combate.
 */
function renderFormationEditor() {
  const panel = document.getElementById('formation-editor-panel');
  if (!panel) return;

  const teamIndex = getActiveTeamIndex();
  const team = getActiveTeam();
  const members = getActiveTeamMembers();
  const deployedCount = members.length;
  const leaderId = getActiveTeamLeaderId();
  const selectedTpl = selectedFormationCharId ? getCharacterTemplate(selectedFormationCharId) : null;

  const teamTabs = Array.from({ length: TEAM_COUNT }, (_, i) => {
    const count = countTeamMembers(i);
    return `<button type="button" class="team-tab${i === teamIndex ? ' active' : ''}" data-team="${i}" role="tab" aria-selected="${i === teamIndex}" title="Equipo ${i + 1} · ${count}/5 unidades">
      <span class="team-tab-num">${i + 1}</span>
      <span class="team-tab-count">${count}/5</span>
    </button>`;
  }).join('');

  panel.innerHTML = `
    <div class="team-switcher" role="tablist" aria-label="Equipos">${teamTabs}</div>
    <div id="formation-mini-grid" class="formation-mini-grid"></div>
    <div>
      <h3>Equipo ${teamIndex + 1} (${deployedCount}/5 unidades)</h3>
      <p style="font-size:0.85rem;color:var(--text-muted);margin:0.35rem 0">
        Izq: <strong>Retaguardia (DEF +5%)</strong> · Centro: <strong>Centro (CUR +5%)</strong> · Der: <strong>Vanguardia (ATK +5%)</strong>
      </p>
      <p style="font-size:0.85rem;color:#e5cfa2">
        ${
          selectedTpl
            ? `Seleccionada: <strong>${selectedTpl.name}</strong> (${selectedTpl.terrainSkill.desc}). Elige una casilla en el tablero.`
            : 'Pulsa <strong>"Desplegar"</strong> en una carta abajo para asignarla. Mantén pulsado un personaje del tablero para moverlo a otra casilla, o haz clic en él para retirarlo.'
        }
      </p>
      <p style="font-size:0.85rem;color:#f0d79a">
        ${leaderId ? `👑 Líder: <strong>${getCharacterTemplate(leaderId)?.name || '—'}</strong>` : '👑 Equipo vacío: el primer personaje que entre será el Líder.'}
      </p>
    </div>
  `;

  panel.querySelectorAll('.team-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      const next = Number(tab.dataset.team);
      if (next === getActiveTeamIndex()) return;
      selectedFormationCharId = null;
      playConfirm();
      setActiveTeam(next);
      renderRoster();
    });
  });

  const miniGrid = panel.querySelector('#formation-mini-grid');
  for (let i = 0; i < 9; i++) {
    const coords = getGridCoordinates(i);
    const occupant = members.find((m) => m.gridPos === i);
    const slot = document.createElement('div');
    slot.className = 'formation-slot';
    slot.dataset.slot = String(i);
    if (occupant) slot.classList.add('occupied');
    if (selectedFormationCharId) slot.classList.add('target-highlight');

    if (occupant) {
      const tpl = getCharacterTemplate(occupant.charId);
      const isLeader = occupant.charId === leaderId;
      slot.dataset.element = tpl.element;
      if (isLeader) slot.classList.add('leader-slot');
      slot.style.borderColor = ELEMENT_COLORS[tpl.element] || 'var(--accent-gold)';
      slot.innerHTML = `<span class="slot-crown">${isLeader ? '👑' : ''}</span><span style="font-size:1.3rem">${tpl.avatar}</span><strong>${isLeader ? '👑 ' : ''}${tpl.name}</strong><small style="font-size:0.64rem;color:var(--text-muted)">${COL_LABELS[coords.colName]}</small>`;
    } else {
      slot.innerHTML = `<span style="color:var(--text-muted);font-size:0.66rem">${COL_LABELS[coords.colName]}</span><small style="color:rgba(182,162,132,0.7);font-size:0.62rem">${COL_HINTS[coords.colName]}</small>`;
    }

    bindFormationSlotDrag(slot, occupant, i);

    slot.addEventListener('click', () => {
      // Tras mover con pulsación larga no se retira al personaje.
      if (Date.now() - formationDragEndAt < 350) return;
      if (selectedFormationCharId) {
        const res = deployUnit(selectedFormationCharId, i);
        if (!res.ok) {
          playError();
          showModal('Aviso táctico', `<p>${res.msg}</p>`);
          return;
        }
        playDeploy();
        selectedFormationCharId = null;
        renderRoster();
      } else if (occupant) {
        const res = undeployUnit(occupant.charId);
        if (!res.ok) {
          playError();
          showModal('Aviso táctico', `<p>${res.msg}</p>`);
          return;
        }
        playConfirm();
        renderRoster();
      }
    });

    miniGrid.appendChild(slot);
  }
}

/**
 * Renderiza la lista de niveles de combate. Cada tarjeta arranca su batalla.
 */
export function renderStageSelect(onPick) {
  const box = document.getElementById('combat-stage-select');
  if (!box) return;

  const cleared = getState().clearedStages || [];
  const totalStages = STAGE_LEVELS.length;
  const doneStages = STAGE_LEVELS.filter((s) => cleared.includes(s.id)).length;

  const buildCard = (level) => {
    const index = level.index;
    const unlocked = isStageUnlocked(index, cleared);
    const isCleared = cleared.includes(level.id);
    const waves = level.waves
      .map((w) => `<li>${w.name} · ${w.enemies.length} enemigo(s)</li>`)
      .join('');
    const enemies = level.waves
      .flatMap((w) => w.enemies)
      .slice(0, 8)
      .map((e) => `<span title="${e.name}">${e.avatar}</span>`)
      .join('');
    const status = isCleared
      ? '<span class="stage-status done">✅ Completado</span>'
      : unlocked
      ? '<span class="btn-primary stage-play">⚔️ Jugar</span>'
      : '<span class="stage-status locked">🔒 Completa el nivel anterior</span>';

    return `<button type="button" class="stage-card${unlocked ? '' : ' is-locked'}${
      isCleared ? ' is-cleared' : ''
    }" data-stage="${index}"${unlocked ? '' : ' disabled'}>
      <div class="stage-card-top">
        <span class="stage-card-num">Nivel ${level.code}</span>
        <span class="stage-difficulty" title="Dificultad">${'◆'.repeat(level.difficulty)}${'◇'.repeat(5 - level.difficulty)}</span>
      </div>
      <strong class="stage-card-name">${level.name}</strong>
      <small class="stage-card-sub">${level.subtitle} · x${level.multiplier} dificultad</small>
      <span class="stage-enemies">${enemies}</span>
      <ul class="stage-waves">${waves}</ul>
      <span class="stage-reward">🎁 ${level.reward.gold} 💰 · ${level.reward.gems} 💎 · ${level.reward.essence} 💗</span>
      ${status}
    </button>`;
  };

  const actHtml = ACTS.map((act) => {
    const chaptersHtml = act.chapters
      .map((chapter) => {
        const done = chapter.stages.filter((s) => cleared.includes(s.id)).length;
        const cards = chapter.stages.map(buildCard).join('');
        return `<section class="stage-chapter">
          <header class="stage-chapter-head">
            <div>
              <span class="stage-chapter-act">Acto ${act.number} · Capítulo ${chapter.number}</span>
              <h3>${chapter.name}</h3>
              <small>${chapter.subtitle}</small>
            </div>
            <span class="stage-chapter-progress">${done}/${chapter.stages.length} completados</span>
          </header>
          <div class="stage-levels">${cards}</div>
        </section>`;
      })
      .join('');

    return `<div class="stage-act">
      <div class="stage-act-head">
        <h2>⚔️ ${act.name}</h2>
        <p>${act.subtitle} Cada capítulo tiene 5 niveles. Un nivel se abre solo al completar el anterior.</p>
        <span class="stage-act-progress">Progreso del acto: ${doneStages}/${totalStages}</span>
      </div>
      ${chaptersHtml}
    </div>`;
  }).join('');

  box.innerHTML = `
    <div class="section-header">
      <h2>⚔️ Elige un nivel</h2>
      <p>Cada nivel tiene tres oleadas. La dificultad sube un poco de nivel a nivel y sube más al cambiar de capítulo.</p>
    </div>
    ${actHtml}
  `;

  box.querySelectorAll('[data-stage]').forEach((card) => {
    card.addEventListener('click', () => {
      if (card.disabled) return;
      playConfirm();
      onPick(Number(card.dataset.stage));
    });
  });
}

/**
 * Renderiza la pantalla del Santuario de Intimidad y capítulos desbloqueables.
 */
export function renderIntimacyScreen() {
  const state = getState();
  const grid = document.getElementById('intimacy-grid');
  grid.innerHTML = '';

  for (const unit of state.ownedUnits) {
    const tpl = getCharacterTemplate(unit.charId);
    if (!tpl) continue;
    const atMaxIntimacy = unit.intimacyLevel >= MAX_INTIMACY_LEVEL;
    const giftCost = intimacyGiftCost(unit);
    const heartsLeft = intimacyHeartsLeft(unit);
    const heartsOwned = state.resources.affectionEssence;
    const heartsToMax = intimacyHeartsToMax(unit);
    const allHearts = Math.min(heartsOwned, heartsToMax);
    const expPct = atMaxIntimacy
      ? 100
      : Math.max(0, Math.min(100, (unit.intimacyExp / Math.max(1, giftCost)) * 100));
    const scenesHtml = tpl.intimacyScenes
      .map((sc) => {
        const unlocked = unit.intimacyLevel >= sc.level;
        return unlocked
          ? `<button class="btn-accent" data-scene="${sc.level}">📖 ${sc.title}</button>`
          : `<button class="btn-ghost" disabled>🔒 Requiere Vínculo Nv.${sc.level}</button>`;
      })
      .join('');

    const card = document.createElement('div');
    card.className = 'char-card';
    card.dataset.element = tpl.element;
    card.innerHTML = `
      <div class="char-card-top">
        <strong>${tpl.name}</strong>
        <span>💗 Vínculo Nv.${unit.intimacyLevel}/${MAX_INTIMACY_LEVEL}</span>
      </div>
      <div class="char-portrait">${tpl.avatar}</div>
      <div class="intimacy-meter">
        <div class="intimacy-fill" style="width:${expPct}%"></div>
      </div>
      <div class="intimacy-exp-line">
        <span>${atMaxIntimacy ? 'Vínculo completo' : `${unit.intimacyExp} / ${giftCost} 💗`}</span>
        <span>${atMaxIntimacy ? '💞' : `Faltan ${heartsLeft} 💗`}</span>
      </div>
      <div class="intimacy-actions">
        ${
          atMaxIntimacy
            ? '<button class="btn-primary" disabled>💞 Vínculo al máximo</button>'
            : `
          <button class="btn-ghost" data-gift="5" ${heartsOwned < 1 ? 'disabled' : ''}>+5 💗</button>
          <button class="btn-primary" data-gift="left" ${heartsLeft < 1 || heartsOwned < 1 ? 'disabled' : ''}>
            Completar nivel (${heartsLeft} 💗)
          </button>
          <button class="btn-accent" data-gift="all" ${allHearts < 1 ? 'disabled' : ''}>
            Dar todo (${allHearts} 💗)
          </button>`
        }
      </div>
      <div class="intimacy-scenes">
        ${scenesHtml}
      </div>
    `;

    card.querySelectorAll('[data-gift]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        handleGift(unit.charId, btn.dataset.gift);
      });
    });

    card.querySelectorAll('[data-scene]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        showIntimacyScene(unit.charId, Number(btn.dataset.scene));
      });
    });

    // En móvil la carta es un resumen: al tocarla se abre la ficha de vínculo.
    card.addEventListener('click', (e) => {
      if (!isMobileLayout()) return;
      if (e.target.closest('button')) return;
      openIntimacySheet(unit.charId);
    });

    grid.appendChild(card);
  }
}

/**
 * Entrega Esencia de Vínculo. Con fromSheet la ficha de móvil se repinta.
 */
function handleGift(charId, mode, fromSheet = false) {
  const state = getState();
  const unit = state.ownedUnits.find((u) => u.charId === charId);
  const tpl = getCharacterTemplate(charId);
  if (!unit || !tpl) return;

  const heartsLeft = intimacyHeartsLeft(unit);
  const allHearts = Math.min(state.resources.affectionEssence, intimacyHeartsToMax(unit));
  const amount = mode === 'left' ? heartsLeft : mode === 'all' ? allHearts : 5;
  const res = giftIntimacyEssence(charId, amount);
  if (!res.ok) {
    playError();
    showModal('Aviso', `<p>${res.msg}</p>`);
    return;
  }
  updateTopBar();
  renderIntimacyScreen();
  if (res.leveledUp) playHeartLevelUp();
  else playHeart();
  if (res.leveledUp) {
    showModal('¡Vínculo Fortalecido!', `<p>Tu afinidad con <strong>${tpl.name}</strong> ha subido a <strong>Nivel ${res.newLevel}</strong>.</p>`);
  } else if (fromSheet) {
    openIntimacySheet(charId);
  }
}

/**
 * Abre el capítulo de vínculo desbloqueado.
 */
function showIntimacyScene(charId, level) {
  const tpl = getCharacterTemplate(charId);
  const scene = tpl?.intimacyScenes.find((s) => s.level === level);
  if (!scene) return;
  playConfirm();
  showModal(`${tpl.name} — ${scene.title}`, `<div class="scene-dialogue-box">${scene.text}</div>`);
}

/**
 * Ficha de vínculo en móvil: nivel, progreso, regalos y capítulos.
 */
export function openIntimacySheet(charId) {
  const state = getState();
  const unit = state.ownedUnits.find((u) => u.charId === charId);
  const tpl = getCharacterTemplate(charId);
  if (!unit || !tpl) return;

  const atMax = unit.intimacyLevel >= MAX_INTIMACY_LEVEL;
  const giftCost = intimacyGiftCost(unit);
  const heartsLeft = intimacyHeartsLeft(unit);
  const heartsOwned = state.resources.affectionEssence;
  const allHearts = Math.min(heartsOwned, intimacyHeartsToMax(unit));
  const expPct = atMax
    ? 100
    : Math.max(0, Math.min(100, (unit.intimacyExp / Math.max(1, giftCost)) * 100));
  const scenesHtml = tpl.intimacyScenes
    .map((sc) =>
      unit.intimacyLevel >= sc.level
        ? `<button class="btn-accent" data-sheet-scene="${sc.level}">📖 ${sc.title}</button>`
        : `<button class="btn-ghost" disabled>🔒 Requiere Vínculo Nv.${sc.level}</button>`
    )
    .join('');

  const giftsHtml = atMax
    ? '<button class="btn-primary" disabled>💞 Vínculo al máximo</button>'
    : `
      <button class="btn-ghost" data-sheet-gift="5" ${heartsOwned < 1 ? 'disabled' : ''}>+5 💗</button>
      <button class="btn-primary" data-sheet-gift="left" ${heartsLeft < 1 || heartsOwned < 1 ? 'disabled' : ''}>Completar nivel (${heartsLeft} 💗)</button>
      <button class="btn-accent" data-sheet-gift="all" ${allHearts < 1 ? 'disabled' : ''}>Dar todo (${allHearts} 💗)</button>`;

  showModal(
    `${tpl.avatar} ${tpl.name}`,
    `
    <div class="char-sheet">
      <div class="char-sheet-top">
        <span class="rarity-badge rarity-${tpl.rarity}">${tpl.rarity} · ${ELEMENT_ICONS[tpl.element]} ${tpl.element}</span>
        <span class="char-sheet-level">💗 Vínculo Nv.${unit.intimacyLevel}/${MAX_INTIMACY_LEVEL}</span>
      </div>
      <div class="intimacy-meter">
        <div class="intimacy-fill" style="width:${expPct}%"></div>
      </div>
      <div class="intimacy-exp-line">
        <span>${atMax ? 'Vínculo completo' : `${unit.intimacyExp} / ${giftCost} 💗`}</span>
        <span>${atMax ? '💞' : `Faltan ${heartsLeft} 💗`}</span>
      </div>
      <div class="sheet-actions">${giftsHtml}</div>
      <div class="intimacy-scenes">${scenesHtml}</div>
    </div>`,
    'modal-sheet'
  );

  const box = document.getElementById('modal-content');
  box.querySelectorAll('[data-sheet-gift]').forEach((btn) => {
    btn.addEventListener('click', () => handleGift(charId, btn.dataset.sheetGift, true));
  });
  box.querySelectorAll('[data-sheet-scene]').forEach((btn) => {
    btn.addEventListener('click', () => showIntimacyScene(charId, Number(btn.dataset.sheetScene)));
  });
}

function isPointInRect(x, y, rect, pad = 0) {
  return (
    x >= rect.left - pad &&
    x <= rect.right + pad &&
    y >= rect.top - pad &&
    y <= rect.bottom + pad
  );
}

function highlightEnemyPreviewDirect(pattern) {
  const cells = document.querySelectorAll('#enemy-grid .grid-cell');
  const activeSet = new Set(pattern ? getPatternCells(pattern) : []);
  cells.forEach((cell, idx) => {
    cell.classList.toggle('player-target-preview', activeSet.has(idx));
  });
}

/**
 * Dirección del gesto: cualquier deslizamiento hacia arriba activa Skill y
 * cualquier deslizamiento hacia abajo activa Charge, aunque se pase del botón.
 */
function resolveSwipeIntent(session, x, y) {
  if (!session) return null;
  const skillRect = session.skillEl?.getBoundingClientRect();
  const chargeRect = session.chargeEl?.getBoundingClientRect();
  if (skillRect && isPointInRect(x, y, skillRect, 6)) return 'skill';
  if (chargeRect && isPointInRect(x, y, chargeRect, 6)) return 'charge';
  const dy = y - session.startY;
  if (dy <= -SWIPE_ACTION_PX) return 'skill';
  if (dy >= SWIPE_ACTION_PX) return 'charge';
  return null;
}

function setSessionAction(session, action, unit) {
  if (!session) return;
  session.hoveredAction = action;
  session.skillEl?.classList.toggle('hovered-selected', action === 'skill');
  session.chargeEl?.classList.toggle('hovered-selected', action === 'charge');
  if (action === 'skill' && !skillHasNoEnemyTarget(unit?.skillPattern)) {
    highlightEnemyPreviewDirect(unit?.skillPattern);
  } else {
    highlightEnemyPreviewDirect(null);
  }
}

/**
 * Barras de vida y Overkill con drenaje progresivo.
 * Cada golpe fija el valor nuevo y la barra recorre el camino desde el valor que
 * se ve ahora mismo. Si llegan más golpes, el recorrido continúa y acumula.
 */
function startHpDrainLoop() {
  if (hpDrainRaf !== null) return;
  const step = () => {
    hpDrainRaf = null;
    const now = performance.now();
    let active = false;
    let finishedHpBar = false;
    for (const [key, anim] of [...hpDrainAnims]) {
      const t = anim.duration > 0 ? Math.min(1, (now - anim.t0) / anim.duration) : 1;
      const value = anim.from + (anim.to - anim.from) * t;
      anim.paint(value);
      if (t < 1) {
        active = true;
      } else {
        hpDrainAnims.delete(key);
        // Al terminar la vida de un enemigo hay que pasar a su barra de Overkill.
        if (key.endsWith(':hp')) {
          finishedHpBar = true;
          // El enemigo no desaparece hasta que su barra de vida termina de bajar.
          notifyHpBarSettled(key.slice(2, -3));
        }
      }
    }
    if (active) hpDrainRaf = requestAnimationFrame(step);
    if (finishedHpBar && lastBattleRef) renderCombatField(lastBattleRef);
  };
  hpDrainRaf = requestAnimationFrame(step);
}

/** Valor que se está viendo ahora mismo para una clave de barra. */
function currentDrainValue(key, fallback) {
  const anim = hpDrainAnims.get(key);
  if (!anim) return fallback;
  const t =
    anim.duration > 0 ? Math.min(1, (performance.now() - anim.t0) / anim.duration) : 1;
  return anim.from + (anim.to - anim.from) * t;
}

function setHpDrainValue(key, target, paint, fromValue = null) {
  const now = performance.now();
  const prev = hpDrainAnims.get(key);
  let current;

  if (prev) {
    const t = prev.duration > 0 ? Math.min(1, (now - prev.t0) / prev.duration) : 1;
    current = prev.from + (prev.to - prev.from) * t;
  } else if (fromValue !== null) {
    current = fromValue;
  } else if (hpLastShown.has(key)) {
    // Un golpe nuevo continúa desde el último valor visible de la barra.
    current = hpLastShown.get(key);
  } else {
    current = target;
  }

  hpLastShown.set(key, target);

  // Si la barra ya va hacia este mismo valor, solo se actualiza el modo de pintar.
  if (prev && Math.abs(prev.to - target) < 0.001) {
    // El contenido de la casilla puede haberse vuelto a pintar: hay que
    // aplicar el ancho ya mismo para no ver la barra llena un fotograma.
    prev.paint = paint;
    paint(current);
    return;
  }

  const distance = Math.abs(target - current);
  if (distance < 0.4) {
    hpDrainAnims.delete(key);
    paint(target);
    return;
  }

  hpDrainAnims.set(key, {
    from: current,
    to: target,
    t0: now,
    duration: drainDurationMsFor(distance),
    paint
  });
  paint(current);
  startHpDrainLoop();
}

/**
 * Símbolo de efectividad del tipo de un personaje contra el enemigo marcado.
 */
function buildEffectivenessMark(attackerElement, enemy, compact = false) {
  if (!enemy) return '';
  const mult = getElementalMultiplier(attackerElement, enemy.element);
  if (mult > 1) {
    return `<span class="effect-mark strong" title="${attackerElement} es muy eficaz contra ${enemy.element} (×${mult})">▲${
      compact ? '' : ' Muy eficaz'
    }</span>`;
  }
  if (mult < 1) {
    return `<span class="effect-mark weak" title="${attackerElement} es poco eficaz contra ${enemy.element} (×${mult})">▼${
      compact ? '' : ' Poco eficaz'
    }</span>`;
  }
  return '';
}

/**
 * Sincroniza los orbes de botín: salen del enemigo y vuelan hasta la aliada.
 * El recurso solo se suma a la aliada cuando el orbe llega (lo hace combat.js).
 */
function syncLootOrbs(battle) {
  const layer = document.getElementById('loot-orb-layer');
  if (!layer) return;
  const now = Date.now();
  const orbs = Array.isArray(battle.orbs) ? battle.orbs : [];
  const activeIds = new Set(orbs.map((o) => o.id));

  for (const orb of orbs) {
    let node = lootOrbNodes.get(orb.id);
    if (!node) {
      const enemyGrid = document.getElementById('enemy-grid');
      const allyGrid = document.getElementById('ally-grid');
      if (!enemyGrid || !allyGrid) continue;
      const fromEl = enemyGrid.querySelector(`[data-cell-index="${orb.fromPos}"]`);
      const ally = battle.allies.find((a) => a.charId === orb.toCharId);
      const toEl = ally ? allyGrid.querySelector(`[data-cell-index="${ally.pos}"]`) : null;
      if (!fromEl || !toEl) continue;

      const fromRect = fromEl.getBoundingClientRect();
      const toRect = toEl.getBoundingClientRect();
      // El orbe nace en el punto exacto donde cayó la partícula y se queda
      // ahí quieto hasta que le toca volar: nunca desaparece antes de tiempo.
      const fromX = Number.isFinite(orb.fromX) ? orb.fromX : 50;
      const fromY = Number.isFinite(orb.fromY) ? orb.fromY : 50;
      node = document.createElement('div');
      node.className = `loot-orb ${orb.kind}`;
      node.textContent = orb.kind === 'heal' ? '✚' : '✦';
      node.style.left = `${fromRect.left + (fromRect.width * fromX) / 100}px`;
      node.style.top = `${fromRect.top + (fromRect.height * fromY) / 100}px`;
      node.dataset.launched = '0';
      orbTargets.set(orb.id, {
        left: `${toRect.left + toRect.width / 2}px`,
        top: `${toRect.top + toRect.height / 2}px`
      });
      layer.appendChild(node);
      lootOrbNodes.set(orb.id, node);
    }

    // La partícula espera en su sitio hasta su turno; entonces vuela desde
    // ese mismo punto, sin fundirse ni reaparecer.
    if (node.dataset.launched === '1' || now < orb.startAt) continue;
    node.dataset.launched = '1';
    const target = orbTargets.get(orb.id);
    if (!target) continue;
    node.style.transitionDuration = `${Math.max(120, orb.arriveAt - now)}ms`;
    requestAnimationFrame(() => {
      node.style.left = target.left;
      node.style.top = target.top;
    });
  }

  for (const [id, node] of [...lootOrbNodes]) {
    if (!activeIds.has(id)) {
      node.remove();
      lootOrbNodes.delete(id);
      orbTargets.delete(id);
    }
  }

  if (orbs.length > 0) {
    ensureOrbSyncTicker(battle);
  }
}

function ensureOrbSyncTicker(battle) {
  if (orbSyncTimer !== null) return;
  orbSyncTimer = setTimeout(() => {
    orbSyncTimer = null;
    if (!battle || lastBattleRef !== battle) return;
    syncLootOrbs(battle);
  }, 60);
}

function clearLootOrbs() {
  for (const node of lootOrbNodes.values()) node.remove();
  lootOrbNodes.clear();
  orbTargets.clear();
  if (orbSyncTimer !== null) {
    clearTimeout(orbSyncTimer);
    orbSyncTimer = null;
  }
}

/**
 * Muestra los cut-ins de las definitivas en curso. Varios personajes pueden
 * aparecer a la vez antes de que se ejecuten sus técnicas.
 */
function syncUltimateCutIns(battle) {
  const layer = document.getElementById('ultimate-cutin-layer');
  if (!layer) return;
  const now = Date.now();
  const list = Array.isArray(battle.cutins) ? battle.cutins : [];
  const activeIds = new Set(
    list.filter((c) => c.expiresAt > now).map((c) => c.id)
  );

  for (const cutin of list) {
    if (cutin.expiresAt <= now || cutinNodes.has(cutin.id)) continue;
    const el = document.createElement('div');
    el.className = 'ultimate-cutin';
    el.dataset.element = cutin.element;
    el.innerHTML = `
      <div class="cutin-avatar">${cutin.avatar}</div>
      <div class="cutin-info">
        <strong>${cutin.name}</strong>
        <small>✨ ${cutin.skillName}</small>
      </div>
    `;
    layer.appendChild(el);
    cutinNodes.set(cutin.id, el);
    // Respaldo: retira el cut-in aunque la batalla termine antes de tiempo.
    setTimeout(() => {
      el.remove();
      cutinNodes.delete(cutin.id);
    }, 3500);
  }

  for (const [id, el] of [...cutinNodes]) {
    if (!activeIds.has(id)) {
      el.remove();
      cutinNodes.delete(id);
    }
  }
}

function clearUltimateCutIns() {
  for (const el of cutinNodes.values()) el.remove();
  cutinNodes.clear();
}

/**
 * Limpia los elementos de presentación del combate (cut-ins y cartel del atacante).
 */
export function clearCombatPresentation() {
  clearUltimateCutIns();
  clearLootOrbs();
  hpDrainAnims.clear();
  hpLastShown.clear();
  if (hpDrainRaf !== null) {
    cancelAnimationFrame(hpDrainRaf);
    hpDrainRaf = null;
  }
  document.querySelectorAll('.damage-float').forEach((el) => el.remove());
  const spotlightEl = document.getElementById('combat-spotlight');
  if (spotlightEl) {
    spotlightEl.classList.remove('active');
    spotlightEl.innerHTML = '';
  }
  deferredBattleRender = null;
  lastBattleRef = null;
  resetBattleCells();
}

const FX_CLASSES = ['hit-shake', 'hit-flash', 'fusion-burst', 'fusion-state'];
const BASE_CELL_CLASSES = new Set(['grid-cell', 'enemy-cell']);
const battleCells = { ally: null, enemy: null };

/**
 * Crea una sola vez las nueve casillas de un tablero. Cada casilla guarda el
 * contenedor de efectos, el contenido y su última firma de HTML.
 */
function getBattleCells(gridEl, side) {
  const cached = battleCells[side];
  if (cached && cached.grid === gridEl && cached.cells.length === 9) return cached.cells;

  gridEl.innerHTML = '';
  const cells = [];
  for (let i = 0; i < 9; i++) {
    const el = document.createElement('div');
    el.className = side === 'enemy' ? 'grid-cell enemy-cell' : 'grid-cell';
    el.dataset.cellIndex = String(i);

    const fx = document.createElement('div');
    fx.className = 'cell-fx-layer';
    const content = document.createElement('div');
    content.className = 'cell-content';

    el.appendChild(fx);
    el.appendChild(content);
    cells.push({ el, fx, content, sig: '', fxSeq: null });
    gridEl.appendChild(el);
  }

  battleCells[side] = { grid: gridEl, cells };
  return cells;
}

/** Olvida las casillas guardadas (cambio de batalla o salida del combate). */
function resetBattleCells() {
  battleCells.ally = null;
  battleCells.enemy = null;
}

/** Cambia el contenido de una casilla solo cuando cambia de verdad. */
function setCellContent(slot, html) {
  if (slot.sig === html) return;
  slot.sig = html;
  slot.content.innerHTML = html;
}

/** Aplica solo las clases de estado que cambian, sin reiniciar animaciones. */
function syncCellClasses(cellEl, wanted) {
  for (const cls of [...cellEl.classList]) {
    if (BASE_CELL_CLASSES.has(cls) || FX_CLASSES.includes(cls)) continue;
    if (!wanted.has(cls)) cellEl.classList.remove(cls);
  }
  for (const cls of wanted) {
    if (!cellEl.classList.contains(cls)) cellEl.classList.add(cls);
  }
}

/**
 * Destello y sacudida de un golpe. Se lanza una vez por impacto (seq), no en
 * cada repintado, y se retira cuando el efecto caduca.
 */
function applyHitFx(cellEl, fx) {
  const seq = fx ? fx.seq : null;
  if (cellEl._fxSeq === seq) return;
  cellEl._fxSeq = seq;
  for (const cls of FX_CLASSES) cellEl.classList.remove(cls);
  if (cellEl._fxTimer) {
    clearTimeout(cellEl._fxTimer);
    cellEl._fxTimer = null;
  }
  if (!fx) return;

  void cellEl.offsetWidth;
  cellEl.classList.add(fx.fused ? 'fusion-burst' : 'hit-flash');
  cellEl.classList.add('hit-shake');
  if (fx.fused) cellEl.classList.add('fusion-state');

  const remaining = Math.max(0, (fx.expiresAt || 0) - Date.now()) + 40;
  cellEl._fxTimer = setTimeout(() => {
    cellEl._fxTimer = null;
    if (lastBattleRef) renderCombatField(lastBattleRef);
  }, remaining);
}

/**
 * Dibuja las explosiones de definitiva y las partículas de botín de una casilla
 * conservando los nodos ya visibles: no repiten su animación en cada render.
 */
function syncCellFxLayer(fxEl, zones, drops) {
  const keep = new Set();

  for (const zone of zones) {
    const key = `z${zone.id}`;
    keep.add(key);
    if (fxEl.querySelector(`[data-fx="${key}"]`)) continue;
    const node = document.createElement('div');
    node.className = 'zone-burst';
    node.dataset.fx = key;
    node.dataset.element = zone.element;
    fxEl.appendChild(node);
  }

  for (const drop of drops) {
    // Recogida: su orbe ya arrancó desde este mismo punto, así que el orbe la
    // sustituye sin que la partícula desaparezca antes de tiempo.
    if (drop.collectAt && Date.now() >= drop.collectAt) continue;
    const key = `d${drop.id}`;
    keep.add(key);
    if (fxEl.querySelector(`[data-fx="${key}"]`)) continue;
    const node = document.createElement('span');
    node.className = `loot-drop ${drop.kind}`;
    node.dataset.fx = key;
    node.textContent = drop.kind === 'heal' ? '✚' : '✦';
    const x = Number.isFinite(drop.x) ? drop.x : 20 + ((drop.id * 37) % 60);
    const y = Number.isFinite(drop.y) ? drop.y : 40 + ((drop.id * 23) % 45);
    node.style.left = `${x}%`;
    node.style.top = `${y}%`;
    fxEl.appendChild(node);
  }

  for (const node of [...fxEl.children]) {
    const key = node.dataset.fx;
    if (!key || !keep.has(key)) node.remove();
  }
}

/**
 * Lanza un número flotante sobre la casilla indicada (daño, curación, SP, carga...).
 */
function spawnFloatingText(cellEl, text, kind = 'damage', order = 0, delayMs = 0) {
  if (!cellEl) return;
  // La posición se toma de la casilla donde está la unidad en este momento.
  const rect = cellEl.getBoundingClientRect();
  const spawn = () => {
    const el = document.createElement('div');
    el.className = `damage-float ${kind}`;
    el.textContent = text;
    el.style.left = `${rect.left + rect.width / 2}px`;
    el.style.top = `${rect.top + rect.height * 0.4}px`;
    el.style.animationDelay = `${order * 60}ms`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1700 + order * 60);
  };
  if (delayMs > 0) setTimeout(spawn, delayMs);
  else spawn();
}

/**
 * Conecta los controles fieles a Astral Stairways en cada casilla del tablero aliado:
 * - Clic rápido (< 170ms) -> Ataque Normal (al enemigo marcado o al de enfrente)
 * - Mantener pulsado (~170ms) -> Muestra opciones "Skill" (arriba) y "Charge" (abajo):
 *     · Deslizar sobre "Skill" o "Charge" las marca visualmente como seleccionadas.
 *     · Soltar sobre una opción la ejecuta; volver al personaje cancela sin actuar.
 * - Mantener pulsado más tiempo (~680ms) sin salir del personaje -> Arrastrar a otra casilla.
 */
function attachAstralCellGestures(cellEl, cellIndex, getUnit, getIsResolving) {
  const HOLD_MENU_MS = 170;
  const HOLD_DRAG_MS = 680;

  // Las casillas ya no se recrean: se reemplazan los manejadores y se lee el
  // estado actual de la unidad cada vez que llega un evento.
  cellEl.onpointerdown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    const unit = getUnit();
    const isResolving = getIsResolving();
    if (isResolving || activePointerSession) return;

    if (!unit) {
      cellEl.dataset.emptyPress = '1';
      return;
    }

    const cellRect = cellEl.getBoundingClientRect();
    const session = {
      mode: 'pending', // 'pending' | 'menu' | 'dragging'
      hoveredAction: null,
      dropTargetPos: cellIndex,
      leftOriginCell: false,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      cellRect,
      menuTimer: null,
      dragTimer: null,
      menuEl: null,
      skillEl: null,
      chargeEl: null,
      ghostEl: null
    };
    activePointerSession = session;

    try {
      cellEl.setPointerCapture?.(e.pointerId);
    } catch (_) {
      // Ignorar si el puntero no admite captura
    }

    const canSkill = !unit.actedThisTurn && unit.sp >= unit.skillCost;
    const canCharge = !unit.actedThisTurn;

    const openActionMenu = () => {
      if (activePointerSession !== session || session.mode !== 'pending') return;
      session.mode = 'menu';
      cellEl.classList.add('hold-menu-origin');

      const centerX = cellRect.left + cellRect.width / 2;
      const menuWidth = 164;
      const clampedLeft = Math.max(8, Math.min(window.innerWidth - menuWidth - 8, centerX - menuWidth / 2));
      const skillTop = Math.max(8, cellRect.top - 58);
      const chargeTop = Math.min(window.innerHeight - 58, cellRect.bottom + 8);

      const menuEl = document.createElement('div');
      menuEl.className = 'astral-hold-overlay';

      const skillEl = document.createElement('div');
      skillEl.className = `astral-hold-option skill ${canSkill ? '' : 'disabled'}`;
      skillEl.style.left = `${clampedLeft}px`;
      skillEl.style.top = `${skillTop}px`;
      skillEl.style.width = `${menuWidth}px`;
      skillEl.innerHTML = `
        <strong>✨ Skill</strong>
        <small>${canSkill ? `${unit.skillName} (${unit.skillCost} SP)` : unit.actedThisTurn ? 'Ya actuó' : `Falta SP (${unit.sp}/${unit.skillCost})`}</small>
      `;

      const chargeEl = document.createElement('div');
      chargeEl.className = `astral-hold-option charge ${canCharge ? '' : 'disabled'}`;
      chargeEl.style.left = `${clampedLeft}px`;
      chargeEl.style.top = `${chargeTop}px`;
      chargeEl.style.width = `${menuWidth}px`;
      chargeEl.innerHTML = `
        <strong>🔋 Charge</strong>
        <small>${canCharge ? (unit.chargeBuff ? 'Mantiene la carga (+50% / -30%)' : '+50% daño y -30% recibido (sin SP)') : 'Ya actuó'}</small>
      `;

      menuEl.appendChild(skillEl);
      menuEl.appendChild(chargeEl);
      document.body.appendChild(menuEl);

      session.menuEl = menuEl;
      session.skillEl = skillEl;
      session.chargeEl = chargeEl;
    };
    session.openActionMenu = openActionMenu;

    const enterDragMode = () => {
      if (activePointerSession !== session) return;
      if (session.hoveredAction !== null || session.leftOriginCell) return;
      if (!unit.actedThisTurn && session.mode !== 'menu') return;

      session.mode = 'dragging';
      if (session.menuEl) {
        session.menuEl.remove();
        session.menuEl = null;
      }
      highlightEnemyPreviewDirect(null);
      cellEl.classList.remove('hold-menu-origin');
      cellEl.classList.add('drag-source');

      const ghostEl = document.createElement('div');
      ghostEl.className = 'astral-drag-ghost';
      ghostEl.innerHTML = `<span>${unit.avatar}</span><strong>${unit.name}</strong>`;
      ghostEl.style.left = `${session.lastX}px`;
      ghostEl.style.top = `${session.lastY}px`;
      document.body.appendChild(ghostEl);
      session.ghostEl = ghostEl;
    };

    if (!unit.actedThisTurn) {
      session.menuTimer = setTimeout(openActionMenu, HOLD_MENU_MS);
      session.dragTimer = setTimeout(enterDragMode, HOLD_DRAG_MS);
    } else {
      // Si ya actuó este turno, pulsarla no hace nada y solo permite arrastrarla al mantener más tiempo
      session.dragTimer = setTimeout(enterDragMode, HOLD_DRAG_MS);
    }
  };

  cellEl.onpointermove = (e) => {
    const unit = getUnit();
    const session = activePointerSession;
    if (!session) return;

    session.lastX = e.clientX;
    session.lastY = e.clientY;

    if (!isPointInRect(e.clientX, e.clientY, session.cellRect, 2)) {
      session.leftOriginCell = true;
      if (session.dragTimer) {
        clearTimeout(session.dragTimer);
        session.dragTimer = null;
      }
    }

    if (session.mode === 'menu') {
      setSessionAction(session, resolveSwipeIntent(session, e.clientX, e.clientY), unit);
    } else if (session.mode === 'pending') {
      const intent = resolveSwipeIntent(session, e.clientX, e.clientY);
      if (intent) {
        session.openActionMenu?.();
        if (activePointerSession === session && session.mode === 'menu') {
          setSessionAction(session, resolveSwipeIntent(session, e.clientX, e.clientY), unit);
        }
      }
    } else if (session.mode === 'dragging') {
      if (session.ghostEl) {
        session.ghostEl.style.left = `${e.clientX}px`;
        session.ghostEl.style.top = `${e.clientY}px`;
      }
      const allyCells = document.querySelectorAll('#ally-grid .grid-cell');
      let foundIdx = null;
      allyCells.forEach((targetCell, idx) => {
        const rect = targetCell.getBoundingClientRect();
        const isHit = isPointInRect(e.clientX, e.clientY, rect, 0);
        targetCell.classList.toggle('drag-target-hover', isHit && idx !== cellIndex);
        if (isHit) foundIdx = idx;
      });
      session.dropTargetPos = foundIdx;
    }
  };

  const finishPointerSession = (e, isCancel = false) => {
    const unit = getUnit();
    if (!unit && cellEl.dataset.emptyPress === '1') {
      delete cellEl.dataset.emptyPress;
      if (!isCancel) handleAllyCellClick(cellIndex, false);
      return;
    }

    const session = activePointerSession;
    if (!session) return;

    const { mode, dropTargetPos, cellRect } = session;
    const swipeIntent = resolveSwipeIntent(session, e.clientX, e.clientY);
    const finalAction = mode === 'menu' ? swipeIntent || session.hoveredAction : swipeIntent;

    if (session.menuTimer) clearTimeout(session.menuTimer);
    if (session.dragTimer) clearTimeout(session.dragTimer);
    if (session.menuEl) session.menuEl.remove();
    if (session.ghostEl) session.ghostEl.remove();

    cellEl.classList.remove('hold-menu-origin', 'drag-source');
    document.querySelectorAll('#ally-grid .grid-cell').forEach((c) => c.classList.remove('drag-target-hover'));
    highlightEnemyPreviewDirect(null);

    if (cellEl.hasPointerCapture?.(e.pointerId)) {
      cellEl.releasePointerCapture(e.pointerId);
    }

    activePointerSession = null;

    let actionDispatched = false;
    if (!isCancel) {
      if (mode === 'pending') {
        if (!unit.actedThisTurn && finalAction === 'skill') {
          if (unit.sp >= unit.skillCost) triggerAllyUltimate(unit.charId);
          actionDispatched = true;
        } else if (!unit.actedThisTurn && finalAction === 'charge') {
          performAllyCharge(unit.charId);
          actionDispatched = true;
        } else if (!unit.actedThisTurn && isPointInRect(e.clientX, e.clientY, cellRect, 4)) {
          handleAllyCellClick(cellIndex, false);
          actionDispatched = true;
        }
      } else if (mode === 'menu') {
        if (finalAction === 'skill') {
          if (!unit.actedThisTurn && unit.sp >= unit.skillCost) triggerAllyUltimate(unit.charId);
          actionDispatched = true;
        } else if (finalAction === 'charge') {
          if (!unit.actedThisTurn) performAllyCharge(unit.charId);
          actionDispatched = true;
        }
      } else if (mode === 'dragging') {
        if (dropTargetPos !== null && dropTargetPos !== cellIndex) {
          moveOrSwapAlly(cellIndex, dropTargetPos);
          actionDispatched = true;
        }
      }
    }

    if (!actionDispatched && deferredBattleRender) {
      const pending = deferredBattleRender;
      deferredBattleRender = null;
      renderCombatField(pending);
    } else {
      deferredBattleRender = null;
    }
  };

  cellEl.onpointerup = (e) => finishPointerSession(e, false);
  cellEl.onpointercancel = (e) => finishPointerSession(e, true);
}

/**
 * Renderiza el estado actual de ambos tableros 3x3, HUD de Fusion, SP individual,
 * colores por elemento y números de daño flotantes.
 */
export function renderCombatField(battle) {
  if (activePointerSession) {
    deferredBattleRender = battle;
    return;
  }

  bindCombatLogDrawer();
  positionCombatLogDrawer();

  if (lastBattleRef !== battle) {
    lastBattleRef = battle;
    resetBattleCells();
    hpDrainAnims.clear();
    hpLastShown.clear();
    clearUltimateCutIns();
    clearLootOrbs();
  }

  const readyCount = battle.allies.filter((a) => a.hp > 0 && !a.actedThisTurn).length;
  const isEnemyPhase = battle.phase === 'enemy';
  const isResolving = Boolean(battle.pendingEndTurn || battle.autoRunning || isEnemyPhase);
  const pendingCount = battle.pendingStrikes?.length || 0;
  const now = Date.now();
  // Partículas ya recogidas (su orbe las sustituye en el mismo punto).
  const orbDropIds = new Set(
    (Array.isArray(battle.orbs) ? battle.orbs : [])
      .map((orb) => orb.dropId)
      .filter((id) => id !== null && id !== undefined)
  );

  const previewRows = battle.lockedTargetEnemyId
    ? getDamagePreview(battle, battle.lockedTargetEnemyId)
    : null;
  const previewByChar = new Map(
    (previewRows || []).map((row, idx) => [row.charId, { ...row, rank: idx + 1, total: previewRows.length }])
  );
  // Enemigo marcado: sirve para mostrar la efectividad de cada tipo en las casillas.
  const lockedEnemy = battle.lockedTargetEnemyId
    ? battle.enemies.find((e) => e.id === battle.lockedTargetEnemyId && !e.defeated)
    : null;

  const stageTitle = document.getElementById('combat-stage-title');
  if (stageTitle && battle.stageLevel) {
    const lvl = battle.stageLevel;
    stageTitle.textContent = lvl.code ? `Nivel ${lvl.code}: ${lvl.name}` : lvl.name;
  }

  const waveTag = `Oleada ${battle.waveIndex + 1}/${battle.totalWaves}`;
  const turnEl = document.getElementById('combat-turn-indicator');
  if (turnEl) {
    turnEl.textContent = isEnemyPhase
      ? `Ronda ${battle.turn} · ${waveTag} — ⚔️ Fase Enemiga`
      : `Ronda ${battle.turn} · ${waveTag} — 🛡️ Fase del Jugador · Acciones: ${readyCount}`;
    turnEl.classList.toggle('enemy-phase', isEnemyPhase);
  }

  const autoBtn = document.getElementById('btn-auto-combat');
  const endTurnBtn = document.getElementById('btn-end-turn');
  if (autoBtn) {
    autoBtn.disabled = Boolean(battle.finishing || battle.clearingWave);
    autoBtn.classList.toggle('auto-on', Boolean(battle.autoEnabled));
    autoBtn.textContent = battle.autoEnabled ? '🤖 AUTO: ON' : '🤖 AUTO';
    autoBtn.title = battle.autoEnabled
      ? 'El combate se juega solo. Pulsa para desactivarlo.'
      : 'Juega el combate solo (mueve, sincroniza y usa definitivas) hasta que lo desactives.';
  }
  if (endTurnBtn) endTurnBtn.disabled = isResolving;

  // HUD táctico superior (Líder, Fusion y Objetivo fijado)
  const hud = document.getElementById('combat-tactical-hud');
  if (hud) {
    const inFlightNames = (battle.pendingStrikes || []).map((s) => s.attackerName).join(', ');
    const lockedEnemy = battle.lockedTargetEnemyId
      ? battle.enemies.find((e) => e.id === battle.lockedTargetEnemyId)
      : null;

    let statusHint = lockedEnemy
      ? `🎯 Objetivo: ${lockedEnemy.name} · ${previewRows?.[0]?.name || '—'} hará el mayor daño (${previewRows?.[0]?.damage || 0})`
      : '💡 Marca un enemigo para ver quién hará más y menos daño en tu equipo';
          if (battle.autoEnabled) {
        statusHint = '🤖 AUTO jugando: movimiento, Fusion y definitivas automáticos';
    } else if (isEnemyPhase) {
      statusHint = '⚔️ El enemigo ataca sin aviso previo...';
    } else if (pendingCount > 0) {
      statusHint = `⏳ En vuelo (${pendingCount}): ${inFlightNames}`;
    } else if (battle.selectedAllyPos !== null) {
      statusHint = '🧭 Selecciona una casilla destino en tu tablero';
    }

    const orbsInFlight = Array.isArray(battle.orbs) ? battle.orbs.length : 0;
    const dropsWaiting = Array.isArray(battle.lootDrops) ? battle.lootDrops.length : 0;
    const pendingLoot = orbsInFlight + dropsWaiting;
    const hasLoot = pendingLoot > 0;
    hud.innerHTML = `
      <span class="hud-pill ${battle.waveBanner ? 'wave-banner-pill' : ''}">
        ${battle.waveBanner || `🌊 <strong>Oleada:</strong> ${battle.waveIndex + 1}/${battle.totalWaves}`}
      </span>
      <span class="hud-pill">👑 <strong>Líder:</strong> ${battle.leaderSkill ? battle.leaderSkill.desc : 'Ninguna'}</span>
      <span class="hud-pill ${battle.fusionCountThisTurn > 0 ? 'fusion-active' : ''}">
        💠 <strong>Fusion:</strong> x${battle.fusionCountThisTurn}
      </span>
      <span class="hud-pill ${hasLoot ? 'loot-pill' : ''}">
        🎁 <strong>Botín:</strong> ${
          orbsInFlight > 0
            ? `${orbsInFlight} partícula(s) volando a tus aliadas`
            : dropsWaiting > 0
            ? `${dropsWaiting} partícula(s) esperando el fin del turno`
            : 'el daño a enemigos lo genera'
        }
      </span>
      <span class="hud-pill ${pendingCount > 0 ? 'casting-pill' : lockedEnemy ? 'target-pill' : ''}">
        ${statusHint}
      </span>
    `;
  }

  // Tarjetas individuales de cada unidad aliada desplegada
  const skillsBar = document.getElementById('combat-skills-bar');
  if (skillsBar) {
    skillsBar.innerHTML = '';
    for (const ally of battle.allies) {
      if (ally.hp <= 0) continue;
      const eff = evaluateEffectiveAllyStats(ally, battle.allies, battle.leaderSkill);
      const locked = ally.actedThisTurn || isResolving;
      const canSpecial = !locked && ally.sp >= ally.skillCost;
      const canCharge = !locked;
      const spPct = Math.min(100, (ally.sp / ally.maxSp) * 100);
      const preview = previewByChar.get(ally.charId);
      // La efectividad va en la línea de estado, junto al daño previsto: así
      // "Muy eficaz" / "Poco eficaz" nunca se sale de la tarjeta.
      const effectMark = buildEffectivenessMark(ally.element, lockedEnemy);
      // Una sola línea de estado con alto fijo: carga, daño previsto o vacío.
      // Así la tarjeta nunca cambia de tamaño al marcar un enemigo.
      let statusSlot;
      if (ally.chargeBuff) {
        statusSlot = '<div class="skill-preview is-charging"><span class="preview-text">🔋 Carga: +50% daño · -30% recibido</span></div>';
      } else if (preview) {
        const previewLabel =
          preview.rank === 1
            ? 'MÁS DAÑO'
            : preview.rank === preview.total
            ? 'MENOS DAÑO'
            : `Puesto ${preview.rank}`;
        statusSlot = `<div class="skill-preview ${
          preview.rank === 1 ? 'top' : preview.rank === preview.total ? 'low' : ''
        }"><span class="preview-text">🎯 ${previewLabel}: <strong>${preview.damage}</strong></span>${effectMark}</div>`;
      } else {
        statusSlot = '<div class="skill-preview is-empty"><span class="preview-text">&nbsp;</span></div>';
      }

      const card = document.createElement('div');
      card.className = `skill-card-btn ${ally.actedThisTurn ? 'acted' : ''} ${ally.chargeBuff ? 'is-charging' : ''}`;
      card.dataset.element = ally.element;
      card.innerHTML = `
        <div class="skill-card-head">
          <strong>${ally.avatar} ${ally.name} <small style="color:var(--text-muted)">(${COL_LABELS[eff.colName]})</small></strong>
          <span class="sp-tag">SP ${ally.sp}/${ally.maxSp}</span>
        </div>
        <div class="energy-bar"><div class="energy-fill" style="width:${spPct}%"></div></div>
        <div class="skill-card-meta">
          ATK ${eff.atk} · DEF ${eff.def} · ${ELEMENT_ICONS[ally.element]} ${ally.element}${eff.terrainActive ? ' · <span style="color:#9cc7a0">🏔️ Terreno</span>' : ''}
        </div>
        ${statusSlot}
        <div class="skill-card-actions">
          <button class="mini-action-btn" data-act="normal" ${locked ? 'disabled' : ''}>⚔️ Atacar</button>
          <button class="mini-action-btn ${canSpecial ? 'special-ready' : ''}" data-act="special" ${!canSpecial ? 'disabled' : ''}>
            ✨ ${ally.skillName} (${ally.skillCost})
          </button>
          <button class="mini-action-btn charge-btn" data-act="charge" ${!canCharge ? 'disabled' : ''}>🔋 +50%</button>
          <button class="mini-action-btn" data-act="move" title="Mover posición" ${isResolving ? 'disabled' : ''}>🧭</button>
        </div>
      `;

      const specialBtn = card.querySelector('[data-act="special"]');
      // Solo se iluminan las casillas: no se vuelve a renderizar el panel, para
      // que el botón no desaparezca bajo el cursor y el clic funcione siempre.
      specialBtn.addEventListener('mouseenter', () => {
        if (!skillHasNoEnemyTarget(ally.skillPattern)) highlightEnemyPreviewDirect(ally.skillPattern);
      });
      specialBtn.addEventListener('mouseleave', () => highlightEnemyPreviewDirect(null));
      specialBtn.addEventListener('click', () => triggerAllyUltimate(ally.charId));

      card.querySelector('[data-act="normal"]').addEventListener('click', () =>
        performAllyNormalAttack(ally.charId)
      );
      card.querySelector('[data-act="charge"]').addEventListener('click', () =>
        performAllyCharge(ally.charId)
      );
      card.querySelector('[data-act="move"]').addEventListener('click', () =>
        handleAllyCellClick(ally.pos, true)
      );

      skillsBar.appendChild(card);
    }

    // Hueco de la derecha: si hay menos de 5 órdenes, un panel cubre el resto.
    const usedSlots = skillsBar.children.length;
    if (usedSlots > 0 && usedSlots < 5) {
      const filler = document.createElement('div');
      filler.className = 'skill-card-filler';
      filler.style.gridColumn = `span ${5 - usedSlots}`;
      filler.textContent = '🎯 Marca un enemigo en el tablero para comparar el daño de cada aliada.';
      skillsBar.appendChild(filler);
    }
  }

  const allyGrid = document.getElementById('ally-grid');
  const enemyGrid = document.getElementById('enemy-grid');
  if (!allyGrid || !enemyGrid) return;

  // Las casillas son permanentes: así una animación no se reinicia en cada render.
  const allyCells = getBattleCells(allyGrid, 'ally');
  const enemyCells = getBattleCells(enemyGrid, 'enemy');

  // Render tablero aliado (0..8) con gestos táctiles y roles visuales claros
  for (let i = 0; i < 9; i++) {
    const slot = allyCells[i];
    const cell = slot.el;
    const wanted = new Set();
    if (battle.selectedAllyPos === i) wanted.add('selected');

    const coords = getGridCoordinates(i);
    // Se mantiene visible la unidad caída durante su animación de derrota.
    const unit = battle.allies.find(
      (a) => a.pos === i && (a.hp > 0 || (a.dyingAt && now - a.dyingAt < DEATH_ANIM_MS))
    );
    let hasHitFx = false;
    let allyFx = null;
    if (unit) {
      const isDead = unit.hp <= 0;
      const eff = evaluateEffectiveAllyStats(unit, battle.allies, battle.leaderSkill);
      const castingStrike = (battle.pendingStrikes || []).find((s) => s.attackerCharId === unit.charId);
      const isCasting = Boolean(castingStrike);
      allyFx = battle.recentAllyEffects?.[unit.charId] || null;
      hasHitFx = Boolean(allyFx && allyFx.expiresAt > now);

      cell.dataset.element = unit.element;
      if (eff.terrainActive) wanted.add('terrain-active');
      if (isCasting) wanted.add('casting');
      if (battle.spotlight?.side === 'ally' && battle.spotlight.key === unit.charId) {
        wanted.add('unit-acting');
      }
      if (battle.enemyTargetCells?.includes(i)) wanted.add('under-attack');
      if (allyFx?.heal > 0 && hasHitFx) wanted.add('healed');
      if (unit.chargeBuff) wanted.add('charging');
      wanted.add(unit.actedThisTurn ? 'unit-acted' : 'unit-ready');
      if (isDead) {
        wanted.add('unit-defeated');
        wanted.add('dying');
      }

      let topRightBadge = '';
      if (isCasting && !isDead) {
        topRightBadge = `<span class="casting-badge">⏳ ${castingStrike.hitTimingMs}ms</span>`;
      } else if (isDead) {
        topRightBadge = '<span class="defeat-badge">☠️ DERROTADA</span>';
      } else if (unit.chargeBuff) {
        topRightBadge = '<span class="charge-badge">🔋 CARGA</span>';
      } else if (unit.actedThisTurn) {
        topRightBadge = '<span class="acted-badge">✓ Actuó</span>';
      }

      const preview = previewByChar.get(unit.charId);
      const previewChip = preview
        ? `<span class="dmg-preview ${
            preview.rank === 1 ? 'top' : preview.rank === preview.total ? 'low' : ''
          }" title="Daño normal previsto contra el objetivo marcado">${
            preview.rank === 1 ? '🔥 MÁS' : preview.rank === preview.total ? '⬇ MENOS' : `#${preview.rank}`
          } ${preview.damage}</span>`
        : '';

      const html = `
        <span class="element-tag" title="${unit.element}">${ELEMENT_ICONS[unit.element]}</span>
        ${topRightBadge}
        ${buildEffectivenessMark(unit.element, lockedEnemy, true)}
        <div class="unit-avatar">${unit.avatar}</div>
        <div class="unit-name">${unit.name}</div>
        ${previewChip}
        <div class="cell-bars">
          <div class="unit-stat-mini">
            <span class="hp-value">HP ${unit.hp}/${unit.maxHp}</span>
            <span style="color:#9fc7e6">SP ${unit.sp}/${unit.maxSp}</span>
          </div>
          <div class="hp-bar"><div class="hp-fill"></div></div>
        </div>
      `;
      setCellContent(slot, html);

      const allyFillEl = slot.content.querySelector('.hp-fill');
      const allyHpTextEl = slot.content.querySelector('.hp-value');
      setHpDrainValue(`a:${unit.charId}`, unit.hp, (value) => {
        if (allyFillEl) {
          allyFillEl.style.width = `${Math.max(0, Math.min(100, (value / unit.maxHp) * 100))}%`;
        }
        if (allyHpTextEl) {
          allyHpTextEl.textContent = `HP ${Math.max(0, Math.round(value))}/${unit.maxHp}`;
        }
      });
    } else {
      delete cell.dataset.element;
      setCellContent(slot, `<span class="empty-slot-hint">${COL_HINTS[coords.colName]}</span>`);
    }

    syncCellClasses(cell, wanted);
    applyHitFx(cell, hasHitFx ? allyFx : null);
    attachAstralCellGestures(
      cell,
      i,
      () => unit && unit.hp > 0 ? unit : null,
      () => isResolving || Boolean(unit && unit.hp <= 0)
    );
  }

  // Render tablero enemigo (0..8) incluyendo objetivo fijado, Overkill y feedback de impacto/Fusion
  for (let i = 0; i < 9; i++) {
    const slot = enemyCells[i];
    const cell = slot.el;
    const wanted = new Set();
    if (battle.previewCells && battle.previewCells.includes(i)) {
      wanted.add('player-target-preview');
    }

    // Zona de la definitiva en camino: se marca mientras el personaje canaliza.
    const zoneIncoming = (battle.pendingStrikes || []).some(
      (s) => s.zoneCells && s.zoneCells.includes(i)
    );
    if (zoneIncoming) wanted.add('zone-preview');

    // Zona de impacto de las definitivas: explota aunque la casilla esté vacía.
    const zoneHere = (Array.isArray(battle.zoneFx) ? battle.zoneFx : []).filter(
      (z) => z.expiresAt > now && z.cells.includes(i)
    );

    // También se mantiene visible el enemigo derrotado mientras se desvanece.
    const enemy = battle.enemies.find(
      (e) => e.pos === i && (!e.defeated || (e.dyingAt && now - e.dyingAt < DEATH_ANIM_MS))
    );

    // Partículas de HP y SP caídas en esta casilla. Siguen visibles aunque el
    // enemigo ya haya desaparecido, hasta que se obtienen al cerrar el turno.
    // Una partícula cuya recogida ya empezó la representa su orbe: no se
    // dibujan las dos a la vez.
    const cellEnemyIds = new Set(battle.enemies.filter((e) => e.pos === i).map((e) => e.id));
    const dropsHere = (Array.isArray(battle.lootDrops) ? battle.lootDrops : []).filter(
      (drop) => cellEnemyIds.has(drop.enemyId) && !orbDropIds.has(drop.id)
    );

    const enemyFx = enemy ? battle.recentEnemyEffects?.[enemy.id] || null : null;
    const hasFx = Boolean(enemyFx && enemyFx.expiresAt > now);

    if (enemy) {
      const isOverkillPhase = enemy.hp <= 0 && !enemy.defeated;
      const isDying = Boolean(enemy.defeated);
      const isOverkillComplete = isOverkillPhase && Boolean(enemy.overkillCompleted);
      const isLockedTarget = battle.lockedTargetEnemyId === enemy.id;
      cell.dataset.element = enemy.element;
      if (isOverkillPhase) wanted.add('overkill-state');
      if (battle.attackingEnemyId === enemy.id) wanted.add('enemy-acting');
      if (isOverkillComplete) wanted.add('overkill-complete');
      if (isLockedTarget) wanted.add('target-locked');
      if (isDying) {
        wanted.add('unit-defeated');
        wanted.add('dying');
      }

      // La barra de vida termina de drenar antes de pasar a la de Overkill.
      // Se mira el valor que se ve ahora mismo, no el de los datos: así la vida
      // siempre baja de derecha a izquierda antes de que suba la de Overkill.
      const hpKey = `e:${enemy.id}:hp`;
      const overkillKey = `e:${enemy.id}:ok`;
      const hpLeft = hpDrainAnims.has(hpKey)
        ? currentDrainValue(hpKey, 0)
        : hpLastShown.has(hpKey)
        ? hpLastShown.get(hpKey)
        : enemy.hp;
      // Ya derrotado se sigue viendo su barra de Overkill, no una de vida vacía.
      const showOverkillBar =
        (isOverkillPhase || (isDying && enemy.overkillProgress > 0)) && hpLeft <= 0.5;
      // La barra ya está en 0: desde aquí cuenta la ventana de Overkill.
      if (showOverkillBar) notifyHpBarSettled(enemy.id);
      const barMax = showOverkillBar ? enemy.overkillMax : enemy.maxHp;
      const barTarget = showOverkillBar ? enemy.overkillProgress : enemy.hp;
      const barKey = showOverkillBar ? overkillKey : hpKey;

      let enemyTopRight = '';
      if (isLockedTarget) {
        enemyTopRight = '<span class="target-lock-badge" title="Objetivo fijado" aria-label="Objetivo fijado">🎯</span>';
      } else if (isOverkillComplete) {
        enemyTopRight = '<span class="overkill-badge">🏆 COMPLETO</span>';
      } else if (isDying) {
        enemyTopRight = '<span class="defeat-badge">☠️ DERROTADO</span>';
      }

      const html = `
        <span class="element-tag" title="${enemy.element}">${ELEMENT_ICONS[enemy.element]}</span>
        ${enemyTopRight}
        <div class="unit-avatar">${enemy.avatar}</div>
        <div class="unit-name">${isOverkillComplete ? '🏆 OVERKILL' : isOverkillPhase ? '🔥 OVERKILL' : enemy.name}</div>
        <div class="cell-bars">
          <div class="unit-stat-mini">
            <span class="hp-value">${
              isOverkillPhase
                ? `${enemy.overkillProgress}/${enemy.overkillMax}`
                : `HP ${enemy.hp}/${enemy.maxHp}`
            }</span>
            <span>DEF ${enemy.def}</span>
          </div>
          <div class="hp-bar"><div class="hp-fill ${showOverkillBar ? 'overkill' : 'enemy'}"></div></div>
        </div>
      `;
      setCellContent(slot, html);

      const enemyFillEl = slot.content.querySelector('.hp-fill');
      const enemyHpTextEl = slot.content.querySelector('.hp-value');
      setHpDrainValue(
        barKey,
        barTarget,
        (value) => {
          if (enemyFillEl) {
            enemyFillEl.style.width = `${Math.max(0, Math.min(100, (value / barMax) * 100))}%`;
          }
          if (enemyHpTextEl) {
            const shown = Math.max(0, Math.round(value));
            enemyHpTextEl.textContent = showOverkillBar
              ? `${shown}/${enemy.overkillMax}`
              : `HP ${shown}/${enemy.maxHp}`;
          }
        },
        // Solo la primera vez que aparece la barra empieza vacía; los golpes
        // siguientes la siguen llenando desde donde está.
        showOverkillBar && !hpLastShown.has(overkillKey) ? 0 : null
      );

      cell.onclick = isDying ? null : () => toggleEnemyTargetLock(enemy.id);
    } else {
      delete cell.dataset.element;
      cell.onclick = null;
      setCellContent(slot, '');
    }

    syncCellClasses(cell, wanted);
    syncCellFxLayer(slot.fx, zoneHere, dropsHere.slice(0, 18));
    applyHitFx(cell, hasFx ? enemyFx : null);
  }

  // Cartel del atacante y cut-ins de definitivas
  const spotlightEl = document.getElementById('combat-spotlight');
  if (spotlightEl) {
    const activeSpotlight = battle.spotlight;
    if (activeSpotlight) {
      spotlightEl.classList.add('active');
      spotlightEl.dataset.side = activeSpotlight.side;
      spotlightEl.innerHTML = `<span class="spotlight-avatar">${activeSpotlight.avatar || ''}</span><span class="spotlight-text">${activeSpotlight.text}</span>`;
    } else {
      spotlightEl.classList.remove('active');
      spotlightEl.innerHTML = '';
    }
  }
  syncUltimateCutIns(battle);
  syncLootOrbs(battle);

  // Números flotantes del último impacto
  const floaters = Array.isArray(battle.floaters) ? battle.floaters : [];
  if (floaters.length > 0) {
    battle.floaters = [];
    floaters.forEach((floater, idx) => {
      const container = floater.side === 'ally' ? allyGrid : enemyGrid;
      const cellEl = container.querySelector(`[data-cell-index="${floater.pos}"]`);
      spawnFloatingText(cellEl, floater.text, floater.kind, 0, floater.delayMs || 0);
    });
  }

  // Render log de combate
  const logContainer = document.getElementById('combat-log');
  if (logContainer) {
    logContainer.innerHTML = battle.logs
      .map((entry) => `<div class="log-entry">${entry}</div>`)
      .join('');
  }
}

/**
 * Tarjeta de un resultado de invocación (nueva unidad o duplicado).
 */
function gachaResultCard(item) {
  const c = item.character;
  const tag = item.isNew
    ? '✨ ¡NUEVA!'
    : item.gems > 0
    ? `♻️ Ya al máximo: +${item.gems} 💎`
    : `♻️ +${item.shards} 🧩`;
  const hearts = item.hearts || 0;
  return `
    <div class="char-card" data-element="${c.element}">
      <div class="char-card-top">
        <span class="rarity-badge rarity-${c.rarity}">${c.rarity}</span>
        <small>${ELEMENT_ICONS[c.element]} ${c.element}</small>
      </div>
      <div class="char-portrait">${c.avatar}</div>
      <strong>${c.name}</strong>
      <small>${c.title}</small>
      <small class="gacha-result-tag">${tag}</small>
      <small class="gacha-hearts-tag">+${hearts} 💗</small>
    </div>`;
}

/**
 * Presenta los personajes de uno en uno. Pulsar la pantalla avanza; el botón
 * Saltar lleva directamente al resumen final.
 */
export function playGachaReveal(results, onDone) {
  const layer = document.getElementById('gacha-reveal-layer');
  if (!layer || !Array.isArray(results) || results.length === 0) {
    if (onDone) onDone();
    return;
  }

  let index = 0;

  const finish = () => {
    layer.classList.add('hidden');
    layer.innerHTML = '';
    layer.onclick = null;
    playModalClose();
    if (onDone) onDone();
  };

  const showSummary = () => {
    playLoot();
    layer.onclick = null;
    layer.innerHTML = `
      <div class="gacha-reveal-summary">
        <h3>Resumen de la invocación</h3>
        <div class="gacha-results-grid compact">${results.map(gachaResultCard).join('')}</div>
        <button class="btn-primary" data-close>Continuar</button>
      </div>`;
    layer.querySelector('[data-close]').onclick = finish;
  };

  const advance = () => {
    index += 1;
    if (index >= results.length) showSummary();
    else showStep();
  };

  function showStep() {
    const item = results[index];
    const c = item.character;
    playRarity(c.rarity);
    const tag = item.isNew
      ? '✨ ¡NUEVA!'
      : item.gems > 0
      ? `♻️ Ya al máximo: +${item.gems} 💎`
      : `♻️ +${item.shards} 🧩`;

    layer.innerHTML = `
      <button class="gacha-skip" type="button">Saltar ⏭</button>
      <div class="gacha-reveal-card" data-element="${c.element}">
        <span class="rarity-badge rarity-${c.rarity}">${c.rarity}</span>
        <div class="gacha-reveal-avatar">${c.avatar}</div>
        <strong class="gacha-reveal-name">${c.name}</strong>
        <span class="gacha-reveal-type">${ELEMENT_ICONS[c.element]} ${c.element}</span>
        <span class="gacha-reveal-tag">${tag}</span>
        <span class="gacha-reveal-hearts">+${item.hearts || 0} 💗 Corazones</span>
        <small class="gacha-reveal-hint">${index + 1}/${results.length} · Pulsa para continuar</small>
      </div>`;

    layer.querySelector('.gacha-skip').onclick = (e) => {
      e.stopPropagation();
      showSummary();
    };
    layer.onclick = advance;
  }

  layer.classList.remove('hidden');
  showStep();
}

/**
 * Cierra la ventana modal abierta, si hay alguna.
 */
export function closeModal() {
  const overlay = document.getElementById('modal-overlay');
  if (!overlay || overlay.classList.contains('hidden')) return;
  overlay.classList.add('hidden');
  playModalClose();
}

/**
 * Muestra una ventana modal limpia (sin usar alert/confirm nativos).
 */
/* -------------------------------------------------------------------------
CRÓNICA DE BATALLA — el desplegable se abre ENCIMA de su botón
-------------------------------------------------------------------------- */

let combatLogDrawerBound = false;

/** Coloca la crónica abierta justo encima de su botón: nunca lo tapa. */
function positionCombatLogDrawer() {
  const drawer = document.getElementById('combat-log-drawer');
  if (!drawer) return;
  const log = drawer.querySelector('.combat-log');
  if (!log) return;
  if (!drawer.open) {
    log.style.bottom = '';
    return;
  }
  const button = drawer.querySelector('summary');
  if (!button) return;
  const gap = 10;
  log.style.bottom = Math.max(8, window.innerHeight - button.getBoundingClientRect().top + gap) + 'px';
}

function bindCombatLogDrawer() {
  if (combatLogDrawerBound) return;
  const drawer = document.getElementById('combat-log-drawer');
  if (!drawer) return;
  combatLogDrawerBound = true;
  drawer.addEventListener('toggle', positionCombatLogDrawer);
  window.addEventListener('resize', positionCombatLogDrawer);
  window.addEventListener('scroll', positionCombatLogDrawer, true);
  positionCombatLogDrawer();
}

export function showModal(title, bodyHtml, variant = '') {
  const overlay = document.getElementById('modal-overlay');
  const box = document.getElementById('modal-content');
  box.className = variant ? `modal-box ${variant}` : 'modal-box';
  box.innerHTML = `
    <div class="modal-header">
      <h3>${title}</h3>
      <button id="btn-close-modal" class="btn-ghost">✕</button>
    </div>
    <div>${bodyHtml}</div>
  `;
  overlay.classList.remove('hidden');
  playModalOpen();

  const closeThisModal = () => {
    closeModal();
    overlay.removeEventListener('click', onBackdropClick);
    document.removeEventListener('keydown', onEscapeKey);
  };
  const onBackdropClick = (e) => {
    if (e.target === overlay) closeThisModal();
  };
  const onEscapeKey = (e) => {
    if (e.key === 'Escape') closeThisModal();
  };

  document.getElementById('btn-close-modal').addEventListener('click', closeThisModal);
  overlay.addEventListener('click', onBackdropClick);
  document.addEventListener('keydown', onEscapeKey);
}
