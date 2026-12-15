# Lingotes astrales · alcance aprobado hasta refinado

**Estado: Por validar.** Reparto aprobado por el usuario el03/12/2026. Este documento concreta la entrega que termina en el lingote cocinado y la revisión visual previa a integrarla. No declara validación de Bedrock.

## Alcance y precedencia

La instrucción nueva adelanta los lingotes respecto del§4.1 de [Progresión del Mineral Astral](../../progresi_n_del_mineral_astral_luz_y_oscuridad.md). Herrero, armas, armaduras, estadísticas y transferencia de equipo quedan para otro hito. Esta sustitución temporal es expresa, no una duda de diseño. Los costes e identificadores ya aprobados se conservan.

Se implementarán cuatro objetos y cuatro recetas. El Fragmento Astral sigue siendo el recurso común de los24núcleos del meteorito. No se crean nuevos tipos de caída, cuotas, recompensas ni efectos de afinidad sobre jugadores.

|Objeto|Identificador estable|Obtención|
|---|---|---|
|Lingote de Luz sin refinar|`warland_meteor:raw_light_ingot`|Mesa:8fragmentos en borde y1fragmento de eco en centro; salida1.|
|Lingote de Luz Refinado|`warland_meteor:light_ingot`|Alto horno:1sin refinar→1refinado.|
|Lingote de Oscuridad sin refinar|`warland_meteor:raw_dark_ingot`|Mesa:8fragmentos en borde y1rosa de Wither en centro; salida1.|
|Lingote de Oscuridad Refinado|`warland_meteor:dark_ingot`|Alto horno:1sin refinar→1refinado.|

Todos apilables a64 como los materiales normales. Se mantiene el nombre «lingote sin refinar» del documento aunque su icono sea un trozo irregular de materia bruta, según la nueva indicación visual. Sin receta inversa ni cambio de rama. Rendimiento teórico:24fragmentos→3lingotes si se aportan3catalizadores y combustible.

## Dirección visual

Referencia del usuario: [Minerales.png](../../referencias/Minerales.png). Inspiración de textura/paleta; no copiar las formas ni la distribución de vetas de sus ejemplos.

- Brutos: silueta irregular de materia bruta Minecraft (enfoque raw iron/raw gold), masa oscura con pequeñas inclusiones de color. No una barra rectangular ni otro meteorito.
- Refinados: barra compacta con volumen mediante sombreado de píxel, reconocible como lingote vanilla; bordes y detalles astrales propios.
- Luz: cian/turquesa; Oscuridad: púrpura/magenta. Metal oscuro coherente entre las cuatro piezas. Diferenciar también forma bruta/refinada, no sólo color.
- Exportación objetivo16×16 con transparencia; comparación a escala de inventario y ampliada sin suavizado. Sin animación, partículas de ítem ni efecto de luz ambiental.
- El usuario verá los cuatro juntos antes de integrar. La generación asistida se documentará con fuentes y prompts; una lámina de estudio no equivale a captura de Bedrock.

## División de tareas y orden

|Responsable|Archivos propios / responsabilidad|Entregable|
|---|---|---|
|Codex de recetas|`addon/tools/astral_progression.mjs`, pruebas específicas y evidencia técnica.|Catálogo, cuatro definiciones de ítem, cuatro recetas, entradas de atlas y textos; módulo declarativo sin efectos al importar.|
|Codex de arte|`previews/progresion_astral/revision_01/`.|Cuatro propuestas, fuentes/prompts, PNG y lámina de comparación. No edita BP/RP.|
|Coordinador|Diseño, revisión, integración futura en generador/verificador, pruebas BDS y documentación.|Entrega única e inmutable, compilado/paquete sincronizados y guion único.|

Máximo dos subagentes. Primero arte y recetas en paralelo; después revisión visual, integración y pruebas. Sólo el coordinador modifica el generador común para evitar pisar atlas/nombres. No se modifica Sports.

