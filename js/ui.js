/**
 * UI.JS
 * Actualización de recursos, renderizado de tarjetas con Terrain Skills y Leader Skills,
 * formación previa 3x3 y tablero de combate con gestos (Tocar, Deslizar ↑/↓, Mover),
 * SP individual, Fusion y barra Overkill.
 */

import { getState, saveState } from './state.js';
import {
  getCharacterTemplate,
  getGridCoordinates,
  ELEMENT_ICONS
} from './data-characters.js';
import { calculateUnitStats, levelUpUnit, giftIntimacyEssence } from './progression.js';
import {
  handleAllyCellClick,
  performAllyNormalAttack,
  triggerAllyUltimate,
  performAllyCharge,
  setSkillPreview,
  evaluateEffectiveAllyStats
} from './combat.js';

let selectedFormationCharId = null;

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

  container.innerHTML = `
    <span class="rarity-badge rarity-${tpl.rarity}">${tpl.rarity} · ${ELEMENT_ICONS[tpl.element]} ${tpl.element}</span>
    <div class="secretary-avatar">${tpl.avatar}</div>
    <h3>${tpl.name}</h3>
    <small style="color: var(--text-muted)">${tpl.title} · Vínculo Nv.${intimacyLvl}</small>
    <small style="color: #fde68a">👑 Líder: ${tpl.leaderSkill.desc}</small>
    <p class="secretary-quote">"${tpl.lobbyQuote}"</p>
  `;
}

/**
 * Renderiza el Cuartel de unidades del jugador y el editor de formación 3x3.
 */
export function renderRoster() {
  const state = getState();
  renderFormationEditor();

  const grid = document.getElementById('roster-grid');
  grid.innerHTML = '';

  for (const unit of state.ownedUnits) {
    const tpl = getCharacterTemplate(unit.charId);
    if (!tpl) continue;
    const stats = calculateUnitStats(unit);
    const nextCost = unit.level * 200;
    const isDeployed = unit.gridPos !== null && unit.gridPos >= 0;
    const coords = isDeployed ? getGridCoordinates(unit.gridPos) : null;

    const card = document.createElement('div');
    card.className = 'char-card';
    card.innerHTML = `
      <div class="char-card-top">
        <span class="rarity-badge rarity-${tpl.rarity}">${tpl.rarity} · ${ELEMENT_ICONS[tpl.element]} ${tpl.element}</span>
        <span>${'★'.repeat(unit.stars)}</span>
      </div>
      <div class="char-portrait">${tpl.avatar}</div>
      <div>
        <strong>${tpl.name}</strong> <small>(Nv.${unit.level})</small>
        <div style="font-size:0.78rem;color:var(--text-muted)">HP ${stats.hp} · ATK ${stats.atk} · DEF ${stats.def} · HEAL ${stats.heal}</div>
        <div style="font-size:0.74rem;color:#6ee7b7;margin-top:2px">🏔️ Terreno: ${tpl.terrainSkill.desc}</div>
        <div style="font-size:0.74rem;color:#a5b4fc">✨ Especial (${tpl.skillCost} SP): ${tpl.skillName}</div>
      </div>
      <div style="display:flex;gap:0.4rem;flex-wrap:wrap;margin-top:auto">
        <button class="btn-primary" data-lvl="${unit.charId}" style="flex:1">Nv+ (${nextCost}🪙)</button>
        <button class="btn-ghost" data-deploy="${unit.charId}">${isDeployed ? coords.colName : 'Desplegar'}</button>
        <button class="btn-ghost" data-sec="${unit.charId}" title="Fijar como Líder en Inicio">👑</button>
      </div>
    `;

    card.querySelector('[data-lvl]').addEventListener('click', () => {
      const res = levelUpUnit(unit.charId);
      if (!res.ok) showModal('Recursos insuficientes', `<p>${res.msg}</p>`);
      updateTopBar();
      renderRoster();
    });

    card.querySelector('[data-deploy]').addEventListener('click', () => {
      selectedFormationCharId = unit.charId;
      renderFormationEditor();
    });

    card.querySelector('[data-sec]').addEventListener('click', () => {
      state.secretaryId = unit.charId;
      saveState();
      renderLobbySecretary();
      showModal(
        'Líder actualizada',
        `<p><strong>${tpl.name}</strong> ahora es tu representante y aplica <strong>${tpl.leaderSkill.desc}</strong> en combate.</p>`
      );
    });

    grid.appendChild(card);
  }
}

