# Warland 3 · Armas de Luz y Oscuridad

**Actualización 0.1.90.** Anclaje de 4 bloques con Lentitud III por 3 s. Paso Umbrío repetible durante 5 s y recarga posterior de 12 s. Gestos y contactos de guadaña y dagas pueden llegar en ticks distintos. [Detalle y prueba breve](docs/feedback/equipo_astral_0_1_90.md).

**Actualización 0.1.89.** Valores de la revisión de balance autorizada para las cuatro armas ya publicadas. [Cifras y prueba](docs/feedback/equipo_astral_0_1_89.md).

**Actualización0.1.54:** habilidades y forja con encantamientos del Arco aceptadas [ind]. Flecha de carga vanilla con acentos astrales y tamaño ampliado; nueva apariencia Por validar. [Informe y prueba visual](docs/feedback/aspecto_arco_0_1_54.md).

> Antecedente0.1.53: [Arco de Horizonte](docs/feedback/arco_horizonte_0_1_53.md), autorizado y Por validar. Primera pareja conserva controles/poses; recarga al reconectar pendiente.

[Inicio](README.md) · [Plan general](PLAN_DESARROLLO.md) · [Plan técnico de la primera pareja](docs/disenos/diseno_base_combate_forja.md) · [Guion futuro](docs/pruebas/PRUEBA_ARMAS_A.md)

**Decisiones de diseño aprobadas por el usuario el 3 de diciembre de 2026, con las precisiones de este documento.** Última instrucción: texturas R1 aceptadas; integrar según el plan con animaciones estilizadas vanilla. [R1](previews/armas/revision_01/README.md). Las decisiones sustituyen los números y controles de la revisión original. No constituyen validación en Bedrock.

**Antecedente 0.1.48:** primera pareja corregida, Por validar en aquel tramo; [feedback y alcance vigente](docs/feedback/revision_armas_0_1_47.md). Solo muestras de forja; equipo personal cerrado por recuperación ante corte abrupto pendiente. Arco incorporado posteriormente en0.1.53; Dagas, armaduras/calendario pendientes.

## Ajuste vigente 0.1.48

Pulso: impulso vertical 1,0 y horizontal 1,2, sin daño directo; Caída Lenta 1,5 s, radio/coste/recarga sin cambios. Sacrificio: daño nativo 4×1 HP cada 4 ticks; siempre salud roja. Con Absorción, resta directa y reacción alternativa (sin consumir dorados ni quitar efectos). Requisito de salud y protección no letal conservados. Animaciones FP/TP aceptadas intactas. [Prueba breve](docs/feedback/revision_armas_0_1_47.md).

## 1. Obtención exclusiva y costes aprobados

Las armas se obtienen interactuando con el NPC del **Herrero**, durante su evento. No hay receta ordinaria en mesa ni acceso de jugador por comandos administrativos. Apariencia, lugar, horario y duración del evento no están definidos; un modo manual de laboratorio se propone en el plan técnico, sin inventar su calendario de producción.

| Arma / ID estable | Rama | Coste | Transferencia |
|---|---|---|---|
| Lanza Astral · `warland_meteor:astral_spear` | Luz, turquesa | 1 `minecraft:netherite_spear` + 1 `warland_meteor:light_ingot` | 100% encantamientos, nombre y desgaste proporcional. |
| Arco de Horizonte · `warland_meteor:horizon_bow` | Luz, turquesa | 1 `minecraft:bow` + 1 `warland_meteor:light_ingot` | 100% encantamientos, nombre y desgaste proporcional. |
| Dagas de Sombra · `warland_meteor:shadow_daggers` | Oscuridad, morado | 2 `warland_meteor:dark_ingot` + 2 `minecraft:stick` | Desde cero; encantables en mesa/yunque. |
| Guadaña del Vacío · `warland_meteor:void_scythe` | Oscuridad, morado | 1 `minecraft:netherite_axe` + 3 `warland_meteor:dark_ingot` | 100% encantamientos, nombre y desgaste proporcional. |

Cada lingote cuesta 8 fragmentos y su catalizador: materiales astrales por arma 8 / 8 / 16 / 24 fragmentos respectivamente. Un meteorito completo rinde hasta 3 lingotes totales, no 3 por rama. Los costes no fijan por sí solos una cuota de armas ni un horario del Herrero.

