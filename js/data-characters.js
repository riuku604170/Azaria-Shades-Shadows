/**
 * DATA-CHARACTERS.JS
 * Catálogo maestro de personajes según especificación de Astral Stairways:
 * - 5 Elementos: Fuego, Agua, Madera, Luz, Oscuridad.
 * - Estadísticas: HP, ATK, DEF, HEAL, SP inicial / coste de habilidad.
 * - Tiempos de impacto individuales (hitTimingMs) para sincronización Fusion.
 * - Terrain Skills (Blaze, Flow, Diamond, Dragon & Tiger, Heaven & Earth, Tengen, etc.).
 * - Leader Skills y escenas de vínculo.
 */

export const ELEMENT_ICONS = {
  Fuego: '🔥',
  Agua: '💧',
  Madera: '🌿',
  Luz: '☀️',
  Oscuridad: '🌙'
};

/**
 * Matriz de compatibilidad elemental configurable:
 * Fuego > Madera > Agua > Fuego (1.3x)
 * Luz <-> Oscuridad (1.3x mutuo)
 */
export function getElementalMultiplier(attackerEl, defenderEl) {
  if (!attackerEl || !defenderEl) return 1.0;
  if (attackerEl === 'Fuego' && defenderEl === 'Madera') return 1.3;
  if (attackerEl === 'Madera' && defenderEl === 'Agua') return 1.3;
  if (attackerEl === 'Agua' && defenderEl === 'Fuego') return 1.3;

  if (attackerEl === 'Madera' && defenderEl === 'Fuego') return 0.75;
  if (attackerEl === 'Agua' && defenderEl === 'Madera') return 0.75;
  if (attackerEl === 'Fuego' && defenderEl === 'Agua') return 0.75;

  if (
    (attackerEl === 'Luz' && defenderEl === 'Oscuridad') ||
    (attackerEl === 'Oscuridad' && defenderEl === 'Luz')
  ) {
    return 1.3;
  }
  return 1.0;
}

/**
 * Convierte índice 0..8 en fila (TOP/CENTER/BOTTOM) y columna (REAR/MIDDLE/VANGUARD).
 * Tablero aliado:
 * [0: REAR-TOP]    [1: MIDDLE-TOP]    [2: VANGUARD-TOP]
 * [3: REAR-CENTER] [4: MIDDLE-CENTER] [5: VANGUARD-CENTER]
 * [6: REAR-BOTTOM] [7: MIDDLE-BOTTOM] [8: VANGUARD-BOTTOM]
 */
export function getGridCoordinates(pos) {
  const rowIdx = Math.floor(pos / 3);
  const colIdx = pos % 3;
  const rows = ['TOP', 'CENTER', 'BOTTOM'];
  const cols = ['REAR', 'MIDDLE', 'VANGUARD'];
  return {
    rowIdx,
    colIdx,
    rowName: rows[rowIdx] || 'CENTER',
    colName: cols[colIdx] || 'MIDDLE'
  };
}

