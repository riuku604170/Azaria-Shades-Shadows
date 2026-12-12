/**
 * CODES.JS
 * Canje de códigos secretos. Se abren desde la Guía o desde el menú principal.
 * Cada código entrega una recompensa fija y se puede volver a canjear.
 */

import { getState, saveState } from './state.js?v=2026-12-12a7';
import { CHARACTER_POOL } from './data-characters.js?v=2026-12-12a7';
import { STAGE_LEVELS } from './data-stages.js?v=2026-12-12a7';
import { MAX_STARS } from './progression.js?v=2026-12-12a7';

/** Tope de oro, cristales y corazones tras canjear. */
const MAX_RESOURCE = 999999999;
/** Fragmentos de ascensión que recibe cada personaje. */
const MAX_SHARDS = 9999;

/**
 * Lista de códigos válidos. `code` se compara sin espacios.
 */
export const REDEEM_CODES = [
  {
    code: '604170',
    name: 'Código del Plano Astral',
    desc: 'Abre todos los niveles y entrega todos los personajes, todos los fragmentos, oro, cristales y corazones ilimitados.'
  }
];

/**
 * Aplica la recompensa completa del código sobre una copia del estado.
 * Devuelve un resumen para mostrarlo en pantalla.
 */
function grantEverything(state) {
  const clearedBefore = state.clearedStages.length;

  // Todos los niveles completados: el siguiente de cada uno queda abierto.
  state.clearedStages = STAGE_LEVELS.map((stage) => stage.id);

  // Recursos al tope.
  state.resources.gold = MAX_RESOURCE;
  state.resources.gems = MAX_RESOURCE;
  state.resources.affectionEssence = MAX_RESOURCE;
  state.resources.stamina = state.resources.maxStamina;

  // Todos los personajes, con 5 estrellas y fragmentos de sobra.
  let newUnits = 0;
  CHARACTER_POOL.forEach((tpl) => {
    let unit = state.ownedUnits.find((u) => u.charId === tpl.id);
    if (!unit) {
      unit = {
        charId: tpl.id,
        level: 1,
        stars: MAX_STARS,
        intimacyLevel: 1,
        intimacyExp: 0,
        shards: MAX_SHARDS
      };
      state.ownedUnits.push(unit);
      newUnits += 1;
    }
    unit.stars = MAX_STARS;
    unit.shards = MAX_SHARDS;
  });

  return {
    levels: STAGE_LEVELS.length,
    characters: CHARACTER_POOL.length,
    newUnits,
    clearedBefore
  };
}

/**
 * Canjea un código escrito por el jugador.
 * Devuelve { ok, msg, summary? }.
 */
export function redeemCode(raw) {
  const code = String(raw == null ? '' : raw).replace(/\s+/g, '');
  if (!code) return { ok: false, msg: 'Escribe un código.' };

  const entry = REDEEM_CODES.find((c) => c.code === code);
  if (!entry) return { ok: false, msg: 'Ese código no es válido.' };

  const state = getState();
  const summary = grantEverything(state);
  saveState();

  return { ok: true, msg: `Código ${code} canjeado: ${entry.name}.`, summary };
}
