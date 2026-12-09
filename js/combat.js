/**
 * COMBAT.JS
 * Implementación fiel del sistema de combate inspirado en Astral Stairways:
 * - FormationManager: Columnas REAR (DEF +5%), MIDDLE (HEAL +5%), VANGUARD (ATK +5%).
 * - TerrainManager: Evaluación dinámica de Terrain Skills (Blaze, Flow, Diamond, Tengen, etc.).
 * - ActionManager & SPManager: Tocar = Ataque Normal, Deslizar ↑ = Especial (SP), Deslizar ↓ = Charge (+SP).
 * - FusionManager: Sincronización temporal de impactos sobre un mismo enemigo -> Skill Orbs & Recovery Orbs.
 * - DamageCalculator: (ATK * (1 + Líder + Terreno + Columna) * Potencia) - DEF_Enemiga, luego Elemento.
 * - OverkillManager: Barra roja de Overkill en jefes a 0 HP para recompensas adicionales.
 */

import { getState, saveState } from './state.js';
import {
  getCharacterTemplate,
  getElementalMultiplier,
  getGridCoordinates,
  ELEMENT_ICONS
} from './data-characters.js';
import { calculateUnitStats } from './progression.js';

// Parámetros configurables del motor según especificación
const COMBAT_CONFIG = {
  chargeSpGain: 10,           // SP ganado al realizar Charge
  normalAttackSpGain: 3,      // Pequeño SP ganado al conectar ataque normal
  maxSpCap: 50,               // Tope individual de SP
  fusionWindowMs: 2500,       // Ventana de sincronización entre ataques consecutivos
  fusionSkillOrbSp: 6,        // SP que recupera cada Skill Orb generado por Fusion
  fusionRecoveryOrbPct: 0.12  // % de HP máximo que recupera cada Recovery Orb
};

let battleState = null;

/**
 * Devuelve las casillas objetivo (0..8) según un patrón de área en 3x3.
 */
export function getPatternCells(pattern) {
  switch (pattern) {
    case 'front_col':
      return [0, 3, 6];
    case 'mid_col':
      return [1, 4, 7];
    case 'back_col':
      return [2, 5, 8];
    case 'cross':
      return [1, 3, 4, 5, 7];
    case 'corners':
      return [0, 2, 6, 8];
    case 'square_2x2':
      return [0, 1, 3, 4];
    case 'all':
      return [0, 1, 2, 3, 4, 5, 6, 7, 8];
    default:
      return [4];
  }
}

/**
 * TerrainManager + FormationManager:
 * Calcula las estadísticas efectivas de un aliado en tiempo real según su posición en 3x3
 * y las Terrain Skills activas en el tablero.
 */
export function evaluateEffectiveAllyStats(ally, allAllies, leaderSkill) {
  const { rowName, colName } = getGridCoordinates(ally.pos);

  let atkBonus = 0;
  let defBonus = 0;
  let healBonus = 0;
  let terrainActive = false;

  // 1. Bonificaciones permanentes de columna (Spec §2)
  if (colName === 'REAR') defBonus += 0.05;
  if (colName === 'MIDDLE') healBonus += 0.05;
  if (colName === 'VANGUARD') atkBonus += 0.05;

  // 2. Habilidad de Líder (Spec §10)
  if (leaderSkill) {
    if (leaderSkill.stat === 'atk') atkBonus += leaderSkill.bonus;
    if (leaderSkill.stat === 'def') defBonus += leaderSkill.bonus;
    if (leaderSkill.stat === 'heal') healBonus += leaderSkill.bonus;
  }

  // 3. Evaluación dinámica de Terrain Skills de todo el equipo (Spec §3)
  for (const source of allAllies) {
    if (source.hp <= 0 || !source.terrainSkill) continue;
    const ts = source.terrainSkill;

    if (ts.type === 'self_col' && source.charId === ally.charId && colName === ts.targetCol) {
      if (ts.stat === 'atk') atkBonus += ts.bonus;
      if (ts.stat === 'def') defBonus += ts.bonus;
      if (ts.stat === 'heal') healBonus += ts.bonus;
      terrainActive = true;
    }

    if (ts.type === 'self_center' && source.charId === ally.charId && ally.pos === 4) {
      atkBonus += ts.bonus;
      defBonus += ts.bonus;
      healBonus += ts.bonus;
      terrainActive = true;
    }

    if (ts.type === 'team_col' && colName === ts.targetCol) {
      if (ts.stat === 'atk') atkBonus += ts.bonus;
      if (ts.stat === 'def') defBonus += ts.bonus;
      if (ts.stat === 'heal') healBonus += ts.bonus;
      terrainActive = true;
    }

    if (ts.type === 'team_row' && rowName === ts.targetRow) {
      if (ts.stat === 'atk') atkBonus += ts.bonus;
      if (ts.stat === 'def') defBonus += ts.bonus;
      if (ts.stat === 'heal') healBonus += ts.bonus;
      terrainActive = true;
    }
  }

  return {
    atk: Math.round(ally.baseAtk * (1 + atkBonus)),
    def: Math.round(ally.baseDef * (1 + defBonus)),
    heal: Math.round(ally.baseHeal * (1 + healBonus)),
    colName,
    rowName,
    terrainActive
  };
}

