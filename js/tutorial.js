/**
 * TUTORIAL.JS
 * Tutorial guiado: resalta los elementos reales de cada pantalla y explica
 * paso a paso cómo se juega. No bloquea los clics: el jugador puede probar
 * mientras lee.
 */

const STEPS = [
  {
    screen: 'guide',
    selector: '.guide-tabs',
    title: 'Tutorial guiado',
    text: 'Te enseño el juego pantalla por pantalla. Pulsa <strong>Siguiente</strong> para avanzar y <strong>Salir</strong> para cortar cuando quieras. La primera parada abre una expedición de práctica.'
  },
  {
    screen: 'home',
    selector: '.quick-grid',
    title: 'Pantalla de inicio',
    text: '<strong>Expedición Táctica</strong> abre la lista de 5 niveles de combate. <strong>Portal de Invocación</strong> recluta guardianas. <strong>Cuartel</strong> prepara tu formación. <strong>Vínculos</strong> sube el afecto de cada una.'
  },
  {
    screen: 'combat',
    battle: true,
    selector: '#ally-grid',
    title: 'Tu tablero 3×3',
    text: 'Esta es una <strong>batalla de práctica aislada</strong>: no gasta niveles ni da recompensas. Cada columna da un bono fijo: izquierda <strong>DEF +5%</strong>, centro <strong>CUR +5%</strong>, derecha <strong>ATK +5%</strong>. Un toque en una aliada hace su ataque normal y le suma <strong>+3 SP</strong>.'
  },
  {
    screen: 'combat',
    selector: '#enemy-grid',
    title: 'Elegir objetivo',
    text: 'Toca un enemigo para marcarlo. Sobre cada aliada verás el daño previsto: <strong>MÁS</strong> es la mejor atacante y <strong>MENOS</strong> la peor. Toca otra vez para quitar la marca.'
  },
  {
    screen: 'combat',
    selector: '#combat-skills-bar',
    title: 'Órdenes del escuadrón',
    text: 'Desde aquí das cada orden: <strong>Atacar</strong>, <strong>Definitiva</strong> (gasta SP), <strong>+50%</strong> (Charge: el siguiente golpe pega más y recibes menos daño) y <strong>Mover</strong>.'
  },
  {
    screen: 'combat',
    selector: '#btn-end-turn',
    title: 'Cerrar el turno',
    text: 'Con <strong>Finalizar Fase</strong> termina tu turno. Mientras baja la vida del enemigo salen partículas; al cerrar el turno se vuelven orbes que vuelan a tu equipo y reparten HP y SP. Si dos aliadas golpean al mismo enemigo con menos de <strong>220 ms</strong> de diferencia, se activa <strong>FUSION</strong>.'
  },
  {
    screen: 'gacha',
    selector: '.gacha-buttons',
    title: 'Invocar guardianas',
    text: 'Una invocación cuesta <strong>300 💎</strong> y diez cuestan <strong>2.700 💎</strong>. Los botones de arriba abren las probabilidades y tu historial de tiradas.'
  },
  {
    screen: 'roster',
    selector: '#formation-editor-panel',
    title: 'Cuartel y formación',
    text: 'Aquí eliges qué unidades entran al tablero y en qué casilla. También subes su <strong>nivel</strong> con oro y sus <strong>estrellas</strong> con fragmentos. La unidad marcada como Líder da su aura a todo el equipo.'
  },
  {
    screen: 'intimacy',
    selector: '#intimacy-grid',
    title: 'Santuario de Vínculos',
    text: 'Gasta <strong>Esencia de Vínculo</strong> para subir la afinidad. Cada nivel de intimidad da <strong>+5%</strong> a sus estadísticas y abre escenas personales.'
  },
  {
    screen: 'guide',
    selector: '#guide-container',
    title: 'Fin del tutorial',
    text: 'Ya sabes lo básico. Esta guía guarda todos los detalles por capítulos: oleadas, elemento, terreno y progresión. ¡A jugar!'
  }
];

