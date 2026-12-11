/**
 * GACHA.JS
 * Sistema de invocación con tasas de rareza (SSR, SR, R), Pity de SSR,
 * mini-pity de SR cada 10 tiradas, historial y conversión de duplicados en
 * Fragmentos de Ascensión o, si ya no puede ascender, en Gemas.
 */

import { CHARACTER_POOL, getCharacterTemplate } from './data-characters.js?v=2026-12-11n';
import { getState, saveState } from './state.js?v=2026-12-11n';
import {
  MAX_STARS,
  DUPLICATE_SHARDS,
  DUPLICATE_GEMS,
  shardsToMaxStars
} from './progression.js?v=2026-12-11n';

export const SINGLE_COST = 300;
export const TEN_COST = 2700;
export const PITY_LIMIT = 50;
/** Cada 10 tiradas sin SR/SSR, la siguiente garantiza al menos un SR. */
export const SR_PITY_LIMIT = 10;

/** Tasas base del banner, en porcentaje. */
export const BASE_RATES = { SSR: 5, SR: 20, R: 75 };
export const RARITY_ORDER = ['SSR', 'SR', 'R'];
/** Corazones que da cada invocación según su rareza, sea nueva o repetida. */
export const HEARTS_BY_RARITY = { SSR: 15, SR: 10, R: 5 };

/**
 * Personajes del banner ordenados por rareza (SSR, SR, R) y luego por nombre.
 */
export function getBannerCharacters() {
  return CHARACTER_POOL.slice().sort((a, b) => {
    const diff = RARITY_ORDER.indexOf(a.rarity) - RARITY_ORDER.indexOf(b.rarity);
    return diff !== 0 ? diff : a.name.localeCompare(b.name);
  });
}

/**
 * Probabilidad real de cada personaje: tasa de su rareza repartida entre los
 * personajes de esa rareza que siguen en el banner.
 */
export function getGachaRates() {
  const counts = {};
  for (const c of CHARACTER_POOL) counts[c.rarity] = (counts[c.rarity] || 0) + 1;
  return getBannerCharacters().map((character) => ({
    character,
    chance: BASE_RATES[character.rarity] / (counts[character.rarity] || 1)
  }));
}

/**
 * Realiza 1 o 10 tiradas en el banner estelar.
 * Cada tirada es independiente: un personaje puede salir más de una vez en la
 * misma tirada múltiple.
 */
export function performGachaPull(count = 1) {
  const state = getState();
  const totalCost = count === 10 ? TEN_COST : SINGLE_COST;

  if (state.resources.gems < totalCost) {
    return { ok: false, error: 'No tienes suficientes Cristales Estelares.' };
  }

  state.resources.gems -= totalCost;
  if (!Array.isArray(state.gachaHistory)) state.gachaHistory = [];
  if (typeof state.srPityCounter !== 'number') state.srPityCounter = 0;
  if (typeof state.pityCounter !== 'number') state.pityCounter = 0;

  const results = [];

  for (let i = 0; i < count; i++) {
    state.pityCounter += 1;
    state.srPityCounter += 1;

    const rolled = rollRarity(state.pityCounter, state.srPityCounter >= SR_PITY_LIMIT);
    const chosen = pickCharacter(rolled);
    const rarity = chosen.rarity;
    if (rarity === 'SSR') state.pityCounter = 0;
    if (rarity === 'SSR' || rarity === 'SR') state.srPityCounter = 0;

    const hearts = HEARTS_BY_RARITY[rarity] || 5;
    state.resources.affectionEssence += hearts;

    const result = {
      character: chosen,
      isNew: false,
      shards: 0,
      gems: 0,
      hearts,
      maxed: false
    };

    const existing = state.ownedUnits.find((u) => u.charId === chosen.id);
    if (existing) {
      // Un personaje que ya puede llegar al máximo, o que ya está al máximo,
      // devuelve gemas: nunca se guardan fragmentos sobrantes.
      const needed = shardsToMaxStars(existing);
      if (existing.stars >= MAX_STARS || needed <= 0 || existing.shards >= needed) {
        const gems = DUPLICATE_GEMS[rarity] || 80;
        state.resources.gems += gems;
        result.gems = gems;
        result.maxed = true;
      } else {
        const amount = Math.min(DUPLICATE_SHARDS[rarity] || 5, needed - existing.shards);
        existing.shards += amount;
        result.shards = amount;
      }
    } else {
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
      result.isNew = true;
    }

    results.push(result);
  }

  // El historial guarda cada tirada como un apartado con sus personajes.
  state.gachaHistory.push({
    at: Date.now(),
    count,
    results: results.map((r) => ({
      charId: r.character.id,
      name: r.character.name,
      rarity: r.character.rarity,
      element: r.character.element,
      isNew: r.isNew,
      shards: r.shards,
      gems: r.gems,
      hearts: r.hearts
    }))
  });

  // El historial guarda las últimas 100 tiradas.
  if (state.gachaHistory.length > 100) {
    state.gachaHistory = state.gachaHistory.slice(-100);
  }

  saveState();
  return { ok: true, results };
}

/**
 * Historial de tiradas, de la más reciente a la más antigua.
 * Las entradas antiguas (un personaje por fila) se agrupan como tiradas de 1.
 */
export function getGachaHistory() {
  const state = getState();
  const history = Array.isArray(state.gachaHistory) ? state.gachaHistory : [];
  return history
    .map((entry) => {
      if (Array.isArray(entry.results)) return entry;
      return {
        at: entry.at,
        count: 1,
        results: [
          {
            charId: entry.charId,
            name: entry.name,
            rarity: entry.rarity,
            element: entry.element || '',
            isNew: entry.isNew,
            shards: entry.shards || 0,
            gems: entry.gems || 0,
            hearts: HEARTS_BY_RARITY[entry.rarity] || 0
          }
        ]
      };
    })
    .reverse();
}

function rollRarity(pity, forceSr) {
  if (pity >= PITY_LIMIT) return 'SSR';
  const roll = Math.random() * 100;
  if (roll < BASE_RATES.SSR) return 'SSR';
  if (roll < BASE_RATES.SSR + BASE_RATES.SR) return 'SR';
  if (forceSr) return 'SR';
  return 'R';
}

/**
 * Elige un personaje al azar dentro de la rareza obtenida.
 * Un mismo personaje puede repetirse en la misma tirada múltiple.
 */
function pickCharacter(rarity) {
  const pool = CHARACTER_POOL.filter((c) => c.rarity === rarity);
  const fallback = pool.length ? pool : CHARACTER_POOL;
  return (
    fallback[Math.floor(Math.random() * fallback.length)] ||
    getCharacterTemplate('char_seraphina')
  );
}

function findNextFreeGridSlot(ownedUnits) {
  const occupied = new Set(ownedUnits.map((u) => u.gridPos).filter((p) => p !== null));
  if (occupied.size >= 5) return null; // Máximo 5 unidades desplegadas simultáneamente
  for (let i = 0; i < 9; i++) {
    if (!occupied.has(i)) return i;
  }
  return null;
}