/**
 * DamageCalculator (Spec §10):
 * Aplica bonificaciones antes de restar DEF enemiga, y luego multiplicador elemental.
 */
function calculateDamage(effectiveAtk, powerMultiplier, enemyDef, attackerElement, defenderElement) {
  const rawAttack = effectiveAtk * powerMultiplier;
  const afterDef = Math.max(10, rawAttack - enemyDef);
  const elemMult = getElementalMultiplier(attackerElement, defenderElement);
  return {
    damage: Math.round(afterDef * elemMult),
    elemMult
  };
}

/**
 * Inicializa un encuentro táctico nuevo con las unidades desplegadas del jugador.
 */
export function startBattle(onUpdateUI, onBattleEnd) {
  const state = getState();

  // El líder es la personaje representante del jugador (o la primera desplegada)
  const leaderTpl =
    getCharacterTemplate(state.secretaryId) || getCharacterTemplate('char_seraphina');

  const allies = state.ownedUnits
    .filter((u) => u.gridPos !== null && u.gridPos >= 0 && u.gridPos < 9)
    .map((u) => {
      const tpl = getCharacterTemplate(u.charId);
      const stats = calculateUnitStats(u);
      return {
        charId: u.charId,
        name: tpl.name,
        avatar: tpl.avatar,
        element: tpl.element,
        basicPattern: tpl.basicPattern || 'front',
        skillPattern: tpl.skillPattern || 'cross',
        skillPower: tpl.skillPower || 1.6,
        skillName: tpl.skillName,
        skillDesc: tpl.skillDesc,
        terrainSkill: tpl.terrainSkill,
        hitTimingMs: tpl.hitTimingMs || 600,
        pos: u.gridPos,
        hp: stats.hp,
        maxHp: stats.hp,
        baseAtk: stats.atk,
        baseDef: stats.def,
        baseHeal: stats.heal,
        sp: tpl.initialSp || 10,
        maxSp: COMBAT_CONFIG.maxSpCap,
        skillCost: tpl.skillCost || 20,
        actedThisTurn: false
      };
    });

  // Enemigos con patrón estratégico y Overkill en el jefe central (Spec §12 y §14)
  const enemies = [
    {
      id: 'e1',
      name: 'Centinela Umbrío',
      avatar: '👁️',
      element: 'Oscuridad',
      pos: 0,
      hp: 420,
      maxHp: 420,
      atk: 115,
      def: 45,
      patternType: 'VANGUARD',
      overkillEnabled: false,
      overkillProgress: 0,
      overkillMax: 0
    },
    {
      id: 'e2',
      name: 'Coloso de Ceniza (Jefe)',
      avatar: '🗿',
      element: 'Fuego',
      pos: 4,
      hp: 680,
      maxHp: 680,
      atk: 145,
      def: 70,
      patternType: 'REAR',
      overkillEnabled: true,
      overkillProgress: 0,
      overkillMax: 350,
      overkillCompleted: false
    },
    {
      id: 'e3',
      name: 'Espectro Glacial',
      avatar: '👻',
      element: 'Agua',
      pos: 7,
      hp: 400,
      maxHp: 400,
      atk: 120,
      def: 40,
      patternType: 'CROSS',
      overkillEnabled: false,
      overkillProgress: 0,
      overkillMax: 0
    }
  ];

  battleState = {
    turn: 1,
    leaderSkill: leaderTpl?.leaderSkill || null,
    allies,
    enemies,
    selectedAllyPos: null,
    previewCells: [],
    aoeDangerCells: generateEnemyAoeTelegraph(enemies),
    // Control temporal para Fusion (Spec §9)
    lastStrikeTimestamp: 0,
    lastStrikeTargetId: null,
    fusionCountThisTurn: 0,
    overkillBonusEarned: false,
    logs: [
      `¡Combate iniciado! Líder: ${leaderTpl.name} (${leaderTpl.leaderSkill.desc}).`,
      'Toca un personaje para atacar, desliza ↑ para Especial, ↓ para Charge o muévelo de casilla.'
    ],
    onUpdateUI,
    onBattleEnd
  };

  onUpdateUI(battleState);
}

