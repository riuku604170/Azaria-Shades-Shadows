/**
 * UI.JS
 * Actualización de recursos, renderizado de tarjetas, tablero 3x3 y modales.
 */

import { getState, saveState } from './state.js';
import { getCharacterTemplate } from './data-characters.js';
import { calculateUnitStats, levelUpUnit, giftIntimacyEssence } from './progression.js';
import { handleAllyCellClick } from './combat.js';

/**
 * Refresca la barra superior de recursos y contador de pity.
 */
export function updateTopBar() {
  const state = getState();
  document.getElementById('player-rank').textContent = `Rango Astral ${state.playerRank}`;
  document.getElementById('res-stamina').textContent = `${state.resources.stamina}/${state.resources.maxStamina}`;
  document.getElementById('res-gold').textContent = state.resources.gold.toLocaleString();
  document.getElementById('res-gems').textContent = state.resources.gems.toLocaleString();
  document.getElementById('res-affection').textContent = state.resources.affectionEssence;

  const pityEl = document.getElementById('pity-counter');
  if (pityEl) pityEl.textContent = `${state.pityCounter}/50`;
}

/**
 * Renderiza la unidad representante en la pantalla de Inicio.
 */
export function renderLobbySecretary() {
  const state = getState();
  const container = document.getElementById('lobby-secretary');
  const unit = state.ownedUnits.find((u) => u.charId === state.secretaryId) || state.ownedUnits[0];
  const tpl = getCharacterTemplate(unit.charId);

  container.innerHTML = `
    <span class="rarity-badge rarity-${tpl.rarity}">${tpl.rarity} · ${tpl.element}</span>
    <div class="secretary-art">${tpl.avatar}</div>
    <h3>${tpl.name}</h3>
    <small>${tpl.title} · Nv.${unit.level} · 💗 Vínculo ${unit.intimacyLevel}</small>
    <p class="secretary-quote">"${tpl.lobbyQuote}"</p>
  `;
}

/**
 * Renderiza el Cuartel de unidades del jugador.
 */
export function renderRoster() {
  const state = getState();
  const grid = document.getElementById('roster-grid');
  grid.innerHTML = '';

  for (const unit of state.ownedUnits) {
    const tpl = getCharacterTemplate(unit.charId);
    const stats = calculateUnitStats(unit);
    const nextCost = unit.level * 200;

    const card = document.createElement('div');
    card.className = 'char-card';
    card.innerHTML = `
      <div class="char-card-top">
        <span class="rarity-badge rarity-${tpl.rarity}">${tpl.rarity}</span>
        <span>${'★'.repeat(unit.stars)}</span>
      </div>
      <div class="char-portrait">${tpl.avatar}</div>
      <div>
        <strong>${tpl.name}</strong> <small>(Nv.${unit.level})</small>
        <div style="font-size:0.8rem;color:var(--text-muted)">HP: ${stats.hp} · ATK: ${stats.atk}</div>
      </div>
      <div style="display:flex;gap:0.4rem;flex-wrap:wrap;margin-top:auto">
        <button class="btn-primary" data-lvl="${unit.charId}" style="flex:1">Subir Nv (${nextCost}🪙)</button>
        <button class="btn-ghost" data-sec="${unit.charId}" title="Fijar en Inicio">⭐</button>
      </div>
    `;

    card.querySelector('[data-lvl]').addEventListener('click', () => {
      const res = levelUpUnit(unit.charId);
      if (!res.ok) showModal('Recursos insuficientes', `<p>${res.msg}</p>`);
      updateTopBar();
      renderRoster();
    });

    card.querySelector('[data-sec]').addEventListener('click', () => {
      state.secretaryId = unit.charId;
      saveState();
      renderLobbySecretary();
      showModal('Representante actualizada', `<p><strong>${tpl.name}</strong> ahora te acompaña en la pantalla principal.</p>`);
    });

    grid.appendChild(card);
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
 * Renderiza el estado actual de ambos tableros 3x3 en combate.
 */
export function renderCombatField(battle) {
  document.getElementById('combat-turn-indicator').textContent =
    `Turno ${battle.turn} — Fase Táctica`;

  const allyGrid = document.getElementById('ally-grid');
  const enemyGrid = document.getElementById('enemy-grid');
  allyGrid.innerHTML = '';
  enemyGrid.innerHTML = '';

  // Render tablero aliado (0..8)
  for (let i = 0; i < 9; i++) {
    const cell = document.createElement('div');
    cell.className = 'grid-cell';
    if (battle.aoeDangerCells.includes(i)) cell.classList.add('aoe-warning');
    if (battle.selectedAllyPos === i) cell.classList.add('selected');

    const unit = battle.allies.find((a) => a.pos === i && a.hp > 0);
    if (unit) {
      const pct = Math.max(0, (unit.hp / unit.maxHp) * 100);
      cell.innerHTML = `
        <div class="unit-avatar">${unit.avatar}</div>
        <div class="unit-name">${unit.name}</div>
        <div class="hp-bar"><div class="hp-fill" style="width:${pct}%"></div></div>
      `;
    }

    cell.addEventListener('click', () => handleAllyCellClick(i));
    allyGrid.appendChild(cell);
  }

  // Render tablero enemigo (0..8)
  for (let i = 0; i < 9; i++) {
    const cell = document.createElement('div');
    cell.className = 'grid-cell';
    const enemy = battle.enemies.find((e) => e.pos === i && e.hp > 0);
    if (enemy) {
      const pct = Math.max(0, (enemy.hp / enemy.maxHp) * 100);
      cell.innerHTML = `
        <div class="unit-avatar">${enemy.avatar}</div>
        <div class="unit-name">${enemy.name}</div>
        <div class="hp-bar"><div class="hp-fill enemy" style="width:${pct}%"></div></div>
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