/**
 * Renderiza el editor interactivo de formación 3x3 previa al combate.
 */
function renderFormationEditor() {
  const state = getState();
  const panel = document.getElementById('formation-editor-panel');
  if (!panel) return;

  const deployedCount = state.ownedUnits.filter((u) => u.gridPos !== null).length;
  const selectedTpl = selectedFormationCharId ? getCharacterTemplate(selectedFormationCharId) : null;

  panel.innerHTML = `
    <div id="formation-mini-grid" class="formation-mini-grid"></div>
    <div>
      <h3>Escuadrón Activo (${deployedCount}/5 unidades)</h3>
      <p style="font-size:0.84rem;color:var(--text-muted);margin:0.35rem 0">
        Columna Izq: <strong>REAR (DEF +5%)</strong> · Centro: <strong>MIDDLE (HEAL +5%)</strong> · Der: <strong>VANGUARD (ATK +5%)</strong>
      </p>
      <p style="font-size:0.84rem;color:#c7d2fe">
        ${
          selectedTpl
            ? `Seleccionada: <strong>${selectedTpl.name}</strong> (${selectedTpl.terrainSkill.desc}). Haz clic en una casilla.`
            : 'Pulsa <strong>"Desplegar"</strong> en una carta abajo para asignarla o haz clic en una casilla ocupada para retirarla.'
        }
      </p>
    </div>
  `;

  const miniGrid = panel.querySelector('#formation-mini-grid');
  for (let i = 0; i < 9; i++) {
    const coords = getGridCoordinates(i);
    const occupant = state.ownedUnits.find((u) => u.gridPos === i);
    const slot = document.createElement('div');
    slot.className = 'formation-slot';
    if (occupant) slot.classList.add('occupied');
    if (selectedFormationCharId) slot.classList.add('target-highlight');

    if (occupant) {
      const tpl = getCharacterTemplate(occupant.charId);
      slot.innerHTML = `<span style="font-size:1.25rem">${tpl.avatar}</span><strong>${tpl.name}</strong><small style="font-size:0.62rem;color:#94a3b8">${coords.colName}</small>`;
    } else {
      slot.innerHTML = `<span style="color:var(--text-muted);font-size:0.65rem">${coords.colName}</span>`;
    }

    slot.addEventListener('click', () => {
      if (selectedFormationCharId) {
        const chosenUnit = state.ownedUnits.find((u) => u.charId === selectedFormationCharId);
        if (chosenUnit) {
          if (occupant && occupant.charId !== chosenUnit.charId) {
            occupant.gridPos = chosenUnit.gridPos;
          } else if (!occupant && chosenUnit.gridPos === null && deployedCount >= 5) {
            showModal('Escuadrón completo', '<p>Máximo 5 unidades simultáneas en el tablero 3x3.</p>');
            return;
          }
          chosenUnit.gridPos = i;
          selectedFormationCharId = null;
          saveState();
          renderRoster();
        }
      } else if (occupant) {
        if (deployedCount <= 1) {
          showModal('Aviso táctico', '<p>Debes mantener al menos 1 unidad desplegada para combatir.</p>');
          return;
        }
        occupant.gridPos = null;
        saveState();
        renderRoster();
      }
    });

    miniGrid.appendChild(slot);
  }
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
    card.innerHTML = `
      <div class="char-card-top">
        <strong>${tpl.name}</strong>
        <span>💗 Vínculo Nv.${unit.intimacyLevel}</span>
      </div>
      <div class="char-portrait">${tpl.avatar}</div>
      <div class="intimacy-meter">
        <div class="intimacy-fill" style="width:${unit.intimacyExp}%"></div>
      </div>
      <button class="btn-primary" data-gift="${unit.charId}">Regalar Esencia (5 💗)</button>
      <div style="display:flex;flex-direction:column;gap:0.4rem;margin-top:0.3rem">
        ${scenesHtml}
      </div>
    `;

    card.querySelector('[data-gift]').addEventListener('click', () => {
      const res = giftIntimacyEssence(unit.charId, 5);
      if (!res.ok) {
        showModal('Aviso', `<p>${res.msg}</p>`);
        return;
      }
      updateTopBar();
      renderIntimacyScreen();
      if (res.leveledUp) {
        showModal('¡Vínculo Fortalecido!', `<p>Tu afinidad con <strong>${tpl.name}</strong> ha subido a <strong>Nivel ${res.newLevel}</strong>.</p>`);
      }
    });

    card.querySelectorAll('[data-scene]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const lvl = Number(btn.dataset.scene);
        const scene = tpl.intimacyScenes.find((s) => s.level === lvl);
        showModal(
          `${tpl.name} — ${scene.title}`,
          `<div class="scene-dialogue-box">${scene.text}</div>`
        );
      });
    });

    grid.appendChild(card);
  }
}

