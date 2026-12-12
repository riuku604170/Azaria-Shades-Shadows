/**
 * DATA-STAGES.JS
 * Estructura de la Expedición: Actos → Capítulos → Niveles.
 *
 * - Cada Acto tiene 5 Capítulos.
 * - Cada Capítulo tiene 5 Niveles.
 * - El Acto I está completo (25 niveles). El Capítulo 1 son los niveles que ya
 *   existían; los Capítulos 2 a 5 se construyen con las bolsas de enemigos de
 *   cada zona.
 *
 * Escalado de dificultad (multiplicador de HP, ATK y DEF enemigos):
 * - De un nivel a otro: +4,5%.
 * - De un capítulo a otro: +20%.
 * - De un acto a otro: +85%.
 * Así la dificultad sube un poco dentro del capítulo, da un salto al cambiar de
 * capítulo y un salto grande al cambiar de acto.
 */

const foe = (name, avatar, element, pos, hp, atk, def, patternType, isBoss) => ({
  name,
  avatar,
  element,
  pos,
  hp,
  atk,
  def,
  patternType,
  isBoss: Boolean(isBoss)
});

/** Pasos de dificultad. */
export const LEVEL_STEP = 0.045;
export const CHAPTER_STEP = 0.2;
export const ACT_STEP = 0.85;

/**
 * Multiplicador de un nivel según su acto, capítulo y posición en el capítulo.
 * Los índices empiezan en 0.
 */
export function stageMultiplier(actIndex, chapterIndex, levelIndex) {
  const value =
    (1 + actIndex * ACT_STEP) * (1 + chapterIndex * CHAPTER_STEP) * (1 + levelIndex * LEVEL_STEP);
  return Math.round(value * 100) / 100;
}

/** Reparto de casillas del tablero enemigo para cada oleada. */
const FORMATIONS = [
  [0, 5],
  [3, 4, 7],
  [1, 5, 6],
  [2, 3, 8],
  [0, 2, 6],
  [4, 1, 7],
  [0, 1, 8],
  [2, 4, 6]
];

/** Elige `count` casillas distintas para una oleada. */
function pickPositions(count, seed) {
  const order = [4, 0, 8, 2, 6, 1, 3, 5, 7];
  const base = FORMATIONS[seed % FORMATIONS.length];
  const chosen = [];
  for (const pos of [...base, ...order]) {
    if (chosen.length >= count) break;
    if (!chosen.includes(pos)) chosen.push(pos);
  }
  return chosen.slice(0, count);
}

/* ==========================================================================
CAPÍTULO 1 — niveles originales, dibujados a mano
========================================================================== */

