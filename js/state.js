/**
 * STATE.JS
 * Gestiona el estado global de la partida, recursos, inventario de unidades
 * y persistencia en localStorage + exportación/importación JSON.
 *
 * Equipos: el jugador tiene 5 equipos. Cada equipo guarda sus propios
 * personajes desplegados (máx. 5) y su propio Líder. El Líder siempre es un
 * personaje del equipo activo.
 */

const STORAGE_KEY = 'astral_echoes_save_v1';

/** Número de equipos del Cuartel. */
export const TEAM_COUNT = 5;

const emptyTeam = () => ({ leaderId: null, members: [] });

const defaultTeams = () => [
  {
    leaderId: 'char_seraphina',
    members: [
      { charId: 'char_seraphina', gridPos: 4 },
      { charId: 'char_ignis', gridPos: 1 }
    ]
  },
  ...Array.from({ length: TEAM_COUNT - 1 }, emptyTeam)
];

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
  // Mini-pity: cada 10 tiradas seguidas sin SR o SSR garantiza un SR.
  srPityCounter: 0,
  // Historial de invocaciones (más reciente al final).
  gachaHistory: [],
  secretaryId: 'char_seraphina',
  // Niveles ya completados (ids de nivel). El nivel siguiente se desbloquea
  // solo cuando el anterior está aquí.
  clearedStages: [],
  // Equipo activo y último equipo no vacío escogido.
  activeTeamIndex: 0,
  lastNonEmptyTeamIndex: 0,
  teams: defaultTeams(),
  // Unidades poseídas por el jugador
  ownedUnits: [
    {
      charId: 'char_seraphina',
      level: 1,
      stars: 3,
      intimacyLevel: 1,
      intimacyExp: 0,
      shards: 0
    },
    {
      charId: 'char_ignis',
      level: 1,
      stars: 1,
      intimacyLevel: 1,
      intimacyExp: 0,
      shards: 0
    }
  ]
};

let gameState = loadState();

/**
 * Copia el Líder del equipo activo al representante del Inicio.
 * Si el equipo está vacío se conserva el representante anterior.
 */
function syncSecretary(state) {
  const team = state.teams[state.activeTeamIndex];
  const leaderId = team && team.leaderId ? team.leaderId : null;
  if (leaderId) state.secretaryId = leaderId;
}

/**
 * Sanea los equipos: ids válidos, posiciones únicas y un Líder que esté dentro.
 * Migra partidas antiguas que guardaban `gridPos` en cada unidad.
 */
function normalizeTeams(state) {
  const legacyPositions = state.ownedUnits.some((u) => 'gridPos' in u);
  const rawTeams = Array.isArray(state.teams) ? state.teams : [];

  const teams = [];
  for (let i = 0; i < TEAM_COUNT; i++) {
    const raw = rawTeams[i];
    teams.push({
      leaderId: raw && typeof raw.leaderId === 'string' ? raw.leaderId : null,
      members:
        raw && Array.isArray(raw.members)
          ? raw.members
              .filter(
                (m) =>
                  m &&
                  typeof m.charId === 'string' &&
                  Number.isInteger(m.gridPos) &&
                  m.gridPos >= 0 &&
                  m.gridPos < 9
              )
              .slice(0, 5)
          : []
    });
  }

  // Partida antigua: el tablero guardado en cada unidad pasa al equipo 1.
  if (legacyPositions) {
    const members = state.ownedUnits
      .filter((u) => Number.isInteger(u.gridPos) && u.gridPos >= 0 && u.gridPos < 9)
      .slice(0, 5)
      .map((u) => ({ charId: u.charId, gridPos: u.gridPos }));
    teams[0] = { leaderId: null, members };
    state.ownedUnits.forEach((u) => delete u.gridPos);
  }

  for (const team of teams) {
    const usedPositions = new Set();
    const usedChars = new Set();
    team.members = team.members.filter((m) => {
      if (usedPositions.has(m.gridPos) || usedChars.has(m.charId)) return false;
      if (!state.ownedUnits.some((u) => u.charId === m.charId)) return false;
      usedPositions.add(m.gridPos);
      usedChars.add(m.charId);
      return true;
    });

    // El Líder tiene que estar dentro del equipo; si no, manda el primero.
    if (!team.members.some((m) => m.charId === team.leaderId)) {
      team.leaderId = team.members.length ? team.members[0].charId : null;
    }
  }

  state.teams = teams;

  if (
    !Number.isInteger(state.activeTeamIndex) ||
    state.activeTeamIndex < 0 ||
    state.activeTeamIndex >= TEAM_COUNT
  ) {
    state.activeTeamIndex = 0;
  }
  if (
    !Number.isInteger(state.lastNonEmptyTeamIndex) ||
    state.lastNonEmptyTeamIndex < 0 ||
    state.lastNonEmptyTeamIndex >= TEAM_COUNT
  ) {
    state.lastNonEmptyTeamIndex = state.activeTeamIndex;
  }
  if (!Number.isInteger(state.lastNonEmptyTeamIndex) || !state.teams[state.lastNonEmptyTeamIndex].members.length) {
    const firstFull = state.teams.findIndex((t) => t.members.length > 0);
    state.lastNonEmptyTeamIndex = firstFull >= 0 ? firstFull : 0;
  }

  syncSecretary(state);
  return state;
}

