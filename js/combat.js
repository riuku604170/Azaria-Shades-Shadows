/**
 * COMBAT.JS
 * Motor de combate táctico por rondas (3x3), inspirado en Astral Stairways:
 * - FormationManager: Columnas REAR (DEF +5%), MIDDLE (HEAL +5%), VANGUARD (ATK +5%).
 * - TerrainManager: Evaluación dinámica de Terrain Skills.
 * - Charge (deslizar ↓): NO da SP. El siguiente ataque hace +50% de daño y,
 *   durante el turno enemigo inmediato, recibe -30% de daño.
 * - FusionManager: sincronización temporal de impactos -> Skill Orbs & Recovery Orbs.
 * - DamageCalculator: (ATK * (1 + Líder + Terreno + Columna) * Potencia) - DEF, luego elemento.
 * - OverkillManager: todo enemigo a 0 HP entra en Overkill durante unos instantes.
 *   El daño en esa ventana genera el doble de botín y llena una barra extra.
 * - Reparto de botín: el daño al enemigo genera curación y SP que viajan en orbes
 *   hasta las aliadas; el recurso cuenta cuando el orbe llega.
 * - Fase enemiga impredecible: los enemigos eligen su zona de ataque en su propio turno.
 * - Drenaje progresivo: cada golpe suma daño y la barra de vida (o la de
 *   Overkill) recorre el camino hasta el valor nuevo de forma suave, en el orden
 *   en el que llegan los ataques. Varios golpes seguidos se acumulan.
 * - Orbes de botín: aparecen mientras baja la barra, vuelan hasta las aliadas y
 *   solo al llegar entregan HP y SP.
 * - Definitivas: muestran un cut-in del personaje antes de ejecutarse y su zona de
 *   impacto explota aunque la casilla esté vacía.
 */

import {
  getState,
  saveState,
  getActiveTeamMembers,
  getActiveTeamLeaderId,
  ensureActiveTeamNotEmpty
} from './state.js?v=2026-12-11z2';
import {
  getCharacterTemplate,
  getElementalMultiplier,
  getGridCoordinates
} from './data-characters.js?v=2026-12-11z2';
import { calculateUnitStats } from './progression.js?v=2026-12-11z2';
import {
  playAttack,
  playHit,
  playAllyHit,
  playEnemyAttack,
  playUltimate,
  playCharge,
  playHeal,
  playFusion,
  playDeath,
  playVictory,
  playLootHp,
  playLootSp
} from './sfx.js?v=2026-12-11z2';

// Parámetros configurables del motor según especificación
const COMBAT_CONFIG = {
  maxSpCap: 50,                 // Tope de SP por defecto si el personaje no define el suyo
  normalAttackSpGain: 3,        // Pequeño SP ganado al conectar ataque normal
  fusionWindowMs: 220,          // Ventana real de sincronización en el instante de impacto
  fusionSkillOrbSp: 6,          // SP que recupera cada Skill Orb generado por Fusion
  fusionRecoveryOrbPct: 0.12,   // % de HP máximo que recupera cada Recovery Orb
  chargeDamageBonus: 0.5,       // +50% de daño en el siguiente ataque tras cargar
  chargeDamageReduction: 0.3,   // -30% de daño recibido durante el turno enemigo
  enemyFirstHitDelayMs: 1200,   // Pausa antes del primer golpe enemigo
  enemyHitDelayMs: 1300,        // Separación entre golpes enemigos (feedback visual)
  enemyAttackPower: 1.55,       // Potencia base del ataque enemigo
  enemyAttackWindupMs: 540,     // Tiempo que el enemigo se ve atacar antes del impacto
  allyStrikeWindupMs: 250,      // Margen extra para ver a la unidad canalizando antes del impacto
  ultimateCutInMs: 950,         // Tiempo del cut-in del personaje antes de su definitiva
  spotlightDurationMs: 1150,    // Tiempo que el cartel del atacante permanece visible
  playerTurnEndDelayMs: 1800,   // Margen tras la última acción antes de cerrar la fase del jugador
  lootReleaseDelayMs: 900,      // Espera tras cerrar el turno antes de que salgan los materiales
  lootAfterDeliveryDelayMs: 500, // Respiro tras llegar el último orbe antes de la fase enemiga
  endTurnSettleDelayMs: 550,    // Respiro tras el último impacto antes de cerrar la fase
  drainMsPerHp: 5,              // Tiempo que una barra tarda en recorrer 1 punto de vida
  drainMinMs: 320,              // Duración mínima del drenaje visible de una barra
  drainMaxMs: 1400,             // Duración máxima del drenaje visible de una barra
  zoneImpactMs: 760,            // Duración de la explosión de la zona de una definitiva
  deathAnimMs: 950,             // Duración de la animación de derrota de un combatiente
  enemyPhaseEndDelayMs: 1200,   // Pausa tras el último enemigo antes de la nueva ronda
  waveTransitionDelayMs: 1700,  // Pausa al superar una oleada antes de la siguiente
  waveBannerMs: 2600,           // Duración del cartel de oleada
  victoryDelayMs: 1800,         // Margen para ver el reparto antes de cerrar la batalla
  lootHealPerDamage: 0.12,      // HP de botín generado por cada punto de daño a un enemigo
  lootSpPerDamage: 0.025,       // SP de botín generado por cada punto de daño a un enemigo
  lootOrbTravelMs: 640,         // Vuelo de cada orbe de botín desde el enemigo hasta la aliada
  lootOrbStaggerMs: 70,         // Separación entre orbes del mismo impacto
  lootOrbHpChunk: 30,           // Puntos de daño que genera cada orbe
  lootOrbMaxPerHit: 6,          // Orbes máximos por impacto
  overkillLootMultiplier: 2,    // El daño en la barra de Overkill genera el doble de botín
  overkillWindowMs: 800,        // Tiempo sin daño antes de que el enemigo desaparezca
  overkillBarPct: 0.35          // Tamaño de la barra de Overkill (35% del HP máximo)
};

let battleState = null;

/**
 * Posibles zonas de ataque enemigo sobre el tablero aliado.
 * El enemigo elige una al azar en SU turno: el jugador no puede saberlo antes.
 */
const ENEMY_ATTACK_PATTERNS = [
  { key: 'REAR', cells: [0, 3, 6], label: 'retaguardia' },
  { key: 'MIDDLE', cells: [1, 4, 7], label: 'centro' },
  { key: 'VANGUARD', cells: [2, 5, 8], label: 'vanguardia' },
  { key: 'CROSS', cells: [1, 3, 4, 5, 7], label: 'cruz central' },
  { key: 'TOP', cells: [0, 1, 2], label: 'fila superior' },
  { key: 'CENTER', cells: [3, 4, 5], label: 'fila central' },
  { key: 'BOTTOM', cells: [6, 7, 8], label: 'fila inferior' }
];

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
 * Suma SP a una unidad sin superar su máximo propio. El sobrante se deshecha.
 */
function gainSp(unit, amount) {
  if (!unit || amount <= 0) return 0;
  const before = unit.sp;
  unit.sp = Math.min(unit.maxSp, unit.sp + amount);
  return unit.sp - before;
}

/**
 * Vista previa de daño (ataque normal) de cada aliada viva contra el enemigo marcado.
 * Devuelve la lista ordenada de mayor a menor daño para avisar al jugador.
 */
export function getDamagePreview(battle, enemyId) {
  if (!battle || !enemyId) return null;
  const enemy = battle.enemies.find((e) => e.id === enemyId);
  if (!enemy) return null;

  const rows = battle.allies
    .filter((ally) => ally.hp > 0)
    .map((ally) => {
      const eff = evaluateEffectiveAllyStats(ally, battle.allies, battle.leaderSkill);
      const { damage, elemMult } = calculateDamage(
        eff.atk,
        1.0,
        enemy.def,
        ally.element,
        enemy.element
      );
      const finalDamage = ally.chargeBuff
        ? Math.round(damage * (1 + COMBAT_CONFIG.chargeDamageBonus))
        : damage;
      return {
        charId: ally.charId,
        name: ally.name,
        pos: ally.pos,
        element: ally.element,
        damage: finalDamage,
        elemMult,
        charging: Boolean(ally.chargeBuff)
      };
    });

  rows.sort((a, b) => b.damage - a.damage);
  return rows;
}

/**
 * NIVELES DE COMBATE
 * Cinco niveles con tres oleadas cada uno. La vida, el ataque y la defensa de
 * los enemigos se multiplican por el nivel de dificultad.
 */
const foe = (name, avatar, element, pos, hp, atk, def, patternType, isBoss) => ({
  name,
  avatar,
  element,
  pos,
  hp,
  atk,
  def,
  patternType,
  isBoss: Boolean(isBoss)
});

