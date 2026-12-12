/**
 * GUIDE.JS
 * Códice del Comandante: guía visual y actualizada con el estado real del juego
 * (oleadas, prioridad de objetivos, SP máximo = coste, AUTO, intimidad hasta 5).
 */

import { CHARACTER_POOL, ELEMENT_ICONS, MAX_INTIMACY_LEVEL } from './data-characters.js?v=2026-12-12a7';
import { redeemCode, REDEEM_CODES } from './codes.js?v=2026-12-12a7';
import { updateTopBar } from './ui.js?v=2026-12-12a7';

let activeGuideTab = 'combat';

const GUIDE_TABS = [
  { id: 'combat', label: '⚔️ Combate 3×3' },
  { id: 'waves', label: '🌊 Oleadas y Objetivos' },
  { id: 'fusion', label: '💠 SP, Fusion y Overkill' },
  { id: 'terrain', label: '🏔️ Terreno y Elementos' },
  { id: 'progression', label: '✨ Invocar y Cuartel' },
  { id: 'sanctuary', label: '💗 Vínculos' },
  { id: 'characters', label: '🌟 Personajes' },
  { id: 'codes', label: '🎟️ Códigos' },
  { id: 'all', label: '📖 Ver todo' }
];

const RARITY_LABEL = { SSR: 'SSR', SR: 'SR', R: 'R' };

function renderCombatChapter() {
  return `
    <article class="guide-chapter">
      <div class="guide-chapter-header">
        <span class="guide-numeral">I</span>
        <div>
          <h3>Sistema de Combate Táctico 3×3</h3>
          <p>Cómo funciona cada ronda, cómo se mueven tus unidades y cómo dar órdenes sin complicarte.</p>
        </div>
      </div>

      <div class="guide-grid two-col">
        <div class="guide-card">
          <h4>🔄 Flujo de cada Ronda</h4>
          <ol class="guide-list">
            <li><strong>Fase del Jugador:</strong> tus guardianas pueden <strong>atacar, cargar, usar su definitiva o moverse</strong> en el orden que elijas. Cada unidad viva realiza <strong>1 acción por ronda</strong>; moverla no consume su acción.</li>
            <li><strong>Botín con partículas:</strong> cada golpe suelta partículas de HP y SP que caen del enemigo y se quedan visibles. Al terminar tu turno (todas las unidades actuaron o pulsaste Finalizar) las partículas viajan hasta tus aliadas y solo al llegar les dan HP y SP. Después ataca el enemigo.</li>
            <li><strong>Fase Enemiga a ciegas:</strong> el enemigo elige su zona de ataque en su propio turno y golpea de uno en uno. No verás avisos de casillas. Usa Charge para reducir el daño recibido.</li>
            <li><strong>Nueva ronda:</strong> todas tus unidades recuperan su acción.</li>
          </ol>
        </div>

        <div class="guide-card">
          <h4>🕹️ Controles</h4>
          <div class="guide-gestures">
            <div class="gesture-item">
              <span class="gesture-badge">🎯 Clic en enemigo</span>
              <p><strong>Fijar objetivo:</strong> todas las aliadas que pulses lo atacarán a él. Vuelve a pulsarlo para soltarlo.</p>
            </div>
            <div class="gesture-item">
              <span class="gesture-badge">👆 Clic rápido en aliada</span>
              <p><strong>Ataque normal:</strong> golpea al enemigo fijado o, si no hay ninguno, según la prioridad de la pestaña “Oleadas y Objetivos”. Suma <strong>+3 SP</strong>.</p>
            </div>
            <div class="gesture-item">
              <span class="gesture-badge">✋ Mantener → ↑ Definitiva / ↓ Charge</span>
              <p>Aparecen <em>Skill</em> arriba y <em>Charge</em> abajo. Desliza sin soltar y suelta sobre la opción elegida.</p>
              <p><strong>Charge no da SP:</strong> el siguiente ataque hace <strong>+50%</strong> y durante el turno enemigo recibes <strong>-30%</strong> de daño.</p>
            </div>
            <div class="gesture-item">
              <span class="gesture-badge">✊ Mantener más tiempo</span>
              <p><strong>Arrastrar:</strong> mueve la unidad a otra casilla e intercámbiala con una aliada.</p>
            </div>
          </div>
          <p class="guide-note">💡 Abajo del tablero tienes las tarjetas de <strong>Órdenes del Escuadrón</strong> con botones directos: ⚔️ Atacar, ✨ Definitiva, 🔋 +50% y 🧭 Mover.</p>
        </div>
      </div>

      <div class="guide-card">
        <h4>📐 Tablero y columnas</h4>
        <div class="guide-grid two-col">
          <div>
            <p class="guide-p">Tu tablero 3×3 tiene tres columnas con bonificación permanente:</p>
            <div class="guide-mini-board">
              <div class="gmb-col rear"><strong>Retaguardia</strong><span>DEF +5%</span><small>Columna izq.</small></div>
              <div class="gmb-col mid"><strong>Centro</strong><span>CUR +5%</span><small>Columna centro</small></div>
              <div class="gmb-col van"><strong>Vanguardia</strong><span>ATK +5%</span><small>Columna der.</small></div>
            </div>
          </div>
          <div>
            <p class="guide-p"><strong>Tipos de ataque:</strong></p>
            <ul class="guide-list">
              <li><strong>Básico:</strong> un solo objetivo, elegido por prioridad (ver pestaña de oleadas).</li>
              <li><strong>Definitivas de área:</strong> cruz (5 casillas), columna, cuadrado 2×2, todo el tablero o curación grupal.</li>
              <li><strong>Curación:</strong> restaura HP a todo el escuadrón vivo según la estadística CUR de la sanadora.</li>
            </ul>
            <p class="guide-note">🎯 Marca un enemigo: sobre cada aliada verás su daño previsto. La mejor lleva <strong>🔥 MÁS</strong> y la peor <strong>⬇ MENOS</strong>.</p>
          </div>
        </div>
      </div>
    </article>
  `;
}

