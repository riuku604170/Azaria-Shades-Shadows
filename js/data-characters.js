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
  },
  {
    id: 'char_nereida',
    name: 'Nereida',
    title: 'Dique de las Profundidades',
    rarity: 'SSR',
    element: 'Agua',
    avatar: '🧜‍♂️',
    baseHp: 520,
    baseAtk: 88,
    baseDef: 92,
    baseHeal: 138,
    initialSp: 13,
    skillCost: 26,
    maxSp: 26,
    hitTimingMs: 700,
    basicPattern: 'front',
    skillPattern: 'self',
    skillPower: 1,
    skillEffect: { type: 'guard_team' },
    skillName: 'Barrera de Marea',
    skillDesc: 'Sin daño: todo el escuadrón recibe -30% de daño en el turno enemigo.',
    leaderSkill: {
      name: 'Muro de Sal',
      stat: 'def',
      bonus: 0.28,
      desc: 'DEF +28% a todo el escuadrón.'
    },
    terrainSkill: {
      name: 'Diamond Great (Middle)',
      type: 'team_col',
      targetCol: 'MIDDLE',
      stat: 'def',
      bonus: 0.12,
      desc: 'DEF +12% a aliadas en MIDDLE.'
    },
    lobbyQuote: 'La marea no se detiene. Solo aprende a romper contra otra cosa.',
    intimacyScenes: buildScenes([
      ['Capítulo I: Dique Roto', 'Nereida repara la presa contigo al amanecer. "Ahora entiendo por qué nunca se rompió del todo."'],
      ['Capítulo II: Sal en los Labios', 'Te limpia una gota de agua de la cara sin decir nada. "El mar también es dulce a veces."'],
      ['Capítulo III: Fondo Tranquilo', 'Os hundís juntos hasta el silencio del fondo. "Aquí nadie nos da órdenes."'],
      ['Capítulo IV: Marea Compartida', 'Une su mano de agua a la tuya. "Lo que protejo, lo protejo para siempre."'],
      ['Capítulo V: Dos Faros', 'Enciende dos luces en el acantilado. "Una para cada uno. Ninguna se apaga sin la otra."']
    ])
  },
  {
    id: 'char_astraea',
    name: 'Astraea',
    title: 'Jueza de los Anillos',
    rarity: 'SSR',
    element: 'Luz',
    avatar: '⚖️',
    baseHp: 450,
    baseAtk: 128,
    baseDef: 70,
    baseHeal: 60,
    initialSp: 12,
    skillCost: 27,
    maxSp: 27,
    hitTimingMs: 640,
    basicPattern: 'row',
    skillPattern: 'ring',
    skillPower: 1.7,
    skillEffect: { type: 'boss_slayer', bonus: 0.7 },
    skillName: 'Sentencia Orbital',
    skillDesc: '170% daño Luz en el anillo exterior (8 casillas). +70% contra jefes.',
    leaderSkill: {
      name: 'Ley del Círculo',
      stat: 'atk',
      bonus: 0.26,
      desc: 'ATK +26% a todo el escuadrón.'
    },
    terrainSkill: {
      name: 'Tengen (Vanguard)',
      type: 'team_col',
      targetCol: 'VANGUARD',
      stat: 'atk',
      bonus: 0.18,
      desc: 'ATK +18% a aliadas en VANGUARD.'
    },
    lobbyQuote: 'No juzgo rápido. Pero cuando juzgo, no queda nada en pie.',
    intimacyScenes: buildScenes([
      ['Capítulo I: Primer Juicio', 'Astraea te pide que la juzgues a ella. "Nunca nadie se atreve. Tú tampoco deberías."'],
      ['Capítulo II: Balanza Rota', 'Su balanza se inclina hacia ti sin motivo. "Está defectuosa desde que te conozco."'],
      ['Capítulo III: Sala Vacía', 'Os quedáis a solas en la sala del tribunal. "Hoy no hay leyes. Solo los dos."'],
      ['Capítulo IV: Veredicto Suave', 'Dicta sentencia sobre su propio corazón. "Culpable de quedarme a tu lado."'],
      ['Capítulo V: Dos Anillos', 'Te da un anillo de luz. "Es circular. Como nosotros."']
    ])
  },
  {
    id: 'char_cassia',
    name: 'Cassia',
    title: 'Verdugo del Ocaso',
    rarity: 'SSR',
    element: 'Oscuridad',
    avatar: '🗡️',
    baseHp: 410,
    baseAtk: 142,
    baseDef: 56,
    baseHeal: 42,
    initialSp: 14,
    skillCost: 28,
    maxSp: 28,
    hitTimingMs: 480,
    basicPattern: 'backstab',
    skillPattern: 'half_bottom',
    skillPower: 1.6,
    skillEffect: { type: 'execute', threshold: 0.4, bonus: 1.0 },
    skillName: 'Golpe de Gracia',
    skillDesc: '160% daño Oscuridad en media tabla inferior. +100% contra enemigos con 40% de vida o menos.',
    leaderSkill: {
      name: 'Filo del Ocaso',
      stat: 'atk',
      bonus: 0.28,
      desc: 'ATK +28% a todo el escuadrón.'
    },
    terrainSkill: {
      name: 'Blaze Great (Vanguard)',
      type: 'self_col',
      targetCol: 'VANGUARD',
      stat: 'atk',
      bonus: 0.12,
      desc: 'ATK propio +12% en VANGUARD.'
    },
    lobbyQuote: 'Dime dónde duele y te diré cuánto tarda.',
    intimacyScenes: buildScenes([
      ['Capítulo I: Filo Limpio', 'Cassia afila su daga en silencio. "Si te acercas tanto, podrías cortarte."'],
      ['Capítulo II: Sangre Seca', 'Limpia una mancha de tu capa con el pulgar. "Esto no es trabajo. Es otra cosa."'],
      ['Capítulo III: Noche sin Encargo', 'Deja la daga en la mesa. "Esta noche no mato a nadie. Solo vengo a quedarme."'],
      ['Capítulo IV: Puntero Quieto', 'Su mano, siempre firme, tiembla al rozar la tuya. "Qué absurdo. Contigo no sé apuntar."'],
      ['Capítulo V: Última Hoja', 'Te entrega su daga envuelta en seda. "Guárdala. Yo ya no la necesito."']
    ])
  },
  {
    id: 'char_titania',
    name: 'Titania',
    title: 'Corona de Espinas',
    rarity: 'SSR',
    element: 'Planta',
    avatar: '👸',
    baseHp: 500,
    baseAtk: 110,
    baseDef: 78,
    baseHeal: 120,
    initialSp: 11,
    skillCost: 24,
    maxSp: 24,
    hitTimingMs: 680,
    basicPattern: 'front',
    skillPattern: 'scatter',
    skillPower: 1.5,
    skillEffect: { type: 'heal_team', ratio: 0.9 },
    skillName: 'Corona de Zarzas',
    skillDesc: '150% daño Planta en 5 casillas en aspa. Además cura al escuadrón.',
    leaderSkill: {
      name: 'Reino Verde',
      stat: 'heal',
      bonus: 0.25,
      desc: 'HEAL +25% a todo el escuadrón.'
    },
    terrainSkill: {
      name: 'Flow Super (Rear)',
      type: 'team_col',
      targetCol: 'REAR',
      stat: 'heal',
      bonus: 0.15,
      desc: 'HEAL +15% a aliadas en REAR.'
    },
    lobbyQuote: 'Mi corona pesa. A tu lado, apenas la noto.',
    intimacyScenes: buildScenes([
      ['Capítulo I: Jardín Cerrado', 'Titania te abre la puerta de su jardín privado. "Ni mis consejeros han entrado aquí."'],
      ['Capítulo II: Zarza Dócil', 'Una zarza se enrosca en tu muñeca sin pincharte. "Te reconoce. Yo también."'],
      ['Capítulo III: Trono de Hojas', 'Os sentáis en un trono de raíces. "Hoy el reino puede esperar."'],
      ['Capítulo IV: Corona Compartida', 'Deja la corona en el suelo. "Pesa menos cuando no soy la reina."'],
      ['Capítulo V: Dos Brote', 'Planta dos semillas juntas. "Una para el reino. Otra para ti."']
    ])
  },
  {
    id: 'char_bastian',
    name: 'Bastian',
    title: 'Doble Filo',
    rarity: 'SR',
    element: 'Fuego',
    avatar: '⚔️',
    baseHp: 430,
    baseAtk: 116,
    baseDef: 62,
    baseHeal: 40,
    initialSp: 10,
    skillCost: 22,
    maxSp: 22,
    hitTimingMs: 440,
    basicPattern: 'front',
    skillPattern: 'diagonal',
    skillPower: 1.55,
    skillEffect: { type: 'double_strike', secondPower: 0.8 },
    skillName: 'Corte en Doble',
    skillDesc: '155% daño Fuego en diagonal y un segundo golpe de 80%.',
    leaderSkill: {
      name: 'Ritmo de Acero',
      stat: 'atk',
      bonus: 0.18,
      desc: 'ATK +18% al equipo.'
    },
    terrainSkill: {
      name: 'Blaze Super (Middle)',
      type: 'self_col',
      targetCol: 'MIDDLE',
      stat: 'atk',
      bonus: 0.1,
      desc: 'ATK propio +10% en MIDDLE.'
    },
    lobbyQuote: 'Dos filos, dos tiempos. Nunca fallo el segundo.',
    intimacyScenes: buildScenes([
      ['Capítulo I: Muñeca Vendada', 'Bastian te venda la mano sin soltarla. "Un mal corte. Nada que no cure estando quieta."'],
      ['Capítulo II: Dos Espadas', 'Te presta una de sus hojas. "Cuando luchamos juntos, no me falta nada."'],
      ['Capítulo III: Patio de Noche', 'Entrenan hasta que cae el sol. "Puedo seguir toda la noche si eres tú."'],
      ['Capítulo IV: Guardia Baja', 'Baja la espada sin motivo. "Contigo no quiero ganar."'],
      ['Capítulo V: Un Solo Filo', 'Suelda las dos espadas en una. "Ya no necesito dos. Te tengo a ti."']
    ])
  },
  {
    id: 'char_nimue',
    name: 'Nimue',
    title: 'Cántaro de Estrellas',
    rarity: 'SR',
    element: 'Agua',
    avatar: '🏺',
    baseHp: 450,
    baseAtk: 92,
    baseDef: 66,
    baseHeal: 112,
    initialSp: 11,
    skillCost: 20,
    maxSp: 20,
    hitTimingMs: 600,
    basicPattern: 'front',
    skillPattern: 'row_mid',
    skillPower: 1.45,
    skillEffect: { type: 'sp_blessing', amount: 4 },
    skillName: 'Cántaro Roto',
    skillDesc: '145% daño Agua en la fila central y +4 SP a todo el escuadrón.',
    leaderSkill: {
      name: 'Agua que Sostiene',
      stat: 'heal',
      bonus: 0.16,
      desc: 'HEAL +16% al equipo.'
    },
    terrainSkill: {
      name: 'Flow Great (Rear)',
      type: 'self_col',
      targetCol: 'REAR',
      stat: 'heal',
      bonus: 0.12,
      desc: 'HEAL propio +12% en REAR.'
    },
    lobbyQuote: 'Las estrellas caen. Yo las recojo antes de que se apaguen.',
    intimacyScenes: buildScenes([
      ['Capítulo I: Fragmentos', 'Nimue junta los trozos de un cántaro roto y sonríe. "Se puede pegar. Casi todo se puede."'],
      ['Capítulo II: Agua Clara', 'Te ofrece de beber de su propio cántaro. "Es agua de manantial. Y un poco de mí."'],
      ['Capítulo III: Noche en el Pozo', 'Os asomáis juntos al pozo. "Hay dos estrellas dentro. Son las nuestras."'],
      ['Capítulo IV: Cántaro Entero', 'Te enseña el cántaro reparado. "Nunca vuelve a ser igual. Pero aguanta."'],
      ['Capítulo V: Misma Agua', 'Vierte agua sobre tu mano. "Ya no sé dónde acaba el río y empiezo yo."']
    ])
  },
  {
    id: 'char_cyrus',
    name: 'Cyrus',
    title: 'Lanza de la Vigilia',
    rarity: 'SR',
    element: 'Luz',
    avatar: '🕯️',
    baseHp: 470,
    baseAtk: 118,
    baseDef: 74,
    baseHeal: 52,
    initialSp: 10,
    skillCost: 22,
    maxSp: 22,
    hitTimingMs: 560,
    basicPattern: 'front',
    skillPattern: 'anti_diagonal',
    skillPower: 1.7,
    skillEffect: { type: 'lifesteal', ratio: 0.45 },
    skillName: 'Estocada de Vela',
    skillDesc: '170% daño Luz en la diagonal invertida y recupera el 45% del daño como HP.',
    leaderSkill: {
      name: 'Vela Perpetua',
      stat: 'def',
      bonus: 0.18,
      desc: 'DEF +18% al equipo.'
    },
    terrainSkill: {
      name: 'Diamond Super (Middle)',
      type: 'self_col',
      targetCol: 'MIDDLE',
      stat: 'def',
      bonus: 0.1,
      desc: 'DEF propia +10% en MIDDLE.'
    },
    lobbyQuote: 'Mientras mi vela arda, tu retaguardia está segura.',
    intimacyScenes: buildScenes([
      ['Capítulo I: Vela Corta', 'Cyrus comparte la última vela encendida. "Si se apaga, nos queda la luna."'],
      ['Capítulo II: Guardia Callada', 'Se queda despierto mientras duermes. "Alguien tiene que quedarse despierto."'],
      ['Capítulo III: Llama Compartida', 'Te pasa la vela a la mano. "No la apagues todavía."'],
      ['Capítulo IV: Mecha Gastada', 'Se le acaba la vela del todo. "Está bien. Ya no necesito ver nada."'],
      ['Capítulo V: Dos Llamas', 'Enciende una vela nueva con la tuya. "Duran más juntas."']
    ])
  },
  {
    id: 'char_sable',
    name: 'Sable',
    title: 'Guadaña de Savia',
    rarity: 'SR',
    element: 'Planta',
    avatar: '🍃',
    baseHp: 440,
    baseAtk: 112,
    baseDef: 68,
    baseHeal: 58,
    initialSp: 10,
    skillCost: 21,
    maxSp: 21,
    hitTimingMs: 540,
    basicPattern: 'row',
    skillPattern: 'row_bottom',
    skillPower: 1.6,
    skillEffect: { type: 'execute', threshold: 0.35, bonus: 0.9 },
    skillName: 'Cosecha Baja',
    skillDesc: '160% daño Planta en la fila inferior. +90% contra enemigos con 35% de vida o menos.',
    leaderSkill: {
      name: 'Ciclo Verde',
      stat: 'atk',
      bonus: 0.16,
      desc: 'ATK +16% al equipo.'
    },
    terrainSkill: {
      name: 'Blaze Normal (Rear)',
      type: 'self_col',
      targetCol: 'REAR',
      stat: 'atk',
      bonus: 0.08,
      desc: 'ATK propio +8% en REAR.'
    },
    lobbyQuote: 'Siembra con paciencia. Cosecha sin piedad.',
    intimacyScenes: buildScenes([
      ['Capítulo I: Manos con Tierra', 'Sable te deja plantar a su lado. "Nunca pido ayuda. Contigo es distinto."'],
      ['Capítulo II: Hoz Guardada', 'Cuelga la guadaña antes de entrar a tu cuarto. "Mejor así. Hoy no hay cosecha."'],
      ['Capítulo III: Hierba Alta', 'Se tumba contigo en el prado sin hablar. "Esto también crece solo. Solo que despacio."'],
      ['Capítulo IV: Flor Tardía', 'Una flor abre al rozar su mano. "Doce años sin florecer. Y mira tú."'],
      ['Capítulo V: Misma Cosecha', 'Ata dos haces de trigo. "Uno para tu granero. Uno para el mío."']
    ])
  },
  {
    id: 'char_tizo',
    name: 'Tizo',
    title: 'Chispa Traviesa',
    rarity: 'R',
    element: 'Fuego',
    avatar: '🐹',
    baseHp: 330,
    baseAtk: 88,
    baseDef: 46,
    baseHeal: 38,
    initialSp: 7,
    skillCost: 15,
    maxSp: 15,
    hitTimingMs: 520,
    basicPattern: 'front',
    skillPattern: 'single',
    skillPower: 2.1,
    skillEffect: { type: 'lifesteal', ratio: 0.3 },
    skillName: 'Chispa Certera',
    skillDesc: '210% daño Fuego a una sola casilla y recupera el 30% del daño como HP.',
    leaderSkill: {
      name: 'Chispa Amable',
      stat: 'atk',
      bonus: 0.1,
      desc: 'ATK +10% al equipo.'
    },
    terrainSkill: {
      name: 'Blaze Normal (Vanguard)',
      type: 'self_col',
      targetCol: 'VANGUARD',
      stat: 'atk',
      bonus: 0.06,
      desc: 'ATK propio +6% en VANGUARD.'
    },
    lobbyQuote: '¡Mira, mira! ¡Solo un poco de humo!',
    intimacyScenes: buildScenes([
      ['Capítulo I: Fuego en la Cola', 'Tizo se apaga la cola de un soplido. "¡No ha sido nada! ¡Casi nunca pasa!"'],
      ['Capítulo II: Chispita', 'Te enseña una chispa que cabe en la palma. "Esta no quema. Te lo prometo."'],
      ['Capítulo III: Fogata Pequeña', 'Comparten una fogata diminuta. "Es poca cosa. Pero es nuestra."'],
      ['Capítulo IV: Brasa Viva', 'Se acurruca contra ti con todo el calor que tiene. "¿Estás cómodo? ¿Sí? Bien."'],
      ['Capítulo V: Hoguera', 'Enciende la primera hoguera de la casa. "Ya no es una chispa. Es algo grande."']
    ])
  },
  {
    id: 'char_helecho',
    name: 'Helecho',
    title: 'Guía del Sendero',
    rarity: 'R',
    element: 'Planta',
    avatar: '🌱',
    baseHp: 390,
    baseAtk: 74,
    baseDef: 70,
    baseHeal: 84,
    initialSp: 8,
    skillCost: 16,
    maxSp: 16,
    hitTimingMs: 640,
    basicPattern: 'front',
    skillPattern: 'row_top',
    skillPower: 1.4,
    skillEffect: { type: 'heal_team', ratio: 0.55 },
    skillName: 'Sendero de Musgo',
    skillDesc: '140% daño Planta en la fila superior y cura un poco al escuadrón.',
    leaderSkill: {
      name: 'Senda Segura',
      stat: 'heal',
      bonus: 0.1,
      desc: 'HEAL +10% al equipo.'
    },
    terrainSkill: {
      name: 'Flow Normal (Middle)',
      type: 'team_col',
      targetCol: 'MIDDLE',
      stat: 'heal',
      bonus: 0.06,
      desc: 'HEAL +6% a aliadas en MIDDLE.'
    },
    lobbyQuote: 'El bosque marca el camino. Yo solo lo sigo.',
    intimacyScenes: buildScenes([
      ['Capítulo I: Sendero Nuevo', 'Helecho te abre un camino entre los helechos. "Este no existía. Lo he hecho para ti."'],
      ['Capítulo II: Luz Filtrada', 'Os sentáis bajo el mismo árbol. "El sol siempre cae bien aquí."'],
      ['Capítulo III: Paso Compartido', 'Camina detrás de ti para verte. "Sigo tus huellas. Encajan con las mías."'],
      ['Capítulo IV: Raíz Curiosa', 'Una raíz se enreda en tu tobillo. "Le gustas. A mí también."'],
      ['Capítulo V: Camino del Este', 'Señala el sendero que se pierde en el bosque. "¿Seguimos juntos?"']
    ])
  },
  {
    id: 'char_cuervo',
    name: 'Cuervo',
    title: 'Ala del Silencio',
    rarity: 'R',
    element: 'Oscuridad',
    avatar: '🐦‍⬛',
    baseHp: 360,
    baseAtk: 96,
    baseDef: 52,
    baseHeal: 44,
    initialSp: 9,
    skillCost: 17,
    maxSp: 17,
    hitTimingMs: 460,
    basicPattern: 'backstab',
    skillPattern: 'corners',
    skillPower: 1.55,
    skillEffect: { type: 'execute', threshold: 0.3, bonus: 0.6 },
    skillName: 'Alas de Esquina',
    skillDesc: '155% daño Oscuridad en las 4 esquinas. +60% contra enemigos con 30% de vida o menos.',
    leaderSkill: {
      name: 'Vuelo Nocturno',
      stat: 'atk',
      bonus: 0.11,
      desc: 'ATK +11% al equipo.'
    },
    terrainSkill: {
      name: 'Blaze Normal (Rear)',
      type: 'self_col',
      targetCol: 'REAR',
      stat: 'atk',
      bonus: 0.05,
      desc: 'ATK propio +5% en REAR.'
    },
    lobbyQuote: 'No te he visto llegar. Eso es bueno.',
    intimacyScenes: buildScenes([
      ['Capítulo I: Pluma Suelta', 'Cuervo te entrega una pluma negra. "No es un regalo bonito. Pero es mío."'],
      ['Capítulo II: Tejado de Noche', 'Os sentáis en el borde. "Nunca me siento en el borde. Solo contigo."'],
      ['Capítulo III: Vuelo Corto', 'Te lleva en volandas unos metros. "Ríete. Es lo único que no sale automático."'],
      ['Capítulo IV: Nido Pequeño', 'Te enseña su nido escondido. "Cabes. Apretado, pero cabes."'],
      ['Capítulo V: Dos Alas', 'Se aprieta contra tu hombro. "Así ya no vuelo solo."']
    ])
  }
];

/**
 * Busca la plantilla base de un personaje por su ID.
 */
export function getCharacterTemplate(charId) {
  return CHARACTER_POOL.find((c) => c.id === charId) || null;
}