## Viabilidad y comprobaciones

**Verificado en código:** el generador actual registra un único ítem propio, `fragment`, su icono y sus traducciones. Regenera el atlas y los textos en cada build: los nuevos objetos deberán conectarse al generador, no añadirse sólo a los JSON compilados. Se reutilizan UUID y espacio de nombres existentes. El catálogo de progresión no necesita bucles por tick ni persistencia de eventos nueva.

**Verificado en documentación oficial:** `minecraft:recipe_furnace` admite `tags` de estaciones, entre ellos `blast_furnace`; se usará exclusivamente ese tag. Sus campos publicados describen entrada/salida, sin un tiempo de cocción ni XP personalizado para esta receta. Se conserva el funcionamiento nativo y no se promete un tiempo sin medirlo. [Referencia oficial](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/recipereference/examples/recipedefinitions/recipe_furnace?view=minecraft-bedrock-stable).

**Por comprobar al integrar:** carga de los cuatro IDs, consumo1→1 con combustible en alto horno real, rechazo en horno/ahumador, conservación al reiniciar y mensajes de contenido. La receta shaped y su descubrimiento en interfaz deben probarse con cliente; las pruebas de datos por sí solas no demuestran el crafteo humano. Se verificará la lectura del icono en PC/móvil según el dispositivo que aporte el usuario.

## Riesgos y recuperación

- ID/icono sin registrar: comprobación de enlaces catálogo→atlas→PNG y carga BDS antes de publicar.
- Receta demasiado amplia o salida duplicada: patrón3×3 exacto, catalizador por rama, salida1; pruebas de contrato con casos negativos.
- Cocción en estación equivocada: tag exclusivo y ensayo nativo con controles de horno/ahumador.
- PNG grande bonito pero ilegible a16: comparar ambos tamaños y pedir revisión visual antes de integrarlo.
- Desconexión durante cocción: horno y recetas nativos; comprobar continuidad tras reinicio. No introducir un inventario alternativo ni scripts que retiren ingredientes.
- Desinstalación de un pack con materiales ya obtenidos: conservar entregas previas y copia del mundo. No recomendar bajar versión o retirar Venue con objetos nuevos en inventarios.

## Hitos

|Hito|Esfuerzo estimado|Estado|
|---|---|---|
|Catálogo, recetas y comprobaciones de datos|Bajo|Por validar: integrado en 0.1.27; pruebas técnicas pasan|
|Cuatro iconos y vista previa|Medio|Por validar en juego: brutos R1 y refinados R4 aprobados e integrados|
|Integración y ensayo de cocción en BDS|Medio|Por validar: cocción nativa, negativos y reinicio comprobados|
|Paquete y prueba breve con jugador|Bajo|Por validar|

No requiere interruptor de versión: son objetos y recetas nuevos; no sustituyen una ruta incompatible del meteorito. Se conservan los controles actuales del laboratorio. No se asigna «Hecho» a ningún hito.

## Guion único propuesto, después de instalar

Un administrador en Supervivencia,16fragmentos,1fragmento de eco,1rosa de Wither, mesa, alto horno, horno y combustible. No hace falta provocar otro meteorito si ya tiene materiales; el administrador puede suministrar sólo el material faltante en pruebas.

|Orden|Acción|Esperado|Resultado|
|---|---|---|---|
|1|Fabricar una unidad bruta de cada rama con el patrón acordado.|Consume8fragmentos y1catalizador por unidad; salen dos ítems distintos y legibles.|[ ]|
|2|Intentar cocinar cada bruto en horno normal; después usar alto horno.|Horno normal no lo refina; alto horno produce1refinado por cada bruto y usa combustible.|[ ]|
|3|Comparar los dos refinados en inventario y mano; guardar/salir/volver.|Nombres e iconos correctos; cantidades conservadas. Sin efecto de equipo añadido.|[ ]|