function renderWavesChapter() {
  return `
    <article class="guide-chapter">
      <div class="guide-chapter-header">
        <span class="guide-numeral">II</span>
        <div>
          <h3>Oleadas, Jefe y Prioridad de Objetivos</h3>
          <p>El sector se limpia en varias tandas de enemigos y sin objetivo marcado cada ataque sigue un orden claro.</p>
        </div>
      </div>

      <div class="guide-card">
        <h4>🌊 Las 3 oleadas de cada nivel</h4>
        <div class="guide-timeline">
          <div class="timeline-step">
            <span class="tl-time">Oleada 1</span>
            <strong>Avanzada Umbría</strong>
            <small>2 enemigos de tanteo. Sirve para cargar SP.</small>
          </div>
          <div class="timeline-arrow">➜</div>
          <div class="timeline-step">
            <span class="tl-time">Oleada 2</span>
            <strong>Cortejo de Ceniza</strong>
            <small>3 enemigos y más presión de daño.</small>
          </div>
          <div class="timeline-arrow">➜</div>
          <div class="timeline-step success">
            <span class="tl-time">Oleada 3</span>
            <strong>Trono de Escoria (Jefe)</strong>
            <small>Jefe con 1.150 HP protegido por dos secuaces.</small>
          </div>
        </div>
        <p class="guide-note">⚔️ La Expedición se divide en <strong>Actos</strong>, cada Acto en <strong>5 Capítulos</strong> y cada Capítulo en <strong>5 Niveles</strong>. El Acto I ya está completo: 25 niveles. Cada nivel tiene sus 3 oleadas y las tarjetas de arriba son el ejemplo del Nivel 1-1-1.</p>
        <p class="guide-note">🔒 Un nivel solo se abre al completar el anterior. La dificultad sube un poco de un nivel a otro, sube más al cambiar de capítulo y da un salto grande al cambiar de acto.</p>
        <p class="guide-p">Al limpiar una oleada aparece un cartel de <strong>“Oleada superada”</strong>, terminan de llegar los orbes de botín y, tras una pausa, entra la siguiente. El botín de cada oleada se conserva; no necesitas llegar al jefe con el equipo herido.</p>
        <p class="guide-note">🛡️ Si quedan enemigos en <strong>Overkill</strong>, la oleada no termina hasta que desaparecen.</p>
      </div>

      <div class="guide-card guide-highlight">
        <h4>🎯 Prioridad de ataque sin objetivo marcado</h4>
        <ol class="guide-list">
          <li><strong>Columna más cercana:</strong> se elige la columna enemiga más próxima a tu tablero que tenga enemigos vivos.</li>
          <li><strong>Misma fila:</strong> si en esa columna hay más de uno, se ataca al que coincide con la fila del personaje que empieza el ataque.</li>
          <li><strong>Menos vida:</strong> si no hay enemigo en esa fila, se elige al de menos HP de la columna.</li>
        </ol>
        <p class="guide-p">Todos los personajes que atacan seguidos (en el mismo golpe conjunto) atacan al <strong>mismo enemigo</strong>, aunque estén en filas distintas. Cuando termina ese golpe, la prioridad se calcula de nuevo para el siguiente ataque.</p>
        <p class="guide-note">📌 Marcar un enemigo con clic anula esta prioridad: todas las aliadas lo atacan a él.</p>
      </div>
    </article>
  `;
}