const CHAPTER_ONE = {
  name: 'Umbral de Ceniza',
  subtitle: 'Los primeros pasos del Plano Astral',
  stages: [
    {
      name: 'Umbral de Ceniza',
      subtitle: 'Primer paso del Plano Astral',
      waves: [
        {
          name: 'Avanzada Umbría',
          enemies: [
            foe('Centinela Umbrío', '👁️', 'Oscuridad', 0, 420, 112, 45, 'VANGUARD'),
            foe('Espectro Glacial', '👻', 'Agua', 5, 400, 118, 40, 'CROSS')
          ]
        },
        {
          name: 'Cortejo de Ceniza',
          enemies: [
            foe('Acólita de Ceniza', '🔥', 'Fuego', 2, 480, 126, 52, 'REAR'),
            foe('Guardián de Musgo', '🌿', 'Planta', 4, 560, 118, 64, 'CENTER'),
            foe('Lobo de Escarcha', '🐺', 'Agua', 7, 460, 132, 44, 'BOTTOM')
          ]
        },
        {
          name: 'Trono de Escoria',
          enemies: [
            foe('Heraldo de Ceniza', '🔥', 'Fuego', 0, 520, 132, 50, 'VANGUARD'),
            foe('Coloso de Ceniza', '🗿', 'Fuego', 1, 1150, 168, 88, 'CROSS', true),
            foe('Ecos del Coloso', '🌑', 'Oscuridad', 2, 480, 138, 46, 'TOP')
          ]
        }
      ]
    },
    {
      name: 'Ronda de Brasas',
      subtitle: 'El enemigo empieza a coordinarse',
      waves: [
        {
          name: 'Brasa Errante',
          enemies: [
            foe('Brasa Errante', '🔥', 'Fuego', 1, 460, 120, 48, 'REAR'),
            foe('Sabueso de Humo', '🐺', 'Oscuridad', 6, 430, 128, 42, 'CROSS')
          ]
        },
        {
          name: 'Muralla de Raíces',
          enemies: [
            foe('Guardián de Raíces', '🌿', 'Planta', 3, 600, 124, 70, 'CENTER'),
            foe('Tótem de Savia', '🌳', 'Planta', 8, 520, 116, 60, 'VANGUARD'),
            foe('Gárgola de Piedra', '🗿', 'Planta', 4, 640, 132, 74, 'TOP')
          ]
        },
        {
          name: 'Señor de la Grieta',
          enemies: [
            foe('Custodio de Brasas', '🔥', 'Fuego', 0, 560, 136, 56, 'CROSS'),
            foe('Señor de la Grieta', '🦂', 'Planta', 1, 1280, 172, 92, 'CROSS', true),
            foe('Heraldo de Humo', '🌫️', 'Oscuridad', 5, 520, 140, 50, 'VANGUARD')
          ]
        }
      ]
    },
    {
      name: 'Cripta Helada',
      subtitle: 'El frío castiga a quien se queda quieto',
      waves: [
        {
          name: 'Coro de Almas',
          enemies: [
            foe('Alma Errante', '👻', 'Agua', 2, 500, 128, 58, 'MIDDLE'),
            foe('Lancero de Escarcha', '❄️', 'Agua', 6, 540, 136, 62, 'VANGUARD')
          ]
        },
        {
          name: 'Vigilia de Cristal',
          enemies: [
            foe('Vigía de Cristal', '💠', 'Agua', 0, 620, 138, 74, 'REAR'),
            foe('Oso Polar Espectral', '🐻‍❄️', 'Agua', 4, 700, 146, 80, 'CENTER'),
            foe('Sombra del Hielo', '🌑', 'Oscuridad', 8, 580, 142, 64, 'BOTTOM')
          ]
        },
        {
          name: 'Reina de Escarcha',
          enemies: [
            foe('Escolta Glacial', '❄️', 'Agua', 2, 640, 148, 72, 'VANGUARD'),
            foe('Reina de Escarcha', '👑', 'Agua', 1, 1450, 186, 102, 'CROSS', true),
            foe('Susurro de la Cripta', '👻', 'Oscuridad', 7, 600, 150, 66, 'REAR')
          ]
        }
      ]
    },
    {
      name: 'Velo Astral',
      subtitle: 'La tormenta rompe las columnas',
      waves: [
        {
          name: 'Filo de Vidrio',
          enemies: [
            foe('Filo de Vidrio', '🗡️', 'Luz', 0, 600, 144, 66, 'CROSS'),
            foe('Ave del Velo', '🦅', 'Luz', 5, 560, 150, 58, 'TOP'),
            foe('Chispa Astral', '✨', 'Luz', 8, 540, 148, 60, 'VANGUARD')
          ]
        },
        {
          name: 'Tormenta de Cristales',
          enemies: [
            foe('Cristal Furioso', '💠', 'Luz', 1, 720, 156, 84, 'CENTER'),
            foe('Devorador Menor', '🌌', 'Oscuridad', 4, 820, 164, 90, 'CROSS'),
            foe('Guardia del Velo', '🛡️', 'Luz', 7, 760, 150, 96, 'BOTTOM')
          ]
        },
        {
          name: 'Devorador de Estrellas',
          enemies: [
            foe('Heraldo Astral', '✨', 'Luz', 2, 700, 158, 76, 'VANGUARD'),
            foe('Devorador de Estrellas', '🌌', 'Oscuridad', 1, 1700, 205, 115, 'CROSS', true),
            foe('Eco del Vacío', '🕳️', 'Oscuridad', 6, 700, 160, 72, 'TOP')
          ]
        }
      ]
    },
    {
      name: 'Trono del Eclipse',
      subtitle: 'El último desafío del Capítulo 1',
      waves: [
        {
          name: 'Puerta del Eclipse',
          enemies: [
            foe('Guardián del Umbral', '🗿', 'Planta', 0, 700, 158, 82, 'VANGUARD'),
            foe('Sombra Coronada', '🌒', 'Oscuridad', 4, 680, 166, 74, 'CROSS'),
            foe('Lanza del Eclipse', '⚔️', 'Fuego', 8, 660, 170, 70, 'REAR')
          ]
        },
        {
          name: 'Corte Final',
          enemies: [
            foe('Verdugo del Eclipse', '🪓', 'Oscuridad', 1, 840, 178, 96, 'CENTER'),
            foe('Oráculo Ciego', '👁️', 'Luz', 3, 760, 170, 86, 'REAR'),
            foe('Bestia del Trono', '🐉', 'Fuego', 7, 920, 184, 100, 'BOTTOM')
          ]
        },
        {
          name: 'Eclipse Absoluto',
          enemies: [
            foe('Heraldo del Eclipse', '🌘', 'Oscuridad', 2, 820, 176, 88, 'VANGUARD'),
            foe('Eclipse Absoluto', '🌒', 'Oscuridad', 1, 2050, 236, 132, 'CROSS', true),
            foe('Última Sombra', '🌑', 'Oscuridad', 6, 860, 180, 86, 'TOP')
          ]
        }
      ]
    }
  ]
};

