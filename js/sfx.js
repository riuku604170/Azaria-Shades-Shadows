/**
 * SFX.JS
 * Efectos de sonido sintetizados con Web Audio (sin archivos externos).
 * Cada acción de combate tiene un sonido corto y satisfactorio.
 */

let ctx = null;
let master = null;
let enabled = true;

function getCtx() {
  if (typeof window === 'undefined') return null;
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return null;
  if (!ctx) {
    ctx = new AudioCtor();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

/**
 * Desbloquea el audio con el primer gesto del usuario (requisito de los navegadores).
 */
export function unlockAudio() {
  getCtx();
}

export function isSoundEnabled() {
  return enabled;
}

export function setSoundEnabled(value) {
  enabled = Boolean(value);
  if (enabled) unlockAudio();
}

export function toggleSound() {
  setSoundEnabled(!enabled);
  return enabled;
}

/**
 * Tono simple con envolvente suave y barrido opcional de frecuencia.
 */
function tone({ freq = 440, endFreq, dur = 0.2, type = 'sine', gain = 0.16, delay = 0 }) {
  if (!enabled) return;
  const audio = getCtx();
  if (!audio) return;
  const start = audio.currentTime + delay;
  const osc = audio.createOscillator();
  const env = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (endFreq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), start + dur);
  }
  env.gain.setValueAtTime(0.0001, start);
  env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), start + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(env);
  env.connect(master);
  osc.start(start);
  osc.stop(start + dur + 0.03);
}

/**
 * Ráfaga de ruido filtrado: útil para impactos y golpes secos.
 */
function noise({ dur = 0.14, gain = 0.18, delay = 0, filterFreq = 1000, type = 'lowpass' }) {
  if (!enabled) return;
  const audio = getCtx();
  if (!audio) return;
  const frameCount = Math.max(1, Math.floor(audio.sampleRate * dur));
  const buffer = audio.createBuffer(1, frameCount, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frameCount; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / frameCount);
  }
  const src = audio.createBufferSource();
  src.buffer = buffer;
  const filter = audio.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = filterFreq;
  const env = audio.createGain();
  env.gain.value = gain;
  src.connect(filter);
  filter.connect(env);
  env.connect(master);
  src.start(audio.currentTime + delay);
}

/** Tajo del ataque normal. */
export function playAttack() {
  tone({ freq: 300, endFreq: 780, dur: 0.16, type: 'triangle', gain: 0.12 });
}

/** Impacto de daño sobre un enemigo. */
export function playHit() {
  noise({ dur: 0.13, gain: 0.22, filterFreq: 900, type: 'lowpass' });
  tone({ freq: 170, endFreq: 70, dur: 0.2, type: 'sine', gain: 0.22 });
}

/** Ataque pesado de un enemigo. */
export function playEnemyAttack() {
  tone({ freq: 230, endFreq: 85, dur: 0.3, type: 'sawtooth', gain: 0.14 });
  noise({ dur: 0.22, gain: 0.13, filterFreq: 650, type: 'lowpass' });
}

/** Daño recibido por una aliada. */
export function playAllyHit() {
  noise({ dur: 0.11, gain: 0.16, filterFreq: 700, type: 'lowpass' });
  tone({ freq: 140, endFreq: 60, dur: 0.16, type: 'sine', gain: 0.16 });
}

/** Habilidad especial (definitiva). */
export function playUltimate() {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, i) => tone({ freq, dur: 0.3, type: 'triangle', gain: 0.12, delay: i * 0.07 }));
  tone({ freq: 110, endFreq: 240, dur: 0.55, type: 'sine', gain: 0.1 });
}

/** Carga de energía. */
export function playCharge() {
  tone({ freq: 180, endFreq: 660, dur: 0.55, type: 'sawtooth', gain: 0.09 });
  tone({ freq: 360, endFreq: 1320, dur: 0.55, type: 'triangle', gain: 0.05, delay: 0.04 });
}

/** Curación del escuadrón. */
export function playHeal() {
  [523.25, 783.99].forEach((freq, i) =>
    tone({ freq, dur: 0.34, type: 'sine', gain: 0.11, delay: i * 0.09 })
  );
}

/** Sincronización Fusion. */
export function playFusion() {
  [880, 1174.66, 1567.98].forEach((freq, i) =>
    tone({ freq, dur: 0.32, type: 'sine', gain: 0.09, delay: i * 0.05 })
  );
}

/** Enemigo que desaparece. */
export function playDeath() {
  tone({ freq: 320, endFreq: 60, dur: 0.7, type: 'sine', gain: 0.2 });
  noise({ dur: 0.3, gain: 0.1, filterFreq: 500, type: 'lowpass', delay: 0.05 });
}

/** Botín repartido. */
export function playLoot() {
  tone({ freq: 1200, dur: 0.08, type: 'square', gain: 0.05 });
  tone({ freq: 1600, dur: 0.12, type: 'square', gain: 0.045, delay: 0.07 });
}

/**
 * Partícula de HP recibida por una aliada: campanilla cálida que sube de tono
 * con cada partícula seguida, para que la lluvia de botín suene satisfactoria.
 */
export function playLootHp(combo = 1) {
  const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1396.91];
  const base = scale[(Math.max(1, combo) - 1) % scale.length];
  tone({ freq: base, dur: 0.14, type: 'sine', gain: 0.1 });
  tone({ freq: base * 1.5, dur: 0.2, type: 'triangle', gain: 0.055, delay: 0.035 });
  tone({ freq: base * 2, dur: 0.16, type: 'sine', gain: 0.03, delay: 0.07 });
}

/**
 * Partícula de SP recibida por una aliada: destello cristalino, un poco más
 * agudo y brillante que el de HP, también ascendente entre partículas.
 */