function renderFusionChapter() {
  return `
    <article class="guide-chapter">
      <div class="guide-chapter-header">
        <span class="guide-numeral">III</span>
        <div>
          <h3>SP, Fusion, Overkill y Modo AUTO</h3>
          <p>Las mecánicas que convierten un combate normal en una victoria con recompensas extra.</p>
        </div>
      </div>

      <div class="guide-grid two-col">
        <div class="guide-card">
          <h4>🔋 Energía (SP)</h4>
          <ul class="guide-list">
            <li><strong>El máximo de SP es exactamente el coste de tu definitiva.</strong> Ejemplos: Ignis necesita <strong>16 SP</strong> y su máximo es 16; Seraphina 22/22; Kael 28/28.</li>
            <li>Empiezas con una parte de ese SP, según la unidad.</li>
            <li>Recargas con:
              <ul>
                <li><strong>Ataque normal:</strong> +3 SP.</li>
                <li><strong>Fusion:</strong> +6 SP a todo el escuadrón vivo.</li>
                <li><strong>Botín del daño:</strong> llega en orbes que vuelan hasta tus aliadas.</li>
              </ul>
            </li>
            <li><strong>Charge no da SP.</strong> Da +50% de daño en el siguiente ataque y -30% recibido en la fase enemiga.</li>
          </ul>
        </div>

        <div class="guide-card">
          <h4>💠 Fusion: sincroniza impactos</h4>
          <p class="guide-p">Cada personaje tarda un tiempo distinto en golpear: rápidas como <strong>Vex (430 ms)</strong>, medias como <strong>Seraphina (600 ms)</strong> y lentas como <strong>Kael (820 ms)</strong>.</p>
          <p class="guide-p">Si dos aliadas distintas golpean al <strong>mismo enemigo</strong> con menos de <strong>220 ms</strong> de diferencia, se activa <strong>FUSION</strong>: +6 SP y +12% del HP máximo para todo el equipo vivo.</p>
          <p class="guide-note">🧠 Lanza primero a la más lenta y después a la rápida.</p>
        </div>
      </div>

      <div class="guide-grid two-col">
        <div class="guide-card">
          <h4>🔥 Overkill</h4>
          <ul class="guide-list">
            <li>Al llegar a 0 HP el enemigo no desaparece: entra en <strong>OVERKILL</strong> con una barra roja/dorada.</li>
            <li>Cada golpe en esa ventana llena la barra y genera el <strong>doble de botín</strong>.</li>
            <li>La barra marca el <strong>límite de botín</strong> del enemigo. Cuando se llena, ya no se obtienen más recursos de él.</li>
            <li>Si no recibe daño durante unos instantes, desaparece. Recompensas de victoria: según el nivel, de +250 💰, +60 💎 y +2 💗 a +1.000 💰, +220 💎 y +8 💗.</li>
          </ul>
        </div>

        <div class="guide-card">
          <h4>🤖 Modo AUTO (interruptor)</h4>
          <ul class="guide-list">
            <li>El botón <strong>AUTO</strong> se queda encendido hasta que lo vuelvas a pulsar. Mientras brilla en verde, el combate se juega solo.</li>
            <li><strong>Mueve</strong> a las unidades heridas a la retaguardia y al mejor atacante a la vanguardia.</li>
            <li><strong>Elige objetivos</strong> con la misma prioridad que tú y busca ataques conjuntos.</li>
            <li><strong>Escalona los lanzamientos</strong> según los tiempos de impacto para provocar Fusion.</li>
            <li><strong>Usa definitivas</strong> cuando hay SP y objetivos en el área, y las reserva si no aportan nada.</li>
            <li>Pulsa <strong>AUTO</strong> otra vez para recuperar el control en cualquier momento.</li>
          </ul>
        </div>
      </div>

      <div class="guide-card">
        <h4>🎁 Cuándo se reparten los recursos</h4>
        <ul class="guide-list">
          <li>Cada punto de daño a un enemigo genera curación y SP para el equipo.</li>
          <li>Las partículas de HP y SP caen del enemigo <strong>mientras su barra baja</strong> (o sube la de Overkill) y quedan visibles sobre su casilla.</li>
          <li>Al <strong>terminar tu turno</strong>, unos instantes después, las partículas viajan hasta una aliada al azar. La fase enemiga no empieza hasta que llegan todas.</li>
          <li>La aliada recibe el recurso <strong>solo cuando el orbe llega</strong>: ✚ verde es HP y ✦ azul es SP.</li>
          <li>La barra de vida y la de Overkill bajan o suben de forma suave, en el orden en el que llegan los golpes.</li>
                      <li>El daño durante Overkill genera el doble de botín, pero solo hasta llenar su barra. Tras llenarla, ese enemigo ya no da recursos.</li>
        </ul>
      </div>
    </article>
  `;
}