function mergeWithDefaultState(parsed) {
  const base = structuredClone(DEFAULT_STATE);
  const merged = {
    ...base,
    ...parsed,
    resources: {
      ...base.resources,
      ...(parsed.resources || {})
    }
  };
  // Partidas antiguas no guardaban el progreso de niveles.
  if (!Array.isArray(merged.clearedStages)) merged.clearedStages = [];
  merged.clearedStages = merged.clearedStages.filter((id) => typeof id === 'string');
  return normalizeTeams(merged);
}

/* ==========================================================================
PROGRESO DE NIVELES
========================================================================== */

/** ¿Este nivel ya está completado? */
export function hasClearedStage(stageId) {
  return gameState.clearedStages.includes(stageId);
}

/** Marca un nivel como completado. Devuelve true si era nuevo. */
export function markStageCleared(stageId) {
  if (!stageId || gameState.clearedStages.includes(stageId)) return false;
  gameState.clearedStages.push(stageId);
  saveState();
  return true;
}

/**
 * Carga la partida desde localStorage o inicializa una nueva.
 */
function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return normalizeTeams(structuredClone(DEFAULT_STATE));
    return mergeWithDefaultState(JSON.parse(raw));
  } catch (err) {
    console.error('Error al cargar partida, usando estado por defecto:', err);
    return normalizeTeams(structuredClone(DEFAULT_STATE));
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
  gameState = normalizeTeams(structuredClone(DEFAULT_STATE));
  saveState();
}

/* ==========================================================================
EQUIPOS Y LÍDER
========================================================================== */

/** Lista de los 5 equipos. */
export function getTeams() {
  return gameState.teams;
}

/** Índice del equipo activo (0..4). */
export function getActiveTeamIndex() {
  return gameState.activeTeamIndex;
}

/** Equipo activo: { leaderId, members: [{ charId, gridPos }] }. */
export function getActiveTeam() {
  return gameState.teams[gameState.activeTeamIndex];
}

/** Miembros desplegados de un equipo (por defecto, el activo). */
export function getActiveTeamMembers(teamIndex = gameState.activeTeamIndex) {
  const team = gameState.teams[teamIndex];
  return team ? team.members : [];
}

/** Líder del equipo activo, o null si está vacío. */
export function getActiveTeamLeaderId() {
  const team = getActiveTeam();
  return team && team.leaderId ? team.leaderId : null;
}

/** Casilla de un personaje en el equipo activo, o null si no está desplegado. */
export function getUnitGridPos(charId) {
  const member = getActiveTeam().members.find((m) => m.charId === charId);
  return member ? member.gridPos : null;
}

/** ¿Está el personaje en el equipo activo? */
export function isInActiveTeam(charId) {
  return getActiveTeam().members.some((m) => m.charId === charId);
}

/** Número de unidades desplegadas en un equipo. */
export function countTeamMembers(teamIndex = gameState.activeTeamIndex) {
  return getActiveTeamMembers(teamIndex).length;
}

