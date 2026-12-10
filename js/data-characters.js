/**
 * DATA-CHARACTERS.JS
 * Catálogo maestro de personajes según especificación de Astral Stairways:
 * - 5 Elementos: Fuego, Agua, Planta, Luz, Oscuridad.
 * - Estadísticas: HP, ATK, DEF, HEAL, SP inicial / coste de habilidad.
 * - Tiempos de impacto individuales (hitTimingMs) para sincronización Fusion.
 * - Terrain Skills (Blaze, Flow, Diamond, Dragon & Tiger, Heaven & Earth, Tengen, etc.).
 * - Leader Skills y 5 escenas de vínculo (niveles 1 a 5).
 *
 * Regla de SP: el máximo de SP de cada unidad es exactamente el coste de su
 * habilidad definitiva. Así, si una habilidad cuesta 16 SP, el máximo es 16.
 */

export const ELEMENT_ICONS = {
  Fuego: '🔥',
  Agua: '💧',
  Planta: '🌿',
  Luz: '☀️',
  Oscuridad: '🌙'
};

/**
 * Color propio de cada elemento. Se usa en la interfaz para que el tipo de
 * cada personaje y enemigo se reconozca de un vistazo.
 */
export const ELEMENT_COLORS = {
  Fuego: '#ff7a3d',
  Agua: '#4aa8ff',
  Planta: '#6fce6a',
  Luz: '#ffd86b',
  Oscuridad: '#b06ce0'
};

/**
 * Rival al que cada elemento hace daño aumentado (1.5x).
 * Fuego > Planta, Planta > Agua, Agua > Fuego. Luz y Oscuridad se ganan entre sí.
 */
export const ELEMENT_STRONG_AGAINST = {
  Fuego: 'Planta',
  Planta: 'Agua',
  Agua: 'Fuego',
  Luz: 'Oscuridad',
  Oscuridad: 'Luz'
};

/** Multiplicador de daño del elemento ventajoso. */
export const ELEMENT_ADVANTAGE = 1.5;
/** Multiplicador de daño del elemento en desventaja. */
export const ELEMENT_DISADVANTAGE = 0.75;

/**
 * Matriz de compatibilidad elemental configurable:
 * Fuego > Planta > Agua > Fuego (1.5x)
 * Luz <-> Oscuridad (1.5x mutuo)
 * En sentido contrario el daño baja a 0.75x.
 */