export const STAGE_LEVELS = [
  {
    id: '1-1',
    name: 'Sector 1-1: Umbral de Ceniza',
    subtitle: 'Primer paso del Plano Astral',
    difficulty: 1,
    multiplier: 1,
    reward: { gold: 250, gems: 60, essence: 2 },
    waves: [
      {
        name: 'Avanzada Umbría',
        enemies: [
          foe('Centinela Umbrío', '👁️', 'Oscuridad', 0, 420, 112, 45, 'VANGUARD'),
          foe('Espectro Glacial', '👻', 'Agua', 5, 400, 118, 40, 'CROSS')
        ]
      },
      {
        name: 'Cortejo de Ceniza',
        enemies: [
          foe('Acólita de Ceniza', '🔥', 'Fuego', 2, 480, 126, 52, 'REAR'),
          foe('Guardián de Musgo', '🌿', 'Planta', 4, 560, 118, 64, 'CENTER'),
          foe('Lobo de Escarcha', '🐺', 'Agua', 7, 460, 132, 44, 'BOTTOM')
        ]
      },
      {
        name: 'Trono de Escoria',
        enemies: [
          foe('Heraldo de Ceniza', '🔥', 'Fuego', 0, 520, 132, 50, 'VANGUARD'),
          foe('Coloso de Ceniza', '🗿', 'Fuego', 1, 1150, 168, 88, 'CROSS', true),
          foe('Ecos del Coloso', '🌑', 'Oscuridad', 2, 480, 138, 46, 'TOP')
        ]
      }
    ]
  },
  {
    id: '2-1',
    name: 'Sector 2-1: Ronda de Brasas',
    subtitle: 'El enemigo empieza a coordinarse',
    difficulty: 2,
    multiplier: 1.22,
    reward: { gold: 400, gems: 85, essence: 3 },
    waves: [
      {
        name: 'Brasa Errante',
        enemies: [
          foe('Brasa Errante', '🔥', 'Fuego', 1, 460, 120, 48, 'REAR'),
          foe('Sabueso de Humo', '🐺', 'Oscuridad', 6, 430, 128, 42, 'CROSS')
        ]
      },
      {
        name: 'Muralla de Raíces',
        enemies: [
          foe('Guardián de Raíces', '🌿', 'Planta', 3, 600, 124, 70, 'CENTER'),
          foe('Tótem de Savia', '🌳', 'Planta', 8, 520, 116, 60, 'VANGUARD'),
          foe('Gárgola de Piedra', '🗿', 'Planta', 4, 640, 132, 74, 'TOP')
        ]
      },
      {
        name: 'Señor de la Grieta',
        enemies: [
          foe('Custodio de Brasas', '🔥', 'Fuego', 0, 560, 136, 56, 'CROSS'),
          foe('Señor de la Grieta', '🦂', 'Planta', 1, 1280, 172, 92, 'CROSS', true),
          foe('Heraldo de Humo', '🌫️', 'Oscuridad', 5, 520, 140, 50, 'VANGUARD')
        ]
      }
    ]
  },
  {
    id: '3-1',
    name: 'Sector 3-1: Cripta Helada',
    subtitle: 'El frío castiga a quien se queda quieto',
    difficulty: 3,
    multiplier: 1.48,
    reward: { gold: 560, gems: 115, essence: 4 },
    waves: [
      {
        name: 'Coro de Almas',
        enemies: [
          foe('Alma Errante', '👻', 'Agua', 2, 500, 128, 58, 'MIDDLE'),
          foe('Lancero de Escarcha', '❄️', 'Agua', 6, 540, 136, 62, 'VANGUARD')
        ]
      },
      {
        name: 'Vigilia de Cristal',
        enemies: [
          foe('Vigía de Cristal', '💠', 'Agua', 0, 620, 138, 74, 'REAR'),
          foe('Oso Polar Espectral', '🐻‍❄️', 'Agua', 4, 700, 146, 80, 'CENTER'),
          foe('Sombra del Hielo', '🌑', 'Oscuridad', 8, 580, 142, 64, 'BOTTOM')
        ]
      },
      {
        name: 'Reina de Escarcha',
        enemies: [
          foe('Escolta Glacial', '❄️', 'Agua', 2, 640, 148, 72, 'VANGUARD'),
          foe('Reina de Escarcha', '👑', 'Agua', 1, 1450, 186, 102, 'CROSS', true),
          foe('Susurro de la Cripta', '👻', 'Oscuridad', 7, 600, 150, 66, 'REAR')
        ]
      }
    ]
  },
  {
    id: '4-1',
    name: 'Sector 4-1: Velo Astral',
    subtitle: 'La tormenta rompe las columnas',
    difficulty: 4,
    multiplier: 1.78,
    reward: { gold: 740, gems: 150, essence: 5 },
    waves: [
      {
        name: 'Filo de Vidrio',
        enemies: [
          foe('Filo de Vidrio', '🗡️', 'Luz', 0, 600, 144, 66, 'CROSS'),
          foe('Ave del Velo', '🦅', 'Luz', 5, 560, 150, 58, 'TOP'),
          foe('Chispa Astral', '✨', 'Luz', 8, 540, 148, 60, 'VANGUARD')
        ]
      },
      {
        name: 'Tormenta de Cristales',
        enemies: [
          foe('Cristal Furioso', '💠', 'Luz', 1, 720, 156, 84, 'CENTER'),
          foe('Devorador Menor', '🌌', 'Oscuridad', 4, 820, 164, 90, 'CROSS'),
          foe('Guardia del Velo', '🛡️', 'Luz', 7, 760, 150, 96, 'BOTTOM')
        ]
      },
      {
        name: 'Devorador de Estrellas',
        enemies: [
          foe('Heraldo Astral', '✨', 'Luz', 2, 700, 158, 76, 'VANGUARD'),
          foe('Devorador de Estrellas', '🌌', 'Oscuridad', 1, 1700, 205, 115, 'CROSS', true),
          foe('Eco del Vacío', '🕳️', 'Oscuridad', 6, 700, 160, 72, 'TOP')
        ]
      }
    ]
  },
  {
    id: '5-1',
    name: 'Sector 5-1: Trono del Eclipse',
    subtitle: 'El último desafío del Plano',
    difficulty: 5,
    multiplier: 2.15,
    reward: { gold: 1000, gems: 220, essence: 8 },
    waves: [
      {
        name: 'Puerta del Eclipse',
        enemies: [
          foe('Guardián del Umbral', '🗿', 'Planta', 0, 700, 158, 82, 'VANGUARD'),
          foe('Sombra Coronada', '🌒', 'Oscuridad', 4, 680, 166, 74, 'CROSS'),
          foe('Lanza del Eclipse', '⚔️', 'Fuego', 8, 660, 170, 70, 'REAR')
        ]
      },
      {
        name: 'Corte Final',
        enemies: [
          foe('Verdugo del Eclipse', '🪓', 'Oscuridad', 1, 840, 178, 96, 'CENTER'),
          foe('Oráculo Ciego', '👁️', 'Luz', 3, 760, 170, 86, 'REAR'),
          foe('Bestia del Trono', '🐉', 'Fuego', 7, 920, 184, 100, 'BOTTOM')
        ]
      },
      {
        name: 'Eclipse Absoluto',
        enemies: [
          foe('Heraldo del Eclipse', '🌘', 'Oscuridad', 2, 820, 176, 88, 'VANGUARD'),
          foe('Eclipse Absoluto', '🌒', 'Oscuridad', 1, 2050, 236, 132, 'CROSS', true),
          foe('Última Sombra', '🌑', 'Oscuridad', 6, 860, 180, 86, 'TOP')
        ]
      }
    ]
  }
];

/**
 * Batalla de práctica del tutorial: aislada del progreso y sin recompensas.
 */
const TUTORIAL_STAGE = {
  id: 'tutorial',
  name: 'Patio de Práctica',
  subtitle: 'Batalla aislada del tutorial',
  difficulty: 1,
  multiplier: 0.5,
  reward: null,
  tutorial: true,
  waves: [
    {
      name: 'Muñeco de Paja',
      enemies: [foe('Muñeco de Paja', '🎯', 'Planta', 4, 340, 70, 18, 'CENTER')]
    },
    {
      name: 'Sombras de Práctica',
      enemies: [
        foe('Sombra de Práctica', '🌑', 'Oscuridad', 3, 360, 76, 20, 'VANGUARD'),
        foe('Sombra de Práctica', '🌑', 'Oscuridad', 5, 360, 76, 20, 'CROSS')
      ]
    }
  ]
};

/**
 * Crea un enemigo de oleada con su ventana de Overkill ya preparada.
 */
function createEnemy(id, cfg) {
  return {
    id,
    name: cfg.name,
    avatar: cfg.avatar,
    element: cfg.element,
    pos: cfg.pos,
    hp: cfg.hp,
    maxHp: cfg.hp,
    atk: cfg.atk,
    def: cfg.def,
    patternType: cfg.patternType,
    isBoss: Boolean(cfg.isBoss),
    overkillEnabled: true,
    overkillProgress: 0,
    hpBarSettled: true,
    lootAccum: { dmg: 0, heal: 0, sp: 0 },
    lootQueue: [],
    lootEmitTimerId: null,
    overkillMax: Math.max(120, Math.round(cfg.hp * COMBAT_CONFIG.overkillBarPct)),
    overkillCompleted: false,
    overkillTimerId: null,
    defeated: false,
    dyingAt: null
  };
}

/**
 * Devuelve los enemigos de una oleada concreta, escalados por el nivel.
 */
function buildWaveEnemies(waveIndex, stage) {
  const level = stage || battleState?.stageLevel || STAGE_LEVELS[0];
  const waves = level.waves;
  const wave = waves[waveIndex] || waves[0];
  const mult = level.multiplier || 1;
  return wave.enemies.map((cfg, index) =>
    createEnemy(`w${waveIndex + 1}e${index + 1}`, {
      ...cfg,
      hp: Math.round(cfg.hp * mult),
      atk: Math.round(cfg.atk * mult),
      def: Math.round(cfg.def * mult)
    })
  );
}

/**
 * Inicializa un encuentro táctico nuevo con las unidades desplegadas del jugador.
 * @param {Function} onUpdateUI
 * @param {Function} onBattleEnd
 * @param {{ levelIndex?: number, tutorial?: boolean }} options
 */
