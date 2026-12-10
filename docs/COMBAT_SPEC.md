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
4. **DESLIZAR HACIA ABAJO:** Ejecuta Charge. No otorga SP: el siguiente ataque hace +50 % de daño y, durante el turno enemigo inmediato, la unidad recibe -30 % de daño.
- Incluye además Modo AUTO y acciones combinables libremente durante la Fase del Jugador.

## 6. SISTEMA SP
Cada personaje dispone de su propio contador de SP y cada habilidad tiene un coste específico e independiente. El SP se obtiene mediante **ataques normales**, **Skill Orbs** obtenidos durante **Fusion** y el **botín generado por el daño** a los enemigos (reparto aleatorio al terminar la fase del jugador). **Charge no otorga SP.**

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
Los enemigos actúan mediante patrones configurables (atacar `REAR`, `VANGUARD`, filas o columnas). Todos los enemigos entran en **Overkill** al llegar a `0 HP`: permanecen visibles durante unos instantes, aceptan impactos y llenan una barra roja/dorada. El daño de Overkill genera el doble de botín, pero la barra marca el límite de recursos de ese enemigo: al llenarla, ya no da más botín. Si el enemigo no recibe daño durante la ventana de Overkill, desaparece.

## 15–19. TURNOS, AUTO Y ARQUITECTURA MODULAR
Fase del Jugador (libre orden de acciones, sincronización y movimiento) -> Fase del Enemigo -> Siguiente Turno, con soporte para Modo AUTO táctico.

## 20. CORRECCIONES DE REGLAS (v2)

### 20.1 Charge
- Charge **no genera puntos para la definitiva (SP)**.
- El siguiente ataque de la unidad (normal o especial) aplica **+50 % de daño**.
- Durante el **turno enemigo inmediato** la unidad recibe **-30 % de daño**.
- El bono de daño permanece hasta que la unidad vuelva a atacar.
- Si la unidad ya está cargada, puede **volver a cargar** en su siguiente turno para mantener el estado y renovar la reducción del 30 % durante la fase enemiga.

### 20.2 Elementos
- **Fuego** vence a **Planta**, **Planta** vence a **Agua** y **Agua** vence a **Fuego**: 1.5× daño, 0.75× en sentido contrario.
- **Luz** y **Oscuridad** se vencen mutuamente: 1.5× entre ellas y 1.0× contra los otros tres elementos.
- Al marcar un objetivo, cada personaje muestra sobre su casilla **▲** si su tipo es muy eficaz contra el del enemigo y **▼** si es poco eficaz.

### 20.3 Botín del turno
- Cada punto de daño aplicado a un enemigo genera **curación** y **SP** para el equipo. No es necesario derrotarlo.
- El daño durante el **Overkill** genera el doble de botín, pero solo hasta llenar su barra. Una vez llena, ese enemigo no entrega más recursos.
- El botín sale del enemigo como **orbes** a medida que baja su barra de vida (o sube la de Overkill). Cada orbe vuela hasta una aliada viva y **solo al llegar** le entrega su HP o su SP.
- La asignación de cada orbe es **al azar entre las aliadas vivas**; no hay prioridad para quien da el último golpe.

### 20.4 Rondas y fase enemiga oculta
- El combate se juega por **rondas**. Cada ronda tiene una Fase del Jugador y una Fase Enemiga.
- El jugador **no conoce** el movimiento enemigo: no hay telegrafiado de casillas rojas.
- Cada enemigo elige su zona de ataque (columna, fila o cruz) al resolver su propio turno.
- Los impactos se muestran con números de daño flotantes, sacudida de la unidad y color por elemento.

### 20.5 Ritmo, botín y Overkill
- Las acciones se resuelven poco a poco: cada aliada tiene un tiempo de canalización visible antes del impacto.
- La vida del enemigo y la barra de Overkill **progresan de forma suave** desde el valor visible hasta el nuevo, en el orden en el que llegan los ataques. Varios ataques seguidos se acumulan y la barra recorre más distancia.
- La fase enemiga se resuelve **enemigo por enemigo**, con una pausa visible entre ataques.
- Al llegar a `0 HP`, el enemigo entra en **Overkill** y permanece visible. Si no recibe daño durante `overkillWindowMs`, desaparece.
- La barra de Overkill se llena con el daño recibido a `0 HP`; ese daño genera el doble de botín y llenar la barra da una bonificación extra.
- Las tres filas del tablero miden lo mismo aunque alguna quede vacía, para que las casillas no cambien de tamaño.

## 21. CORRECCIONES DE REGLAS (v3)

### 21.1 SP máximo
- El máximo de SP de cada unidad es exactamente el coste de su habilidad definitiva. Si la habilidad cuesta 16 SP, el máximo es 16.
- El SP por encima de ese máximo se descarta.

### 21.2 Oleadas
- El sector se juega en 3 oleadas visibles: tanteo, presión y jefe final.
- Al limpiar una oleada aparece un cartel, se reparte el botín y, tras una pausa, entra la siguiente.
- La victoria requiere limpiar todas las oleadas. Los enemigos en Overkill retrasan el fin de su oleada.

### 21.3 Prioridad de objetivos
Sin enemigo marcado, el ataque normal elige así:
1. La columna enemiga más cercana al jugador que tenga enemigos vivos.
2. Dentro de esa columna, el enemigo que coincide con la fila del atacante.
3. Si no hay coincidencia de fila, el enemigo de esa columna con menos HP.

El primer ataque de un grupo fija el objetivo; todos los golpes consecutivos del mismo grupo atacan a ese enemigo. Al terminar el golpe, la prioridad se vuelve a calcular.

### 21.4 Ritmo del botín
- El botín generado por el daño se reparte solo cuando terminan todas las acciones de la fase del jugador, con un margen visible tras el último impacto.
- Los valores de HP y SP suben sobre la casilla de la unidad que los recibe, de forma escalonada.

### 21.5 Modo AUTO
- El botón AUTO es un interruptor: el combate se juega solo hasta que se desactiva.
- AUTO reposiciona unidades, elige objetivos, busca Fusion, usa Charge cuando no puede atacar y lanza definitivas cuando aportan daño o curación.