/**
 * Genera el aviso AoE enemigo en el tablero aliado según los patrones de los enemigos vivos.
 */
function generateEnemyAoeTelegraph(enemies) {
  const living = enemies.filter((e) => e.hp > 0);
  if (living.length === 0) return [];
  const lead = living[Math.floor(Math.random() * living.length)];

  if (lead.patternType === 'VANGUARD') return [2, 5, 8]; // Columna VANGUARD aliada
  if (lead.patternType === 'REAR') return [0, 3, 6];     // Columna REAR aliada
  return [1, 3, 4, 5, 7];                                // Cruz central
}

/**
 * Previsualiza en el tablero enemigo las casillas que golpeará una habilidad.
 */
export function setSkillPreview(pattern) {
  if (!battleState) return;
  battleState.previewCells = pattern ? getPatternCells(pattern) : [];
  battleState.onUpdateUI(battleState);
}

/**
 * FusionManager (Spec §9):
 * Detecta si dos ataques consecutivos impactan al mismo objetivo dentro de la ventana temporal.
 */
function checkAndTriggerFusion(attackerName, targetEnemy) {
  const now = Date.now();
  const timeDelta = now - battleState.lastStrikeTimestamp;

  if (
    battleState.lastStrikeTargetId === targetEnemy.id &&
    timeDelta <= COMBAT_CONFIG.fusionWindowMs
  ) {
    battleState.fusionCountThisTurn += 1;

    // Genera Skill Orbs (+SP al escuadrón) y Recovery Orbs (+HP al escuadrón)
    for (const member of battleState.allies) {
      if (member.hp > 0) {
        member.sp = Math.min(member.maxSp, member.sp + COMBAT_CONFIG.fusionSkillOrbSp);
        const healOrb = Math.round(member.maxHp * COMBAT_CONFIG.fusionRecoveryOrbPct);
        member.hp = Math.min(member.maxHp, member.hp + healOrb);
      }
    }

    battleState.logs.unshift(
      `💠 ¡FUSION x${battleState.fusionCountThisTurn}! ${attackerName} sincronizó impacto sobre ${targetEnemy.name}: +${COMBAT_CONFIG.fusionSkillOrbSp} SP y Orbes de Curación al equipo.`
    );
  }

  battleState.lastStrikeTimestamp = now;
  battleState.lastStrikeTargetId = targetEnemy.id;
}

/**
 * OverkillManager (Spec §14):
 * Aplica daño a un enemigo; si ya está en 0 HP y admite Overkill, llena su barra roja.
 */
function applyDamageToEnemy(attacker, enemy, damage, elemMult, actionLabel) {
  const effTag = elemMult > 1 ? ' ¡EFICAZ!' : elemMult < 1 ? ' (Resistido)' : '';

  if (enemy.hp > 0) {
    const excessDamage = Math.max(0, damage - enemy.hp);
    enemy.hp = Math.max(0, enemy.hp - damage);
    battleState.logs.unshift(
      `${actionLabel} ${attacker.name} golpea a ${enemy.name} por ${damage}${effTag}.`
    );

    if (enemy.hp === 0 && enemy.overkillEnabled && excessDamage > 0) {
      addOverkillProgress(enemy, excessDamage);
    }
  } else if (enemy.overkillEnabled && !enemy.overkillCompleted) {
    // El enemigo sigue aceptando impactos durante la ventana de Overkill
    addOverkillProgress(enemy, damage);
  }
}

