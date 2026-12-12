/**
 * MAIN.JS
 * Inicializa la aplicación, conecta la navegación entre pantallas y enlaza
 * los eventos de combate (Fase, Auto), invocación gacha y guardado de partida.
 */

import {
  resetState,
  exportSaveToFile,
  importSaveFromFile,
  getActiveTeamMembers,
  ensureActiveTeamNotEmpty,
  getState,
  markStageCleared
} from './state.js?v=2026-12-12a7';
import { isStageUnlocked } from './data-stages.js?v=2026-12-12a7';
import {
  startBattle,
  startTutorialBattle,
  executeEndTurn,
  toggleAuto,
  abortBattle,
  STAGE_LEVELS
} from './combat.js?v=2026-12-12a7';
import {
  performGachaPull,
  getGachaRates,
  getGachaHistory,
  SINGLE_COST,
  TEN_COST,
  PITY_LIMIT,
  SR_PITY_LIMIT,
  BASE_RATES,
  RARITY_ORDER,
  HEARTS_BY_RARITY
} from './gacha.js?v=2026-12-12a7';
import { unlockAudio, toggleSound, isSoundEnabled, playUiClick, playGachaPull, playNav, playError } from './sfx.js?v=2026-12-12a7';
import { renderGuideScreen } from './guide.js?v=2026-12-12a7';
import { startTutorial } from './tutorial.js?v=2026-12-12a7';
import {
  updateTopBar,
  renderLobbySecretary,
  renderRoster,
  renderIntimacyScreen,
  renderCombatField,
  clearCombatPresentation,
  renderStageSelect,
  playGachaReveal,
  showModal
} from './ui.js?v=2026-12-12a7';

let currentScreenName = 'home';

/**
 * Muestra la lista de niveles o el tablero de combate.
 */
function setCombatView(mode) {
  const stage = document.getElementById('combat-stage-select');
  const battle = document.getElementById('combat-battle-view');
  if (stage) stage.classList.toggle('hidden', mode !== 'stage');
  if (battle) battle.classList.toggle('hidden', mode !== 'battle');
  // El modo compacto de pantalla completa solo se usa dentro de una batalla.
  // La lista de niveles se ve como el resto de pantallas.
  document.body.classList.toggle('combat-active', mode === 'battle');
}

/**
 * Cierra el combate de un nivel y entrega sus recompensas.
 */
function finishLevel(levelIndex, victory, overkillBonus) {
  updateTopBar();
  const level = STAGE_LEVELS[levelIndex] || STAGE_LEVELS[0];
  const reward = level.reward;
  const hadCleared = Boolean(getState().clearedStages.includes(level.id));
  if (victory) markStageCleared(level.id);
  const nextLevel = STAGE_LEVELS[levelIndex + 1];
  const unlockLine =
    victory && nextLevel && !hadCleared
      ? `<p>🔓 Se desbloqueó el nivel <strong>${nextLevel.code}: ${nextLevel.name}</strong>.</p>`
      : victory && !nextLevel
      ? '<p>🏆 Has completado todos los niveles de este acto.</p>'
      : '';
  const rewardHtml = victory
    ? `<p>Nivel <strong>${level.code}: ${level.name}</strong> superado.${overkillBonus ? ' Completaste una barra de <strong>🔥 OVERKILL</strong> y su botín extra ya se repartió.' : ''}</p>
       <p><strong>Recompensas:</strong> +${reward.gold} 💰 Oro, +${reward.gems} 💎 Cristales, +${reward.essence} 💗 Esencia.</p>
       ${unlockLine}`
    : '<p>Tus unidades han caído. Sube su nivel en el Cuartel o sube la afinidad en Vínculos y vuelve a intentarlo.</p>';

  showModal(victory ? '¡Victoria en el Plano Astral!' : 'Retirada Táctica', rewardHtml);
  navigateTo('home');
}

/**
 * Arranca un nivel concreto del combate.
 */