let ui = null;
let index = 0;
let active = false;
let stepToken = 0;
let navigatorFn = null;
let battleStarter = null;
let trackedEl = null;
let currentScreen = null;

const MOBILE_MAX = 720;

function ensureUi() {
  if (ui && document.body.contains(ui.layer)) return ui;

  const layer = document.createElement('div');
  layer.id = 'tutorial-layer';
  layer.className = 'tutorial-layer';
  layer.innerHTML = `
    <div class="tutorial-hole hidden" aria-hidden="true"></div>
    <section class="tutorial-card" role="dialog" aria-modal="false" aria-live="polite">
      <span class="tutorial-step"></span>
      <h3 class="tutorial-title"></h3>
      <p class="tutorial-text"></p>
      <div class="tutorial-actions">
        <button type="button" class="btn-ghost tut-prev">← Anterior</button>
        <button type="button" class="btn-primary tut-next">Siguiente →</button>
        <button type="button" class="btn-ghost tut-skip">Salir</button>
      </div>
    </section>
  `;
  document.body.appendChild(layer);

  ui = {
    layer,
    hole: layer.querySelector('.tutorial-hole'),
    card: layer.querySelector('.tutorial-card'),
    stepLabel: layer.querySelector('.tutorial-step'),
    title: layer.querySelector('.tutorial-title'),
    text: layer.querySelector('.tutorial-text'),
    prev: layer.querySelector('.tut-prev'),
    next: layer.querySelector('.tut-next'),
    skip: layer.querySelector('.tut-skip')
  };

  ui.prev.addEventListener('click', () => showStep(index - 1));
  ui.next.addEventListener('click', () => {
    if (index >= STEPS.length - 1) closeTutorial();
    else showStep(index + 1);
  });
  ui.skip.addEventListener('click', closeTutorial);

  window.addEventListener('resize', reposition);
  window.addEventListener('scroll', reposition, true);
  return ui;
}

function findVisible(selector) {
  if (!selector) return null;
  const nodes = document.querySelectorAll(selector);
  for (const node of nodes) {
    const rect = node.getBoundingClientRect();
    if (node.isConnected && rect.width > 2 && rect.height > 2) return node;
  }
  return null;
}

async function waitForElement(selector, timeoutMs = 2800) {
  const start = Date.now();
  for (;;) {
    const found = findVisible(selector);
    if (found) return found;
    if (Date.now() - start > timeoutMs) return null;
    await new Promise((resolve) => setTimeout(resolve, 90));
  }
}

function updateCardPosition(rect) {
  if (!ui) return;
  const card = ui.card;

  if (!rect) {
    card.classList.remove('dock-top');
    card.style.left = '50%';
    card.style.top = '50%';
    card.style.bottom = 'auto';
    card.style.transform = 'translate(-50%, -50%)';
    card.style.width = window.innerWidth > MOBILE_MAX ? '340px' : '';
    return;
  }

  card.style.transform = 'none';

  if (window.innerWidth <= MOBILE_MAX) {
    card.style.left = '';
    card.style.top = '';
    card.style.bottom = '';
    card.style.width = '';
    // La tarjeta se coloca en el lado contrario al elemento resaltado
    const dockTop = rect.top + rect.height / 2 > window.innerHeight / 2;
    card.classList.toggle('dock-top', dockTop);
    return;
  }

  card.classList.remove('dock-top');

  card.style.width = '340px';
  const margin = 12;
  const cardW = card.offsetWidth;
  const cardH = card.offsetHeight;
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  let left = rect.left + rect.width / 2 - cardW / 2;
  left = Math.max(margin, Math.min(left, vw - cardW - margin));

  let top = rect.bottom + 14;
  if (top + cardH > vh - margin) top = rect.top - cardH - 14;
  if (top < margin) top = Math.max(margin, Math.min(vh - cardH - margin, rect.bottom - cardH - 14));

  // Si la tarjeta tapa el elemento resaltado, la muevo al lado libre de la pantalla
  const rectRight = rect.right ?? rect.left + rect.width;
  const overlapsTarget = top < rect.bottom && top + cardH > rect.top && left < rectRight && left + cardW > rect.left;
  if (overlapsTarget) {
    left = rect.left + rect.width / 2 > vw / 2 ? margin : vw - cardW - margin;
    top = Math.max(margin, Math.min(top, vh - cardH - margin));
  }

  card.style.left = `${left}px`;
  card.style.top = `${top}px`;
  card.style.bottom = 'auto';
}