function renderTerrainChapter() {
  return `
    <article class="guide-chapter">
      <div class="guide-chapter-header">
        <span class="guide-numeral">IV</span>
        <div>
          <h3>Terreno, Líder, Elementos y Daño</h3>
          <p>Cómo exprimir tus estadísticas colocando a cada guardiana en su casilla ideal.</p>
        </div>
      </div>

      <div class="guide-grid two-col">
        <div class="guide-card">
          <h4>🏔️ Terreno y Líder</h4>
          <ul class="guide-list">
            <li><strong>Terrain Skills:</strong> se evalúan al mover a las unidades. Borde verde en la casilla y <em>🏔️ Terreno</em> en la tarjeta cuando están activas.</li>
            <li>Pueden ser <strong>personales</strong> (Nyx gana +15% ATK en Vanguardia) o <strong>de equipo</strong> (Seraphina da +15% ATK a la Vanguardia; Valeria +20% ATK a la fila superior).</li>
            <li>Los bonos de equipo solo cuentan mientras su portadora esté viva.</li>
            <li><strong>Líder (👑):</strong> la unidad marcada en el Cuartel aplica su aura a todo el escuadrón durante toda la batalla.</li>
          </ul>
        </div>

        <div class="guide-card">
          <h4>🜂 Compatibilidad elemental</h4>
          <div class="guide-elements-box">
            <div class="elem-cycle">
              <span>🔥 Fuego</span> <strong>▶ 1.5× ▶</strong> <span>🌿 Planta</span> <strong>▶ 1.5× ▶</strong> <span>💧 Agua</span> <strong>▶ 1.5× ▶</strong> <span>🔥 Fuego</span>
            </div>
            <p class="guide-small">En sentido contrario (Fuego contra Agua) el daño baja a <strong>0.75×</strong>.</p>
            <div class="elem-cycle dual">
              <span>☀️ Luz</span> <strong>◀ 1.5× mutuo ▶</strong> <span>🌙 Oscuridad</span>
            </div>
            <p class="guide-small">Luz y Oscuridad se hacen 1.5× entre sí y 1.0× contra los otros tres. Al marcar un objetivo, cada personaje muestra ▲ si su tipo es muy efectivo y ▼ si es poco efectivo.</p>
          </div>
        </div>
      </div>

      <div class="guide-card">
        <h4>🧮 Fórmula de Daño</h4>
        <div class="guide-formula">
          <code>Daño = max(10, (ATK_efectivo × Potencia) − DEF_Enemiga) × Multiplicador_Elemental</code>
        </div>
        <p class="guide-p">Donde <code>ATK_efectivo = ATK_base × (1 + Bono_Líder + Bono_Columna + Bono_Terreno)</code>. Mover a una atacante a <strong>Vanguardia (+5%)</strong> multiplica el daño antes de restar la defensa enemiga.</p>
      </div>
    </article>
  `;
}

