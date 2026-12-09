# ESPECIFICACIÓN DEL SISTEMA DE COMBATE
**Inspirado en Astral Stairways — Firedog Studio (Aplicado a Azaria Shades & Shadows)**

## 1. OBJETIVO
Implementar un sistema de combate RPG por turnos inspirado en *Astral Stairways*.
El sistema reproduce sus características fundamentales:
- Formación táctica de 3 × 3.
- Bonificaciones por posición.
- Combate individualizado por personajes.
- Ataques normales y habilidades especiales.
- Recurso individual SP.
- Acción Charge.
- Sincronización de ataques mediante Fusion.
- Recompensas especiales mediante Overkill.
- Comportamiento estratégico de los enemigos.
- Gestión de atributos elementales.
- Habilidades pasivas y habilidades de terreno.

No debe sustituirse por un RPG convencional de turnos con puntos de acción, movimiento libre o selección obligatoria de una acción por personaje.

## 2. FORMACIONES
El campo de batalla dispone de nueve posiciones posibles, organizadas en tres filas y tres columnas.
Las columnas representan tres posiciones tácticas:
- **REAR:** posición trasera (`DEF +5 %`).
- **MIDDLE:** posición intermedia (`HEAL +5 %`).
- **VANGUARD:** posición delantera (`ATK +5 %`).

Las filas representan tres alturas:
- **TOP:** superior.
- **CENTER:** central.
- **BOTTOM:** inferior.

Cada personaje ocupa una posición y puede ser desplazado a otra posición disponible durante el turno del jugador.
Estas bonificaciones se aplican independientemente de las habilidades particulares del personaje. No es obligatorio ocupar todas las casillas.

## 3. TERRAIN SKILLS
Cada personaje posee una habilidad de terreno que modifica sus estadísticas según su posición.
Familias básicas:
- **BLAZE:** Aumenta ATK (`Normal: +5 %`, `Great: +10 %`, `Super: +15 %`).
- **FLOW:** Aumenta HEAL (`Normal: +5 %`, `Great: +10 %`, `Super: +15 %`).
- **DIAMOND:** Aumenta DEF (`Normal: +5 %`, `Great: +10 %`, `Super: +15 %`).

Habilidades especiales de terreno:
- **Dragon & Tiger:** DEF +20 % a la fila inferior (`BOTTOM`).
- **Heaven & Earth:** ATK +20 % a la fila superior (`TOP`).
- **Dragon Scale:** DEF +10 % a `REAR`.
- **White Tiger:** ATK +10 % a `VANGUARD`.
- **Tengen:** bonificación de estadísticas en posiciones centrales (`CENTER` / casilla central).

Las habilidades de terreno deben evaluarse dinámicamente cuando un personaje cambia de posición.

## 4. ESTADÍSTICAS
Cada personaje tiene:
- **HP:** salud máxima.
- **ATK:** potencia de ataque.
- **DEF:** defensa.
- **HEAL:** potencia de curación.
- **SP:** energía disponible para habilidades.
- Además de Elemento, Rareza, Nivel, Coste de formación, Habilidad normal, Habilidad especial, Habilidad pasiva, Habilidad de líder y Habilidad de terreno.

## 5. CONTROLES DEL JUGADOR
1. **TOCAR UN PERSONAJE:** Ejecuta su ataque normal.
2. **MANTENER PULSADO / SELECCIONAR:** Permite desplazar al personaje o consultar sus estadísticas y habilidades.
3. **DESLIZAR HACIA ARRIBA:** Ejecuta su habilidad especial cuando dispone de SP suficiente.
4. **DESLIZAR HACIA ABAJO:** Ejecuta Charge para cargar su energía (SP).
- Incluye además Modo AUTO y acciones combinables libremente durante la Fase del Jugador.

## 6. SISTEMA SP
Cada personaje dispone de su propio contador de SP y cada habilidad tiene un coste específico e independiente. El SP se obtiene mediante **Charge**, **Skill Orbs** obtenidos durante **Fusion**, habilidades pasivas, objetos y habilidades de líder.

## 7. ATAQUES NORMALES Y 8. HABILIDADES ESPECIALES
Cada ataque define potencia, alcance (`Single`, `All`, `Row`, `Column`, `Cross`, `Corners`), número de impactos y tiempo exacto de impacto (`hitTimingMs`) para sincronización.

## 9. FUSION
Se activa cuando los impactos de varios personajes coinciden temporalmente sobre un mismo enemigo dentro de una ventana temporal configurable. Genera **Skill Orbs** (recuperan SP) y **Recovery Orbs** (recuperan HP).

## 10. CÁLCULO DEL DAÑO
Las bonificaciones de líder, formación y terreno intervienen antes de restar la defensa del enemigo:
`Daño Base = (ATK × (1 + BonoLíder + BonoTerreno + BonoColumna) × PotenciaHabilidad) - DEF_Enemiga`
Posteriormente se aplican multiplicadores elementales, críticos, pasivas y estados alterados.

## 11. ELEMENTOS
Cinco atributos elementales: **FUEGO**, **AGUA**, **MADERA**, **LUZ**, **OSCURIDAD**, gobernados por una matriz de compatibilidad configurable.

## 12. ENEMIGOS, 13. EVASIÓN Y 14. OVERKILL
Los enemigos actúan mediante patrones configurables (atacar `REAR`, `VANGUARD`, filas o columnas). Algunos enemigos disponen de **Overkill**: al llegar a `0 HP`, continúan aceptando impactos durante esa fase para llenar una barra roja especial y otorgar recompensas extra al completarla.

## 15–19. TURNOS, AUTO Y ARQUITECTURA MODULAR
Fase del Jugador (libre orden de acciones, sincronización y movimiento) -> Fase del Enemigo -> Siguiente Turno, con soporte para Modo AUTO táctico.