function addOverkillProgress(enemy, amount) {
  enemy.overkillProgress = Math.min(enemy.overkillMax, enemy.overkillProgress + amount);
  battleState.logs.unshift(
    `🔥 ¡OVERKILL! +${amount} en ${enemy.name} (${enemy.overkillProgress}/${enemy.overkillMax}).`
  );
  if (enemy.overkillProgress >= enemy.overkillMax && !enemy.overkillCompleted) {
    enemy.overkillCompleted = true;
    battleState.overkillBonusEarned = true;
    battleState.logs.unshift(
      `🏆 ¡BARRA DE OVERKILL COMPLETADA en ${enemy.name}! Recompensa extra asegurada.`
    );
  }
}

/**
 * Devuelve enemigos válidos para recibir impacto (incluye enemigos a 0 HP en estado Overkill).
 */
function getTargetableEnemies() {
  return battleState.enemies.filter(
    (e) => e.hp > 0 || (e.overkillEnabled && !e.overkillCompleted)
  );
}

/**
 * Selecciona objetivos de ataque normal según fila y patrón del personaje.
 */
function resolveNormalTargets(ally, targetableEnemies) {
  const allyRow = Math.floor(ally.pos / 3);
  const sameRow = targetableEnemies
    .filter((e) => Math.floor(e.pos / 3) === allyRow)
    .sort((a, b) => a.pos - b.pos);

  if (ally.basicPattern === 'row' && sameRow.length > 0) return sameRow;
  if (ally.basicPattern === 'backstab') {
    const sortedBack = [...targetableEnemies].sort((a, b) => (b.pos % 3) - (a.pos % 3));
    return sortedBack.length ? [sortedBack[0]] : [];
  }
  if (sameRow.length > 0) return [sameRow[0]];
  return targetableEnemies.length ? [targetableEnemies[0]] : [];
}

/**
 * ACCIÓN 1 (TOCAR PERSONAJE): Ejecuta el ataque normal individualizado (Spec §5 y §7).
 */
export function performAllyNormalAttack(charId) {
  if (!battleState) return;
  const ally = battleState.allies.find((a) => a.charId === charId && a.hp > 0);
  if (!ally || ally.actedThisTurn) return;

  const targetable = getTargetableEnemies();
  if (targetable.length === 0) return;

  const effStats = evaluateEffectiveAllyStats(ally, battleState.allies, battleState.leaderSkill);
  const targets = resolveNormalTargets(ally, targetable);
  const splitFactor = targets.length > 1 ? 0.78 : 1.0;

  for (const target of targets) {
    const { damage, elemMult } = calculateDamage(
      effStats.atk,
      splitFactor,
      target.def,
      ally.element,
      target.element
    );
    applyDamageToEnemy(ally, target, damage, elemMult, '⚔️');
    checkAndTriggerFusion(ally.name, target);
  }

  ally.sp = Math.min(ally.maxSp, ally.sp + COMBAT_CONFIG.normalAttackSpGain);
  ally.actedThisTurn = true;
  battleState.selectedAllyPos = null;

  checkVictoryCondition();
  if (battleState) battleState.onUpdateUI(battleState);
}

/**
 * ACCIÓN 2 (DESLIZAR HACIA ARRIBA): Ejecuta la Habilidad Especial gastando SP (Spec §5, §6 y §8).
 */
export function triggerAllyUltimate(charId) {
  if (!battleState) return;
  const ally = battleState.allies.find((a) => a.charId === charId && a.hp > 0);
  if (!ally || ally.actedThisTurn || ally.sp < ally.skillCost) return;

  ally.sp -= ally.skillCost;
  ally.actedThisTurn = true;
  battleState.previewCells = [];
  battleState.selectedAllyPos = null;

  const effStats = evaluateEffectiveAllyStats(ally, battleState.allies, battleState.leaderSkill);

  if (ally.skillPattern === 'heal_allies') {
    const healAmt = Math.round(effStats.heal * ally.skillPower);
    for (const member of battleState.allies) {
      if (member.hp > 0) {
        member.hp = Math.min(member.maxHp, member.hp + healAmt);
      }
    }
    battleState.logs.unshift(
      `✨ [${ally.skillName}] ${ally.name} cura +${healAmt} HP a todo el escuadrón (Coste: ${ally.skillCost} SP).`
    );
  } else {
    const targetCells = getPatternCells(ally.skillPattern);
    const targetable = getTargetableEnemies();
    let hits = 0;

    for (const cell of targetCells) {
      const enemy = targetable.find((e) => e.pos === cell);
      if (enemy) {
        const { damage, elemMult } = calculateDamage(
          effStats.atk,
          ally.skillPower,
          enemy.def,
          ally.element,
          enemy.element
        );
        applyDamageToEnemy(ally, enemy, damage, elemMult, `🌟 [${ally.skillName}]`);
        checkAndTriggerFusion(ally.name, enemy);
        hits += 1;
      }
    }
    if (hits === 0) {
      battleState.logs.unshift(
        `🌟 [${ally.skillName}] ${ally.name} lanzó su técnica, pero no había objetivos en el área.`
      );
    }
  }

  checkVictoryCondition();
  if (battleState) battleState.onUpdateUI(battleState);
}