function renderProgressionChapter() {
  return `
    <article class="guide-chapter">
      <div class="guide-chapter-header">
        <span class="guide-numeral">V</span>
        <div>
          <h3>Portal de Invocación y Cuartel</h3>
          <p>Cómo conseguir nuevas guardianas, montar tu formación y subir sus estadísticas.</p>
        </div>
      </div>

      <div class="guide-grid two-col">
        <div class="guide-card">
          <h4>✨ Portal de Invocación</h4>
          <ul class="guide-list">
            <li><strong>Costes:</strong> 300 💎 por 1 invocación o 2.700 💎 por 10.</li>
            <li><strong>Probabilidades:</strong> SSR 5% · SR 20% · R 75%.</li>
            <li><strong>Pity:</strong> la tirada 50 sin SSR garantiza una SSR y reinicia el contador.</li>
            <li><strong>Mini-pity:</strong> dentro de cada 10 tiradas seguidas hay al menos un SR asegurado.</li>
            <li>Cada tirada es independiente: un personaje puede volver a salir en la misma tirada múltiple.</li>
            <li><strong>Corazones:</strong> cada invocación da Corazones según su rareza, sea nueva o repetida: <strong>R +5 💗</strong>, <strong>SR +10 💗</strong> y <strong>SSR +15 💗</strong>.</li>
            <li>Los botones <strong>ℹ️ Reglas</strong> y <strong>🕘 Historial</strong> abren el mismo panel con dos pestañas. En Reglas los personajes se agrupan por rareza; en Historial cada tirada es un apartado con sus personajes y los recursos ganados.</li>
            <li><strong>Duplicados:</strong> dan Fragmentos de Ascensión.
              <ul>
                <li>SSR: +30 Fragmentos.</li>
                <li>SR: +15 Fragmentos.</li>
                <li>R: +5 Fragmentos.</li>
              </ul>
            </li>
            <li>Si el personaje ya está a 5★, o ya reúne los fragmentos para llegar, el duplicado devuelve <strong>Gemas</strong>: SSR 500 💎, SR 200 💎 y R 80 💎. Nunca se guardan fragmentos sobrantes.</li>
            <li>El banner incluye <strong>${CHARACTER_POOL.length} personajes</strong>: ${CHARACTER_POOL.filter((c) => c.rarity === 'SSR').length} SSR, ${CHARACTER_POOL.filter((c) => c.rarity === 'SR').length} SR y ${CHARACTER_POOL.filter((c) => c.rarity === 'R').length} R.</li>
          </ul>
        </div>

        <div class="guide-card">
          <h4>🛡️ Cuartel y Formación</h4>
          <ul class="guide-list">
            <li><strong>Escuadrón activo:</strong> hasta <strong>5 unidades</strong> en la rejilla 3×3 (mínimo 1). Pulsa <em>Desplegar</em> y luego la casilla.</li>
            <li><strong>Fijar Líder (👑):</strong> su aura se aplica en combate y aparece en el Inicio.</li>
            <li><strong>Subir de nivel:</strong> cuesta <code>Nivel × 200 💰</code>.</li>
            <li><strong>Escalado:</strong> +12% por nivel, +20% por estrella extra y +5% por nivel de vínculo.</li>
            <li><strong>Estrellas:</strong> cada personaje nuevo entra con 3★ (SSR), 2★ (SR) o 1★ (R). El máximo es 5★.</li>
            <li><strong>Ascender:</strong> gasta Fragmentos de Ascensión en el Cuartel. Cuesta 10, 20, 30 y 40 Fragmentos: cada estrella cuesta 10 más que la anterior.</li>
          </ul>
        </div>
      </div>
    </article>
  `;
}