/* ==========================================================================
CAPÍTULOS 2 A 5 — bolsas de enemigos de cada zona
========================================================================== */

/**
 * Cada capítulo define enemigos normales, enemigos de élite, un jefe y los
 * nombres de sus oleadas. Las estadísticas son la base: el multiplicador del
 * nivel las escala después.
 */
const CHAPTER_POOLS = [
  {
    name: 'Fragua de Escoria',
    subtitle: 'El hierro responde al fuego del enemigo',
    regular: [
      ['Brasa Errante', '🔥', 'Fuego', 460, 120, 48, 'REAR'],
      ['Sabueso de Humo', '🐺', 'Oscuridad', 430, 128, 42, 'CROSS'],
      ['Guardián de Raíces', '🌿', 'Planta', 600, 124, 70, 'CENTER'],
      ['Tótem de Savia', '🌳', 'Planta', 520, 116, 60, 'VANGUARD'],
      ['Gárgola de Piedra', '🗿', 'Planta', 640, 132, 74, 'TOP'],
      ['Heraldo de Humo', '🌫️', 'Oscuridad', 520, 140, 50, 'VANGUARD']
    ],
    elites: [
      ['Custodio de Brasas', '🔥', 'Fuego', 760, 150, 78, 'VANGUARD'],
      ['Señor de la Grieta', '🦂', 'Planta', 880, 158, 86, 'CROSS'],
      ['Yunque Viviente', '⚒️', 'Fuego', 840, 154, 92, 'CENTER']
    ],
    boss: ['Fragua Colosal', '🌋', 'Fuego', 1250, 178, 96, 'CROSS'],
    waves: [
      'Brasa Errante',
      'Muralla de Raíces',
      'Empuje de Escoria',
      'Yunque de Guerra',
      'Fundición Helada',
      'Corazón de la Fragua'
    ]
  },
  {
    name: 'Marea de Cristal',
    subtitle: 'El agua rompe la formación y el cristal la congela',
    regular: [
      ['Alma Errante', '👻', 'Agua', 500, 128, 58, 'MIDDLE'],
      ['Lancero de Escarcha', '❄️', 'Agua', 540, 136, 62, 'VANGUARD'],
      ['Vigía de Cristal', '💠', 'Agua', 620, 138, 74, 'REAR'],
      ['Oso Polar Espectral', '🐻‍❄️', 'Agua', 700, 146, 80, 'CENTER'],
      ['Sirena de Marea', '🧜', 'Agua', 580, 142, 64, 'BOTTOM'],
      ['Chispa Astral', '✨', 'Luz', 560, 148, 60, 'VANGUARD']
    ],
    elites: [
      ['Reina de Escarcha', '👑', 'Agua', 900, 162, 90, 'CROSS'],
      ['Devorador Menor', '🌌', 'Oscuridad', 860, 166, 88, 'CENTER'],
      ['Cristal Furioso', '💠', 'Luz', 820, 158, 96, 'REAR']
    ],
    boss: ['Leviatán de Cristal', '🐋', 'Agua', 1400, 188, 102, 'CROSS'],
    waves: [
      'Coro de Almas',
      'Vigilia de Cristal',
      'Marea Alta',
      'Bajo la Escarcha',
      'Corriente Rota',
      'Garganta del Leviatán'
    ]
  },
  {
    name: 'Velo Astral',
    subtitle: 'La luz y el vacío se disputan el tablero',
    regular: [
      ['Filo de Vidrio', '🗡️', 'Luz', 600, 144, 66, 'CROSS'],
      ['Ave del Velo', '🦅', 'Luz', 560, 150, 58, 'TOP'],
      ['Guardia del Velo', '🛡️', 'Luz', 760, 150, 96, 'BOTTOM'],
      ['Sombra del Hielo', '🌑', 'Oscuridad', 580, 142, 64, 'BOTTOM'],
      ['Eco del Vacío', '🕳️', 'Oscuridad', 700, 160, 72, 'TOP'],
      ['Oráculo Ciego', '👁️', 'Luz', 680, 156, 78, 'REAR']
    ],
    elites: [
      ['Tormenta de Cristales', '💠', 'Luz', 900, 170, 94, 'CENTER'],
      ['Verdugo del Velo', '🪓', 'Oscuridad', 940, 174, 98, 'CENTER'],
      ['Bestia del Trono', '🐉', 'Fuego', 980, 180, 100, 'BOTTOM']
    ],
    boss: ['Devorador de Estrellas', '🌌', 'Oscuridad', 1520, 198, 110, 'CROSS'],
    waves: [
      'Filo de Vidrio',
      'Tormenta de Cristales',
      'Costura del Velo',
      'Eco del Vacío',
      'Corte Astral',
      'Banquete de Estrellas'
    ]
  },
  {
    name: 'Trono del Eclipse',
    subtitle: 'El último sello del Acto I',
    regular: [
      ['Guardián del Umbral', '🗿', 'Planta', 700, 158, 82, 'VANGUARD'],
      ['Sombra Coronada', '🌒', 'Oscuridad', 680, 166, 74, 'CROSS'],
      ['Lanza del Eclipse', '⚔️', 'Fuego', 660, 170, 70, 'REAR'],
      ['Heraldo del Eclipse', '🌘', 'Oscuridad', 820, 176, 88, 'VANGUARD'],
      ['Última Sombra', '🌑', 'Oscuridad', 860, 180, 86, 'TOP'],
      ['Coro del Eclipse', '🎭', 'Oscuridad', 780, 172, 90, 'MIDDLE']
    ],
    elites: [
      ['Verdugo del Eclipse', '🪓', 'Oscuridad', 1000, 186, 104, 'CENTER'],
      ['Oráculo del Eclipse', '👁️', 'Luz', 960, 182, 112, 'REAR'],
      ['Bestia del Trono', '🐉', 'Fuego', 1040, 192, 106, 'BOTTOM']
    ],
    boss: ['Eclipse Absoluto', '🌒', 'Oscuridad', 1650, 208, 120, 'CROSS'],
    waves: [
      'Puerta del Eclipse',
      'Corte Final',
      'Sello Roto',
      'Vigilia del Trono',
      'Última Sombra',
      'Eclipse Absoluto'
    ]
  }
];