/**
 * ACCIÓN 3 (DESLIZAR HACIA ABAJO): Ejecuta Charge para acumular SP individual (Spec §5 y §6).
 */
export function performAllyCharge(charId) {
  if (!battleState) return;
  const ally = battleState.allies.find((a) => a.charId === charId && a.hp > 0);
  if (!ally || ally.actedThisTurn) return;

  const beforeSp = ally.sp;
  ally.sp = Math.min(ally.maxSp, ally.sp + COMBAT_CONFIG.chargeSpGain);
  ally.actedThisTurn = true;
  battleState.selectedAllyPos = null;

  battleState.logs.unshift(
    `🔋 [CHARGE] ${ally.name} concentra energía astral (+${ally.sp - beforeSp} SP → ${ally.sp}/${ally.maxSp}).`
  );
  battleState.onUpdateUI(battleState);
}

/**
 * ACCIÓN 4 (MOVIMIENTO TÁCTICO): Selecciona o desplaza una unidad en el tablero 3x3 (Spec §2 y §13).
 */
export function handleAllyCellClick(cellIndex, forceMoveSelect = false) {
  if (!battleState) return;
  const clickedUnit = battleState.allies.find((a) => a.pos === cellIndex && a.hp > 0);

  // Si hay una unidad seleccionada para mover y pulsamos casilla libre -> desplazar
  if (battleState.selectedAllyPos !== null && !clickedUnit) {
    const movingUnit = battleState.allies.find((a) => a.pos === battleState.selectedAllyPos);
    if (movingUnit) {
      movingUnit.pos = cellIndex;
      const coords = getGridCoordinates(cellIndex);
      battleState.logs.unshift(
        `🧭 ${movingUnit.name} se mueve a ${coords.colName}-${coords.rowName}.`
      );
    }
    battleState.selectedAllyPos = null;
    battleState.onUpdateUI(battleState);
    return;
  }

  // Si se solicita modo selección/movimiento (mantener pulsado o botón Mover)
  if (forceMoveSelect && clickedUnit) {
    battleState.selectedAllyPos =
      battleState.selectedAllyPos === cellIndex ? null : cellIndex;
    battleState.onUpdateUI(battleState);
    return;
  }

  // Por defecto, tocar un personaje ejecuta su Ataque Normal (Spec §5.1)
  if (clickedUnit) {
    if (battleState.selectedAllyPos !== null && battleState.selectedAllyPos !== cellIndex) {
      // Intercambiar posiciones entre dos unidades aliadas
      const firstUnit = battleState.allies.find((a) => a.pos === battleState.selectedAllyPos);
      if (firstUnit) {
        firstUnit.pos = cellIndex;
        clickedUnit.pos = battleState.selectedAllyPos;
        battleState.logs.unshift(`🔄 ${firstUnit.name} y ${clickedUnit.name} intercambian posiciones.`);
      }
      battleState.selectedAllyPos = null;
      battleState.onUpdateUI(battleState);
      return;
    }

    if (!clickedUnit.actedThisTurn) {
      performAllyNormalAttack(clickedUnit.charId);
    } else {
      // Si ya actuó este turno, seleccionarla permite recolocarla defensivamente
      battleState.selectedAllyPos =
        battleState.selectedAllyPos === cellIndex ? null : cellIndex;
      battleState.onUpdateUI(battleState);
    }
  }
}

/**
 * MODO AUTO TÁCTICO (Spec §17 y §19):
 * Prioriza salir de zonas rojas AoE, lanzar habilidades especiales disponibles y encadenar ataques
 * sobre el mismo objetivo para maximizar Fusion.
 */