function renderSanctuaryChapter() {
  return `
    <article class="guide-chapter">
      <div class="guide-chapter-header">
        <span class="guide-numeral">VI</span>
        <div>
          <h3>Santuario de Vínculos y Recursos</h3>
          <p>Afinidad personal, capítulos desbloqueables y gestión de la partida.</p>
        </div>
      </div>

      <div class="guide-grid two-col">
        <div class="guide-card">
          <h4>💗 Intimidad (hasta Nv.${MAX_INTIMACY_LEVEL})</h4>
          <ul class="guide-list">
            <li>Cada nivel pide <strong>5, 10, 15 y 20 💗</strong> corazones. Cada nivel cuesta <strong>5 más</strong> que el anterior.</li>
            <li>Cada corazón llena <strong>1 punto</strong> de la barra del nivel. La barra muestra los corazones entregados en el nivel actual.</li>
            <li>Tres botones en cada tarjeta: <strong>+5 💗</strong> da 5 corazones, <strong>Completar nivel</strong> da justo los que faltan y <strong>Dar todo</strong> gasta todos tus corazones.</li>
            <li>Cada nivel sube todas las estadísticas en <strong>+5%</strong>.</li>
            <li><strong>Todos los personajes</strong> tienen 5 capítulos: uno por cada nivel de vínculo, del 1 al ${MAX_INTIMACY_LEVEL}.</li>
            <li>Al llegar al Nv.${MAX_INTIMACY_LEVEL} la unidad queda al máximo y ya no se le puede regalar más esencia.</li>
          </ul>
        </div>

        <div class="guide-card">
          <h4>🎒 Recursos y Guardado</h4>
          <ul class="guide-list">
            <li><strong>💰 Oro:</strong> se gana en combate; sube niveles en el Cuartel.</li>
            <li><strong>💎 Cristales:</strong> se ganan en combate; se usan en el Portal.</li>
            <li><strong>💗 Corazones:</strong> llegan de cada invocación (R +5, SR +10, SSR +15) y del combate.</li>
            <li><strong>💾 Guardado:</strong> automático en el navegador. Desde el Inicio puedes exportar a <code>.json</code>, importar o reiniciar.</li>
          </ul>
        </div>
      </div>
    </article>
  `;
}

