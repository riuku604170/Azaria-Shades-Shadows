/**
 * GACHA.JS
 * Sistema de invocación con tasas de rareza (SSR, SR, R), contador de Pity
 * y conversión automática de duplicados en Fragmentos + Esencia de Vínculo.
 */

import { CHARACTER_POOL } from './data-characters.js';
import { getState, saveState } from './state.js';

const SINGLE_COST = 300;
const TEN_COST = 2700;
const PITY_LIMIT = 50;

/**
 * Realiza 1 o 10 tiradas en el banner estelar.
 */
export function performGachaPull(count = 1) {
  const state = getState();
  const totalCost = count === 10 ? TEN_COST : SINGLE_COST;

  if (state.resources.gems < totalCost) {
    return { ok: false, error: 'No tienes suficientes Cristales Estelares.' };
  }

  state.resources.gems -= totalCost;
  const results = [];

  for (let i = 0; i < count; i++) {
    state.pityCounter += 1;
    const rarity = rollRarity(state.pityCounter);
    if (rarity === 'SSR') state.pityCounter = 0;

    const candidates = CHARACTER_POOL.filter((c) => c.rarity === rarity);
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];

    const existing = state.ownedUnits.find((u) => u.charId === chosen.id);
    if (existing) {
      // Duplicado: otorga fragmentos y esencia de intimidad
      existing.shards += rarity === 'SSR' ? 30 : rarity === 'SR' ? 15 : 5;
      state.resources.affectionEssence += rarity === 'SSR' ? 10 : 3;
      results.push({ character: chosen, isNew: false });
    } else {
      // Nueva unidad añadida al cuartel
      const freeSlot = findNextFreeGridSlot(state.ownedUnits);
      state.ownedUnits.push({
        charId: chosen.id,
        level: 1,
        stars: rarity === 'SSR' ? 3 : rarity === 'SR' ? 2 : 1,
        intimacyLevel: 1,
        intimacyExp: 0,
        shards: 0,
        gridPos: freeSlot
      });
      results.push({ character: chosen, isNew: true });
    }
  }

  saveState();
  return { ok: true, results };
}

function rollRarity(pity) {
  if (pity >= PITY_LIMIT) return 'SSR';
  const roll = Math.random() * 100;
  if (roll < 5) return 'SSR';
  if (roll < 25) return 'SR';
  return 'R';
}

function findNextFreeGridSlot(ownedUnits) {
  const occupied = new Set(ownedUnits.map((u) => u.gridPos).filter((p) => p !== null));
  if (occupied.size >= 5) return null; // Máximo 5 unidades desplegadas simultáneamente
  for (let i = 0; i < 9; i++) {
    if (!occupied.has(i)) return i;
  }
  return null;
}