export const CHARACTER_POOL = [
  {
    id: 'char_seraphina',
    name: 'Seraphina',
    title: 'Portadora del Alba',
    rarity: 'SSR',
    element: 'Luz',
    avatar: '👼',
    baseHp: 460,
    baseAtk: 105,
    baseDef: 75,
    baseHeal: 65,
    initialSp: 12,
    skillCost: 22,
    hitTimingMs: 600, // Impacto medio para sincronizar Fusion
    basicPattern: 'front',
    skillPattern: 'cross',
    skillPower: 1.85,
    skillName: 'Juicio Prisma',
    skillDesc: '185% daño Luz en cruz (5 casillas).',
    leaderSkill: {
      name: 'Bendición del Alba',
      stat: 'atk',
      bonus: 0.25,
      desc: 'ATK +25% a todo el escuadrón.'
    },
    terrainSkill: {
      name: 'White Tiger (Vanguard)',
      type: 'team_col',
      targetCol: 'VANGUARD',
      stat: 'atk',
      bonus: 0.15,
      desc: 'ATK +15% a aliadas en VANGUARD.'
    },
    lobbyQuote: 'Mientras la luz de Azaria siga brillando, protegeré tu vanguardia.',
    intimacyScenes: [
      {
        level: 1,
        title: 'Capítulo I: Juramento bajo las Estrellas',
        text: 'Seraphina baja su espada y te observa en silencio. "Nadie antes me había pedido descansar fuera del campo de batalla... Gracias por verme como algo más que un arma."'
      },
      {
        level: 3,
        title: 'Capítulo II: Confidencia Privada (Desbloqueo Especial)',
        text: 'A solas en el santuario, su armadura ceremonial reposa a un lado. La cercanía entre ambos rompe cualquier barrera formal mientras sella contigo un pacto de alma.'
      }
    ]
  },
  {
    id: 'char_nyx',
    name: 'Nyx',
    title: 'Tejedora del Velo',
    rarity: 'SSR',
    element: 'Oscuridad',
    avatar: '🧝‍♀️',
    baseHp: 390,
    baseAtk: 132,
    baseDef: 52,
    baseHeal: 45,
    initialSp: 15,
    skillCost: 24,
    hitTimingMs: 450, // Golpe rápido
    basicPattern: 'backstab',
    skillPattern: 'front_col',
    skillPower: 2.0,
    skillName: 'Eclipse Carmesí',
    skillDesc: '200% daño Oscuridad en la columna frontal enemiga.',
    leaderSkill: {
      name: 'Dominio Sombrío',
      stat: 'atk',
      bonus: 0.30,
      desc: 'ATK +30% a todo el escuadrón.'
    },
    terrainSkill: {
      name: 'Blaze Super (Vanguard)',
      type: 'self_col',
      targetCol: 'VANGUARD',
      stat: 'atk',
      bonus: 0.15,
      desc: 'ATK propio +15% en VANGUARD.'
    },
    lobbyQuote: 'Las sombras no mienten, comandante. Dime a quién deseas borrar del tablero.',
    intimacyScenes: [
      {
        level: 1,
        title: 'Capítulo I: Susurros en la Penumbra',
        text: 'Nyx se acerca sin hacer ruido y apoya su mentón en tu hombro. "Tienes una presencia curiosa... cálida, incluso para alguien acostumbrada al vacío."'
      },
      {
        level: 3,
        title: 'Capítulo II: Entrega Nocturna (Desbloqueo Especial)',
        text: 'Bajo la luz tenue de las runas del santuario, Nyx abandona su habitual frialdad y se entrega por completo a la calidez de tu compañía.'
      }
    ]
  },
  {
    id: 'char_valeria',
    name: 'Valeria',
    title: 'Emperatriz Carmesí',
    rarity: 'SSR',
    element: 'Fuego',
    avatar: '💃',
    baseHp: 425,
    baseAtk: 124,
    baseDef: 60,
    baseHeal: 50,
    initialSp: 10,
    skillCost: 26,
    hitTimingMs: 750, // Impacto retardado ideal para encadenar Fusion con ataques rápidos
    basicPattern: 'row',
    skillPattern: 'all',
    skillPower: 1.55,
    skillName: 'Apocalipsis Solar',
    skillDesc: '155% daño Fuego sobre las 9 casillas enemigas.',
    leaderSkill: {
      name: 'Corona de Ceniza',
      stat: 'atk',
      bonus: 0.25,
      desc: 'ATK +25% a todo el escuadrón.'
    },
    terrainSkill: {
      name: 'Heaven & Earth (Top)',
      type: 'team_row',
      targetRow: 'TOP',
      stat: 'atk',
      bonus: 0.20,
      desc: 'ATK +20% a toda la fila superior (TOP).'
    },
    lobbyQuote: 'Arrodíllate o arde; en el trono de Azaria no existe término medio.',
    intimacyScenes: [
      {
        level: 1,
        title: 'Capítulo I: Brasas de Orgullo',
        text: 'Valeria apoya su abanico sobre tu pecho con una sonrisa desafiante. "Solo a ti te permito mirarme a los ojos sin pedir permiso."'
      }
    ]
  },
  {
    id: 'char_sylphie',
    name: 'Sylphie',
    title: 'Oráculo del Bosque Eterno',
    rarity: 'SSR',
    element: 'Madera',
    avatar: '🧚‍♀️',
    baseHp: 480,
    baseAtk: 92,
    baseDef: 72,
    baseHeal: 125,
    initialSp: 14,
    skillCost: 20,
    hitTimingMs: 600,
    basicPattern: 'front',
    skillPattern: 'heal_allies',
    skillPower: 1.75,
    skillName: 'Floración Ancestral',
    skillDesc: 'Restaura HP a todas las aliadas según su estadística HEAL.',
    leaderSkill: {
      name: 'Savia Eterna',
      stat: 'def',
      bonus: 0.25,
      desc: 'DEF +25% a todo el escuadrón.'
    },
    terrainSkill: {
      name: 'Flow Super (Middle)',
      type: 'self_col',
      targetCol: 'MIDDLE',
      stat: 'heal',
      bonus: 0.15,
      desc: 'HEAL propio +15% en MIDDLE.'
    },
    lobbyQuote: 'Las raíces de Azaria susurran tu nombre con esperanza, viajero.',
    intimacyScenes: [
      {
        level: 1,
        title: 'Capítulo I: Claro de Luna',
        text: 'Entre luciérnagas y pétalos flotantes, Sylphie entrelaza sus dedos con los tuyos. "Tu corazón late al mismo ritmo que el bosque."'
      }
    ]
  },
  {
    id: 'char_lyra',
    name: 'Lyra',
    title: 'Valkiria de Escarcha',
    rarity: 'SR',
    element: 'Agua',
    avatar: '🧜‍♀️',
    baseHp: 430,
    baseAtk: 94,
    baseDef: 84,
    baseHeal: 68,
    initialSp: 10,
    skillCost: 19,
    hitTimingMs: 600,
    basicPattern: 'row',
    skillPattern: 'mid_col',
    skillPower: 1.8,
    skillName: 'Lanza Glacial',
    skillDesc: '180% daño Agua que atraviesa la columna central.',
    leaderSkill: {
      name: 'Bastión Glacial',
      stat: 'def',
      bonus: 0.20,
      desc: 'DEF +20% al equipo.'
    },
    terrainSkill: {
      name: 'Dragon & Tiger (Bottom)',
      type: 'team_row',
      targetRow: 'BOTTOM',
      stat: 'def',
      bonus: 0.20,
      desc: 'DEF +20% a toda la fila inferior (BOTTOM).'
    },
    lobbyQuote: 'Mantén la calma en medio del caos; el hielo siempre prevalece.',
    intimacyScenes: [
      {
        level: 1,
        title: 'Capítulo I: Deshielo',
        text: 'Lyra sostiene una taza caliente entre sus manos. "Contigo cerca, el frío eterno de mi linaje parece desvanecerse poco a poco."'
      }
    ]
  },
  {
    id: 'char_morrigan',
    name: 'Morrigan',
    title: 'Hechicera del Abismo',
    rarity: 'SR',
    element: 'Oscuridad',
    avatar: '🧙‍♀️',
    baseHp: 375,
    baseAtk: 108,
    baseDef: 58,
    baseHeal: 60,
    initialSp: 12,
    skillCost: 21,
    hitTimingMs: 450,
    basicPattern: 'backstab',
    skillPattern: 'square_2x2',
    skillPower: 1.85,
    skillName: 'Singularidad',
    skillDesc: '185% daño Oscuridad en un área de 2x2 casillas.',
    leaderSkill: {
      name: 'Pacto Arcano',
      stat: 'atk',
      bonus: 0.18,
      desc: 'ATK +18% al equipo.'
    },
    terrainSkill: {
      name: 'Tengen (Centro)',
      type: 'self_center',
      stat: 'all',
      bonus: 0.15,
      desc: 'ATK/DEF/HEAL +15% en la casilla central (5).'
    },
    lobbyQuote: 'He leído mil grimorios prohibidos, pero tú sigues siendo mi enigma favorito.',
    intimacyScenes: [
      {
        level: 1,
        title: 'Capítulo I: Pacto de Tinta',
        text: 'Morrigan cierra su tomo arcano al verte entrar. "Hoy no habrá experimentos... solo tú y yo."'
      }
    ]
  },
  {
    id: 'char_ignis',
    name: 'Ignis',
    title: 'Chispa Indómita',
    rarity: 'R',
    element: 'Fuego',
    avatar: '🦊',
    baseHp: 350,
    baseAtk: 86,
    baseDef: 50,
    baseHeal: 40,
    initialSp: 10,
    skillCost: 16,
    hitTimingMs: 600,
    basicPattern: 'front',
    skillPattern: 'front_col',
    skillPower: 1.6,
    skillName: 'Zarpazo Ígneo',
    skillDesc: '160% daño Fuego en la línea frontal enemiga.',
    leaderSkill: {
      name: 'Ímpetu Ígneo',
      stat: 'atk',
      bonus: 0.12,
      desc: 'ATK +12% al equipo.'
    },
    terrainSkill: {
      name: 'Blaze Normal (Vanguard)',
      type: 'self_col',
      targetCol: 'VANGUARD',
      stat: 'atk',
      bonus: 0.05,
      desc: 'ATK propio +5% en VANGUARD.'
    },
    lobbyQuote: '¡Vamos, vamos! ¡No dejemos que los enemigos se queden quietos!',
    intimacyScenes: [
      {
        level: 1,
        title: 'Capítulo I: Cola Inquieta',
        text: 'Ignis agita su cola con entusiasmo al verte entrar. "¡Sabía que vendrías a verme primero!"'
      }
    ]
  },
  {
    id: 'char_flora',
    name: 'Flora',
    title: 'Aprendiz de Alquimia',
    rarity: 'R',
    element: 'Madera',
    avatar: '🧝',
    baseHp: 375,
    baseAtk: 78,
    baseDef: 64,
    baseHeal: 75,
    initialSp: 10,
    skillCost: 16,
    hitTimingMs: 600,
    basicPattern: 'front',
    skillPattern: 'cross',
    skillPower: 1.55,
    skillName: 'Esporas Somníferas',
    skillDesc: '155% daño Madera en formación de cruz.',
    leaderSkill: {
      name: 'Vitalidad Silvestre',
      stat: 'def',
      bonus: 0.12,
      desc: 'DEF +12% al equipo.'
    },
    terrainSkill: {
      name: 'Diamond Normal (Rear)',
      type: 'self_col',
      targetCol: 'REAR',
      stat: 'def',
      bonus: 0.05,
      desc: 'DEF propia +5% en REAR.'
    },
    lobbyQuote: '¡Cuidado con ese frasco! Bueno... si lo sostienes tú, seguro que no explota.',
    intimacyScenes: [
      {
        level: 1,
        title: 'Capítulo I: Pócima Dulce',
        text: 'Flora te ofrece un pequeño frasco brillante. "No es magia... es un té especial que preparé pensando en ti."'
      }
    ]
  }
];

/**
 * Busca la plantilla base de un personaje por su ID.
 */
export function getCharacterTemplate(charId) {
  return CHARACTER_POOL.find((c) => c.id === charId) || null;
}