function renderCharactersChapter() {
  const elements = ['Fuego', 'Agua', 'Planta', 'Luz', 'Oscuridad'];
  const groups = ['SSR', 'SR', 'R']
    .map((rarity) => {
      const list = CHARACTER_POOL.filter((c) => c.rarity === rarity);
      const cards = list
        .map(
          (c) => `
            <div class="guide-char-card" data-element="${c.element}">
              <div class="guide-char-top">
                <span class="rarity-badge rarity-${c.rarity}">${RARITY_LABEL[c.rarity]}</span>
                <span class="guide-char-element">${ELEMENT_ICONS[c.element]} ${c.element}</span>
              </div>
              <div class="guide-char-avatar">${c.avatar}</div>
              <strong>${c.name}</strong>
              <small>${c.title}</small>
              <div class="guide-char-stats">
                <span>❤️ ${c.baseHp}</span>
                <span>⚔️ ${c.baseAtk}</span>
                <span>🛡️ ${c.baseDef}</span>
                <span>💚 ${c.baseHeal}</span>
              </div>
              <div class="guide-char-skill">✨ <strong>${c.skillName}</strong> · ${c.skillCost} SP máx.</div>
              <div class="guide-char-skill">🏔️ ${c.terrainSkill.name}</div>
              <div class="guide-char-skill">👑 ${c.leaderSkill.name}: ${c.leaderSkill.desc}</div>
              <div class="guide-char-intimacy">💗 ${c.intimacyScenes.length} capítulos de vínculo (1–${MAX_INTIMACY_LEVEL})</div>
            </div>`
        )
        .join('');
      return `
        <div class="guide-rarity-block">
          <h4>${ranks[rarity]} ${rarity} <span class="guide-small">(${list.length})</span></h4>
          <div class="guide-char-grid">${cards}</div>
        </div>`;
    })
    .join('');

  const elementLegend = elements
    .map((el) => {
      const count = CHARACTER_POOL.filter((c) => c.element === el).length;
      return `<span class="guide-el-chip">${ELEMENT_ICONS[el]} ${el} · ${count}</span>`;
    })
    .join('');

  return `
    <article class="guide-chapter">
      <div class="guide-chapter-header">
        <span class="guide-numeral">VII</span>
        <div>
          <h3>Personajes y sus estadísticas</h3>
          <p>Cómo funciona una guardiana, qué significa cada número y cómo crece. Abajo tienes el compendio completo.</p>
        </div>
      </div>

      <div class="guide-grid two-col">
        <div class="guide-card">
          <h4>📊 Estadísticas</h4>
          <ul class="guide-list">
            <li><strong>❤️ HP:</strong> vida en combate. Si llega a 0, la unidad cae hasta la siguiente batalla.</li>
            <li><strong>⚔️ ATK:</strong> potencia de los ataques. El daño resta la DEF del enemigo y aplica el tipo elemental.</li>
            <li><strong>🛡️ DEF:</strong> reduce el daño que recibe la unidad.</li>
            <li><strong>💚 CUR:</strong> curación que reparte con su definitiva de apoyo. El Centro del tablero da +5% de CUR.</li>
            <li><strong>⚡ SP:</strong> energía para la definitiva. El máximo de SP es igual a su coste.</li>
          </ul>
          <p class="guide-note">Las estadísticas base de cada carta son de nivel 1, 1★ y vínculo 1. Todo lo que sube después se multiplica sobre esa base.</p>
        </div>

        <div class="guide-card">
          <h4>📈 Cómo crece un personaje</h4>
          <ul class="guide-list">
            <li><strong>Nivel:</strong> +12% por nivel. Cuesta <code>Nivel × 200 💰</code> en el Cuartel.</li>
            <li><strong>Estrellas:</strong> +20% por estrella extra. De 1★ a 5★ con Fragmentos de Ascensión (10, 20, 30 y 40).</li>
            <li><strong>Vínculo:</strong> +5% por nivel de intimidad, hasta el Nv.${MAX_INTIMACY_LEVEL}.</li>
            <li>Los tres bonos se multiplican entre sí y afectan a HP, ATK, DEF y CUR.</li>
          </ul>
        </div>
      </div>

      <div class="guide-grid two-col">
        <div class="guide-card">
          <h4>🧩 Qué aporta cada personaje</h4>
          <ul class="guide-list">
            <li><strong>Rareza (R, SR, SSR):</strong> fija sus estadísticas base y las estrellas con las que entra: R 1★, SR 2★, SSR 3★. También define sus probabilidades en el Portal.</li>
            <li><strong>Tipo elemental:</strong> Fuego, Agua, Planta, Luz u Oscuridad. Cambia el daño contra cada enemigo.</li>
            <li><strong>Definitiva:</strong> ataque de área, golpe único o curación grupal. Su coste de SP es el máximo de la unidad.</li>
            <li><strong>Terrain Skill:</strong> bonificación que se activa al colocar la unidad en una casilla concreta del tablero.</li>
            <li><strong>Leader Skill (👑):</strong> aura que aplica la unidad marcada como Líder a todo el escuadrón.</li>
            <li><strong>Tiempo de impacto:</strong> lo que tarda en golpear. Sirve para sincronizar Fusion con otra aliada.</li>
          </ul>
        </div>

        <div class="guide-card">
          <h4>🎭 Cómo leer una ficha</h4>
          <ul class="guide-list">
            <li><strong>❤️ ⚔️ 🛡️ 💚</strong> son HP, ATK, DEF y CUR base.</li>
            <li><strong>✨ Definitiva:</strong> nombre y coste de SP. El coste es también el SP máximo.</li>
            <li><strong>🏔️ Terreno:</strong> casilla donde rinde mejor y qué bono recibe.</li>
            <li><strong>👑 Líder:</strong> aura que da al escuadrón si la fijas como representante.</li>
            <li><strong>💗 Capítulos:</strong> escenas que se abren al subir el vínculo en el Santuario.</li>
          </ul>
          <p class="guide-note">Consejo: una unidad con mucha DEF brilla en Retaguardia; una con mucho ATK, en Vanguardia; una sanadora, en el Centro.</p>
        </div>
      </div>

      <div class="guide-card">
        <h4>🜂 Reparto por elemento</h4>
        <div class="guide-el-legend">${elementLegend}</div>
        <p class="guide-small">Los valores son los de nivel 1, 1★ y vínculo 1. Cada tipo tiene al menos un personaje en el banner.</p>
      </div>
      ${groups}
    </article>
  `;
}