/**
 * Conecta gestos de Astral Stairways en cada casilla del tablero aliado:
 * - Clic / Toque corto -> Ataque Normal
 * - Deslizar hacia arriba (Swipe Up) -> Habilidad Especial (SP)
 * - Deslizar hacia abajo (Swipe Down) -> Charge (+SP)
 * - Mantener pulsado (Long press > 380ms) -> Seleccionar para mover
 */
function attachAstralCellGestures(cellEl, cellIndex, unit) {
  let startY = 0;
  let pressTimer = null;
  let longPressed = false;

  cellEl.addEventListener('pointerdown', (e) => {
    startY = e.clientY;
    longPressed = false;
    if (unit) {
      pressTimer = setTimeout(() => {
        longPressed = true;
        handleAllyCellClick(cellIndex, true);
      }, 380);
    }
  });

  cellEl.addEventListener('pointerup', (e) => {
    if (pressTimer) clearTimeout(pressTimer);
    if (longPressed) return;

    const deltaY = e.clientY - startY;
    if (unit && deltaY < -28) {
      // Deslizar hacia arriba -> Habilidad Especial
      triggerAllyUltimate(unit.charId);
      return;
    }
    if (unit && deltaY > 28) {
      // Deslizar hacia abajo -> Charge (+SP)
      performAllyCharge(unit.charId);
      return;
    }

    // Toque normal -> Ataque Normal o mover si había casilla seleccionada
    handleAllyCellClick(cellIndex, false);
  });

  cellEl.addEventListener('pointercancel', () => {
    if (pressTimer) clearTimeout(pressTimer);
  });
}

/**
 * Renderiza el estado actual de ambos tableros 3x3, HUD de Fusion, SP individual y Overkill.
 */