const ROMAN = ['I', 'II', 'III', 'IV', 'V'];

/** Convierte una plantilla compacta en un enemigo. */
function makeFoe(row, pos) {
  return foe(row[0], row[1], row[2], pos, row[3], row[4], row[5], row[6]);
}

/**
 * Construye las tres oleadas de un nivel de un capítulo generado.
 * `levelIndex` va de 0 a 4 y decide el tamaño y la fuerza.
 */
function buildWaves(pool, levelIndex) {
  const isBossLevel = levelIndex === 4;
  const sizes = levelIndex === 0 ? [2, 3, 3] : levelIndex === 1 ? [2, 3, 3] : [3, 3, 3];
  const waves = [];

  for (let w = 0; w < 3; w++) {
    const count = sizes[w];
    const positions = pickPositions(count, levelIndex * 3 + w);
    const enemies = [];
    const isLast = w === 2;

    const escortPositions = positions.filter((p) => p !== 4);

    for (let i = 0; i < count; i++) {
      const pos = positions[i];
      if (isLast && isBossLevel) {
        // Jefe en el centro de la última oleada, con dos élites de escolta.
        if (i === 0) enemies.push(makeFoe(pool.boss, 4));
        else {
          const elite = pool.elites[(levelIndex + w + i) % pool.elites.length];
          enemies.push(makeFoe(elite, escortPositions[i - 1] ?? pos));
        }
      } else if (isLast || (levelIndex >= 2 && w === 1)) {
        const elite = pool.elites[(levelIndex + w + i) % pool.elites.length];
        enemies.push(makeFoe(elite, pos));
      } else {
        const regular = pool.regular[(levelIndex * 2 + w + i) % pool.regular.length];
        enemies.push(makeFoe(regular, pos));
      }
    }

    waves.push({
      name: pool.waves[(levelIndex * 2 + w) % pool.waves.length],
      enemies
    });
  }

  return waves;
}