function renderCodesChapter() {
  return `
    <article class="guide-chapter">
      <div class="guide-chapter-header">
        <span class="guide-numeral">🎟️</span>
        <div>
          <h3>Canjear código</h3>
          <p>Cada código da una recompensa fija. Ahora hay ${REDEEM_CODES.length} código activo.</p>
        </div>
      </div>

      <div class="guide-card">
        <h4>Introduce tu código</h4>
        <div class="code-form">
          <input id="code-input" type="text" inputmode="numeric" autocomplete="off" maxlength="24" placeholder="Escribe el código" aria-label="Código" />
          <button id="btn-redeem-code" class="btn-primary" type="button">Canjear</button>
        </div>
        <div id="code-result" class="code-result" role="status" aria-live="polite"></div>
        <p class="guide-note">🎁 Los códigos los reparte el equipo del juego en eventos y redes. Cada código se puede usar más de una vez.</p>
      </div>
    </article>
  `;
}

/** Conecta el campo y el botón del panel de códigos. */
function bindCodesPanel() {
  const input = document.getElementById('code-input');
  const button = document.getElementById('btn-redeem-code');
  const out = document.getElementById('code-result');
  if (!input || !button || !out) return;

  const submit = () => {
    const result = redeemCode(input.value);
    out.className = result.ok ? 'code-result ok' : 'code-result err';
    if (!result.ok) {
      out.textContent = result.msg;
      return;
    }
    const s = result.summary;
    out.innerHTML = `✅ <strong>${result.msg}</strong><br>
      Niveles abiertos: ${s.levels} · Personajes: ${s.characters} (${s.newUnits} nuevos) · Fragmentos: todos ·
      Oro, cristales y corazones al máximo.`;
    input.value = '';
    updateTopBar();
  };

  button.addEventListener('click', submit);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') submit();
  });
}

const ranks = { SSR: '🌟', SR: '⭐', R: '🔹' };

function renderActiveChapter(tabId) {
  switch (tabId) {
    case 'combat':
      return renderCombatChapter();
    case 'waves':
      return renderWavesChapter();
    case 'fusion':
      return renderFusionChapter();
    case 'terrain':
      return renderTerrainChapter();
    case 'progression':
      return renderProgressionChapter();
    case 'sanctuary':
      return renderSanctuaryChapter();
    case 'characters':
      return renderCharactersChapter();
    case 'codes':
      return renderCodesChapter();
    case 'all':
      return [
        renderCombatChapter(),
        renderWavesChapter(),
        renderFusionChapter(),
        renderTerrainChapter(),
        renderProgressionChapter(),
        renderSanctuaryChapter(),
        renderCharactersChapter()
      ].join('');
    default:
      return renderCombatChapter();
  }
}

/**
 * Renderiza la pantalla completa de la Guía con pestañas de navegación por capítulos.
 */
export function renderGuideScreen(initialTab = null) {
  if (initialTab) activeGuideTab = initialTab;
  const container = document.getElementById('guide-container');
  if (!container) return;

  const tabsHtml = GUIDE_TABS.map(
    (tab) =>
      `<button class="guide-tab-btn ${tab.id === activeGuideTab ? 'active' : ''}" data-guide-tab="${tab.id}">${tab.label}</button>`
  ).join('');

  container.innerHTML = `
    <div class="guide-tabs" role="tablist" aria-label="Capítulos de la guía">
      ${tabsHtml}
    </div>
    <div class="guide-body">
      ${renderActiveChapter(activeGuideTab)}
    </div>
  `;

  container.querySelectorAll('[data-guide-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeGuideTab = btn.dataset.guideTab;
      renderGuideScreen();
    });
  });

  if (activeGuideTab === 'codes') bindCodesPanel();
}