function reposition() {
  if (!ui || !active) return;
  const el = trackedEl && trackedEl.isConnected ? trackedEl : null;
  const rect = el ? el.getBoundingClientRect() : null;

  if (!rect) {
    ui.hole.classList.add('hidden');
    updateCardPosition(null);
    return;
  }

  const pad = 6;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const left = Math.max(2, Math.min(rect.left - pad, vw - 4));
  const top = Math.max(2, Math.min(rect.top - pad, vh - 4));
  const width = Math.max(8, Math.min(rect.width + pad * 2, vw - left - 2));
  const height = Math.max(8, Math.min(rect.height + pad * 2, vh - top - 2));

  ui.hole.style.left = `${left}px`;
  ui.hole.style.top = `${top}px`;
  ui.hole.style.width = `${width}px`;
  ui.hole.style.height = `${height}px`;
  ui.hole.classList.remove('hidden');

  updateCardPosition({ left, top, width, height, bottom: top + height, right: left + width });
}

function renderStep(indexToShow) {
  const step = STEPS[indexToShow];
  ui.stepLabel.textContent = `Paso ${indexToShow + 1} de ${STEPS.length}`;
  ui.title.textContent = step.title;
  ui.text.innerHTML = step.text;
  ui.prev.disabled = indexToShow === 0;
  ui.next.textContent = indexToShow === STEPS.length - 1 ? 'Terminar ✓' : 'Siguiente →';
}

async function showStep(nextIndex) {
  if (!active) return;
  index = Math.max(0, Math.min(STEPS.length - 1, nextIndex));
  const step = STEPS[index];
  const token = ++stepToken;

  renderStep(index);

  if (step.battle && battleStarter) {
    currentScreen = step.screen;
    battleStarter();
  } else if (step.screen && navigatorFn && step.screen !== currentScreen) {
    currentScreen = step.screen;
    navigatorFn(step.screen);
  }

  // Mientras se busca el elemento, la tarjeta se queda centrada
  trackedEl = null;
  reposition();

  const el = await waitForElement(step.selector);
  if (!active || token !== stepToken) return;

  if (el) {
    const mobile = window.innerWidth <= MOBILE_MAX;
    el.scrollIntoView({ block: mobile ? 'start' : 'center', inline: 'nearest' });
    if (mobile) window.scrollBy(0, -72);
    trackedEl = el;
  }
  reposition();
}

/**
 * Arranca el tutorial desde el primer paso.
 * @param {{ navigate?: (screen: string) => void, startBattle?: () => void }} options
 */
export function startTutorial(options = {}) {
  navigatorFn = typeof options.navigate === 'function' ? options.navigate : null;
  battleStarter = typeof options.startBattle === 'function' ? options.startBattle : null;
  currentScreen = null;
  ensureUi();
  active = true;
  document.body.classList.add('tutorial-active');
  showStep(0);
}

/**
 * Cierra el tutorial y limpia la capa visual.
 */
export function closeTutorial() {
  stopTutorial();
}

export function stopTutorial() {
  active = false;
  stepToken += 1;
  trackedEl = null;
  document.body.classList.remove('tutorial-active');
  if (ui && ui.layer && ui.layer.parentNode) {
    window.removeEventListener('resize', reposition);
    window.removeEventListener('scroll', reposition, true);
    ui.layer.parentNode.removeChild(ui.layer);
  }
  ui = null;
}

export function isTutorialActive() {
  return active;
}