/** Recompensa de un nivel según su posición global en el acto. */
function stageReward(globalIndex) {
  return {
    gold: 220 + globalIndex * 65,
    gems: 55 + globalIndex * 15,
    essence: 2 + Math.floor(globalIndex / 3)
  };
}

/* ==========================================================================
MONTAJE DEL ACTO
========================================================================== */

const ACT_ONE_NAME = 'El Pliegue de Ceniza';
const ACT_ONE_SUBTITLE =
  'La grieta que abrió el Plano Astral. Cinco capítulos hasta el Trono del Eclipse.';

/** Capítulos del Acto I, ya con sus 5 niveles cada uno. */
function buildActOneChapters() {
  const chapters = [];

  // Capítulo 1: niveles originales.
  chapters.push({
    name: CHAPTER_ONE.name,
    subtitle: CHAPTER_ONE.subtitle,
    stages: CHAPTER_ONE.stages
  });

  // Capítulos 2 a 5: generados desde su bolsa de enemigos.
  for (const pool of CHAPTER_POOLS) {
    const stages = [];
    for (let levelIndex = 0; levelIndex < 5; levelIndex++) {
      stages.push({
        name: pool.waves[levelIndex % pool.waves.length],
        subtitle: `${pool.name} · Nivel ${levelIndex + 1}`,
        waves: buildWaves(pool, levelIndex)
      });
    }
    chapters.push({ name: pool.name, subtitle: pool.subtitle, stages });
  }

  return chapters;
}

/** Niveles planos del Acto I, con sus datos de acto y capítulo. */
export const STAGE_LEVELS = [];
/** Actos con sus capítulos y los índices de sus niveles. */
export const ACTS = [];

{
  const actIndex = 0;
  const chapters = buildActOneChapters();
  const act = {
    index: actIndex,
    number: actIndex + 1,
    name: `Acto ${ROMAN[actIndex]}: ${ACT_ONE_NAME}`,
    subtitle: ACT_ONE_SUBTITLE,
    chapters: []
  };

  chapters.forEach((chapter, chapterIndex) => {
    const chapterObj = {
      index: chapterIndex,
      actIndex,
      number: chapterIndex + 1,
      name: `Capítulo ${chapterIndex + 1}: ${chapter.name}`,
      subtitle: chapter.subtitle,
      stages: []
    };

    chapter.stages.forEach((stageCfg, levelIndex) => {
      const globalIndex = chapterIndex * 5 + levelIndex;
      const stage = {
        id: `a${actIndex + 1}c${chapterIndex + 1}l${levelIndex + 1}`,
        code: `${actIndex + 1}-${chapterIndex + 1}-${levelIndex + 1}`,
        index: globalIndex,
        actIndex,
        chapterIndex,
        levelIndex,
        actName: act.name,
        chapterName: chapterObj.name,
        label: `Acto ${ROMAN[actIndex]} · Capítulo ${chapterIndex + 1} · Nivel ${levelIndex + 1}`,
        name: stageCfg.name,
        subtitle: stageCfg.subtitle,
        difficulty: Math.min(5, chapterIndex + 1),
        multiplier: stageMultiplier(actIndex, chapterIndex, levelIndex),
        reward: stageReward(globalIndex),
        waves: stageCfg.waves
      };
      STAGE_LEVELS.push(stage);
      chapterObj.stages.push(stage);
    });

    act.chapters.push(chapterObj);
  });

  ACTS.push(act);
}

/** Índice del nivel dentro de STAGE_LEVELS, o -1 si no existe. */
export function getStageIndexById(stageId) {
  return STAGE_LEVELS.findIndex((s) => s.id === stageId);
}

/**
 * Un nivel está desbloqueado si es el primero del acto o si el nivel anterior
 * ya está completado.
 */
export function isStageUnlocked(index, clearedStageIds = []) {
  if (!Number.isInteger(index) || index < 0 || index >= STAGE_LEVELS.length) return false;
  if (index === 0) return true;
  return clearedStageIds.includes(STAGE_LEVELS[index - 1].id);
}