export function startBattle(onUpdateUI, onBattleEnd, options = {}) {
  // Primero, un equipo vacío nunca entra en combate: se recupera el último lleno.
  ensureActiveTeamNotEmpty();

  const state = getState();
  const stageLevel = options.tutorial
    ? TUTORIAL_STAGE
    : STAGE_LEVELS[options.levelIndex || 0] || STAGE_LEVELS[0];

  // El Líder es el del equipo activo; si no está desplegado, manda la primera.
  const leaderId = getActiveTeamLeaderId();
  const leaderTpl = leaderId ? getCharacterTemplate(leaderId) : null;

  if (battleState) clearAllBattleTimers(battleState);

  const allies = getActiveTeamMembers()
    .map((member) => {
      const owned = state.ownedUnits.find((u) => u.charId === member.charId);
      const tpl = getCharacterTemplate(member.charId);
      if (!owned || !tpl) return null;
      const stats = calculateUnitStats(owned);
      // El máximo de SP es exactamente el coste de la definitiva de la unidad.
      const maxSp = tpl.skillCost || tpl.maxSp || COMBAT_CONFIG.maxSpCap;
      return {
        charId: member.charId,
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
        pos: member.gridPos,
        hp: stats.hp,
        maxHp: stats.hp,
        baseAtk: stats.atk,
        baseDef: stats.def,
        baseHeal: stats.heal,
        sp: Math.min(maxSp, tpl.initialSp || 10),
        maxSp,
        skillCost: tpl.skillCost || 20,
        chargeBuff: false,   // +50% en el siguiente ataque
        chargeGuard: false,  // -30% de daño en el turno enemigo inmediato
        actedThisTurn: false
      };
    })
    .filter(Boolean);

  const enemies = buildWaveEnemies(0, stageLevel);

  battleState = {
    turn: 1,
    phase: 'player', // 'player' | 'enemy'
    leaderSkill: leaderTpl?.leaderSkill || null,
    stageLevel,
    tutorial: Boolean(options.tutorial),
    allies,
    enemies,
    waveIndex: 0,
    totalWaves: stageLevel.waves.length,
    waveBanner: `⚔️ Oleada 1/${stageLevel.waves.length}: ${stageLevel.waves[0].name}`,
    clearingWave: false,
    endingTurn: false,
    activeGroupTargetId: null,
    autoEnabled: false,
    selectedAllyPos: null,
    lockedTargetEnemyId: null,
    previewCells: [],
    // Partículas de botín que caen del enemigo durante los ataques. Se ven sobre
    // su casilla y solo al terminar el turno del jugador salen hacia las aliadas.
    lootDrops: [],
    nextLootSeq: 1,
    // Identificador de cada impacto, para que la interfaz anime una vez por golpe.
    nextFxSeq: 1,
    // Orbes de botín en vuelo: entregan HP y SP a la aliada cuando llegan
    orbs: [],
    nextOrbSeq: 1,
    lootCombo: 0,
    // Zonas de impacto de las definitivas en curso
    zoneFx: [],
    nextZoneSeq: 1,
    // Números flotantes pendientes de mostrar
    floaters: [],
    // Control temporal para Fusion basada en hitTimingMs (Spec §7-9)
    fusionWindowMs: COMBAT_CONFIG.fusionWindowMs,
    pendingStrikes: [],
    // Presentación de combatientes: cartel del atacante y cut-in de definitivas
    spotlight: null,
    attackingEnemyId: null,
    enemyTargetCells: [],
    cutins: [],
    nextCutinSeq: 1,
    lastHitsByEnemy: {},
    recentEnemyEffects: {},
    recentAllyEffects: {},
    activeTimers: new Set(),
    pendingEndTurn: false,
    autoRunning: false,
    finishing: false,
    nextStrikeSeq: 1,
    fusionCountThisTurn: 0,
    overkillBonusEarned: false,
    logs: [
      leaderTpl
        ? `¡Combate iniciado! Líder: ${leaderTpl.name} (${leaderTpl.leaderSkill.desc}).`
        : '¡Combate iniciado! Tu equipo pelea sin bono de Líder.',
      `🌊 ${stageLevel.name}: ${stageLevel.waves.length} oleadas. La última incluye un jefe.`,
      'Sin enemigo marcado, cada ataque va al enemigo de la columna más cercana (el de tu fila si hay varios). Marca un enemigo para fijarlo.'
    ],
    onUpdateUI,
    onBattleEnd
  };

  // El cartel inicial de oleada desaparece solo; luego queda el indicador fijo.
  scheduleBattleTimeout(() => {
    if (!battleState) return;
    battleState.waveBanner = null;
    battleState.onUpdateUI(battleState);
  }, COMBAT_CONFIG.waveBannerMs);

  onUpdateUI(battleState);
}

/**
 * Programa un temporizador ligado a la batalla actual para evitar fugas tras abortar/terminar.
 */
function scheduleBattleTimeout(fn, delayMs) {
  const currentBattle = battleState;
  if (!currentBattle) return null;
  const timerId = setTimeout(() => {
    if (battleState !== currentBattle) return;
    battleState.activeTimers.delete(timerId);
    fn();
  }, delayMs);
  battleState.activeTimers.add(timerId);
  return timerId;
}

function clearAllBattleTimers(state) {
  if (!state?.activeTimers) return;
  for (const id of state.activeTimers) {
    clearTimeout(id);
  }
  state.activeTimers.clear();
}

/**
 * Encola un número flotante sobre una casilla (aliado 0..8 o enemigo 0..8).
 */
function pushFloater(side, pos, text, kind, delayMs = 0) {
  if (!battleState) return;
  if (!Array.isArray(battleState.floaters)) battleState.floaters = [];
  battleState.floaters.push({ side, pos, text, kind, delayMs });
}

/**
 * Muestra un cartel con el personaje que actúa (ataque aliado o ataque enemigo).
 */
function setSpotlight(side, key, text, avatar, durationMs) {
  if (!battleState) return;
  const duration = Math.max(300, durationMs || COMBAT_CONFIG.spotlightDurationMs);
  battleState.spotlight = {
    side,
    key,
    text,
    avatar,
    expiresAt: Date.now() + duration
  };
  scheduleBattleTimeout(() => {
    if (!battleState?.spotlight) return;
    if (battleState.spotlight.side !== side || battleState.spotlight.key !== key) return;
    battleState.spotlight = null;
    battleState.onUpdateUI(battleState);
  }, duration + 30);
}

/**
 * Añade el cut-in de una definitiva: el personaje aparece antes de ejecutar la técnica.
 */
function pushUltimateCutIn(ally) {
  if (!battleState || !ally) return null;
  const id = battleState.nextCutinSeq++;
  battleState.cutins.push({
    id,
    avatar: ally.avatar,
    name: ally.name,
    skillName: ally.skillName,
    element: ally.element,
    expiresAt: Date.now() + 5000
  });
  scheduleBattleTimeout(() => {
    if (!battleState) return;
    battleState.cutins = battleState.cutins.filter((c) => c.expiresAt > Date.now());
    battleState.onUpdateUI(battleState);
  }, 5050);
  return id;
}

