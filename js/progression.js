/**
 * PROGRESSION.JS
 * Cálculos de estadísticas completas (HP, ATK, DEF, HEAL), subida de nivel con Oro
 * e incremento de Intimidad con desbloqueo de escenas.
 */

import { getCharacterTemplate, MAX_INTIMACY_LEVEL } from './data-characters.js?v=2026-12-11z2';
import { getState, saveState } from './state.js?v=2026-12-11z2';

/**
 * Calcula HP, ATK, DEF y HEAL reales según nivel, estrellas e intimidad.
 */
export function calculateUnitStats(unitInstance) {
  const tpl = getCharacterTemplate(unitInstance.charId);
  if (!tpl) return { hp: 100, atk: 20, def: 15, heal: 15 };

  const levelMult = 1 + (unitInstance.level - 1) * 0.12;
  const starMult = 1 + (unitInstance.stars - 1) * 0.2;
  const intimacyBonus = 1 + (unitInstance.intimacyLevel - 1) * 0.05;
  const totalMult = levelMult * starMult * intimacyBonus;

  return {
    hp: Math.round(tpl.baseHp * totalMult),
    atk: Math.round(tpl.baseAtk * totalMult),
    def: Math.round((tpl.baseDef || 50) * totalMult),
    heal: Math.round((tpl.baseHeal || 50) * totalMult)
  };
}

/**
 * Sube 1 nivel a una unidad gastando Oro.
 */
export function levelUpUnit(charId) {
  const state = getState();
  const unit = state.ownedUnits.find((u) => u.charId === charId);
  if (!unit) return { ok: false, msg: 'Unidad no encontrada.' };

  const cost = unit.level * 200;
  if (state.resources.gold < cost) {
    return { ok: false, msg: `Necesitas ${cost} de Oro.` };
  }

  state.resources.gold -= cost;
  unit.level += 1;
  saveState();
  return { ok: true, msg: `¡Subió a nivel ${unit.level}!` };
}

/** Fragmentos de la primera ascensión. Cada estrella siguiente cuesta más. */
export const SHARDS_PER_STAR = 10;
/** Estrellas máximas de una unidad. */
export const MAX_STARS = 5;
/** Fragmentos que entrega un duplicado según su rareza. */
export const DUPLICATE_SHARDS = { SSR: 30, SR: 15, R: 5 };
/** Gemas que entrega un duplicado cuando ya no puede subir más. */
export const DUPLICATE_GEMS = { SSR: 500, SR: 200, R: 80 };

/**
 * Fragmentos que cuesta pasar de una estrella a la siguiente.
 * Subir una estrella ya ascendida cuesta más que la anterior.
 */
export function ascensionShardCost(currentStars) {
  return SHARDS_PER_STAR * Math.max(1, currentStars);
}

/**
 * Fragmentos totales que faltan para llevar la unidad a MAX_STARS.
 * Es el tope de fragmentos que puede guardar: no se obtienen sobrantes.
 */
export function shardsToMaxStars(unit) {
  if (!unit || unit.stars >= MAX_STARS) return 0;
  let total = 0;
  for (let s = unit.stars; s < MAX_STARS; s++) total += ascensionShardCost(s);
  return total;
}

/**
 * Sube una estrella a una unidad gastando los Fragmentos de Ascensión que
 * entregan los duplicados del gacha.
 */
export function ascendUnitWithShards(charId) {
  const state = getState();
  const unit = state.ownedUnits.find((u) => u.charId === charId);
  if (!unit) return { ok: false, msg: 'Unidad no encontrada.' };

  if (unit.stars >= MAX_STARS) {
    return { ok: false, msg: `Esta unidad ya tiene el máximo de estrellas (${MAX_STARS}★).` };
  }

  const cost = ascensionShardCost(unit.stars);
  if (unit.shards < cost) {
    return {
      ok: false,
      msg: `Necesitas ${cost} Fragmentos de Ascensión y tienes ${unit.shards}.`
    };
  }

  unit.shards -= cost;
  unit.stars += 1;
  saveState();
  return { ok: true, newStars: unit.stars, msg: `¡Subió a ${unit.stars}★!` };
}

/**
 * Corazones que cuesta completar el nivel de vínculo actual.
 * Cada nivel cuesta 5 más que el anterior: 5, 10, 15 y 20.
 * `intimacyExp` guarda los corazones ya entregados en el nivel actual.
 */
export function intimacyGiftCost(unit) {
  if (!unit || unit.intimacyLevel >= MAX_INTIMACY_LEVEL) return 0;
  return unit.intimacyLevel * 5;
}

/**
 * Guardados antiguos: la EXP iba de 0 a 100. Se convierte a corazones del nivel.
 */
function normalizeIntimacyExp(unit) {
  const cost = intimacyGiftCost(unit);
  if (!cost) return 0;
  if (unit.intimacyExp > cost) {
    unit.intimacyExp = Math.round((unit.intimacyExp / 100) * cost);
  }
  return unit.intimacyExp;
}

/** Corazones que faltan para completar el nivel actual. */
export function intimacyHeartsLeft(unit) {
  const cost = intimacyGiftCost(unit);
  if (!cost) return 0;
  return Math.max(0, cost - normalizeIntimacyExp(unit));
}

/** Corazones que faltan para llegar al vínculo máximo. */
export function intimacyHeartsToMax(unit) {
  if (!unit || unit.intimacyLevel >= MAX_INTIMACY_LEVEL) return 0;
  let total = intimacyHeartsLeft(unit);
  for (let lvl = unit.intimacyLevel + 1; lvl < MAX_INTIMACY_LEVEL; lvl++) total += lvl * 5;
  return total;
}

/**
 * Entrega Esencia de Vínculo (corazones) a una unidad.
 * `amount` es el número de corazones; si es null se completa el nivel actual.
 * Nunca gasta más corazones de los que tiene el jugador ni más de los que
 * faltan para el vínculo máximo.
 */
export function giftIntimacyEssence(charId, amount = null) {
  const state = getState();
  const unit = state.ownedUnits.find((u) => u.charId === charId);
  if (!unit) return { ok: false, msg: 'Unidad no encontrada.' };

  if (unit.intimacyLevel >= MAX_INTIMACY_LEVEL) {
    return { ok: false, msg: `El vínculo con ${charId} ya está en el nivel máximo (${MAX_INTIMACY_LEVEL}).` };
  }

  normalizeIntimacyExp(unit);
  const available = state.resources.affectionEssence;
  const wanted = amount === null ? intimacyHeartsLeft(unit) : Math.floor(amount);
  const hearts = Math.min(Math.max(0, wanted), available, intimacyHeartsToMax(unit));

  if (hearts <= 0) {
    return {
      ok: false,
      msg: available <= 0 ? 'No tienes Esencia de Vínculo.' : 'No puedes regalar más ahora.'
    };
  }

  state.resources.affectionEssence -= hearts;
  unit.intimacyExp += hearts;

  let leveledUp = false;
  while (unit.intimacyLevel < MAX_INTIMACY_LEVEL && unit.intimacyExp >= intimacyGiftCost(unit)) {
    unit.intimacyExp -= intimacyGiftCost(unit);
    unit.intimacyLevel += 1;
    leveledUp = true;
  }
  if (unit.intimacyLevel >= MAX_INTIMACY_LEVEL) unit.intimacyExp = 0;

  saveState();
  return {
    ok: true,
    cost: hearts,
    hearts,
    leveledUp,
    newLevel: unit.intimacyLevel
  };
}