/** Cambia el equipo activo y actualiza el Líder representante. */
export function setActiveTeam(teamIndex) {
  if (!Number.isInteger(teamIndex) || teamIndex < 0 || teamIndex >= TEAM_COUNT) return;
  gameState.activeTeamIndex = teamIndex;
  if (gameState.teams[teamIndex].members.length > 0) {
    gameState.lastNonEmptyTeamIndex = teamIndex;
  }
  syncSecretary(gameState);
  saveState();
}

/**
 * Fija el Líder del equipo activo. Solo admite personajes desplegados en él.
 */
export function setTeamLeader(charId) {
  const team = getActiveTeam();
  if (!team.members.some((m) => m.charId === charId)) {
    return { ok: false, msg: 'El Líder debe ser un personaje de tu equipo activo.' };
  }
  team.leaderId = charId;
  syncSecretary(gameState);
  saveState();
  return { ok: true };
}

/**
 * Despliega un personaje en una casilla del equipo activo.
 * En un equipo vacío, el primero en entrar se convierte en Líder.
 */
export function deployUnit(charId, gridPos) {
  if (!gameState.ownedUnits.some((u) => u.charId === charId)) {
    return { ok: false, msg: 'Unidad no encontrada.' };
  }
  if (!Number.isInteger(gridPos) || gridPos < 0 || gridPos > 8) {
    return { ok: false, msg: 'Casilla inválida.' };
  }

  const team = getActiveTeam();
  const current = team.members.find((m) => m.charId === charId) || null;
  const occupant = team.members.find((m) => m.gridPos === gridPos && m.charId !== charId) || null;

  if (!current && !occupant && team.members.length >= 5) {
    return { ok: false, msg: 'Máximo 5 unidades por equipo.' };
  }

  if (occupant) {
    if (current) occupant.gridPos = current.gridPos;
    else team.members = team.members.filter((m) => m !== occupant);
  }

  if (current) current.gridPos = gridPos;
  else team.members.push({ charId, gridPos });

  if (!team.leaderId) team.leaderId = charId;
  if (team.members.length > 0) gameState.lastNonEmptyTeamIndex = gameState.activeTeamIndex;

  syncSecretary(gameState);
  saveState();
  return { ok: true };
}

/**
 * Retira un personaje del equipo activo. El equipo nunca queda vacío por aquí.
 */
export function undeployUnit(charId) {
  const team = getActiveTeam();
  if (!team.members.some((m) => m.charId === charId)) {
    return { ok: false, msg: 'Ese personaje no está en el equipo.' };
  }
  if (team.members.length <= 1) {
    return { ok: false, msg: 'Debes mantener al menos 1 unidad desplegada para combatir.' };
  }

  team.members = team.members.filter((m) => m.charId !== charId);
  if (team.leaderId === charId) {
    team.leaderId = team.members.length ? team.members[0].charId : null;
  }
  syncSecretary(gameState);
  saveState();
  return { ok: true };
}

/**
 * Si el equipo activo está vacío, vuelve al último equipo escogido que no lo
 * estuviera. Devuelve true si cambió de equipo.
 */
export function ensureActiveTeamNotEmpty() {
  if (getActiveTeam().members.length > 0) return false;

  const candidates = [gameState.lastNonEmptyTeamIndex, ...Array.from({ length: TEAM_COUNT }, (_, i) => i)];
  const seen = new Set();
  for (const index of candidates) {
    if (seen.has(index)) continue;
    seen.add(index);
    if (gameState.teams[index] && gameState.teams[index].members.length > 0) {
      setActiveTeam(index);
      return true;
    }
  }
  return false;
}

/** Primera casilla libre del equipo activo, o null si ya tiene 5 unidades. */
export function findFreeTeamSlot() {
  const occupied = new Set(getActiveTeam().members.map((m) => m.gridPos));
  if (occupied.size >= 5) return null;
  for (let i = 0; i < 9; i++) {
    if (!occupied.has(i)) return i;
  }
  return null;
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
        if (
          typeof parsed !== 'object' ||
          parsed === null ||
          Array.isArray(parsed) ||
          !parsed.resources ||
          typeof parsed.resources !== 'object' ||
          !Array.isArray(parsed.ownedUnits)
        ) {
          throw new Error('Formato de guardado inválido.');
        }
        gameState = mergeWithDefaultState(parsed);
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
