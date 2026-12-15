# Evento Aleatorio: Impacto Astral (Meteorito) — Warland 3

**Estado:** Propuesta de diseño lista para validación y paso a Codex  
**Enfoque:** Experiencia cinematográfica, exploración cooperativa/competitiva justa y estética dual (Luz / Oscuridad).

---

## 1. Visuales, Estética y Cámara Cinemática (Nuevo)

### Estilo Visual del Meteorito (Inspirado en referencia voxelizada)
Manteniendo esa silueta esférica irregular y orgánica que se ve en la referencia, pero con identidad propia para **Warland 3** (choque entre la Luz del Dios y la Oscuridad):
* **Corteza Exterior:** Roca espacial rugosa en tonos **obsidiana profunda, pizarra negra y basalto quemado**, con grietas irregulares.
* **Vetas y Núcleo:** Brillo intenso en **violeta astral (`#9D4EDD`), cian etéreo (`#00F5D4`) y destellos magenta**, simulando energía estelar contenida dentro de piedra corrupta.
* **Partículas y Sonido:** 
  * Durante la caída: estela de humo oscuro mezclada con chispas cian/violeta y partículas de polvo estelar flotando alrededor (clave para que se vea épico en la cinemática).
  * En tierra: pulso de partículas ascendentes y un zumbido grave/campana cristalina audible a 25 bloques (ayuda mucho a los jugadores de móvil a ubicarlo entre árboles o montañas).

### Secuencia de Cámara Cinemática (`minecraft:free`)
Cuando el evento se active en el Overworld, se ejecutará una secuencia breve y segura para todos los jugadores conectados (excepto quienes estén en medio de un partido activo en `warland_sports`):
1. **Aviso previo (3 segundos):** Sonido de trueno lejano / vibración y mensaje en pantalla: *"El firmamento se fractura..."*
2. **Toma Cinemática (5 a 6 segundos):**
   * Usando `player.camera.setCamera("minecraft:free", ...)`, la cámara de los jugadores se traslada suavemente a un punto elevado cerca de la zona de impacto (con fade-in/fade-out negro de 0.5s para evitar mareos o cargas bruscas de chunks).
   * Los jugadores ven en vivo cómo la entidad/estructura del meteorito desciende en diagonal dejando su estela de partículas y choca contra el suelo con una explosión visual (sin destruir construcciones protegidas).
   * *Nota técnica de seguridad para Codex:* Mientras dura la cámara cinemática (5s), los jugadores reciben inmunidad temporal (`resistance` 255 / invulnerabilidad) para que ningún creeper o mob los mate mientras miran la escena.
3. **Regreso y Coordenadas en Chat:**
   * La cámara vuelve al jugador (`player.camera.clear()`).
   * Aparece en el chat el anuncio oficial con las coordenadas aproximadas (o exactas, según decidas) del impacto:
     > **[EVENTO]** *Un fragmento celeste ha impactado en el Overworld cerca de `X: 420, Y: 74, Z: -310`.*

---

## 2. Respuestas y Decisiones para Codex

Aquí tienes las posturas recomendadas para responder a cada una de las 6 preguntas del desarrollador:

### Pregunta 1: Experiencia principal (A, B o C)
* **Decisión recomendada:** **Fusión A + C (Cinemática + Búsqueda por coordenadas + Enfriamiento de 3 minutos).**
* **Por qué:** Como la cinemática y el chat dan las coordenadas, la carrera hacia el punto será emocionante. Añadir un **sello térmico/oscuro de 3 minutos** al llegar evita que el jugador más rápido (o quien esté más cerca) pique el núcleo en 5 segundos antes de que lleguen los demás, especialmente quienes juegan desde móvil.

### Pregunta 2: Origen narrativo (Luz, Oscuridad o ambas)
* **Decisión recomendada:** **Ambas (Origen ambiguo al inicio).**
* **Integración con el Lore:** No revelamos si lo envió el Dios del Templo o si es un escombro de la Oscuridad. El mineral combina piedra oscura con luz astral, dejando que los jugadores especulen y preparando el terreno para futuras semanas (forja de equipo).

### Pregunta 3: Concurrencia, horarios y administración
* **Decisión recomendada:** **Franja estelar viernes/sábado noche (hora Colombia) + auto-limpieza.**
* **Escalado:** 
  * Menos de 6 jugadores conectados $\rightarrow$ **1 meteorito** (concentra a todos en la misma escena y disputa).
  * 6 o más jugadores $\rightarrow$ **2 meteoritos simultáneos** en zonas distintas.
  * El evento debe tener temporizador de auto-limpieza (si nadie lo extrae en 25–30 min, el núcleo se apaga y desaparece).

### Pregunta 4: PvP, muerte y zonas protegidas
* **Decisión recomendada:** **PvP acotado al cráter (radio de 50 bloques) y `keepInventory` activo.**
* **Reglas claras:**
  * Nadie pierde su armadura ni herramientas personales al morir en el evento (evita frustración entre amigos).
  * Si un jugador muere dentro del radio del meteorito, suelta únicamente los **fragmentos de meteorito** que haya picado en ese evento (o reaparece lejos perdiendo la posición).
  * **Exclusiones obligatorias de caída:** Templo del Dios (Spawn), Zona de Comercio del Warden, canchas de `warland_sports`, Máquina de Garra y bases/viviendas de jugadores.

### Pregunta 5: Mineral nuevo y estética en primera entrega
* **Decisión recomendada:** **Incluir roca exterior, bloque de núcleo y mineral bruto en esta entrega.**
* **Alcance:** Dejamos armaduras, armas y habilidades para la siguiente fase (ej. evento del Herrero/Forja), pero desde ya los jugadores pueden picar, guardar y comerciar el mineral en la zona del Warden.

### Pregunta 6: Coexistencia técnica y versión de Bedrock
* **Decisión recomendada:** **Unificar bajo el ecosistema `warland` y confirmar versión real.**
* **Notas para Codex:**
  * Usar identificadores propios (`warland_meteor:...`) y pausar/excluir de la cinemática a jugadores que estén en estado activo dentro de `warland_sports`.
  * Verificar la versión exacta del servidor dedicado de producción (en docs figura `1.26.62.1` de pruebas).

---

## 3. Datos rápidos que necesitamos confirmar contigo para cerrar con Codex

Para que Codex empiece a programar hoy mismo, confírmame estos 4 puntos cortos:

1. **Coordenadas en chat:** ¿Quieres que salgan las **coordenadas exactas** del impacto después de la cinemática, o un **rango aproximado** (ej. `X: ~400, Z: ~-300`) para que tengan que buscar un poco al llegar?
2. **Sello de extracción:** ¿Confirmamos los **3 minutos de espera/estabilización** al encontrar el meteorito antes de poder picar el núcleo?
3. **Protección actual:** ¿Cómo están protegidos hoy el Templo, las canchas y las casas? (¿Por coordenadas definidas en script, bloques `deny`/comandos, o acuerdo entre jugadores?)
4. **Jugadores y versión:** ¿Cuántos amigos se conectan en promedio y confirmas si el servidor definitivo correrá en la misma versión de pruebas (`1.26.62.1`)?