## 2. Primera pareja

### Lanza Astral — control, alcance y gravedad

- Base: componentes nativos de lanza; daño base igual al de la lanza de netherite del motor objetivo. Alcance máximo ampliado **+1,5 bloques**, sin raycast de daño duplicado. Mantener la identidad del ataque cinético vanilla.
- **Pulso Gravitatorio:** **Agacharse + Usar**, empuje en cono frontal de alcance/radio **4 bloques**, **Caída Lenta durante 1,5 s**, recarga **12 s**.
- Cada ejecución de la activa consume **12 puntos de durabilidad**. No es daño extra de la lanza.
- Caída Lenta amortigua; **no garantiza salvar caídas extremas**.
- Partículas turquesa. Separar el pulso del uso cinético normal y evitar repetición automática por mantener pulsado es una condición de implementación y prueba.
- El valor de referencia publicado por Mojang es alcance máximo 4,5 en Supervivencia; ampliarlo daría 6. No se da por probado en el BDS instalado ni se modifica silenciosamente el alcance mínimo. El tratamiento del alcance de Creativo se documenta en el plan técnico.

### Guadaña del Vacío — barrido y sacrificio

**Actualización aprobada0.1.40:** ataque normal con cooldown nativo propio0,70s y swing de igual duración; sustituye la referencia genérica anterior a cadencia de hacha. Daño/hitbox/barrido de script intactos.

- Daño base **igual al hacha de netherite**; cadencia nativa de ataque **0,70s** aprobada en0.1.40, sin importar el combate de Java.
- Barrido frontal de **máximo 3 objetivos en total**: principal y hasta 2 secundarios. Cada secundario recibe **50% del daño base**. No se repite el golpe principal por script.
- **Corte de Marchitamiento:** **Usar** drena **4 HP (2 corazones)** en cuatro pasos de1HP separados por4ticks (unos0,8s a20TPS), por petición del usuario en0.1.46. Tras completar el pago imbuye el arma durante **5 s** y se consume en el siguiente impacto principal permitido. Cambiar ranura/copia, cámara, salida, muerte o falta de vida interrumpe sin carga; conserva recarga y HP consumidos. No hay reembolso automático.
- No activar con salud **≤4 HP**; sacrificio no letal. **Wither II**, amplificador **1**, durante **3 s**, **solo en el objetivo principal**. Recarga **14 s desde el inicio del drenaje**, persistente. Antes de cada pago se exige salud>1HP para no rematar al portador.
- Wither es el efecto nativo: no añadir daño paralelo para forzar su resultado. La frase antigua «ignorando armadura» no promete ignorar todo efecto defensivo, inmunidad o protección regional; su interacción real debe medirse.
- Partículas violetas. Golpe fallido, bloqueado o contra objetivo excluido: política de consumo y expiración en el plan técnico como propuesta, sin ampliar el daño aprobado.

## 3. Armas posteriores: documentadas, no incluidas en el primer lote

### Arco de Horizonte

- Gravedad al **25% de la gravedad original de la flecha** durante los primeros **40 bloques de recorrido acumulado**; después restaurar el valor original. No equivale a 40 bloques de distancia en línea recta ni a 40 ticks.
- **Disparo de Anclaje:** **Agacharse + Disparar**, campo de radio **3 bloques**, duración **3 s**, **Lentitud I no acumulable**, máximo **1 campo activo por jugador**, recarga **14 s**.
- Activa: **12 puntos de durabilidad** por ejecución. Revalidar impactos y objetivos según el filtro común.
- Antes de implementarlo: comprobar carga/disparo, munición, encantamientos, atribución de flecha, caducidad y limpieza; no cambiar flechas ajenas.

### Dagas de Sombra