function removeCutIn(id) {
  if (!battleState || id === null || id === undefined) return;
  battleState.cutins = battleState.cutins.filter((c) => c.id !== id);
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
 * Detecta si los impactos de dos personajes distintos aterrizan sobre el mismo enemigo
 * dentro de la ventana temporal real de sincronización (fusionWindowMs).
 */
function checkAndTriggerFusion(ally, targetEnemy, strikeId) {
  const now = Date.now();
  const prevHit = battleState.lastHitsByEnemy[targetEnemy.id];
  let triggered = false;

  if (
    prevHit &&
    prevHit.attackerCharId !== ally.charId &&
    now - prevHit.timestamp <= COMBAT_CONFIG.fusionWindowMs
  ) {
    triggered = true;
    battleState.fusionCountThisTurn += 1;
    const syncDelta = now - prevHit.timestamp;

    // Genera Skill Orbs (+SP al escuadrón) y Recovery Orbs (+HP al escuadrón)
    for (const member of battleState.allies) {
      if (member.hp > 0) {
        const spGained = gainSp(member, COMBAT_CONFIG.fusionSkillOrbSp);
        const healOrb = Math.round(member.maxHp * COMBAT_CONFIG.fusionRecoveryOrbPct);
        const hpGained = Math.min(healOrb, member.maxHp - member.hp);
        member.hp += hpGained;
        if (hpGained > 0) pushFloater('ally', member.pos, `+${hpGained}`, 'heal');
        if (spGained > 0) pushFloater('ally', member.pos, `+${spGained} SP`, 'sp', 90);
      }
    }
    playFusion();

    battleState.logs.unshift(
      `💠 ¡FUSION x${battleState.fusionCountThisTurn}! ${ally.name} sincronizó impacto (${syncDelta}ms) sobre ${targetEnemy.name}: +${COMBAT_CONFIG.fusionSkillOrbSp} SP máx. y Orbes de Curación.`
    );
  }

  battleState.lastHitsByEnemy[targetEnemy.id] = {
    strikeId,
    attackerCharId: ally.charId,
    timestamp: now
  };

  return triggered;
}

/**
 * Duración visible que tarda una barra en recorrer un cambio de valor.
 * La usa el motor y también la interfaz, para que la barra y los orbes vayan a la par.
 */
export function drainDurationMsFor(delta) {
  const amount = Math.abs(delta);
  if (amount <= 0.5) return 0;
  return Math.min(
    COMBAT_CONFIG.drainMaxMs,
    Math.max(COMBAT_CONFIG.drainMinMs, amount * COMBAT_CONFIG.drainMsPerHp)
  );
}

/**
 * Lanza un orbe de botín desde el enemigo hacia una aliada viva.
 * El recurso se aplica solo cuando el orbe llega (deliverLootOrb).
 */
function pushLootOrb(enemyId, fromPos, kind, amount, startAt, living, fromX = 50, fromY = 50, dropId = null) {
  if (!battleState || amount <= 0 || !living || !living.length) return;
  // Reparto aleatorio entre todas las aliadas vivas, sin mirar quién necesita
  // el recurso. Si una aliada con HP o SP llenos lo recibe, el sobrante se
  // pierde: la aleatoriedad no se sesga por la necesidad de nadie.
  const target = living[Math.floor(Math.random() * living.length)];
  const id = battleState.nextOrbSeq++;
  const arriveAt = startAt + COMBAT_CONFIG.lootOrbTravelMs;
  battleState.orbs.push({
    id,
    dropId,
    enemyId,
    fromPos,
    fromX,
    fromY,
    toCharId: target.charId,
    kind,
    amount,
    startAt,
    arriveAt
  });
  scheduleBattleTimeout(() => deliverLootOrb(id), Math.max(0, arriveAt - Date.now()));
}

/**
 * Acumula el botín del daño y suelta una partícula por cada tramo de vida
 * perdida (o de Overkill ganado), no una por golpe. Así el número de partículas
 * depende de lo que baja la barra, no de cuántos ataques recibe el enemigo.
 * No entregan nada todavía: quedan visibles sobre su casilla hasta que termina
 * el turno del jugador, y es entonces cuando viajan hasta las aliadas.
 */
function queueLootDrops(enemy, heal, sp, damage) {
  if (!battleState || !enemy || enemy.defeated) return;

  const chunk = Math.max(1, COMBAT_CONFIG.lootOrbHpChunk);
  const acc = enemy.lootAccum || (enemy.lootAccum = { dmg: 0, heal: 0, sp: 0 });
  acc.dmg += Math.max(0, damage);
  acc.heal += Math.max(0, heal);
  acc.sp += Math.max(0, sp);

  let count = Math.floor(acc.dmg / chunk);
  if (count <= 0) return;
  count = Math.min(count, COMBAT_CONFIG.lootOrbMaxPerHit);

  // Se separa el botín del tramo que toca, en proporción al daño liberado.
  const released = Math.min(acc.dmg, count * chunk);
  const share = acc.dmg > 0 ? released / acc.dmg : 0;
  const healOut = Math.round(acc.heal * share);
  const spOut = Math.round(acc.sp * share);
  acc.dmg -= released;
  acc.heal -= healOut;
  acc.sp -= spOut;

  // Las partículas no salen en el instante del golpe: se ponen en cola y van
  // cayendo una a una mientras la barra baja (o sube la de Overkill).
  if (healOut <= 0 && spOut <= 0) return;
  const healShares = splitRandom(healOut, count);
  const spShares = splitRandom(spOut, count);
  const queue = enemy.lootQueue || (enemy.lootQueue = []);
  for (let i = 0; i < count; i++) {
    if (healShares[i] > 0) queue.push({ kind: 'heal', amount: healShares[i] });
    if (spShares[i] > 0) queue.push({ kind: 'sp', amount: spShares[i] });
  }
  pumpLootEmission(enemy);
}

/** Ritmo al que van cayendo las partículas: el mismo al que baja la barra. */
function lootEmitIntervalMs() {
  const chunk = Math.max(1, COMBAT_CONFIG.lootOrbHpChunk);
  return Math.max(80, Math.min(220, chunk * COMBAT_CONFIG.drainMsPerHp));
}

/**
 * Va soltando la cola de partículas de un enemigo, una detrás de otra, mientras
 * le quede algo. Así el goteo sigue el drenaje de la barra y no el golpe.
 */
function pumpLootEmission(enemy) {
  if (!battleState || !enemy || enemy.lootEmitTimerId) return;
  const step = () => {
    if (!battleState || !enemy) return;
    enemy.lootEmitTimerId = null;
    if (enemy.defeated || !battleState.enemies.includes(enemy)) return;
    const queue = enemy.lootQueue;
    if (!queue || !queue.length) return;
    const item = queue.shift();
    spawnLootDrops(
      enemy,
      item.kind === 'heal' ? item.amount : 0,
      item.kind === 'sp' ? item.amount : 0,
      1
    );
    if (queue.length > 0) {
      enemy.lootEmitTimerId = scheduleBattleTimeout(step, lootEmitIntervalMs());
    }
  };
  enemy.lootEmitTimerId = scheduleBattleTimeout(step, lootEmitIntervalMs());
}

/**
 * Saca de golpe todas las partículas que aún esperaban en la cola de goteo.
 * Se usa al cerrar el turno para que ninguna se quede esperando al siguiente.
 */
function flushLootQueues() {
  if (!battleState) return;
  for (const enemy of battleState.enemies) {
    const queue = enemy.lootQueue;
    if (!queue || !queue.length) continue;
    if (enemy.lootEmitTimerId) {
      clearTimeout(enemy.lootEmitTimerId);
      battleState.activeTimers.delete(enemy.lootEmitTimerId);
      enemy.lootEmitTimerId = null;
    }
    enemy.lootQueue = [];
    for (const item of queue) {
      spawnLootDrops(
        enemy,
        item.kind === 'heal' ? item.amount : 0,
        item.kind === 'sp' ? item.amount : 0,
        1
      );
    }
  }
}

/** Coloca ya calculadas las partículas de HP y SP sobre la casilla del enemigo. */
function spawnLootDrops(enemy, heal, sp, particleCount) {
  if (!battleState || !enemy) return;
  const totalHeal = Math.round(heal);
  const totalSp = Math.round(sp);
  if (totalHeal <= 0 && totalSp <= 0) return;

  const count = Math.max(1, Math.min(COMBAT_CONFIG.lootOrbMaxPerHit, particleCount || 1));
  const healShares = splitRandom(totalHeal, count);
  const spShares = splitRandom(totalSp, count);
  const now = Date.now();

  for (let i = 0; i < count; i++) {
    if (healShares[i] > 0) {
      battleState.lootDrops.push({
        id: battleState.nextLootSeq++,
        enemyId: enemy.id,
        fromPos: enemy.pos,
        kind: 'heal',
        amount: healShares[i],
        // Posición aleatoria dentro de la casilla del enemigo.
        x: 10 + Math.random() * 74,
        y: 32 + Math.random() * 52,
        createdAt: now
      });
    }
    if (spShares[i] > 0) {
      battleState.lootDrops.push({
        id: battleState.nextLootSeq++,
        enemyId: enemy.id,
        fromPos: enemy.pos,
        kind: 'sp',
        amount: spShares[i],
        x: 10 + Math.random() * 74,
        y: 32 + Math.random() * 52,
        createdAt: now
      });
    }
  }

  battleState.onUpdateUI(battleState);
}

/** Suelta el resto acumulado (menos de un tramo) antes de que el enemigo desaparezca. */
function flushLootAccum(enemy) {
  if (!battleState || !enemy) return;
  if (enemy.lootEmitTimerId) {
    clearTimeout(enemy.lootEmitTimerId);
    battleState.activeTimers.delete(enemy.lootEmitTimerId);
    enemy.lootEmitTimerId = null;
  }
  // Lo que quedaba en la cola sale de golpe: el enemigo ya se va.
  const queue = enemy.lootQueue || [];
  enemy.lootQueue = [];
  for (const item of queue) {
    spawnLootDrops(
      enemy,
      item.kind === 'heal' ? item.amount : 0,
      item.kind === 'sp' ? item.amount : 0,
      1
    );
  }
  if (!enemy.lootAccum) return;
  const acc = enemy.lootAccum;
  enemy.lootAccum = null;
  spawnLootDrops(enemy, acc.heal, acc.sp, 1);
}

/**
 * Suelta todas las partículas acumuladas: cada una vuela hacia una aliada viva
 * elegida al azar. Solo al llegar entrega su HP o su SP (deliverLootOrb).
 */
function releasePendingLoot() {
  if (!battleState) return 0;
  // Solo se recogen las partículas que aún esperan. Las ya recogidas siguen
  // visibles en su punto hasta que su orbe arranca justo desde ahí.
  const all = Array.isArray(battleState.lootDrops) ? battleState.lootDrops : [];
  const drops = all.filter((drop) => !drop.collectAt);
  if (!drops.length) return 0;

  const living = battleState.allies.filter((a) => a.hp > 0);
  if (!living.length) {
    battleState.lootDrops = all.filter((drop) => !drops.includes(drop));
    battleState.onUpdateUI(battleState);
    return 0;
  }

  // Separación corta entre partículas para que se vea una lluvia continua.
  const spacing = Math.max(45, Math.min(COMBAT_CONFIG.lootOrbStaggerMs, Math.round(1500 / drops.length)));
  const now = Date.now();
  battleState.lootCombo = 0;

  drops.forEach((drop, i) => {
    const startAt = now + i * spacing;
    // La partícula no se borra: queda quieta hasta que su orbe arranca desde
    // este mismo punto. El orbe es la continuación visual de la partícula.
    drop.collectAt = startAt;
    pushLootOrb(
      drop.enemyId,
      drop.fromPos,
      drop.kind,
      drop.amount,
      startAt,
      living,
      drop.x,
      drop.y,
      drop.id
    );
    // Limpieza del estado cuando el orbe ya ha llegado a la aliada.
    scheduleBattleTimeout(() => {
      if (!battleState) return;
      battleState.lootDrops = battleState.lootDrops.filter((d) => d !== drop);
      battleState.onUpdateUI(battleState);
    }, startAt - now + COMBAT_CONFIG.lootOrbTravelMs + 250);
  });

  battleState.onUpdateUI(battleState);
  return drops.length;
}

/**
 * Espera a que todas las partículas en vuelo hayan llegado. La fase enemiga y el
 * cambio de oleada no empiezan hasta que esto ocurre.
 */
function waitForLootDelivery(onDone, minDelayMs = 0) {
  const started = Date.now();
  const poll = () => {
    if (!battleState) return;
    // Recoge también las partículas que aparezcan a destiempo (por ejemplo, el
    // resto del botín de un enemigo que muere justo al cerrar el turno).
    if (
      Array.isArray(battleState.lootDrops) &&
      battleState.lootDrops.some((drop) => !drop.collectAt)
    ) {
      releasePendingLoot();
    }
    const pending = Array.isArray(battleState.orbs) ? battleState.orbs.length : 0;
    const elapsed = Date.now() - started;
    if ((pending === 0 && elapsed >= minDelayMs) || elapsed > 9000) {
      onDone();
      return;
    }
    scheduleBattleTimeout(poll, 80);
  };
  scheduleBattleTimeout(poll, 80);
}

/**
 * Entrega el botín de un orbe a la aliada destino. Antes de este punto el
 * recurso no cuenta: el aliado lo recibe al llegar la partícula.
 */
function deliverLootOrb(orbId) {
  if (!battleState) return;
  const index = battleState.orbs.findIndex((o) => o.id === orbId);
  if (index < 0) return;
  const [orb] = battleState.orbs.splice(index, 1);
  const ally = battleState.allies.find((a) => a.charId === orb.toCharId && a.hp > 0);
  if (!ally) return;

  // Sonido satisfactorio por cada partícula que llega, con tono ascendente.
  battleState.lootCombo = (battleState.lootCombo || 0) + 1;
  if (orb.kind === 'heal') {
    const applied = Math.min(Math.round(orb.amount), ally.maxHp - ally.hp);
    if (applied > 0) {
      ally.hp += applied;
      pushFloater('ally', ally.pos, `+${applied} HP`, 'heal');
    }
    playLootHp(battleState.lootCombo);
  } else {
    const gained = gainSp(ally, Math.round(orb.amount));
    if (gained > 0) pushFloater('ally', ally.pos, `+${gained} SP`, 'sp');
    playLootSp(battleState.lootCombo);
  }

  battleState.onUpdateUI(battleState);
}

/**
 * Registra la explosión de la zona de impacto de una definitiva.
 * Se muestra aunque no haya nadie en esas casillas.
 */
function pushZoneImpact(cells, element) {
  if (!battleState || !cells || cells.length === 0) return;
  const id = battleState.nextZoneSeq++;
  const duration = COMBAT_CONFIG.zoneImpactMs;
  battleState.zoneFx.push({
    id,
    cells: cells.slice(),
    element,
    expiresAt: Date.now() + duration
  });
  scheduleBattleTimeout(() => {
    if (!battleState) return;
    battleState.zoneFx = battleState.zoneFx.filter((z) => z.expiresAt > Date.now());
    battleState.onUpdateUI(battleState);
  }, duration + 40);
}

/**
 * Cierra la ventana de Overkill de un enemigo: desaparece y se comprueba la victoria.
 */
/**
 * La interfaz avisa de que la barra de vida ya se vació del todo. Hasta ese
 * momento el enemigo no puede desaparecer ni empieza a contar su Overkill.
 */
export function notifyHpBarSettled(enemyId) {
  if (!battleState) return;
  const enemy = battleState.enemies.find((e) => e.id === enemyId);
  if (!enemy || enemy.defeated || enemy.hp > 0 || enemy.hpBarSettled) return;
  enemy.hpBarSettled = true;
  scheduleOverkillDeath(enemy);
}

function finalizeEnemyDeath(enemy) {
  if (!battleState || enemy.defeated) return;
  // El último resto de vida perdida también suelta su partícula antes de irse.
  flushLootAccum(enemy);
  enemy.defeated = true;
  // La animación de derrota mantiene la casilla visible unos instantes.
  enemy.dyingAt = Date.now();
  if (enemy.overkillTimerId) {
    clearTimeout(enemy.overkillTimerId);
    battleState.activeTimers.delete(enemy.overkillTimerId);
    enemy.overkillTimerId = null;
  }
  playDeath();
  battleState.logs.unshift(`☠️ ${enemy.name} desaparece tras el Overkill.`);
  battleState.onUpdateUI(battleState);
  scheduleBattleTimeout(() => {
    if (battleState) battleState.onUpdateUI(battleState);
  }, COMBAT_CONFIG.deathAnimMs + 60);
  checkWaveStatus();
}

/**
 * Reinicia el reloj de Overkill: si el enemigo no recibe daño en unos instantes, muere.
 */
function scheduleOverkillDeath(enemy) {
  if (!battleState || enemy.defeated) return;
  if (enemy.overkillTimerId) {
    clearTimeout(enemy.overkillTimerId);
    battleState.activeTimers.delete(enemy.overkillTimerId);
  }
  enemy.overkillTimerId = scheduleBattleTimeout(() => {
    if (!battleState || enemy.defeated || enemy.hp > 0) return;
    // Si hay un golpe aliado en camino, la ventana espera a que aterrice.
    if (battleState.pendingStrikes.length > 0) {
      scheduleOverkillDeath(enemy);
      return;
    }
    // Tampoco desaparece mientras su barra de vida sigue bajando.
    if (!enemy.hpBarSettled) {
      scheduleOverkillDeath(enemy);
      return;
    }
    finalizeEnemyDeath(enemy);
  }, COMBAT_CONFIG.overkillWindowMs);
}

/**
 * Reparte un total entero en partes aleatorias que suman exactamente el total.
 */
function splitRandom(total, count) {
  const shares = new Array(count).fill(0);
  const safeTotal = Math.max(0, Math.round(total));
  if (count <= 0 || safeTotal === 0) return shares;
  for (let i = 0; i < safeTotal; i++) {
    shares[Math.floor(Math.random() * count)] += 1;
  }
  return shares;
}

/**
 * OverkillManager (Spec §14):
 * Aplica daño a un enemigo. Al llegar a 0 HP entra en Overkill: sigue visible unos
 * instantes, acepta impactos y cada golpe genera botín extra. Si deja de recibir
 * daño durante la ventana, desaparece.
 * El daño se anota de golpe, pero la barra lo recorre de forma progresiva y los
 * orbes de botín salen repartidos mientras la barra baja (o la de Overkill sube).
 */
function applyDamageToEnemy(attacker, enemy, damage, elemMult, actionLabel) {
  if (!battleState || enemy.defeated || damage <= 0) return;
  const cfg = COMBAT_CONFIG;
  const effTag = elemMult > 1 ? ' (¡Eficaz!)' : elemMult < 1 ? ' (Resistido)' : '';
  const wasOverkill = enemy.hp <= 0;

  let hpDamage = 0;
  let overkillDamage = 0;

  if (!wasOverkill) {
    hpDamage = Math.min(damage, enemy.hp);
    overkillDamage = Math.max(0, damage - enemy.hp);
    enemy.hp = Math.max(0, enemy.hp - hpDamage);
  } else {
    overkillDamage = damage;
  }

  battleState.logs.unshift(
    `${actionLabel} ${attacker.name} golpea a ${enemy.name} por ${damage}${effTag}.`
  );

  if (!wasOverkill && enemy.hp === 0) {
    enemy.overkillProgress = 0;
    enemy.overkillCompleted = false;
    // La interfaz avisará cuando la barra de vida haya terminado de bajar.
    enemy.hpBarSettled = false;
    battleState.logs.unshift(
      `💀 ${enemy.name} entra en zona de Overkill: sigue golpeándolo para generar más botín.`
    );
  }

  // El botín de Overkill no puede pasar de lo que cabe en su barra: se cuenta
  // solo el daño que aún llena la barra antes de completarla.
  const lootableOverkillDamage = enemy.overkillCompleted
    ? 0
    : Math.min(overkillDamage, Math.max(0, enemy.overkillMax - enemy.overkillProgress));

  if (overkillDamage > 0) addOverkillProgress(enemy, overkillDamage);

  // Partículas de botín: el daño de Overkill vale el doble de recursos.
  // Caen del enemigo y esperan al final del turno para viajar a las aliadas.
  const totalDamage = hpDamage + lootableOverkillDamage;
  if (totalDamage > 0) {
    const heal =
      hpDamage * cfg.lootHealPerDamage +
      lootableOverkillDamage * cfg.lootHealPerDamage * cfg.overkillLootMultiplier;
    const sp =
      hpDamage * cfg.lootSpPerDamage +
      lootableOverkillDamage * cfg.lootSpPerDamage * cfg.overkillLootMultiplier;
    queueLootDrops(enemy, heal, sp, totalDamage);
  }

  if (enemy.hp <= 0) scheduleOverkillDeath(enemy);
}

function addOverkillProgress(enemy, amount) {
  if (!battleState || enemy.defeated || amount <= 0) return;
  enemy.overkillProgress = Math.min(enemy.overkillMax, enemy.overkillProgress + amount);
  battleState.logs.unshift(
    `🔥 ¡OVERKILL! +${amount} en ${enemy.name} (${enemy.overkillProgress}/${enemy.overkillMax}).`
  );
  if (enemy.overkillProgress >= enemy.overkillMax && !enemy.overkillCompleted) {
    enemy.overkillCompleted = true;
    battleState.overkillBonusEarned = true;
    battleState.logs.unshift(
      `🏆 ¡BARRA DE OVERKILL COMPLETADA en ${enemy.name}! Ya no se puede obtener más botín de él.`
    );
  }
}

/**
 * Devuelve enemigos válidos para recibir impacto (incluye enemigos a 0 HP en estado Overkill).
 */
function getTargetableEnemies() {
  return battleState.enemies.filter((e) => !e.defeated);
}

/**
 * Selecciona o desmarca un enemigo como objetivo fijado para los ataques normales.
 */
export function toggleEnemyTargetLock(enemyId) {
  if (!battleState || battleState.pendingEndTurn || battleState.autoRunning) return;
  if (battleState.phase !== 'player') return;
  const enemy = getTargetableEnemies().find((e) => e.id === enemyId);
  if (!enemy) return;

  battleState.lockedTargetEnemyId =
    battleState.lockedTargetEnemyId === enemyId ? null : enemyId;
  battleState.onUpdateUI(battleState);
}

/**
 * Mueve una unidad aliada a otra casilla o la intercambia con otra unidad (arrastrar y soltar).
 */
export function moveOrSwapAlly(fromPos, toPos) {
  if (!battleState || battleState.pendingEndTurn || battleState.autoRunning) return;
  if (battleState.phase !== 'player') return;
  if (fromPos === toPos || toPos < 0 || toPos > 8) return;

  const movingUnit = battleState.allies.find((a) => a.pos === fromPos && a.hp > 0);
  if (!movingUnit) return;

  const targetUnit = battleState.allies.find((a) => a.pos === toPos && a.hp > 0);
  if (targetUnit) {
    targetUnit.pos = fromPos;
    movingUnit.pos = toPos;
    battleState.logs.unshift(`🔄 ${movingUnit.name} y ${targetUnit.name} intercambian posiciones.`);
  } else {
    movingUnit.pos = toPos;
    const coords = getGridCoordinates(toPos);
    battleState.logs.unshift(
      `🧭 ${movingUnit.name} se mueve a ${coords.colName}-${coords.rowName}.`
    );
  }

  battleState.selectedAllyPos = null;
  battleState.onUpdateUI(battleState);
}

/**
 * Prioridad de objetivos de ataque normal (sin enemigo marcado):
 * 1. Enemigo de la columna más cercana al jugador (la de menor índice con enemigos vivos).
 * 2. Si hay varios en esa columna, el que coincide con la fila del atacante.
 * 3. Si no hay nadie en esa fila, el que tenga menos HP.
 * El primer atacante del grupo fija el objetivo y todos los golpes consecutivos
 * del mismo grupo lo atacan a él.
 */
function pickPriorityTarget(ally, targetableEnemies) {
  if (!targetableEnemies.length) return null;
  const allyRow = Math.floor(ally.pos / 3);
  const nearestCol = Math.min(...targetableEnemies.map((e) => e.pos % 3));
  const nearest = targetableEnemies.filter((e) => e.pos % 3 === nearestCol);
  const sameRow = nearest.find((e) => Math.floor(e.pos / 3) === allyRow);
  if (sameRow) return sameRow;
  return nearest.reduce((best, e) => (best.hp <= e.hp ? best : e), nearest[0]);
}

/**
 * Fija el objetivo del ataque normal justo al activarlo. Si el jugador cambia
 * la marca después, el golpe sigue yendo al enemigo que había en ese momento.
 */
function pickNormalAttackTarget(ally, targetableEnemies) {
  if (battleState?.lockedTargetEnemyId) {
    const locked = targetableEnemies.find((e) => e.id === battleState.lockedTargetEnemyId);
    if (locked) return locked;
  }

  // Ataques consecutivos comparten el objetivo fijado al empezar el golpe.
  if (battleState?.activeGroupTargetId) {
    const shared = targetableEnemies.find((e) => e.id === battleState.activeGroupTargetId);
    if (shared) return shared;
  }

  const target = pickPriorityTarget(ally, targetableEnemies);
  if (target && battleState) battleState.activeGroupTargetId = target.id;
  return target;
}

function checkAutoEndPlayerTurn() {
  if (!battleState || battleState.autoRunning || battleState.pendingEndTurn) return;
  const livingAllies = battleState.allies.filter((a) => a.hp > 0);
  if (livingAllies.length === 0 || !livingAllies.every((a) => a.actedThisTurn)) return;

  battleState.pendingEndTurn = true;
  if (battleState.pendingStrikes.length === 0) {
    scheduleBattleTimeout(() => {
      if (battleState && battleState.phase === 'player') executeEndTurn();
    }, COMBAT_CONFIG.playerTurnEndDelayMs);
  }
}

/**
 * Cada golpe aterriza en su propio instante (hitTimingMs). Los ataques no se
 * esperan entre sí: se resuelven en el orden en el que llegan y el daño de todos
 * sigue sumando sobre la misma barra de vida del enemigo.
 */
function scheduleStrikeResolution(strike) {
  if (!battleState || !strike) return;
  const waitMs = Math.max(0, strike.impactTime - Date.now());
  scheduleBattleTimeout(() => resolveStrike(strike.id), waitMs);
}

/**
 * Resuelve un golpe cuando llega su instante de impacto.
 */
function resolveStrike(strikeId) {
  if (!battleState) return;
  const index = battleState.pendingStrikes.findIndex((s) => s.id === strikeId);
  if (index < 0) return;
  const [strike] = battleState.pendingStrikes.splice(index, 1);
  if (!battleState) return;

  let anyDamage = false;
  const ally = strike.ally;

  if (ally) {
    if (strike.cutinId !== null && strike.cutinId !== undefined) removeCutIn(strike.cutinId);

    // La zona de impacto de la definitiva explota aunque haya casillas vacías.
    if (strike.zoneCells && strike.zoneCells.length > 0) {
      pushZoneImpact(strike.zoneCells, ally.element);
    }

    const targets = strike.resolveTargetsFn(getTargetableEnemies());
    const powerMultiplier =
      typeof strike.powerOrFn === 'function' ? strike.powerOrFn(targets) : strike.powerOrFn;
    const chargeMultiplier = strike.chargeWasActive
      ? 1 + COMBAT_CONFIG.chargeDamageBonus
      : 1;

    for (const target of targets) {
      const { damage: baseDamage, elemMult } = calculateDamage(
        strike.effStats.atk,
        powerMultiplier,
        target.def,
        ally.element,
        target.element
      );
      const damage = Math.round(baseDamage * chargeMultiplier);
      const label = strike.chargeWasActive
        ? `${strike.actionLabel} [Carga +50%]`
        : strike.actionLabel;
      applyDamageToEnemy(ally, target, damage, elemMult, label);
      anyDamage = true;
      const fused = checkAndTriggerFusion(ally, target, strike.id);
      battleState.recentEnemyEffects[target.id] = {
        damage,
        fused,
        eff: elemMult > 1,
        seq: battleState.nextFxSeq++,
        expiresAt: Date.now() + 950
      };
      pushFloater(
        'enemy',
        target.pos,
        fused ? `-${damage} 💠` : `-${damage}`,
        fused ? 'fusion' : 'damage'
      );
    }

    if (strike.chargeWasActive && targets.length > 0) {
      ally.chargeBuff = false;
      ally.chargeGuard = false;
      battleState.logs.unshift(
        `🔋 ${ally.name} libera la carga acumulada: +${Math.round(
          COMBAT_CONFIG.chargeDamageBonus * 100
        )}% de daño aplicado.`
      );
    }

    if (strike.onLandedFn) strike.onLandedFn(targets);
    if (!battleState) return;

    checkWaveStatus();
    if (!battleState) return;
  }

  if (anyDamage) playHit();

  if (
    battleState.lockedTargetEnemyId &&
    !getTargetableEnemies().some((e) => e.id === battleState.lockedTargetEnemyId)
  ) {
    battleState.lockedTargetEnemyId = null;
  }

  if (battleState.pendingEndTurn && battleState.pendingStrikes.length === 0) {
    battleState.onUpdateUI(battleState);
    // Pequeño margen para que se vea el último impacto antes de cerrar la fase.
    scheduleBattleTimeout(() => {
      if (battleState && battleState.phase === 'player') executeEndTurn();
    }, COMBAT_CONFIG.endTurnSettleDelayMs);
  } else {
    battleState.onUpdateUI(battleState);
  }
}

/**
 * Programa un ataque aliado. Cada golpe aterriza por su cuenta cuando pasa su
 * tiempo de canalización: no espera a los demás salvo para las definitivas.
 */
function scheduleAllyStrike(ally, effStats, resolveTargetsFn, powerOrFn, actionLabel, onLandedFn, options = {}) {
  if (!battleState || !ally) return;
  const extraWindupMs = options.extraWindupMs || 0;
  const delay = Math.max(
    0,
    (ally.hitTimingMs || 600) + COMBAT_CONFIG.allyStrikeWindupMs + extraWindupMs
  );
  const strikeId = battleState.nextStrikeSeq++;
  const strikeEntry = {
    id: strikeId,
    attackerCharId: ally.charId,
    attackerName: ally.name,
    avatar: ally.avatar,
    element: ally.element,
    actionLabel,
    isUltimate: Boolean(options.isUltimate),
    cutinId: options.cutinId ?? null,
    impactTime: Date.now() + delay,
    hitTimingMs: delay,
    ally,
    effStats,
    resolveTargetsFn,
    powerOrFn,
    onLandedFn,
    zoneCells: options.zoneCells || null,
    chargeWasActive: Boolean(ally.chargeBuff)
  };

  ally.actedThisTurn = true;
  battleState.selectedAllyPos = null;
  battleState.previewCells = [];
  battleState.pendingStrikes.push(strikeEntry);

  // Un enemigo en Overkill espera a este nuevo golpe: extender la ventana solo
  // sirve si el jugador encadena el ataque de inmediato.
  for (const enemy of battleState.enemies) {
    if (enemy.hp <= 0 && !enemy.defeated) scheduleOverkillDeath(enemy);
  }

  setSpotlight('ally', ally.charId, `${actionLabel} ${ally.name}`, ally.avatar, delay + 250);
  checkAutoEndPlayerTurn();
  scheduleStrikeResolution(strikeEntry);
  battleState.onUpdateUI(battleState);
}

/**
 * ACCIÓN 1 (TOCAR PERSONAJE): Ejecuta el ataque normal individualizado (Spec §5 y §7).
 */
export function performAllyNormalAttack(charId, fromAuto = false) {
  if (!battleState || battleState.pendingEndTurn || battleState.phase !== 'player') return;
  if (!fromAuto && battleState.autoRunning) return;

  const ally = battleState.allies.find((a) => a.charId === charId && a.hp > 0);
  if (!ally || ally.actedThisTurn) return;

  const targetable = getTargetableEnemies();
  if (targetable.length === 0) return;

  playAttack();
  const effStats = evaluateEffectiveAllyStats(ally, battleState.allies, battleState.leaderSkill);

  // El objetivo se guarda ahora: cambiarlo antes del impacto no lo desvía.
  const chosen = pickNormalAttackTarget(ally, targetable);
  if (!chosen) return;
  const targetEnemyId = chosen.id;

  scheduleAllyStrike(
    ally,
    effStats,
    (currentTargetable) => {
      const target = currentTargetable.find((e) => e.id === targetEnemyId);
      return target ? [target] : [];
    },
    (targets) => (targets.length > 1 ? 0.78 : 1.0),
    '⚔️',
    (targets) => {
      if (targets.length > 0) {
        gainSp(ally, COMBAT_CONFIG.normalAttackSpGain);
      }
    }
  );
}

/**
 * ACCIÓN 2 (DESLIZAR HACIA ARRIBA): Ejecuta la Habilidad Especial gastando SP (Spec §5, §6 y §8).
 * El personaje aparece en pantalla (cut-in) antes de realizar la definitiva.
 */
export function triggerAllyUltimate(charId, fromAuto = false) {
  if (!battleState || battleState.pendingEndTurn || battleState.phase !== 'player') return;
  if (!fromAuto && battleState.autoRunning) return;

  const ally = battleState.allies.find((a) => a.charId === charId && a.hp > 0);
  if (!ally || ally.actedThisTurn || ally.sp < ally.skillCost) return;

  ally.sp -= ally.skillCost;
  const effStats = evaluateEffectiveAllyStats(ally, battleState.allies, battleState.leaderSkill);
  const cutinId = pushUltimateCutIn(ally);
  playUltimate();

  if (ally.skillPattern === 'heal_allies') {
    scheduleAllyStrike(
      ally,
      effStats,
      () => [],
      0,
      `✨ [${ally.skillName}]`,
      () => {
        if (!battleState) return;
        const healAmt = Math.round(effStats.heal * ally.skillPower);
        for (const member of battleState.allies) {
          if (member.hp > 0) {
            const applied = Math.min(healAmt, member.maxHp - member.hp);
            if (applied > 0) {
              member.hp += applied;
              pushFloater('ally', member.pos, `+${applied} HP`, 'heal');
              battleState.recentAllyEffects[member.charId] = {
                damage: 0,
                heal: applied,
                seq: battleState.nextFxSeq++,
                expiresAt: Date.now() + 900
              };
            }
          }
        }
        playHeal();
        battleState.logs.unshift(
          `✨ [${ally.skillName}] ${ally.name} cura +${healAmt} HP a todo el escuadrón (Coste: ${ally.skillCost} SP).`
        );
      },
      { extraWindupMs: COMBAT_CONFIG.ultimateCutInMs, isUltimate: true, cutinId }
    );
    return;
  }

  const targetCells = getPatternCells(ally.skillPattern);
  scheduleAllyStrike(
    ally,
    effStats,
    (currentTargetable) =>
      targetCells
        .map((cell) => currentTargetable.find((e) => e.pos === cell))
        .filter(Boolean),
    ally.skillPower,
    `🌟 [${ally.skillName}]`,
    (targets) => {
      if (targets.length === 0) {
        battleState.logs.unshift(
          `🌟 [${ally.skillName}] ${ally.name} lanzó su técnica, pero no había objetivos en el área.`
        );
      }
    },
    {
      extraWindupMs: COMBAT_CONFIG.ultimateCutInMs,
      isUltimate: true,
      cutinId,
      zoneCells: targetCells
    }
  );
}

/**
 * ACCIÓN 3 (DESLIZAR HACIA ABAJO): Charge.
 * NO otorga SP: prepara +50% de daño en el siguiente ataque y -30% de daño recibido
 * durante el turno enemigo inmediato.
 */
export function performAllyCharge(charId, fromAuto = false) {
  if (!battleState || battleState.pendingEndTurn) return;
  if (!fromAuto && battleState.autoRunning) return;
  if (battleState.phase !== 'player') return;

  const ally = battleState.allies.find((a) => a.charId === charId && a.hp > 0);
  if (!ally || ally.actedThisTurn) return;

  const wasCharging = Boolean(ally.chargeBuff);
  ally.chargeBuff = true;
  ally.chargeGuard = true;
  ally.actedThisTurn = true;
  battleState.selectedAllyPos = null;

  playCharge();
  setSpotlight('ally', ally.charId, `🔋 ${ally.name}`, ally.avatar, 1000);
  pushFloater('ally', ally.pos, wasCharging ? '🔋 CARGA+' : '🔋 CARGA', 'charge');
  battleState.logs.unshift(
    wasCharging
      ? `🔋 [CHARGE] ${ally.name} mantiene la carga: sigue con +${Math.round(
          COMBAT_CONFIG.chargeDamageBonus * 100
        )}% de daño y -${Math.round(
          COMBAT_CONFIG.chargeDamageReduction * 100
        )}% recibido durante el turno enemigo. No obtiene SP.`
      : `🔋 [CHARGE] ${ally.name} concentra energía: su próximo ataque hará +${Math.round(
          COMBAT_CONFIG.chargeDamageBonus * 100
        )}% de daño y recibirá -${Math.round(
          COMBAT_CONFIG.chargeDamageReduction * 100
        )}% de daño durante el turno enemigo. No obtiene SP por cargar.`
  );
  checkAutoEndPlayerTurn();
  battleState.onUpdateUI(battleState);
}

/**
 * ACCIÓN 4 (MOVIMIENTO TÁCTICO): mueve/intercambia o ataca según el clic.
 */
export function handleAllyCellClick(cellIndex, forceMoveSelect = false) {
  if (!battleState || battleState.pendingEndTurn || battleState.autoRunning) return;
  if (battleState.phase !== 'player') return;
  const clickedUnit = battleState.allies.find((a) => a.pos === cellIndex && a.hp > 0);

  // Si hay una unidad en modo mover (botón 🧭) y pulsamos casilla libre -> desplazar
  if (battleState.selectedAllyPos !== null && !clickedUnit) {
    moveOrSwapAlly(battleState.selectedAllyPos, cellIndex);
    return;
  }

  // Modo selección explícito (únicamente desde el botón 🧭 de la tarjeta)
  if (forceMoveSelect && clickedUnit) {
    battleState.selectedAllyPos =
      battleState.selectedAllyPos === cellIndex ? null : cellIndex;
    battleState.onUpdateUI(battleState);
    return;
  }

  if (clickedUnit) {
    if (battleState.selectedAllyPos !== null && battleState.selectedAllyPos !== cellIndex) {
      moveOrSwapAlly(battleState.selectedAllyPos, cellIndex);
      return;
    }

    // Pulsar un aliado nunca lo selecciona: ataca si aún no actuó; si ya actuó, no hace nada
    if (!clickedUnit.actedThisTurn) {
      performAllyNormalAttack(clickedUnit.charId);
    }
  }
}

/**
 * Activa o desactiva el MODO AUTO. Mientras está activo, el escuadrón juega
 * solo (movimiento, objetivos, ataques conjuntos, carga y definitivas) hasta
 * que se vuelve a pulsar el botón.
 */
export function toggleAuto() {
  if (!battleState || battleState.finishing || battleState.clearingWave) return;

  battleState.autoEnabled = !battleState.autoEnabled;

  if (battleState.autoEnabled) {
    battleState.logs.unshift(
      '🤖 AUTO activado: el escuadrón moverá, sincronizará, cargará y usará definitivas solo. Pulsa AUTO otra vez para recuperar el control.'
    );
    battleState.onUpdateUI(battleState);
    if (battleState.phase === 'player' && !battleState.pendingEndTurn) runAutoTurn();
  } else {
    battleState.autoRunning = false;
    battleState.logs.unshift('🖐️ AUTO desactivado: recuperas el control del escuadrón.');
    battleState.onUpdateUI(battleState);
  }
}

/**
 * Coloca a las unidades frágiles en la retaguardia y al mejor atacante en la
 * vanguardia antes de repartir acciones. Mover no consume la acción del turno.
 */
function autoReposition() {
  if (!battleState) return;
  const isFree = (pos) => !battleState.allies.some((a) => a.hp > 0 && a.pos === pos);
  const moveTo = (ally, pos) => {
    if (!isFree(pos)) return false;
    ally.pos = pos;
    return true;
  };

  for (const ally of battleState.allies) {
    if (ally.hp <= 0) continue;
    if (ally.hp / ally.maxHp <= 0.5 && ally.pos % 3 !== 0) {
      const safeSpot = [0, 3, 6].find((pos) => isFree(pos));
      if (safeSpot !== undefined) moveTo(ally, safeSpot);
    }
  }

  const strongest = battleState.allies
    .filter((a) => a.hp > 0)
    .sort((a, b) => b.baseAtk - a.baseAtk)[0];
  if (strongest && strongest.pos % 3 !== 2) {
    const frontSpot = [2, 5, 8].find((pos) => isFree(pos));
    if (frontSpot !== undefined) moveTo(strongest, frontSpot);
  }
}

/**
 * MODO AUTO TÁCTICO (Spec §17 y §19):
 * 1. Reposiciona antes de actuar.
 * 2. Usa la definitiva si aporta daño o curación; si no, ataca normal.
 * 3. Escala los lanzamientos según hitTimingMs (lento -> rápido) para que
 *    todos los impactos caigan dentro de la ventana de Fusion.
 */
export function runAutoTurn() {
  if (
    !battleState ||
    battleState.autoRunning ||
    battleState.pendingEndTurn ||
    battleState.phase !== 'player' ||
    battleState.finishing ||
    battleState.clearingWave
  ) {
    return;
  }

  if (battleState.pendingStrikes.length > 0) {
    scheduleBattleTimeout(() => {
      if (battleState && battleState.autoEnabled) runAutoTurn();
    }, 700);
    return;
  }

  battleState.autoRunning = true;
  autoReposition();

  const targetable = getTargetableEnemies();
  const needsHeal = battleState.allies.some((a) => a.hp > 0 && a.hp < a.maxHp * 0.72);
  const plans = [];

  for (const ally of battleState.allies) {
    if (ally.hp <= 0 || ally.actedThisTurn) continue;

    if (ally.sp >= ally.skillCost) {
      if (ally.skillPattern === 'heal_allies') {
        if (needsHeal) {
          plans.push({ ally, mode: 'special' });
          continue;
        }
      } else {
        const patternCells = getPatternCells(ally.skillPattern);
        if (targetable.some((e) => patternCells.includes(e.pos))) {
          plans.push({ ally, mode: 'special' });
          continue;
        }
      }
    }

    plans.push({ ally, mode: targetable.length > 0 ? 'normal' : 'charge' });
  }

  if (plans.length === 0) {
    battleState.autoRunning = false;
    executeEndTurn();
    return;
  }

  // Tiempo total de cada golpe desde que se lanza hasta que impacta.
  const totalOffset = (plan) =>
    (plan.ally.hitTimingMs || 600) +
    COMBAT_CONFIG.allyStrikeWindupMs +
    (plan.mode === 'special' ? COMBAT_CONFIG.ultimateCutInMs : 0);
  const maxOffset = Math.max(...plans.map(totalOffset));

  let remainingLaunches = plans.length;

  const dispatchPlanned = (plan) => {
    if (!battleState) return;
    if (battleState.autoEnabled && plan.ally.hp > 0 && !plan.ally.actedThisTurn) {
      if (plan.mode === 'special') {
        triggerAllyUltimate(plan.ally.charId, true);
      } else if (plan.mode === 'charge') {
        performAllyCharge(plan.ally.charId, true);
      } else {
        performAllyNormalAttack(plan.ally.charId, true);
      }
    }
    if (!battleState) return;
    remainingLaunches -= 1;
    if (remainingLaunches === 0 && battleState.autoEnabled) {
      battleState.pendingEndTurn = true;
      if (battleState.pendingStrikes.length === 0) {
        executeEndTurn();
      } else {
        battleState.onUpdateUI(battleState);
      }
    }
  };

  // Los más lentos salen primero: así todos los impactos coinciden.
  for (const plan of plans) {
    const launchDelay = Math.max(0, maxOffset - totalOffset(plan));
    if (launchDelay === 0) {
      dispatchPlanned(plan);
      if (!battleState) return;
    } else {
      scheduleBattleTimeout(() => dispatchPlanned(plan), launchDelay);
    }
  }

  if (battleState) battleState.onUpdateUI(battleState);
}

/**
 * Un enemigo elige su zona de ataque en secreto, se muestra atacando y luego golpea
 * a los aliados que estén en esa zona.
 */
function resolveSingleEnemyAttack(enemy, onDone) {
  if (!battleState) return;
  const preferred = ENEMY_ATTACK_PATTERNS.filter((p) => p.key === enemy.patternType);
  const chosen =
    preferred.length > 0 && Math.random() < 0.55
      ? preferred[0]
      : ENEMY_ATTACK_PATTERNS[Math.floor(Math.random() * ENEMY_ATTACK_PATTERNS.length)];

  const hits = chosen.cells
    .map((cell) => battleState.allies.find((a) => a.pos === cell && a.hp > 0))
    .filter(Boolean);

  // El enemigo se hace visible antes del impacto, igual que el personaje que ataca.
  battleState.attackingEnemyId = enemy.id;
  battleState.enemyTargetCells = hits.length > 0 ? chosen.cells.slice() : [];
  setSpotlight(
    'enemy',
    enemy.id,
    `⚔️ ${enemy.name} → ${chosen.label}`,
    enemy.avatar,
    COMBAT_CONFIG.enemyAttackWindupMs + 550
  );
  playEnemyAttack();
  battleState.onUpdateUI(battleState);

  const finishAttack = () => {
    if (!battleState) return;
    battleState.attackingEnemyId = null;
    battleState.enemyTargetCells = [];
    battleState.onUpdateUI(battleState);
    if (onDone) onDone();
  };

  if (hits.length === 0) {
    battleState.logs.unshift(
      `💨 ${enemy.name} ataca la ${chosen.label}... pero no alcanza a ninguna aliada.`
    );
    scheduleBattleTimeout(finishAttack, COMBAT_CONFIG.enemyAttackWindupMs);
    return;
  }

  scheduleBattleTimeout(() => {
    if (!battleState || battleState.phase !== 'enemy') return;

    for (const target of hits) {
      const eff = evaluateEffectiveAllyStats(target, battleState.allies, battleState.leaderSkill);
      const potency = 0.85 + Math.random() * 0.25;
      const { damage: rawDamage, elemMult } = calculateDamage(
        enemy.atk * COMBAT_CONFIG.enemyAttackPower * potency,
        1.0,
        eff.def,
        enemy.element,
        target.element
      );
      const guarded = Boolean(target.chargeGuard);
      const damage = Math.max(
        1,
        Math.round(rawDamage * (guarded ? 1 - COMBAT_CONFIG.chargeDamageReduction : 1))
      );

      target.hp = Math.max(0, target.hp - damage);
      if (target.hp === 0 && !target.dyingAt) {
        // Animación propia de derrota antes de que la casilla quede libre.
        target.dyingAt = Date.now();
        playDeath();
        battleState.logs.unshift(`☠️ ${target.name} cae en combate.`);
        scheduleBattleTimeout(() => {
          if (battleState) battleState.onUpdateUI(battleState);
        }, COMBAT_CONFIG.deathAnimMs + 60);
      }
      battleState.recentAllyEffects[target.charId] = {
        damage,
        guarded,
        seq: battleState.nextFxSeq++,
        expiresAt: Date.now() + 950
      };
      pushFloater(
        'ally',
        target.pos,
        guarded ? `-${damage} 🛡️` : `-${damage}`,
        guarded ? 'blocked' : 'damage'
      );

      const effTag = elemMult > 1 ? ' (¡Eficaz!)' : elemMult < 1 ? ' (Resistido)' : '';
      battleState.logs.unshift(
        `💥 ${enemy.name} golpea a ${target.name} por ${damage}${effTag}${
          guarded ? ' (carga: -30% de daño)' : ''
        }.`
      );
    }

    playAllyHit();
    finishAttack();
  }, COMBAT_CONFIG.enemyAttackWindupMs);
}

/**
 * Fase enemiga ronda a ronda, con pausas para ver cada impacto.
 */
function runEnemyPhase() {
  if (!battleState) return;
  battleState.phase = 'enemy';
  battleState.pendingEndTurn = true;
  battleState.selectedAllyPos = null;
  battleState.previewCells = [];
  battleState.logs.unshift(`--- Ronda ${battleState.turn}: Fase Enemiga ---`);
  battleState.onUpdateUI(battleState);

  const attackers = battleState.enemies.filter((e) => e.hp > 0 && !e.defeated);
  let index = 0;

  const attackNext = () => {
    // Si la oleada ya se superó o el turno cambió, los ataques pendientes se cancelan.
    if (!battleState || battleState.phase !== 'enemy' || battleState.clearingWave) return;

    while (index < attackers.length && attackers[index].hp <= 0) index += 1;

    if (index >= attackers.length) {
      if (battleState.phase !== 'enemy') return;
      battleState.onUpdateUI(battleState);
      scheduleBattleTimeout(() => {
        if (battleState) endRound();
      }, COMBAT_CONFIG.enemyPhaseEndDelayMs);
      return;
    }

    const enemy = attackers[index++];
    resolveSingleEnemyAttack(enemy, () => {
      if (!battleState) return;
      const anyAlive = battleState.allies.some((a) => a.hp > 0);
      if (!anyAlive) {
        scheduleBattleTimeout(() => {
          if (battleState) finishBattle(false);
        }, 900);
        return;
      }
      scheduleBattleTimeout(attackNext, COMBAT_CONFIG.enemyHitDelayMs);
    });
  };

  scheduleBattleTimeout(attackNext, COMBAT_CONFIG.enemyFirstHitDelayMs);
}

/**
 * Cierra la ronda y devuelve el turno al jugador.
 */
function endRound() {
  if (!battleState) return;

  battleState.turn += 1;
  battleState.phase = 'player';
  battleState.pendingEndTurn = false;
  battleState.autoRunning = false;
  battleState.selectedAllyPos = null;
  battleState.previewCells = [];
  battleState.fusionCountThisTurn = 0;
  battleState.lastHitsByEnemy = {};
  battleState.recentEnemyEffects = {};
  battleState.recentAllyEffects = {};
  battleState.spotlight = null;
  battleState.attackingEnemyId = null;
  battleState.enemyTargetCells = [];
  battleState.endingTurn = false;
  battleState.activeGroupTargetId = null;
  for (const ally of battleState.allies) {
    ally.actedThisTurn = false;
    ally.chargeGuard = false;
  }
  battleState.logs.unshift(`--- Ronda ${battleState.turn}: Fase del Jugador ---`);

  battleState.onUpdateUI(battleState);

  // En AUTO, la siguiente ronda se juega sola.
  if (battleState.autoEnabled) {
    scheduleBattleTimeout(() => {
      if (battleState && battleState.autoEnabled && battleState.phase === 'player') {
        runAutoTurn();
      }
    }, 900);
  }
}

/**
 * Ejecuta la Fase del Enemigo y prepara la siguiente ronda (Spec §16).
 * Da margen para que terminen de drenar las barras y lleguen los orbes de botín
 * antes de que ataque el enemigo.
 */
export function executeEndTurn() {
  if (!battleState || battleState.phase !== 'player') return;
  if (battleState.endingTurn || battleState.clearingWave || battleState.finishing) return;

  if (battleState.pendingStrikes.length > 0) {
    battleState.pendingEndTurn = true;
    battleState.onUpdateUI(battleState);
    return;
  }

  battleState.pendingEndTurn = true;
  battleState.endingTurn = true;
  battleState.autoRunning = false;
  battleState.onUpdateUI(battleState);

  // 1) El turno se cierra por completo: el último ataque ya terminó y un nuevo
  //    golpe contaría como ataque nuevo.
  scheduleBattleTimeout(() => {
    if (!battleState || battleState.phase !== 'player') return;

    // 2) Unos instantes después del final del turno llegan los materiales:
    //    cada partícula sale del enemigo y viaja a una aliada al azar.
    scheduleBattleTimeout(() => {
      if (!battleState || battleState.phase !== 'player') return;
      // Todo el goteo pendiente sale ahora: ya no hay más ataques que esperar.
      flushLootQueues();
      releasePendingLoot();
      battleState.onUpdateUI(battleState);

      // 3) La fase enemiga empieza solo cuando cada partícula ya ha llegado.
      waitForLootDelivery(() => {
        if (!battleState || battleState.phase !== 'player') return;
        battleState.endingTurn = false;
        const livingEnemies = battleState.enemies.filter((e) => e.hp > 0 && !e.defeated);
        if (livingEnemies.length === 0) {
          checkWaveStatus();
          return;
        }
        runEnemyPhase();
      }, COMBAT_CONFIG.lootAfterDeliveryDelayMs);
    }, COMBAT_CONFIG.lootReleaseDelayMs);
  }, COMBAT_CONFIG.endTurnSettleDelayMs);
}

/**
 * Comprueba si la oleada actual está limpia. Si quedan oleadas, pasa a la
 * siguiente; si era la última, cierra el combate con victoria.
 */
function checkWaveStatus() {
  if (!battleState || battleState.finishing || battleState.clearingWave) return;

  const anyEnemyLeft = battleState.enemies.some((e) => !e.defeated);
  if (anyEnemyLeft) return;

  if (battleState.waveIndex < battleState.totalWaves - 1) {
    advanceWave();
    return;
  }

  battleState.finishing = true;
  battleState.pendingEndTurn = true;
  battleState.onUpdateUI(battleState);
  // Las últimas partículas llegan antes de cerrar la batalla.
  flushLootQueues();
  releasePendingLoot();
  waitForLootDelivery(() => {
    if (battleState) finishBattle(true);
  }, COMBAT_CONFIG.victoryDelayMs);
}

/**
 * Avanza a la siguiente oleada tras un pequeño cartel y una pausa.
 */
function advanceWave() {
  battleState.clearingWave = true;
  battleState.pendingEndTurn = true;
  battleState.autoRunning = false;
  battleState.endingTurn = false;

  battleState.waveBanner = `🌊 ¡Oleada ${battleState.waveIndex + 1} superada!`;
  battleState.logs.unshift(
    `🌊 ¡Oleada ${battleState.waveIndex + 1}/${battleState.totalWaves} superada! Prepara al escuadrón...`
  );
  battleState.onUpdateUI(battleState);

  // Las partículas acumuladas llegan a las aliadas antes de la nueva oleada.
  flushLootQueues();
  releasePendingLoot();
  waitForLootDelivery(() => {
    if (!battleState) return;

    battleState.waveIndex += 1;
    const wave = battleState.stageLevel.waves[battleState.waveIndex];
    battleState.enemies = buildWaveEnemies(battleState.waveIndex, battleState.stageLevel);
    battleState.turn += 1;
    battleState.phase = 'player';
    battleState.pendingEndTurn = false;
    battleState.clearingWave = false;
    battleState.endingTurn = false;
    battleState.activeGroupTargetId = null;
    battleState.lockedTargetEnemyId = null;
    battleState.previewCells = [];
    battleState.fusionCountThisTurn = 0;
    battleState.lastHitsByEnemy = {};
    battleState.recentEnemyEffects = {};
    battleState.recentAllyEffects = {};
    battleState.spotlight = null;
    battleState.attackingEnemyId = null;
    battleState.enemyTargetCells = [];
    for (const ally of battleState.allies) {
      ally.actedThisTurn = false;
      ally.chargeGuard = false;
    }

    battleState.waveBanner = `⚔️ Oleada ${battleState.waveIndex + 1}/${battleState.totalWaves}: ${wave.name}`;
    battleState.logs.unshift(
      `⚔️ Oleada ${battleState.waveIndex + 1}/${battleState.totalWaves} — ${wave.name}. Enemigos: ${battleState.enemies.length}.`
    );
    battleState.onUpdateUI(battleState);

    scheduleBattleTimeout(() => {
      if (!battleState) return;
      battleState.waveBanner = null;
      battleState.onUpdateUI(battleState);
    }, COMBAT_CONFIG.waveBannerMs);

    if (battleState.autoEnabled) {
      scheduleBattleTimeout(() => {
        if (battleState && battleState.autoEnabled) runAutoTurn();
      }, 1200);
    }
  }, COMBAT_CONFIG.waveTransitionDelayMs);
}

/**
 * Concluye la batalla y entrega recompensas (incluyendo bono de Overkill).
 */
function finishBattle(victory) {
  if (!battleState) return;

  const state = getState();
  const overkillBonus = battleState?.overkillBonusEarned || false;

  if (victory && !battleState.tutorial && battleState.stageLevel?.reward) {
    // La ventaja de Overkill ya se entrega como botín extra durante el combate.
    const reward = battleState.stageLevel.reward;
    state.resources.gold += reward.gold;
    state.resources.gems += reward.gems;
    state.resources.affectionEssence += reward.essence;
    saveState();
    playVictory();
  }

  clearAllBattleTimers(battleState);
  const callback = battleState.onBattleEnd;
  battleState = null;
  if (callback) callback(victory, overkillBonus);
}

export function abortBattle() {
  clearAllBattleTimers(battleState);
  battleState = null;
}

/**
 * Arranca la batalla de práctica del tutorial. No da recompensas ni toca el
 * progreso del jugador: es un entorno aislado.
 */
export function startTutorialBattle(onUpdateUI, onBattleEnd) {
  startBattle(onUpdateUI, onBattleEnd, { tutorial: true });
}

export function getBattleState() {
  return battleState;
}
