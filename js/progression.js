/**
 * PROGRESSION.JS
 * Cálculos de estadísticas, subida de nivel con Oro, ascensión de estrellas
 * e incremento de Intimidad con desbloqueo de escenas.
 */

import { getCharacterTemplate } from './data-characters.js';
import { getState, saveState } from './state.js';

/**
 * Calcula HP y ATK reales según nivel, estrellas e intimidad.
 */
export function calculateUnitStats(unitInstance) {
  const tpl = getCharacterTemplate(unitInstance.charId);
  if (!tpl) return { hp: 100, atk: 20 };

  const levelMult = 1 + (unitInstance.level - 1) * 0.12;
  const starMult = 1 + (unitInstance.stars - 1) * 0.2;
  const intimacyBonus = 1 + (unitInstance.intimacyLevel - 1) * 0.05;

  return {
    hp: Math.round(tpl.baseHp * levelMult * starMult * intimacyBonus),
    atk: Math.round(tpl.baseAtk * levelMult * starMult * intimacyBonus)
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

/**
 * Entrega Esencia de Vínculo para subir la Intimidad de una unidad.
 */
export function giftIntimacyEssence(charId, amount = 5) {
  const state = getState();
  const unit = state.ownedUnits.find((u) => u.charId === charId);
  if (!unit) return { ok: false, msg: 'Unidad no encontrada.' };

  if (state.resources.affectionEssence < amount) {
    return { ok: false, msg: 'No tienes suficiente Esencia de Vínculo.' };
  }

  state.resources.affectionEssence -= amount;
  unit.intimacyExp += amount * 20;

  let leveledUp = false;
  while (unit.intimacyExp >= 100) {
    unit.intimacyExp -= 100;
    unit.intimacyLevel += 1;
    leveledUp = true;
  }

  saveState();
  return {
    ok: true,
    leveledUp,
    newLevel: unit.intimacyLevel
  };
}