export function getElementalMultiplier(attackerEl, defenderEl) {
  if (!attackerEl || !defenderEl) return 1.0;
  if (ELEMENT_STRONG_AGAINST[attackerEl] === defenderEl) return ELEMENT_ADVANTAGE;
  if (ELEMENT_STRONG_AGAINST[defenderEl] === attackerEl) return ELEMENT_DISADVANTAGE;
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

/**
 * Construye las escenas de vínculo de un personaje a partir de 5 pares
 * [título, texto]. Los niveles son siempre 1, 2, 3, 4 y 5.
 */
function buildScenes(entries) {
  return entries.map(([title, text], index) => ({
    level: index + 1,
    title,
    text
  }));
}

export const MAX_INTIMACY_LEVEL = 5;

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
    initialSp: 10,
    skillCost: 22,
    maxSp: 22,
    hitTimingMs: 600,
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
    intimacyScenes: buildScenes([
      [
        'Capítulo I: Juramento bajo las Estrellas',
        'Seraphina baja su espada y te observa en silencio. "Nadie antes me había pedido descansar fuera del campo de batalla... Gracias por verme como algo más que un arma."'
      ],
      [
        'Capítulo II: La Armadura Guardada',
        'Te muestra cómo se desprende el guantelete, pieza a pieza, y te confía el peso de su espada. "Solo ante ti dejo de ser un símbolo."'
      ],
      [
        'Capítulo III: Confidencia Privada',
        'A solas en el santuario, su armadura ceremonial reposa a un lado. La cercanía entre ambos rompe cualquier barrera formal mientras sella contigo un pacto de alma.'
      ],
      [
        'Capítulo IV: Alas sin Peso',
        'Seraphina apoya la frente contra la tuya y respira lento. "Cuando estás cerca, mis alas dejan de dolerme. No sé si es magia o eres tú."'
      ],
      [
        'Capítulo V: Eterna Vanguardia',
        'Ante el altar del alba te entrega su juramento definitivo. "No habrá batalla que me aparte de tu lado, y ninguna alba que no quiera compartir contigo."'
      ]
    ])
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
    initialSp: 12,
    skillCost: 24,
    maxSp: 24,
    hitTimingMs: 450,
    basicPattern: 'backstab',
    skillPattern: 'front_col',
    skillPower: 2.0,
    skillName: 'Eclipse Carmesí',
    skillDesc: '200% daño Oscuridad en la columna frontal enemiga.',
    leaderSkill: {
      name: 'Dominio Sombrío',
      stat: 'atk',
      bonus: 0.3,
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
    intimacyScenes: buildScenes([
      [
        'Capítulo I: Susurros en la Penumbra',
        'Nyx se acerca sin hacer ruido y apoya su mentón en tu hombro. "Tienes una presencia curiosa... cálida, incluso para alguien acostumbrada al vacío."'
      ],
      [
        'Capítulo II: Hilos de Sombra',
        'Sus dedos dibujan una hebra oscura entre los dos. "Puedo atar cualquier cosa con este hilo. Aún no me atrevo a probar contigo."'
      ],
      [
        'Capítulo III: Entrega Nocturna',
        'Bajo la luz tenue de las runas del santuario, Nyx abandona su habitual frialdad y se entrega por completo a la calidez de tu compañía.'
      ],
      [
        'Capítulo IV: Nombre Verdadero',
        'Te revela el nombre que solo pronuncia su sombra. "Si lo dices tú, ya no será un secreto... y quiero que lo sea contigo."'
      ],
      [
        'Capítulo V: Velo Compartido',
        'Nyx enreda su capa alrededor de ambos. "He tejido mil velos de ocultación. Este es el único bajo el que quiero estar contigo."'
      ]
    ])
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
    initialSp: 12,
    skillCost: 26,
    maxSp: 26,
    hitTimingMs: 750,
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
      bonus: 0.2,
      desc: 'ATK +20% a toda la fila superior (TOP).'
    },
    lobbyQuote: 'Arrodíllate o arde; en el trono de Azaria no existe término medio.',
    intimacyScenes: buildScenes([
      [
        'Capítulo I: Brasas de Orgullo',
        'Valeria apoya su abanico sobre tu pecho con una sonrisa desafiante. "Solo a ti te permito mirarme a los ojos sin pedir permiso."'
      ],
      [
        'Capítulo II: Corona Rendida',
        'Deja su corona sobre la mesa y se sienta a tu lado. "Por un rato, esta noche no hay emperatriz. Solo Valeria."'
      ],
      [
        'Capítulo III: Fuego que no Quema',
        'Su llama personal arde tranquila mientras te abraza. "Increíble. Contigo mi fuego calienta en vez de destruir."'
      ],
      [
        'Capítulo IV: Trono Compartido',
        'En el balcón del palacio, Valeria te cede su mano y su mirada. "He conquistado provincias enteras. Tu corazón es la única rendición que me importa."'
      ],
      [
        'Capítulo V: Ceniza y Promesa',
        'Toma tu mano sobre las brasas del trono. "Que arda el mundo si quiere. Yo arderé contigo, y solo contigo."'
      ]
    ])
  },
  {
    id: 'char_sylphie',
    name: 'Sylphie',
    title: 'Oráculo del Bosque Eterno',
    rarity: 'SSR',
    element: 'Planta',
    avatar: '🧚‍♀️',
    baseHp: 480,
    baseAtk: 92,
    baseDef: 72,
    baseHeal: 125,
    initialSp: 10,
    skillCost: 20,
    maxSp: 20,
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
    intimacyScenes: buildScenes([
      [
        'Capítulo I: Claro de Luna',
        'Entre luciérnagas y pétalos flotantes, Sylphie entrelaza sus dedos con los tuyos. "Tu corazón late al mismo ritmo que el bosque."'
      ],
      [
        'Capítulo II: Semilla de Luz',
        'Te muestra una semilla que brilla en su palma. "Crecen mejor cuando hay cariño cerca. Esta la he plantado pensando en ti."'
      ],
      [
        'Capítulo III: Nido de Hojas',
        'Sylphie te guía a un claro escondido y comparte contigo su manta de hojas. "Este lugar solo existe para quienes el bosque confía."'
      ],
      [
        'Capítulo IV: Raíces Entrelazadas',
        'Apoya la cabeza en tu pecho y escucha. "Mis raíces te han reconocido. Ya formas parte de mi primavera."'
      ],
      [
        'Capítulo V: Bosque de Dos',
        'Planta contigo una semilla junto al santuario. "Cuando florezca, quiero que sigamos aquí para verlo. Cada año. Siempre."'
      ]
    ])
  },
  {
    id: 'char_kael',
    name: 'Kael',
    title: 'Forjador de Cadenas',
    rarity: 'SSR',
    element: 'Fuego',
    avatar: '🐲',
    baseHp: 620,
    baseAtk: 118,
    baseDef: 95,
    baseHeal: 35,
    initialSp: 14,
    skillCost: 28,
    maxSp: 28,
    hitTimingMs: 820,
    basicPattern: 'front',
    skillPattern: 'front_col',
    skillPower: 1.9,
    skillName: 'Yunque Ardiente',
    skillDesc: '190% daño Fuego en toda la vanguardia enemiga.',
    leaderSkill: {
      name: 'Muralla de Escoria',
      stat: 'def',
      bonus: 0.3,
      desc: 'DEF +30% a todo el escuadrón.'
    },
    terrainSkill: {
      name: 'Diamond Super (Vanguard)',
      type: 'team_col',
      targetCol: 'VANGUARD',
      stat: 'def',
      bonus: 0.15,
      desc: 'DEF +15% a aliadas en VANGUARD.'
    },
    lobbyQuote: 'Mi martillo no forja armas. Forja la muralla que protege lo que te importa.',
    intimacyScenes: buildScenes([
      [
        'Capítulo I: Chispas de Forja',
        'Kael limpia el hollín de sus manos antes de saludarte. "No quiero mancharte la capa. Eres de lo poco que mantengo limpio."'
      ],
      [
        'Capítulo II: Cadena Corta',
        'Te enseña el eslabón que lleva en la muñeca. "Antes lo usaba para atar enemigos. Ahora lo uso para recordar por quién lucho."'
      ],
      [
        'Capítulo III: Yunque a Solas',
        'En la fragua vacía, Kael deja el martillo y te mira sin la armadura de placas. "Aquí nadie me ve. Solo tú."'
      ],
      [
        'Capítulo IV: Metal que Respira',
        'Forja contigo una pequeña placa con vuestras iniciales. "El acero se enfría rápido. Lo que siento por ti, no."'
      ],
      [
        'Capítulo V: Eslabón Eterno',
        'Suelda dos cadenas en una sola. "Ya no hay eslabón que me separe de ti. Ni batalla, ni reino, ni fuego."'
      ]
    ])
  },
  {
    id: 'char_orion',
    name: 'Orion',
    title: 'Cazador de la Espesura',
    rarity: 'SSR',
    element: 'Planta',
    avatar: '🏹',
    baseHp: 400,
    baseAtk: 148,
    baseDef: 48,
    baseHeal: 40,
    initialSp: 12,
    skillCost: 25,
    maxSp: 25,
    hitTimingMs: 500,
    basicPattern: 'backstab',
    skillPattern: 'back_col',
    skillPower: 2.2,
    skillName: 'Lluvia de Espinas',
    skillDesc: '220% daño Planta sobre la retaguardia enemiga (3 casillas).',
    leaderSkill: {
      name: 'Ojo del Bosque',
      stat: 'atk',
      bonus: 0.22,
      desc: 'ATK +22% a todo el escuadrón.'
    },
    terrainSkill: {
      name: 'Blaze Great (Rear)',
      type: 'self_col',
      targetCol: 'REAR',
      stat: 'atk',
      bonus: 0.1,
      desc: 'ATK propio +10% en REAR.'
    },
    lobbyQuote: 'Dame un blanco y una sombra. El resto es respirar y soltar.',
    intimacyScenes: buildScenes([
      [
        'Capítulo I: Flecha Perdida',
        'Orion recoge la flecha que falló y la gira entre sus dedos. "Fallo una de cada cien. Hoy fallé porque me distraje mirándote."'
      ],
      [
        'Capítulo II: Huellas Compartidas',
        'Te muestra cómo leer las marcas del bosque. "Puedo seguir cualquier rastro. El tuyo lo reconocería a ciegas."'
      ],
      [
        'Capítulo III: Refugio de Musgo',
        'Comparte contigo su refugio oculto en lo alto de un árbol. "Aquí arriba no llega nadie. Ni los enemigos... ni mis dudas."'
      ],
      [
        'Capítulo IV: Puntería Perfecta',
        'Te enseña a tensar el arco con sus brazos alrededor de los tuyos. "Respira despacio. Así. Ahora solo existimos tú y el blanco."'
      ],
      [
        'Capítulo V: Dos Arcos, Un Rumbo',
        'Clava su flecha junto a la tuya en el árbol antiguo. "Marca de cazadores. Donde apunte tu camino, apuntaré yo."'
      ]
    ])
  },
  {
    id: 'char_selene',
    name: 'Selene',
    title: 'Vigilia del Alba',
    rarity: 'SR',
    element: 'Luz',
    avatar: '🦢',
    baseHp: 470,
    baseAtk: 84,
    baseDef: 70,
    baseHeal: 118,
    initialSp: 10,
    skillCost: 20,
    maxSp: 20,
    hitTimingMs: 650,
    basicPattern: 'front',
    skillPattern: 'heal_allies',
    skillPower: 1.7,
    skillName: 'Himno de Alba',
    skillDesc: 'Restaura HP a todo el escuadrón vivo según su estadística HEAL.',
    leaderSkill: {
      name: 'Voto de Vigilia',
      stat: 'heal',
      bonus: 0.2,
      desc: 'HEAL +20% a todo el escuadrón.'
    },
    terrainSkill: {
      name: 'Flow Great (Top)',
      type: 'team_row',
      targetRow: 'TOP',
      stat: 'heal',
      bonus: 0.15,
      desc: 'HEAL +15% a toda la fila superior (TOP).'
    },
    lobbyQuote: 'Mientras alguien necesite una mano, el alba encontrará quien la tienda.',
    intimacyScenes: buildScenes([
      [
        'Capítulo I: Vendaje Limpio',
        'Selene termina de vendar tu brazo con cuidado. "Duele menos si no te mueves. Y si te quedas un poco más."'
      ],
      [
        'Capítulo II: Canto de Cuna',
        'Te tararea la canción con la que duerme a los heridos. "No la canto por obligación. Contigo me sale sola."'
      ],
      [
        'Capítulo III: Plumas de Luz',
        'Sus alas de luz se cierran a tu alrededor como un refugio. "Aquí no llega el dolor. Respira tranquilo."'
      ],
      [
        'Capítulo IV: Manos que Tiemblan',
        'Por primera vez, Selene tiembla al curarte. "Siempre sé qué hacer con las heridas de los demás. Con las tuyas, no."'
      ],
      [
        'Capítulo V: Un Solo Alba',
        'Te promete cada amanecer a tu lado. "He cuidado a cientos de guerreros. Solo a ti quiero despertarte."'
      ]
    ])
  },
  {
    id: 'char_vex',
    name: 'Vex',
    title: 'Filo del Vacío',
    rarity: 'SR',
    element: 'Oscuridad',
    avatar: '🕷️',
    baseHp: 360,
    baseAtk: 122,
    baseDef: 46,
    baseHeal: 42,
    initialSp: 11,
    skillCost: 22,
    maxSp: 22,
    hitTimingMs: 430,
    basicPattern: 'backstab',
    skillPattern: 'square_2x2',
    skillPower: 1.95,
    skillName: 'Mordida Umbría',
    skillDesc: '195% daño Oscuridad en un área de 2x2 casillas.',
    leaderSkill: {
      name: 'Instinto de Caza',
      stat: 'atk',
      bonus: 0.2,
      desc: 'ATK +20% a todo el escuadrón.'
    },
    terrainSkill: {
      name: 'Blaze Super (Rear)',
      type: 'self_col',
      targetCol: 'REAR',
      stat: 'atk',
      bonus: 0.15,
      desc: 'ATK propio +15% en REAR.'
    },
    lobbyQuote: 'No necesito que me veas llegar. Solo que recuerdes que llegué.',
    intimacyScenes: buildScenes([
      [
        'Capítulo I: Sombra Cercana',
        'Vex aparece sentada en el alféizar sin avisar. "No me mires así. Me acerco porque aquí hay calor."'
      ],
      [
        'Capítulo II: Hoja Guardada',
        'Te entrega su daga envuelta en tela. "Nadie toca mi filo. Tú puedes tenerlo un rato."'
      ],
      [
        'Capítulo III: Techo Compartido',
        'Te lleva a los tejados del santuario a ver las estrellas. "Desde aquí nadie nos encuentra. Ni siquiera tú, si te escondes bien."'
      ],
      [
        'Capítulo IV: Latido Doble',
        'Vex apoya la oreja en tu pecho y se queda quieta. "Puedo oír dos corazones. El mío hace mucho ruido a tu lado."'
      ],
      [
        'Capítulo V: Donde Tú Estés',
        'Deja su escondite favorito para quedarse en tu habitación. "Ya no necesito un escondite. Te tengo a ti."'
      ]
    ])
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
    initialSp: 9,
    skillCost: 19,
    maxSp: 19,
    hitTimingMs: 600,
    basicPattern: 'row',
    skillPattern: 'mid_col',
    skillPower: 1.8,
    skillName: 'Lanza Glacial',
    skillDesc: '180% daño Agua que atraviesa la columna central.',
    leaderSkill: {
      name: 'Bastión Glacial',
      stat: 'def',
      bonus: 0.2,
      desc: 'DEF +20% al equipo.'
    },
    terrainSkill: {
      name: 'Dragon & Tiger (Bottom)',
      type: 'team_row',
      targetRow: 'BOTTOM',
      stat: 'def',
      bonus: 0.2,
      desc: 'DEF +20% a toda la fila inferior (BOTTOM).'
    },
    lobbyQuote: 'Mantén la calma en medio del caos; el hielo siempre prevalece.',
    intimacyScenes: buildScenes([
      [
        'Capítulo I: Deshielo',
        'Lyra sostiene una taza caliente entre sus manos. "Contigo cerca, el frío eterno de mi linaje parece desvanecerse poco a poco."'
      ],
      [
        'Capítulo II: Escarcha en los Dedos',
        'Te deja tocar el cristal que crece en su palma. "No me quemará contigo. Nunca lo hace."'
      ],
      [
        'Capítulo III: Lago Helado',
        'Patina contigo sobre el lago del santuario y se ríe por primera vez. "Ha pasado siglos desde la última vez que me reí."'
      ],
      [
        'Capítulo IV: Manto de Nieve',
        'Comparte contigo su capa de invierno. "El frío no te hará daño si estás a mi lado. Lo prometo."'
      ],
      [
        'Capítulo V: Primavera Propia',
        'Una pequeña flor crece entre la escarcha de su mano. "Mi corazón estaba congelado. Tú hiciste esto."'
      ]
    ])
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
    initialSp: 10,
    skillCost: 21,
    maxSp: 21,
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
    intimacyScenes: buildScenes([
      [
        'Capítulo I: Pacto de Tinta',
        'Morrigan cierra su tomo arcano al verte entrar. "Hoy no habrá experimentos... solo tú y yo."'
      ],
      [
        'Capítulo II: Página en Blanco',
        'Encuentras una página vacía en su grimorio con tu nombre escrito al margen. "Es para lo que aún no me atrevo a decirte."'
      ],
      [
        'Capítulo III: Círculo Privado',
        'Dibuja un círculo de runas que solo deja pasar a ti. "Dentro de este círculo no hay rangos ni magia. Solo dos."'
      ],
      [
        'Capítulo IV: Hechizo Fallido',
        'Intenta preparar un encantamiento y le tiembla la voz. "Qué ridículo. Puedo invocar abismos, pero no decirte algo tan simple."'
      ],
      [
        'Capítulo V: Grimorio Compartido',
        'Escribe tu nombre en la primera página del grimorio. "Los hechiceros no comparten su libro. Ya ves lo que hago por ti."'
      ]
    ])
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
    initialSp: 8,
    skillCost: 16,
    maxSp: 16,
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
    intimacyScenes: buildScenes([
      [
        'Capítulo I: Cola Inquieta',
        'Ignis agita su cola con entusiasmo al verte entrar. "¡Sabía que vendrías a verme primero!"'
      ],
      [
        'Capítulo II: Orejas Bajas',
        'Se queda callada de repente y esconde la cara tras la cola. "N-no es nada. Solo... me gusta cuando me peinas."'
      ],
      [
        'Capítulo III: Siesta al Sol',
        'Se acurruca contra tu costado en el patio. "Un ratito. Solo un ratito más antes de volver a entrenar."'
      ],
      [
        'Capítulo IV: Chispa Compartida',
        'Su fuego se vuelve más suave cuando está contigo. "Mira, no quemo nada. ¡Solo contigo me pasa!"'
      ],
      [
        'Capítulo V: Guardián de Tu Puerta',
        'Se acuesta junto a tu puerta con una sonrisa. "Voy a cuidarte siempre. ¡Y nadie me va a convencer de lo contrario!"'
      ]
    ])
  },
  {
    id: 'char_flora',
    name: 'Flora',
    title: 'Aprendiz de Alquimia',
    rarity: 'R',
    element: 'Planta',
    avatar: '🧝',
    baseHp: 375,
    baseAtk: 78,
    baseDef: 64,
    baseHeal: 75,
    initialSp: 8,
    skillCost: 16,
    maxSp: 16,
    hitTimingMs: 600,
    basicPattern: 'front',
    skillPattern: 'cross',
    skillPower: 1.55,
    skillName: 'Esporas Somníferas',
    skillDesc: '155% daño Planta en formación de cruz.',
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
    intimacyScenes: buildScenes([
      [
        'Capítulo I: Pócima Dulce',
        'Flora te ofrece un pequeño frasco brillante. "No es magia... es un té especial que preparé pensando en ti."'
      ],
      [
        'Capítulo II: Frasco Equivocado',
        'Se sonroja al darse cuenta de que te dio la poción de la sinceridad. "¡No te lo bebas! Bueno... solo si quieres decirme algo."'
      ],
      [
        'Capítulo III: Destilado de Rosa',
        'Preparan juntos una esencia que huele a su pelo. "Se supone que este aroma relaja. A mí me pone nerviosa."'
      ],
      [
        'Capítulo IV: Laboratorio a Oscuras',
        'Trabajan codo con codo a la luz de una vela. "Mi maestro dice que nunca mezclo bien cuando estás cerca. Tiene razón."'
      ],
      [
        'Capítulo V: Receta Infinita',
        'Escribe una receta con dos nombres en la cabecera. "Es un elixir que dura toda la vida. Solo hay que prepararlo juntos."'
      ]
    ])
  },
  {
    id: 'char_bram',
    name: 'Bram',
    title: 'Muro del Páramo',
    rarity: 'R',
    element: 'Planta',
    avatar: '🌵',
    baseHp: 560,
    baseAtk: 72,
    baseDef: 98,
    baseHeal: 55,
    initialSp: 7,
    skillCost: 15,
    maxSp: 15,
    hitTimingMs: 780,
    basicPattern: 'front',
    skillPattern: 'front_col',
    skillPower: 1.4,
    skillName: 'Raíces Ancladas',
    skillDesc: '140% daño Planta en la columna frontal enemiga.',
    leaderSkill: {
      name: 'Terreno Árido',
      stat: 'def',
      bonus: 0.15,
      desc: 'DEF +15% al equipo.'
    },
    terrainSkill: {
      name: 'Diamond Great (Rear)',
      type: 'self_col',
      targetCol: 'REAR',
      stat: 'def',
      bonus: 0.1,
      desc: 'DEF propia +10% en REAR.'
    },
    lobbyQuote: 'El páramo no perdona prisas. Yo tampoco. Pero aguanto lo que haga falta.',
    intimacyScenes: buildScenes([
      [
        'Capítulo I: Sombra de Espinas',
        'Bram se aparta para que el sol no te dé. "Las espinas asustan, pero dan buena sombra. Úsala."'
      ],
      [
        'Capítulo II: Agua Racionada',
        'Comparte contigo su cantimplora sin dudar. "En el páramo el agua es vida. Toma, toda tuya."'
      ],
      [
        'Capítulo III: Flor de Cactus',
        'Te muestra la primera flor que dio su brazo. "Tarda diez años en abrir. Hoy la vi contigo."'
      ],
      [
        'Capítulo IV: Raíz Profunda',
        'Se arrodilla para quedar a tu altura. "Soy lento, terco y duro. Pero si me echas raíces aquí, no me mueve nadie."'
      ],
      [
        'Capítulo V: Refugio Eterno',
        'Te enseña la muralla que levantó para los dos. "Piedra sobre piedra. Ahora es nuestro hogar."'
      ]
    ])
  },
  {
    id: 'char_maris',
    name: 'Maris',
    title: 'Brisa de Marea',
    rarity: 'R',
    element: 'Agua',
    avatar: '🐚',
    baseHp: 420,
    baseAtk: 76,
    baseDef: 62,
    baseHeal: 92,
    initialSp: 8,
    skillCost: 17,
    maxSp: 17,
    hitTimingMs: 620,
    basicPattern: 'front',
    skillPattern: 'mid_col',
    skillPower: 1.5,
    skillName: 'Canto de Marea',
    skillDesc: '150% daño Agua en la columna central enemiga.',
    leaderSkill: {
      name: 'Brisa Salina',
      stat: 'heal',
      bonus: 0.12,
      desc: 'HEAL +12% al equipo.'
    },
    terrainSkill: {
      name: 'Flow Great (Middle)',
      type: 'team_col',
      targetCol: 'MIDDLE',
      stat: 'heal',
      bonus: 0.08,
      desc: 'HEAL +8% a aliadas en MIDDLE.'
    },
    lobbyQuote: 'La marea siempre vuelve. Yo también, mientras me dejes.',
    intimacyScenes: buildScenes([
      [
        'Capítulo I: Concha en la Oreja',
        'Maris te acerca una caracola al oído. "Dicen que se oye el mar. Yo solo oigo tu respiración."'
      ],
      [
        'Capítulo II: Pies Mojados',
        'Caminan por la orilla sin hablar. "No hace falta decir nada. La marea ya lo dice todo."'
      ],
      [
        'Capítulo III: Canción de Sirena',
        'Canta para ti en voz baja. "Mi canto puede calmar tormentas. Contigo ni siquiera hace falta."'
      ],
      [
        'Capítulo IV: Marea Alta',
        'Te abraza mientras el agua les llega a los tobillos. "Que suba. Aquí contigo no hay prisa por irse."'
      ],
      [
        'Capítulo V: Puerto Seguro',
        'Amarra un pequeño bote a tu ventana con una cinta. "Ya tengo puerto. Solo me falta que me dejes quedarme."'
      ]
    ])
  }
];

/**
 * Busca la plantilla base de un personaje por su ID.
 */
export function getCharacterTemplate(charId) {
  return CHARACTER_POOL.find((c) => c.id === charId) || null;
}
