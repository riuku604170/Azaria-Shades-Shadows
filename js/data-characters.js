/**
 * DATA-CHARACTERS.JS
 * Catálogo maestro de personajes, estadísticas base, habilidades y escenas de vínculo.
 * Aquí es donde irás sustituyendo e incorporando tus propios personajes, artes y lore.
 */

export const CHARACTER_POOL = [
  {
    id: 'char_seraphina',
    name: 'Seraphina',
    title: 'Portadora del Alba',
    rarity: 'SSR',
    element: 'Luz',
    avatar: '👼',
    baseHp: 420,
    baseAtk: 95,
    skillName: 'Juicio Prisma',
    skillDesc: 'Inflige daño sagrado en cruz sobre el tablero enemigo.',
    lobbyQuote: 'Mientras la luz del plano astral siga brillando, protegeré tu vanguardia.',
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
    baseHp: 360,
    baseAtk: 118,
    skillName: 'Eclipse Carmesí',
    skillDesc: 'Golpea con precisión letal la fila frontal enemiga.',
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
    id: 'char_lyra',
    name: 'Lyra',
    title: 'Valkiria de Escarcha',
    rarity: 'SR',
    element: 'Agua',
    avatar: '🧜‍♀️',
    baseHp: 390,
    baseAtk: 78,
    skillName: 'Lanza Glacial',
    skillDesc: 'Ataque perforante que atraviesa una columna completa.',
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
    id: 'char_ignis',
    name: 'Ignis',
    title: 'Chispa Indómita',
    rarity: 'R',
    element: 'Fuego',
    avatar: '🦊',
    baseHp: 310,
    baseAtk: 68,
    skillName: 'Zarpazo Ígneo',
    skillDesc: 'Ataque rápido a un objetivo cercano.',
    lobbyQuote: '¡Vamos, vamos! ¡No dejemos que los enemigos se queden quietos!',
    intimacyScenes: [
      {
        level: 1,
        title: 'Capítulo I: Cola Inquieta',
        text: 'Ignis agita su cola con entusiasmo al verte entrar. "¡Sabía que vendrías a verme primero!"'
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