export function playLootSp(combo = 1) {
  const scale = [659.25, 783.99, 880, 1046.5, 1174.66, 1396.91, 1567.98, 2093];
  const base = scale[(Math.max(1, combo) - 1) % scale.length];
  tone({ freq: base, dur: 0.12, type: 'triangle', gain: 0.09 });
  tone({ freq: base * 1.5, dur: 0.18, type: 'sine', gain: 0.06, delay: 0.04 });
  noise({ dur: 0.06, gain: 0.03, filterFreq: 5200, type: 'highpass', delay: 0.01 });
}

/** Victoria. */
export function playVictory() {
  [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((freq, i) =>
    tone({ freq, dur: 0.4, type: 'triangle', gain: 0.12, delay: i * 0.12 })
  );
}

/** Clic suave de interfaz. */
export function playUiClick() {
  tone({ freq: 640, dur: 0.06, type: 'square', gain: 0.04 });
}

/** Acción rechazada: recursos insuficientes o requisito sin cumplir. */
export function playError() {
  tone({ freq: 220, endFreq: 130, dur: 0.2, type: 'square', gain: 0.07 });
  tone({ freq: 165, endFreq: 110, dur: 0.22, type: 'triangle', gain: 0.06, delay: 0.08 });
}

/** Subida de nivel: arpegio corto que sube. */
export function playLevelUp() {
  [440, 554.37, 659.25, 880].forEach((freq, i) =>
    tone({ freq, dur: 0.22, type: 'triangle', gain: 0.1, delay: i * 0.07 })
  );
  tone({ freq: 220, endFreq: 440, dur: 0.3, type: 'sine', gain: 0.07 });
}

/** Ascensión de estrellas: destello metálico con subida amplia. */
export function playAscend() {
  [659.25, 987.77, 1318.51].forEach((freq, i) =>
    tone({ freq, dur: 0.4, type: 'sine', gain: 0.09, delay: i * 0.1 })
  );
  noise({ dur: 0.5, gain: 0.05, filterFreq: 4200, type: 'highpass', delay: 0.05 });
  tone({ freq: 180, endFreq: 540, dur: 0.6, type: 'triangle', gain: 0.06 });
}

/** Corazones entregados: campanilla cálida y breve. */
export function playHeart() {
  tone({ freq: 783.99, dur: 0.16, type: 'sine', gain: 0.1 });
  tone({ freq: 1046.5, dur: 0.22, type: 'triangle', gain: 0.06, delay: 0.05 });
}

/** Vínculo que sube de nivel: campanillas ascendentes más amplias. */
export function playHeartLevelUp() {
  [659.25, 783.99, 987.77, 1174.66].forEach((freq, i) =>
    tone({ freq, dur: 0.3, type: 'sine', gain: 0.1, delay: i * 0.09 })
  );
  tone({ freq: 329.63, endFreq: 659.25, dur: 0.45, type: 'triangle', gain: 0.05 });
}

/** Inicio de una invocación: carga que asciende hasta el destello. */
export function playGachaPull() {
  tone({ freq: 160, endFreq: 900, dur: 0.55, type: 'sawtooth', gain: 0.05 });
  tone({ freq: 320, endFreq: 1800, dur: 0.55, type: 'sine', gain: 0.04, delay: 0.05 });
  noise({ dur: 0.5, gain: 0.05, filterFreq: 3200, type: 'highpass', delay: 0.1 });
}

/** Aparición de un personaje en la invocación, según su rareza. */
export function playRarity(rarity = 'R') {
  if (rarity === 'SSR') {
    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((freq, i) =>
      tone({ freq, dur: 0.42, type: 'triangle', gain: 0.1, delay: i * 0.08 })
    );
    noise({ dur: 0.6, gain: 0.06, filterFreq: 5200, type: 'highpass' });
    tone({ freq: 130.81, endFreq: 523.25, dur: 0.7, type: 'sine', gain: 0.07 });
  } else if (rarity === 'SR') {
    [587.33, 783.99, 1046.5].forEach((freq, i) =>
      tone({ freq, dur: 0.34, type: 'sine', gain: 0.09, delay: i * 0.08 })
    );
    noise({ dur: 0.3, gain: 0.04, filterFreq: 4200, type: 'highpass' });
  } else {
    tone({ freq: 523.25, dur: 0.22, type: 'sine', gain: 0.08 });
    tone({ freq: 783.99, dur: 0.24, type: 'sine', gain: 0.04, delay: 0.06 });
  }
}

/** Ventana que se abre. */
export function playModalOpen() {
  tone({ freq: 392, endFreq: 587.33, dur: 0.16, type: 'sine', gain: 0.05 });
}

/** Ventana que se cierra. */
export function playModalClose() {
  tone({ freq: 523.25, endFreq: 349.23, dur: 0.14, type: 'sine', gain: 0.045 });
}

/** Página nueva: cambio de pantalla. */
export function playNav() {
  tone({ freq: 523.25, endFreq: 659.25, dur: 0.1, type: 'sine', gain: 0.045 });
}

/** Despliegue o retirada de una unidad en el tablero. */
export function playDeploy() {
  tone({ freq: 300, endFreq: 520, dur: 0.12, type: 'triangle', gain: 0.07 });
  noise({ dur: 0.08, gain: 0.05, filterFreq: 1600, type: 'lowpass' });
}

/** Guardado o ajuste confirmado. */
export function playConfirm() {
  tone({ freq: 659.25, dur: 0.1, type: 'triangle', gain: 0.07 });
  tone({ freq: 987.77, dur: 0.16, type: 'sine', gain: 0.05, delay: 0.07 });
}