function startLevel(levelIndex) {
  const level = STAGE_LEVELS[levelIndex];
  if (!level || !isStageUnlocked(levelIndex, getState().clearedStages)) {
    showModal(
      'Nivel bloqueado',
      '<p>Primero debes completar el nivel anterior. Los niveles se abren en orden.</p>'
    );
    return;
  }
  if (getActiveTeamMembers().length === 0) {
    showModal('Equipo vacío', '<p>Tu equipo activo no tiene unidades. Entra en el Cuartel y despliega al menos una.</p>');
    return;
  }
  setCombatView('battle');
  startBattle(
    renderCombatField,
    (victory, overkillBonus) => finishLevel(levelIndex, victory, overkillBonus),
    { levelIndex }
  );
}

/**
 * Cambia de pantalla activa y actualiza su contenido.
 */
function navigateTo(screenName, options = {}) {
  playNav();

  // Al salir del Cuartel, un equipo vacío devuelve al último equipo lleno.
  if (currentScreenName === 'roster' && screenName !== 'roster') {
    ensureActiveTeamNotEmpty();
  }

  if (screenName !== 'combat') {
    abortBattle();
    clearCombatPresentation();
  }

  // La batalla activa el modo compacto; la lista de niveles no.
  document.body.classList.remove('combat-active');

  document.querySelectorAll('.screen').forEach((s) => s.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.nav === screenName);
  });

  const target = document.getElementById(`screen-${screenName}`);
  if (target) target.classList.add('active');

  currentScreenName = screenName;
  updateTopBar();

  if (screenName === 'home') renderLobbySecretary();
  if (screenName === 'roster') renderRoster();
  if (screenName === 'intimacy') renderIntimacyScreen();
  if (screenName === 'guide') renderGuideScreen();
  if (screenName === 'combat') {
    if (options.tutorial) {
      // El tutorial juega su propia batalla de práctica, sin lista de niveles.
      abortBattle();
      setCombatView('battle');
      startTutorialBattle(renderCombatField, () => {});
    } else {
      abortBattle();
      setCombatView('stage');
      renderStageSelect(startLevel);
    }
  }
}

/**
 * Inicializa todos los listeners al cargar el DOM.
 */
