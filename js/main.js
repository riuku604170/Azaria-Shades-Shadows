/**
 * MAIN.JS
 * Inicializa la aplicación, conecta la navegación entre pantallas y enlaza
 * los eventos de combate (Fase, Auto), invocación gacha y guardado de partida.
 */

import { resetState, exportSaveToFile, importSaveFromFile } from './state.js';
import { startBattle, executeEndTurn, runAutoTurn } from './combat.js';
import { performGachaPull } from './gacha.js';
import {
  updateTopBar,
  renderLobbySecretary,
  renderRoster,
  renderIntimacyScreen,
  renderCombatField,
  showModal
} from './ui.js';

/**
 * Cambia de pantalla activa y actualiza su contenido.
 */
function navigateTo(screenName) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.nav === screenName);
  });

  const target = document.getElementById(`screen-${screenName}`);
  if (target) target.classList.add('active');

  updateTopBar();

  if (screenName === 'home') renderLobbySecretary();
  if (screenName === 'roster') renderRoster();
  if (screenName === 'intimacy') renderIntimacyScreen();
  if (screenName === 'combat') {
    startBattle(renderCombatField, (victory, overkillBonus) => {
      updateTopBar();
      const rewardHtml = overkillBonus
        ? '<p>Has despejado el sector y completado <strong>🔥 OVERKILL</strong>.<br><strong>Recompensas Mejoradas:</strong> +750 🪙 Oro, +250 💎 Cristales, +10 💗 Esencia.</p>'
        : '<p>Has despejado el sector.<br><strong>Recompensas:</strong> +450 🪙 Oro, +150 💎 Cristales, +5 💗 Esencia.</p>';

      showModal(
        victory ? '¡Victoria en el Plano Astral!' : 'Retirada Táctica',
        victory
          ? rewardHtml
          : '<p>Tus unidades han caído. Usa Charge, sincroniza ataques para activar Fusion y esquiva las zonas rojas.</p>'
      );
      navigateTo('home');
    });
  }
}

/**
 * Inicializa todos los listeners al cargar el DOM.
 */
document.addEventListener('DOMContentLoaded', () => {
  updateTopBar();
  renderLobbySecretary();

  // Navegación desde barra inferior y tarjetas del lobby
  document.querySelectorAll('[data-nav]').forEach((el) => {
    el.addEventListener('click', () => navigateTo(el.dataset.nav));
  });

  // Controles de combate
  document.getElementById('btn-end-turn').addEventListener('click', executeEndTurn);
  document.getElementById('btn-auto-combat').addEventListener('click', runAutoTurn);
  document.getElementById('btn-flee-combat').addEventListener('click', () => navigateTo('home'));

  // Controles de Gacha
  const handlePull = (count) => {
    const res = performGachaPull(count);
    if (!res.ok) {
      showModal('Cristales insuficientes', `<p>${res.error}</p>`);
      return;
    }
    updateTopBar();
    const resultsContainer = document.getElementById('gacha-results');
    resultsContainer.innerHTML = res.results
      .map(
        (item) => `
        <div class="char-card">
          <div class="char-card-top">
            <span class="rarity-badge rarity-${item.character.rarity}">${item.character.rarity}</span>
            <small>${item.isNew ? '✨ ¡NUEVA!' : '♻️ Duplicado (+Fragmentos)'}</small>
          </div>
          <div class="char-portrait">${item.character.avatar}</div>
          <strong>${item.character.name}</strong>
          <small>${item.character.title}</small>
        </div>`
      )
      .join('');
  };

  document.getElementById('btn-pull-1').addEventListener('click', () => handlePull(1));
  document.getElementById('btn-pull-10').addEventListener('click', () => handlePull(10));

  // Exportar / Importar / Reiniciar guardado
  document.getElementById('btn-export-save').addEventListener('click', exportSaveToFile);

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
    }
  });

  document.getElementById('btn-reset-save').addEventListener('click', () => {
    resetState();
    updateTopBar();
    renderLobbySecretary();
    showModal('Datos reiniciados', '<p>Se ha restaurado la partida inicial.</p>');
  });
});