- Daño base **6**, intervalo de ataque **0,35 s**, durabilidad **1561** y encantamientos de espada: aprobados expresamente para el lote 0.1.55. Sin penalización de armadura; no se inventa una reducción numérica del alcance. La cadencia comparte una reserva por jugador, también al atacar al aire.
- Pasiva prevista: impactar sobre escudo activo **inhabilita el bloqueo durante 1,5 s**, **sin daño directo a través del escudo**. **Aprobado diferir su habilitación:** 0.1.55 entrega ataque, forja y Paso Umbrío; la pasiva sigue pendiente de una prueba con dos jugadores. Sonda nativa identifica categoría `minecraft:shield`, pero no demuestra detección inequívoca del golpe bloqueado. No retirar, reemplazar ni mover el escudo, ni inferir bloqueo solo por agacharse.
- **Paso Umbrío:** **Usar**, impulso horizontal con **4 bloques como objetivo del aporte**, colisión nativa, **Invisibilidad durante 1 s**, recarga **5 s** (reducción expresa del usuario en0.1.59). Decisión expresa para0.1.57: **inercia natural**, sin teletransportes ni frenado forzado; corriendo o deslizándose puede recorrer más. Al dejar de aportar no borra velocidad ni empujes ajenos. [Corrección y prueba](docs/feedback/dagas_impulso_blockbench_0_1_57.md).
- Forja desde cero: **2 palos + 2 lingotes de Oscuridad**. En el lote solo materiales de muestra; sin herencia de una pieza base.
- La nueva especificación sustituye el antiguo paquete de Invisibilidad + Velocidad II durante 1,5 s; **no se conserva Velocidad II**.

## 4. Reglas comunes aprobadas

1. **Forja segura:** comprobar compatibilidad antes de consumir piezas o lingotes. Si no se puede preservar el 100% de encantamientos y el desgaste proporcional, cancelar sin cobrar. Mantener también el nombre. No prometer conservación de datos no accesibles sin una prueba.
2. **Recargas persistentes:** DynamicProperties del jugador por arma/habilidad. Cambiar ranura, usar otra copia o reconectar no reinicia el cooldown.
3. **Filtro único `canAffectTarget` — revisión expresa del usuario, 03/12:** permitir objetivos como vanilla, incluidos animales, mascotas y jugadores. Sin whitelist de hostiles ni interceptor de daño por arma. Activas/secundarios respetan protecciones generales conocidas y PvP del mundo. Hito 0A regional continúa pendiente; no cambia gamerules.
4. **Luz paga durabilidad:** cada ejecución de activa resta 12. Oscuridad mantiene sus compromisos aprobados; la guadaña paga salud.
5. **Entorno:** ninguna habilidad rompe bloques, daña contenedores ni afecta a jugadores protegidos fuera de zonas de combate habilitadas. El alcance de esta regla sobre el minado ordinario con el arma se registra aparte.
6. **Interfaz:** cooldown en Action Bar, color de rama, sin spam de chat; sonido sutil al completarse. Controles nativos que deben probarse en PC y móvil.
7. **Balance:** las igualdades exactas de daño de Lanza/Guadaña y daño 6 de Dagas prevalecen sobre el techo genérico antiguo «Netherite +1». El daño final con encantamientos, críticos, armadura y efectos debe medirse; no se declara equilibrado por cálculo de daño base.

## 5. Estado y pendientes reales

**Aprobado:** identidad, costes, orden base→Lanza/Guadaña→Arco/Dagas, controles, efectos, recargas y arquitectura señalados arriba.

**Por comprobar técnicamente:** comportamiento cinético y cancelación de uso agachado, cadencia real, mitigación y barrido, serialización de equipo, recuperación de forja tras cierre abrupto, control de escudo y comodidad móvil. La primera pareja tiene implementación y ensayos técnicos; las comprobaciones de jugador siguen pendientes.

**Propuestas por cerrar:** ángulos/fuerzas y alcance del barrido; durabilidad/reparación; política con menos de 12 puntos restantes; sesión del Herrero y arte. Valores recomendados e impacto en el trabajo se reúnen en [Ítems ambiguos del plan técnico](docs/disenos/diseno_base_combate_forja.md), evitando volver a preguntar decisiones ya aprobadas.

La documentación precedió al código y el usuario aprobó el arte R1 antes de integrarlo. Este archivo define el producto; el [plan técnico](docs/disenos/diseno_base_combate_forja.md) define ejecución y riesgos, y el [guion](docs/pruebas/PRUEBA_ARMAS_A.md) define las comprobaciones futuras. 0.1.29 es el lote corregido de laboratorio; ningún hito nuevo Hecho.