export function renderCombatField(battle) {
  const readyCount = battle.allies.filter((a) => a.hp > 0 && !a.actedThisTurn).length;
  document.getElementById('combat-turn-indicator').textContent =
    `Turno ${battle.turn} — Acciones disponibles: ${readyCount}`;

  // HUD táctico superior (Líder, Fusion y estado de movimiento)
  const hud = document.getElementById('combat-tactical-hud');
  if (hud) {
    hud.innerHTML = `
      <span class="hud-pill">👑 <strong>Líder:</strong> ${battle.leaderSkill ? battle.leaderSkill.desc : 'Ninguna'}</span>
      <span class="hud-pill ${battle.fusionCountThisTurn > 0 ? 'fusion-active' : ''}">
        💠 <strong>Fusion este turno:</strong> x${battle.fusionCountThisTurn} (Ataca seguido al mismo objetivo)
      </span>
      <span class="hud-pill">
        ${battle.selectedAllyPos !== null ? '🧭 Selecciona una casilla destino en tu tablero' : '💡 Toca unidad para atacar o usa los controles abajo'}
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
      const canSpecial = !ally.actedThisTurn && ally.sp >= ally.skillCost;
      const spPct = Math.min(100, (ally.sp / ally.maxSp) * 100);

      const card = document.createElement('div');
      card.className = `skill-card-btn ${ally.actedThisTurn ? 'acted' : ''}`;
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;width:100%;font-size:0.8rem">
          <strong>${ally.avatar} ${ally.name} <small style="color:#94a3b8">(${eff.colName})</small></strong>
          <span style="color:#7dd3fc;font-weight:700">SP ${ally.sp}/${ally.maxSp}</span>
        </div>
        <div class="energy-bar"><div class="energy-fill" style="width:${spPct}%"></div></div>
        <div style="font-size:0.7rem;color:var(--text-muted)">
          ATK ${eff.atk} · DEF ${eff.def} ${eff.terrainActive ? '· <span style="color:#6ee7b7">🏔️ Terreno ON</span>' : ''}
        </div>
        <div class="skill-card-actions">
          <button class="mini-action-btn" data-act="normal" ${ally.actedThisTurn ? 'disabled' : ''}>⚔️ Atacar</button>
          <button class="mini-action-btn ${canSpecial ? 'special-ready' : ''}" data-act="special" ${!canSpecial ? 'disabled' : ''}>
            ✨ ${ally.skillName} (${ally.skillCost})
          </button>
          <button class="mini-action-btn" data-act="charge" ${ally.actedThisTurn ? 'disabled' : ''}>🔋 Charge</button>
          <button class="mini-action-btn" data-act="move" title="Mover posición">🧭</button>
        </div>
      `;

      const specialBtn = card.querySelector('[data-act="special"]');
      specialBtn.addEventListener('mouseenter', () => {
        if (ally.skillPattern !== 'heal_allies') setSkillPreview(ally.skillPattern);
      });
      specialBtn.addEventListener('mouseleave', () => setSkillPreview(null));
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
  }

  const allyGrid = document.getElementById('ally-grid');
  const enemyGrid = document.getElementById('enemy-grid');
  allyGrid.innerHTML = '';
  enemyGrid.innerHTML = '';

  // Render tablero aliado (0..8) con gestos táctiles
  for (let i = 0; i < 9; i++) {
    const cell = document.createElement('div');
    cell.className = 'grid-cell';
    if (battle.aoeDangerCells.includes(i)) cell.classList.add('aoe-warning');
    if (battle.selectedAllyPos === i) cell.classList.add('selected');

    const unit = battle.allies.find((a) => a.pos === i && a.hp > 0);
    if (unit) {
      const eff = evaluateEffectiveAllyStats(unit, battle.allies, battle.leaderSkill);
      if (eff.terrainActive) cell.classList.add('terrain-active');
      const pct = Math.max(0, (unit.hp / unit.maxHp) * 100);

      cell.innerHTML = `
        <span class="element-tag">${ELEMENT_ICONS[unit.element]}</span>
        ${unit.actedThisTurn ? '<span class="acted-badge">LISTO</span>' : ''}
        <div class="unit-avatar">${unit.avatar}</div>
        <div class="unit-name">${unit.name}</div>
        <div class="unit-sp-mini">SP ${unit.sp}/${unit.skillCost}</div>
        <div class="hp-bar"><div class="hp-fill" style="width:${pct}%"></div></div>
      `;
    }

    attachAstralCellGestures(cell, i, unit);
    allyGrid.appendChild(cell);
  }

  // Render tablero enemigo (0..8) incluyendo barra de Overkill
  for (let i = 0; i < 9; i++) {
    const cell = document.createElement('div');
    cell.className = 'grid-cell';
    if (battle.previewCells && battle.previewCells.includes(i)) {
      cell.classList.add('player-target-preview');
    }

    const enemy = battle.enemies.find(
      (e) => e.pos === i && (e.hp > 0 || (e.overkillEnabled && !e.overkillCompleted))
    );

    if (enemy) {
      const isOverkillPhase = enemy.hp <= 0 && enemy.overkillEnabled && !enemy.overkillCompleted;
      if (isOverkillPhase) cell.classList.add('overkill-state');

      const pct = isOverkillPhase
        ? Math.min(100, (enemy.overkillProgress / enemy.overkillMax) * 100)
        : Math.max(0, (enemy.hp / enemy.maxHp) * 100);

      cell.innerHTML = `
        <span class="element-tag">${ELEMENT_ICONS[enemy.element]}</span>
        <div class="unit-avatar">${enemy.avatar}</div>
        <div class="unit-name">${isOverkillPhase ? '🔥 OVERKILL' : enemy.name}</div>
        <div class="unit-sp-mini">${isOverkillPhase ? `${enemy.overkillProgress}/${enemy.overkillMax}` : `DEF ${enemy.def}`}</div>
        <div class="hp-bar"><div class="hp-fill ${isOverkillPhase ? 'overkill' : 'enemy'}" style="width:${pct}%"></div></div>
      `;
    }
    enemyGrid.appendChild(cell);
  }

  // Render log de combate
  const logContainer = document.getElementById('combat-log');
  logContainer.innerHTML = battle.logs
    .map((entry) => `<div class="log-entry">${entry}</div>`)
    .join('');
}

/**
 * Muestra una ventana modal limpia (sin usar alert/confirm nativos).
 */
export function showModal(title, bodyHtml) {
  const overlay = document.getElementById('modal-overlay');
  const box = document.getElementById('modal-content');
  box.innerHTML = `
    <div class="modal-header">
      <h3>${title}</h3>
      <button id="btn-close-modal" class="btn-ghost">✕</button>
    </div>
    <div>${bodyHtml}</div>
  `;
  overlay.classList.remove('hidden');
  document.getElementById('btn-close-modal').addEventListener('click', () => {
    overlay.classList.add('hidden');
  });
}
