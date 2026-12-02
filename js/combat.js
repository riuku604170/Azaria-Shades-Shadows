/**
 * COMBAT.JS
 * Lógica de batalla por turnos en tableros de 3x3:
 * - Posicionamiento táctico para esquivar indicadores AoE enemigos.
 * - Resolución de ataques aliados y enemigos.
 * - Recompensas por victoria.
 */

import { getState, saveState } from './state.js';
import { getCharacterTemplate } from './data-characters.js';
import { calculateUnitStats } from './progression.js';

let battleState = null;

/**
 * Inicializa un encuentro táctico nuevo con las unidades desplegadas del jugador.
 */
export function startBattle(onUpdateUI, onBattleEnd) {
  const state = getState();

  // Construir aliados posicionados en el tablero 3x3
  const allies = state.ownedUnits
    .filter((u) => u.gridPos !== null && u.gridPos >= 0 && u.gridPos < 9)
    .map((u) => {
      const tpl = getCharacterTemplate(u.charId);
      const stats = calculateUnitStats(u);
      return {
        charId: u.charId,
        name: tpl.name,
        avatar: tpl.avatar,
        pos: u.gridPos,
        hp: stats.hp,
        maxHp: stats.hp,
        atk: stats.atk
      };
    });

  // Enemigos de ejemplo en su propio tablero 3x3
  const enemies = [
    { id: 'e1', name: 'Centinela Umbrío', avatar: '👁️', pos: 1, hp: 320, maxHp: 320, atk: 65 },
    { id: 'e2', name: 'Gólem Astral', avatar: '🗿', pos: 4, hp: 480, maxHp: 480, atk: 80 },
    { id: 'e3', name: 'Espectro Errante', avatar: '👻', pos: 7, hp: 290, maxHp: 290, atk: 70 }
  ];

  battleState = {
    turn: 1,
    allies,
    enemies,
    selectedAllyPos: null,
    aoeDangerCells: generateEnemyAoeTelegraph(), // Casillas donde caerá el ataque enemigo
    logs: ['¡Comienza el combate! Mueve tus unidades fuera de las casillas rojas antes de finalizar el turno.'],
    onUpdateUI,
    onBattleEnd
  };

  onUpdateUI(battleState);
}

/**
 * Genera entre 3 y 4 casillas de peligro en el tablero aliado para telegrafiar el AoE.
 */
function generateEnemyAoeTelegraph() {
  const cells = new Set();
  while (cells.size < 3) {
    cells.add(Math.floor(Math.random() * 9));
  }
  return Array.from(cells);
}

/**
 * Gestiona el clic en una casilla del tablero aliado (seleccionar o mover unidad).
 */
export function handleAllyCellClick(cellIndex) {
  if (!battleState) return;

  const clickedUnit = battleState.allies.find((a) => a.pos === cellIndex && a.hp > 0);

  // Si hay una unidad seleccionada y hacemos clic en una casilla vacía, la movemos
  if (battleState.selectedAllyPos !== null && !clickedUnit) {
    const movingUnit = battleState.allies.find((a) => a.pos === battleState.selectedAllyPos);
    if (movingUnit) {
      movingUnit.pos = cellIndex;
      battleState.logs.unshift(`🧭 ${movingUnit.name} se desplaza a la casilla ${cellIndex + 1}.`);
    }
    battleState.selectedAllyPos = null;
  } else if (clickedUnit) {
    // Seleccionar o deseleccionar unidad
    battleState.selectedAllyPos =
      battleState.selectedAllyPos === cellIndex ? null : cellIndex;
  }

  battleState.onUpdateUI(battleState);
}

/**
 * Ejecuta la fase de ataque aliado y posteriormente el impacto AoE enemigo.
 */
export function executeEndTurn() {
  if (!battleState) return;

  // 1. Fase de ataque de las unidades aliadas vivas
  for (const ally of battleState.allies) {
    if (ally.hp <= 0) continue;
    const target = battleState.enemies.find((e) => e.hp > 0);
    if (!target) break;

    target.hp = Math.max(0, target.hp - ally.atk);
    battleState.logs.unshift(`⚔️ ${ally.name} ataca a ${target.name} por ${ally.atk} de daño.`);
  }

  // Comprobar victoria
  if (battleState.enemies.every((e) => e.hp <= 0)) {
    finishBattle(true);
    return;
  }

  // 2. Fase de impacto AoE enemigo sobre las casillas telegrafiadas
  const totalEnemyAtk = battleState.enemies
    .filter((e) => e.hp > 0)
    .reduce((sum, e) => sum + e.atk, 0);

  for (const cell of battleState.aoeDangerCells) {
    const hitAlly = battleState.allies.find((a) => a.pos === cell && a.hp > 0);
    if (hitAlly) {
      const dmg = Math.round(totalEnemyAtk * 0.65);
      hitAlly.hp = Math.max(0, hitAlly.hp - dmg);
      battleState.logs.unshift(`💥 ¡${hitAlly.name} no esquivó el área y recibe ${dmg} de daño!`);
    }
  }

  // Comprobar derrota
  if (battleState.allies.every((a) => a.hp <= 0)) {
    finishBattle(false);
    return;
  }

  // Preparar siguiente turno con nuevos avisos de área
  battleState.turn += 1;
  battleState.selectedAllyPos = null;
  battleState.aoeDangerCells = generateEnemyAoeTelegraph();
  battleState.logs.unshift(`--- Turno ${battleState.turn}: Nuevas zonas de peligro detectadas ---`);

  battleState.onUpdateUI(battleState);
}

/**
 * Concluye la batalla y entrega recompensas si el jugador ganó.
 */
function finishBattle(victory) {
  const state = getState();
  if (victory) {
    state.resources.gold += 450;
    state.resources.gems += 150;
    state.resources.affectionEssence += 5;
    saveState();
  }
  const callback = battleState.onBattleEnd;
  battleState = null;
  if (callback) callback(victory);
}

export function getBattleState() {
  return battleState;
}