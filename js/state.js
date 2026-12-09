/**
 * STATE.JS
 * Gestiona el estado global de la partida, recursos, inventario de unidades
 * y persistencia en localStorage + exportación/importación JSON.
 */

const STORAGE_KEY = 'astral_echoes_save_v1';

const DEFAULT_STATE = {
  playerRank: 1,
  resources: {
    stamina: 100,
    maxStamina: 100,
    gold: 5000,
    gems: 3000,
    affectionEssence: 25
  },
  pityCounter: 0,
  secretaryId: 'char_seraphina',
  // Unidades poseídas por el jugador
  ownedUnits: [
    {
      charId: 'char_seraphina',
      level: 1,
      stars: 3,
      intimacyLevel: 1,
      intimacyExp: 0,
      shards: 0,
      gridPos: 4 // Centro del tablero 3x3 (índices 0..8)
    },
    {
      charId: 'char_ignis',
      level: 1,
      stars: 1,
      intimacyLevel: 1,
      intimacyExp: 0,
      shards: 0,
      gridPos: 1
    }
  ]
};

let gameState = loadState();

/**
 * Carga la partida desde localStorage o inicializa una nueva.
 */
function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_STATE);
    return { ...structuredClone(DEFAULT_STATE), ...JSON.parse(raw) };
  } catch (err) {
    console.error('Error al cargar partida, usando estado por defecto:', err);
    return structuredClone(DEFAULT_STATE);
  }
}

/**
 * Guarda el estado actual en localStorage.
 */
export function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(gameState));
  } catch (err) {
    console.error('No se pudo guardar en localStorage:', err);
  }
}

/**
 * Devuelve la referencia al estado actual.
 */
export function getState() {
  return gameState;
}

/**
 * Reinicia los datos a valores de fábrica.
 */
export function resetState() {
  gameState = structuredClone(DEFAULT_STATE);
  saveState();
}

/**
 * Exporta la partida actual como archivo JSON descargable.
 */
export function exportSaveToFile() {
  const blob = new Blob([JSON.stringify(gameState, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `astral-echoes-save-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Importa una partida desde un archivo JSON cargado por el usuario.
 */
export function importSaveFromFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(e.target.result);
        if (!parsed.resources || !Array.isArray(parsed.ownedUnits)) {
          throw new Error('Formato de guardado inválido.');
        }
        gameState = parsed;
        saveState();
        resolve(gameState);
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = () => reject(new Error('No se pudo leer el archivo.'));
    reader.readAsText(file);
  });
}