Registrar Pasa / Falla / Rechazo conservador / No probado, dispositivo, versión, ingredientes y cualquier aviso literal. No se añaden avisos de chat personalizados para crafteo/cocción; la interfaz será la nativa.

## Preparación terminada

[Vista previa R1](../../previews/progresion_astral/revision_01/comparativa_final_png16.png) · [Prompts de generación](../../previews/progresion_astral/revision_01/prompts.json) · [Contrato de recetas y seis pruebas focales](../../evidencias/progresion_astral/recetas.md). Vista de estudio, no captura de Minecraft. Generación built-in imagegen; reducción técnica NEAREST a16×16 preservando alfa. Se espera revisión visual antes de integrar. Compilados y paquete0.1.26 permanecen sincronizados.

### Revisión visual posterior

El usuario aprueba las materias brutas R1 de `comparacion_visible.png`; sus PNG16 se conservan sin cambios. Solicita mejorar únicamente los refinados. R2 buscará volumen de barra, planos metálicos legibles y cantos definidos. Esta aceptación no valida el recurso dentro de Bedrock ni autoriza dar por aprobado el aspecto refinado pendiente.

R2 disponible: [comparación de refinados](../../previews/progresion_astral/revision_02/comparacion_refinados_r2.png). Materias brutas R1 idénticas por hash. Sólo se propone el nuevo acabado de los refinados; su aprobación e integración siguen pendientes.

R3 sustituye R2 como propuesta: el usuario solicita calcar la forma vanilla y cambiar sólo textura. [Comparación vanilla y astrales](../../previews/progresion_astral/revision_03/comparacion_vanilla_r3.png). Ambos refinados conservan la máscara visible 16×16 de iron_ingot; los brutos permanecen sin cambios. Pendiente de revisión e integración.

El usuario aprueba la base R3 y solicita un último retoque astral. [R4](../../previews/progresion_astral/revision_04/README.md) conserva su silueta y añade detalle en vetas/inclusiones; pendiente de revisión visual antes de integrar.

## Integración 0.1.27

El usuario aprueba R4 y ordena añadir los objetos al juego. Arte canónico en `models_src/items/astral/`, copiado por el generador sin alterar píxeles. Cuatro ítems, cuatro recetas, atlas y tres idiomas integrados. 442 pruebas automáticas pasan. En BDS aislado ambas ramas refinan 2→2 con combustible; horno/ahumador conservan entrada y combustible sin producir salida. Los cuatro IDs y cantidades persisten tras reiniciar en un cofre de prueba. Esto no acredita crafteo mediante interfaz ni inventario de Player.

[Guion único del lote](../../PRUEBA_LINGOTES_0_1_27.md) · [Evidencia técnica](../../evidencias/0.1.27/README.md). Estado Por validar; ningún hito Hecho.

## Resultado del usuario posterior a la instalación

«Testing new ore.mp4» y aceptación «para mi todo funciona correctamente»: Pasa [ind] para crafteo, refinado, apariencia y negativa breve en horno normal. Fabricación observada en Creativo; reconexión personal no mostrada. [Informe](../feedback/revision_lingotes_0_1_27.md). No se declara un hito Hecho ni se amplía el alcance a Herrero/equipo.

Confirmación posterior del usuario: «Entre y sali del server con los objetos y los mantuve». Reconexión personal **Pasa [ind] por reporte directo**; queda cubierta la comprobación pendiente del guion. No se atribuye al vídeo ni valida muerte/PvP.

## Alcance posterior aprobado, sin alterar esta entrega

Tras aceptar lingotes y reconexión, el usuario aprueba base común de combate/forja y Lanza/Guadaña primero, Arco/Dagas después. [Diseño de la primera pareja](diseno_base_combate_forja.md). La instrucción más reciente exige terminar documentación antes de código. Herrero y armas continúan fuera del contenido instalado 0.1.27; no se reabren los costes/arte de lingotes.