export function runAutoTurn() {
  if (!battleState) return;

  // 1. Evasión táctica: mover unidades que estén sobre casillas rojas AoE a casillas seguras
  for (const ally of battleState.allies) {
    if (ally.hp <= 0) continue;
    if (battleState.aoeDangerCells.includes(ally.pos)) {
      const occupied = new Set(battleState.allies.filter((a) => a.hp > 0).map((a) => a.pos));
      for (let i = 0; i < 9; i++) {
        if (!occupied.has(i) && !battleState.aoeDangerCells.includes(i)) {
          ally.pos = i;
          battleState.logs.unshift(`🤖 [AUTO] ${ally.name} evade la zona de peligro AoE.`);
          break;
        }
      }
    }
  }

  // 2. Ejecutar acciones de las unidades disponibles (Especiales primero, luego Ataques Normales en cadena)
  for (const ally of battleState.allies) {
    if (ally.hp <= 0 || ally.actedThisTurn) continue;
    if (ally.sp >= ally.skillCost) {
      triggerAllyUltimate(ally.charId);
    } else {
      performAllyNormalAttack(ally.charId);
    }
    if (!battleState) return; // Si ya se ganó la batalla
  }

  // 3. Finalizar fase del jugador
  executeEndTurn();
}

/**
 * Ejecuta la Fase del Enemigo y prepara el siguiente turno (Spec §16).
 */
export function executeEndTurn() {
  if (!battleState) return;

  const livingEnemies = battleState.enemies.filter((e) => e.hp > 0);
  if (livingEnemies.length === 0) {
    finishBattle(true);
    return;
  }

  const totalEnemyAtk = livingEnemies.reduce((sum, e) => sum + e.atk, 0);
  const leadEnemyElement = livingEnemies[0]?.element || 'Oscuridad';

  // Impacto AoE enemigo sobre las casillas telegrafiadas
  for (const cell of battleState.aoeDangerCells) {
    const hitAlly = battleState.allies.find((a) => a.pos === cell && a.hp > 0);
    if (hitAlly) {
      const effStats = evaluateEffectiveAllyStats(hitAlly, battleState.allies, battleState.leaderSkill);
      const { damage, elemMult } = calculateDamage(
        totalEnemyAtk * 0.72,
        1.0,
        effStats.def,
        leadEnemyElement,
        hitAlly.element
      );
      hitAlly.hp = Math.max(0, hitAlly.hp - damage);
      const effTag = elemMult > 1 ? ' (¡Eficaz!)' : '';
      battleState.logs.unshift(
        `💥 ${hitAlly.name} recibe ${damage} de daño AoE${effTag} (DEF aplicada: ${effStats.def}).`
      );
    }
  }

  // Comprobar derrota
  if (battleState.allies.every((a) => a.hp <= 0)) {
    finishBattle(false);
    return;
  }

  // Preparar siguiente turno
  battleState.turn += 1;
  battleState.selectedAllyPos = null;
  battleState.previewCells = [];
  battleState.fusionCountThisTurn = 0;
  battleState.lastStrikeTargetId = null;
  for (const ally of battleState.allies) {
    ally.actedThisTurn = false;
  }
  battleState.aoeDangerCells = generateEnemyAoeTelegraph(battleState.enemies);
  battleState.logs.unshift(`--- Turno ${battleState.turn}: Fase del Jugador ---`);

  battleState.onUpdateUI(battleState);
}

function checkVictoryCondition() {
  if (!battleState) return;
  const anyLiving = battleState.enemies.some((e) => e.hp > 0);
  const anyOverkillPending = battleState.enemies.some(
    (e) => e.overkillEnabled && !e.overkillCompleted
  );

  // Si todos los enemigos llegaron a 0 HP y no queda ningún Overkill activo por aprovechar
  if (!anyLiving && !anyOverkillPending) {
    finishBattle(true);
  }
}

/**
 * Concluye la batalla y entrega recompensas (incluyendo bono de Overkill).
 */
function finishBattle(victory) {
  const state = getState();
  const overkillBonus = battleState?.overkillBonusEarned || false;

  if (victory) {
    state.resources.gold += overkillBonus ? 750 : 450;
    state.resources.gems += overkillBonus ? 250 : 150;
    state.resources.affectionEssence += overkillBonus ? 10 : 5;
    saveState();
  }

  const callback = battleState.onBattleEnd;
  battleState = null;
  if (callback) callback(victory, overkillBonus);
}

export function getBattleState() {
  return battleState;
}