document.addEventListener('DOMContentLoaded', () => {
  // Un fallo al pintar la pantalla no debe dejar sin eventos al resto de botones.
  try {
    updateTopBar();
    renderLobbySecretary();
  } catch (err) {
    console.error('No se pudo pintar la pantalla de inicio:', err);
  }

  // El audio del navegador necesita un primer gesto del usuario
  document.addEventListener('pointerdown', unlockAudio, { once: true });

  const soundBtn = document.getElementById('btn-sound-toggle');
  const refreshSoundBtn = () => {
    if (!soundBtn) return;    soundBtn.textContent = isSoundEnabled() ? '🔊 Sonido' : '🔇 Silenciado';
  };
  refreshSoundBtn();
  if (soundBtn) {
    soundBtn.addEventListener('click', () => {
      toggleSound();
      refreshSoundBtn();
    });
  }

  // Navegación desde barra inferior y tarjetas del lobby
  document.querySelectorAll('[data-nav]').forEach((el) => {
    el.addEventListener('click', () => navigateTo(el.dataset.nav));
  });

  // Atajo del menú principal al panel de códigos de la Guía
  const codesBtn = document.getElementById('btn-open-codes');
  if (codesBtn) {
    codesBtn.addEventListener('click', () => {
      navigateTo('guide');
      renderGuideScreen('codes');
    });
  }

  // Tutorial guiado lanzado desde la Guía
  const tutorialBtn = document.getElementById('btn-start-tutorial');
  if (tutorialBtn) {
    tutorialBtn.addEventListener('click', () =>
      startTutorial({
        navigate: navigateTo,
        startBattle: () => navigateTo('combat', { tutorial: true })
      })
    );
  }

  // Controles de combate
  document.getElementById('btn-end-turn').addEventListener('click', executeEndTurn);
  document.getElementById('btn-auto-combat').addEventListener('click', toggleAuto);

  // Pantalla completa real (F11 o el botón del cabecero de combate)
  const fullscreenBtn = document.getElementById('btn-fullscreen');
  if (fullscreenBtn) {
    fullscreenBtn.addEventListener('click', async () => {
      try {
        if (!document.fullscreenElement) {
          await document.documentElement.requestFullscreen();
        } else {
          await document.exitFullscreen();
        }
      } catch (err) {
        showModal(
          'Pantalla completa',
          '<p>Tu navegador no permite la pantalla completa automática. Pulsa <strong>F11</strong>.</p>'
        );
      }
    });

    document.addEventListener('fullscreenchange', () => {
      fullscreenBtn.textContent = document.fullscreenElement
        ? '⛶ Salir de pantalla completa'
        : '⛶ Pantalla completa';
    });
  }
  document.getElementById('btn-flee-combat').addEventListener('click', () => {
    abortBattle();
    navigateTo('home');
  });

  // Controles de Gacha
  const handlePull = (count) => {
    var res = performGachaPull(count);
    if (!res.ok) {
      playError();
      showModal('Cristales insuficientes', `<p>${res.error}</p>`);
      return;
    }
    playGachaPull();
    updateTopBar();
    playGachaReveal(res.results, updateTopBar);
  };

  document.getElementById('btn-pull-1').addEventListener('click', () => handlePull(1));
  document.getElementById('btn-pull-10').addEventListener('click', () => handlePull(10));

  // Panel único del banner con dos pestañas: Reglas e Historial.
  const buildRulesTab = () => {
    const chances = new Map(getGachaRates().map((r) => [r.character.id, r.chance]));
    const groups = RARITY_ORDER.map((rarity) => {
      const chars = getGachaRates()
        .map((r) => r.character)
        .filter((c) => c.rarity === rarity);
      const rows = chars
        .map(
          (c) => `
          <div class="gacha-rate-row" data-element="${c.element}">
            <strong>${c.avatar} ${c.name}</strong>
            <span class="gacha-rate-type">${c.element}</span>
            <span class="gacha-rate-pct">${(chances.get(c.id) || 0).toFixed(2)}%</span>
          </div>`
        )
        .join('');
      return `
        <section class="gacha-rarity-group">
          <h4 class="gacha-rarity-head">
            <span class="rarity-badge rarity-${rarity}">${rarity}</span>
            <span>${BASE_RATES[rarity]}% por tirada · +${HEARTS_BY_RARITY[rarity]} 💗</span>
          </h4>
          <div class="gacha-rates">${rows}</div>
        </section>`;
    }).join('');

    return `
      <ul class="gacha-rules">
        <li>Coste: <strong>${SINGLE_COST} 💎</strong> por 1 invocación y <strong>${TEN_COST} 💎</strong> por 10.</li>
        <li>Probabilidades: <strong>SSR 5%</strong> · <strong>SR 20%</strong> · <strong>R 75%</strong>.</li>
        <li>Pity: la tirada <strong>${PITY_LIMIT}</strong> sin SSR garantiza una SSR y reinicia el contador.</li>
        <li>Mini-pity: dentro de cada <strong>${SR_PITY_LIMIT}</strong> tiradas seguidas hay al menos un <strong>SR</strong> asegurado.</li>
        <li>Cada tirada es independiente: un personaje puede volver a salir en la misma tirada múltiple.</li>
        <li>Cada invocación da <strong>Corazones</strong> según su rareza, sea nueva o repetida: R +5 💗, SR +10 💗 y SSR +15 💗.</li>
        <li>Los duplicados dan además <strong>Fragmentos de Ascensión</strong>. Si el personaje ya está al máximo, o ya tiene los fragmentos para llegar, devuelve <strong>Gemas</strong>.</li>
      </ul>
      <div class="gacha-rarity-groups">${groups}</div>`;
  };

  const buildHistoryTab = () => {
    const pulls = getGachaHistory();
    if (pulls.length === 0) {
      return '<p class="gacha-empty">Todavía no has invocado en este banner.</p>';
    }
    return pulls
      .map((pull) => {
        const shards = pull.results.reduce((n, r) => n + (r.shards || 0), 0);
        const gems = pull.results.reduce((n, r) => n + (r.gems || 0), 0);
        const hearts = pull.results.reduce((n, r) => n + (r.hearts || 0), 0);
        const date = new Date(pull.at).toLocaleString('es-ES', {
          day: '2-digit',
          month: '2-digit',
          hour: '2-digit',
          minute: '2-digit'
        });
        const chips = pull.results
          .map((r) => {
            const extra = r.isNew
              ? '✨ Nueva'
              : r.gems > 0
              ? `+${r.gems} 💎`
              : `+${r.shards} 🧩`;
            return `<span class="gacha-history-chip" data-element="${r.element}">
              <span class="rarity-badge rarity-${r.rarity}">${r.rarity}</span>
              <strong>${r.name}</strong>
              <small>${extra} · +${r.hearts || 0} 💗</small>
            </span>`;
          })
          .join('');
        return `<section class="gacha-history-pull">
          <header class="gacha-history-pull-head">
            <strong>Tirada x${pull.count}</strong>
            <small>${date}</small>
            <span class="gacha-history-totals">+${hearts} 💗${shards ? ` · +${shards} 🧩` : ''}${gems ? ` · +${gems} 💎` : ''}</span>
          </header>
          <div class="gacha-history-chars">${chips}</div>
        </section>`;
      })
      .join('');
  };

  const openGachaPanel = (activeTab = 'rules') => {
    showModal(
      '✨ Banner Estelar: Ecos del Crepúsculo',
      `<div class="gacha-panel">
        <div class="gacha-tabs" role="tablist">
          <button class="gacha-tab" type="button" data-tab="rules">ℹ️ Reglas</button>
          <button class="gacha-tab" type="button" data-tab="history">🕘 Historial</button>
        </div>
        <div class="gacha-tab-body" data-body="rules">${buildRulesTab()}</div>
        <div class="gacha-tab-body" data-body="history">${buildHistoryTab()}</div>
      </div>`,
      'modal-wide'
    );

    const box = document.getElementById('modal-content');
    const tabs = box.querySelectorAll('.gacha-tab');
    const bodies = box.querySelectorAll('.gacha-tab-body');
    const selectTab = (name) => {
      tabs.forEach((t) => t.classList.toggle('active', t.dataset.tab === name));
      bodies.forEach((b) => b.classList.toggle('hidden', b.dataset.body !== name));
    };
    tabs.forEach((t) =>
      t.addEventListener('click', () => {
        playUiClick();
        selectTab(t.dataset.tab);
      })
    );
    selectTab(activeTab);
  };

  document.getElementById('btn-gacha-info').addEventListener('click', () => openGachaPanel('rules'));
  document.getElementById('btn-gacha-history').addEventListener('click', () => openGachaPanel('history'));
  // Exportar / Importar / Reiniciar guardado
  document.getElementById('btn-export-save').addEventListener('click', () => {
    playUiClick();
    exportSaveToFile();
  });

  document.getElementById('input-import-save').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      await importSaveFromFile(file);
      updateTopBar();
      renderLobbySecretary();
      showModal('Partida cargada', '<p>Tu progreso se ha restaurado correctamente.</p>');
    } catch (err) {
      showModal('Error al importar', `<p>${err.message}</p>`);
    } finally {
      e.target.value = '';
    }
  });

  document.getElementById('btn-reset-save').addEventListener('click', () => {
    resetState();
    updateTopBar();
    renderLobbySecretary();
    showModal('Datos reiniciados', '<p>Se ha restaurado la partida inicial.</p>');
  });
});