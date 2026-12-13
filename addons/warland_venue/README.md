# Warland Venue · addon 0.1.83

**0.1.83 · Combate de los colosos.** Los clips salen de los modelos de estudio R1. La escena usa los colores y sonidos de R2. [Prueba y evidencia](../docs/feedback/colosos_0_1_83.md).

**0.1.82 · Colosos.** Daño de contacto nativo en la mordida y la pisada. Corrección de alcance en el rig de la geoda. [Prueba y evidencia](../docs/feedback/colosos_0_1_82.md).

**0.1.81 · Colosos.** Interpolación temporal de las muestras en el paquete de recursos. [Evidencia y prueba breve](../docs/feedback/colosos_0_1_81.md).

**0.1.80 · Colosos.** Puntos de apoyo exportados del modelo, propiedades de entidad y animación de contacto sobre el paso original. [Evidencia y prueba breve](../docs/feedback/colosos_0_1_80.md).

**0.1.79 · Marcha en ladera.** El servidor calcula dos pendientes para el ciempiés y una para la geoda. El RP aplica esas pendientes sobre las animaciones de cada criatura. [Guion y evidencia](../docs/feedback/colosos_0_1_79.md).

**0.1.78 · Colosos.** Pausas durante las acciones, comprobación de toda la huella al avanzar y petrificación por columnas en ladera. Por validar en cliente. [Grabación y prueba breve](../docs/feedback/colosos_0_1_78.md).

**0.1.77 · Marcha, combate y alto horno.** Ciempiés R5 y Geoda R8. El modo corto apunta a 96 bloques y 500 de vida, el completo a 900 bloques y 3000 de vida. Cada lote sale después de una sacudida. Por validar visualmente en cliente. [Cambios y prueba breve](../docs/feedback/colosos_0_1_77.md).

**0.1.76 · Invocación de colosos.** El operador puede llamar a ambas criaturas en cualquier bioma del Overworld. Se buscan sitios secos alrededor del jugador, considerando el tamaño de la criatura. Por validar en cliente. [Prueba y evidencia](../docs/feedback/invocacion_colosos_0_1_76.md).

**0.1.75 · Colosos errantes.** Ciempiés R4 y Coloso R7 en Minecraft, con pruebas cortas de operador y aparición automática apagada. Revisión en cliente pendiente. [Prueba de los dos recorridos](../docs/feedback/colosos_errantes_0_1_75.md).

**Antecedente 0.1.74:** visitas y cupos persistentes, santuario, revisión de forjas y calendario configurable para Herrero/meteorito. [Guion](../docs/feedback/visitas_herrero_0_1_74.md). 686 pruebas; cliente Por validar. Sonda de esta entrega en BDS temporal 1.26.70.3, no en el directorio histórico `servidor_local`.

**Actual 0.1.69:** Herrero R5, acabado vanilla, puesto desplazado y chispas al contacto. [Guion](../docs/feedback/herrero_vanilla_chispas_0_1_69.md). Por validar en cliente; apartados inferiores históricos.

**Actual 0.1.68:** Herrero R4 aprobado, exportado de Blockbench con su textura exacta; campamento redistribuido de 30 bloques. [Guion](../docs/feedback/herrero_r4_0_1_68.md). Integración Por validar; apartados inferiores históricos.

**Actual 0.1.67:** campamento de 33 bloques vanilla, un solo herrero y recuperación registrada. [Guion visual](../docs/feedback/herrero_bloques_0_1_67.md). Por validar; los apartados siguientes conservan antecedentes.

**0.1.65 · Dagas: animación R10, Por validar.** Tras el fallo visual R9, gesto y compensación comparten una fase suave; corte elevado y movimiento TP más claro. Reposos, tamaños, daño, cadencia de 0,35 s y dash conservados. [Prueba visual](../docs/feedback/dagas_animacion_0_1_65.md).


**Entrega0.1.55:** [Dagas de Sombra](../docs/feedback/dagas_sombra_0_1_55.md), ataque/forja/Paso Umbrío Por validar; escudo pendiente. `equipment/ShadowStep.ts`, `bedrock/ShadowDaggers.ts`, `tools/daggers_assets.mjs`; forja desde cero con recuperación conservadora. No modifica recursos ni combate de otras armas.


**Actualización0.1.54:** habilidades y forja con encantamientos del Arco aceptadas [ind]. Flecha de carga vanilla con acentos astrales y tamaño ampliado; nueva apariencia Por validar. [Informe y prueba visual](../docs/feedback/aspecto_arco_0_1_54.md).

**Entrega0.1.53:** [Arco de Horizonte](../docs/feedback/arco_horizonte_0_1_53.md), Por validar. Nueva fuente `src/config/HorizonBow.ts`, lógica pura `equipment/HorizonFlight.ts`, adaptador `bedrock/HorizonBow.ts` y generador `tools/horizon_bow_assets.mjs`. No modifica la primera pareja.

> Antecedente0.1.52: [ataque al aire y próximos puntos](../docs/feedback/ataque_general_guadana_0_1_52.md). HUD y daño previos aceptados; ampliación Por validar.

[Inicio del proyecto](../README.md) · [Funciones y experiencia del jugador](../FUNCIONALIDADES_PARA_DISENADOR.md) · [Resultados de lingotes](../PRUEBA_LINGOTES_0_1_27.md).

**Antecedente 0.1.27:** cuatro materiales astrales, cuatro recetas y arte aprobado R1/R4. 442 pruebas y cocción/reinicio nativos pasan; usuario acepta crafteo, refinado, apariencia y reconexión [ind]. [Evidencia](../evidencias/0.1.27/README.md).

**0.1.29: correcciones de primera pareja.** [Feedback y cambios](../docs/feedback/revision_armas_0_1_28.md). [Funciones implementadas y límites](../docs/disenos/implementacion_primera_pareja_0_1_28.md), [guion único](../docs/pruebas/PRUEBA_ARMAS_A.md). Módulos puros en `src/equipment/`, adaptadores `Equipment.ts`/`Forge.ts` y generador `equipment_assets.mjs`. Herrero solo acepta muestras marcadas; equipo personal cerrado. Pruebas y sonda nativa de forja/reinicio en [evidencia 0.1.29](../evidencias/0.1.29/README.md); cliente pendiente.

## Usar el laboratorio

Abrir `/warland_venue:menu` como administrador. V3 es automática; no requiere autorización personal de cámara. Desarrollo contiene los ajustes y los inicios fijo/aleatorio. En el servidor compartido, al instalar 0.1.13 se comprobó la ruta oficial y meteor_96 continuó abierto; ese registro no sustituye una consulta actual mediante `/warland_venue:estado`.

| Ajustes de un mundo nuevo | Valor inicial |
|---|---|
| Cámara | ON |
| Empuje | Obligatorio, sin interruptor |
| Terreno, cráter, formación, despeje y relevo | Integrados, sin interruptor |
| Evento, duración reducida y diagnóstico | OFF |
| Parcela | Sin autorizar |

Los eventos ya guardados conservan su variante. El usuario aprobó la ruta 0.1.12 como oficial y retirar los interruptores: ajustes antiguos de variantes OFF pasan a la ruta oficial; los cuatro ajustes administrativos conservan su valor; Empuje se integra como obligatorio en 0.1.15. [Decisión](../docs/disenos/oficializacion_0_1_13.md).

No es el MVP PvP de producción: muerte/inventario, convivencia durante un partido y rendimiento móvil siguen pendientes. Programación semanal y Arco/Dagas no se implementan en esta entrega; Lanza/Guadaña sí están en laboratorio. [Plan](../PLAN_DESARROLLO.md).

## Estructura

| Ruta | Función |
|---|---|
| `src/core/` | Tipos, reglas, registro, diario y conciliación. |
| `src/events/meteor/` | Planes puros de masa, cráter, corredor, materiales y presentación. |
| `src/bedrock/` | Adaptadores de mundo, cámara, menús, ocupantes e inventario. |
| `src/config/` | Identificadores, límites, textos y seguridad del terreno. |
| `tests/` | Pruebas de lógica y adaptadores con dobles de API. |
| `assets/particles/` | Fuente JSON del polvo de fractura; conserva la textura existente. |
| `tools/` | Generadores, verificación, empaquetado y ensayos aislados. |
| `behavior_packs/`, `resource_packs/` | Compilado y recursos del candidato; no editar su copia instalada. |
| `.test/`, `node_modules/` | Salida regenerable de pruebas y dependencias locales. |

El generador conserva geometría/animación R3; los materiales vigentes proceden de R11 (roca R9 y grietas R11). Los datos históricos de superficie conservan su identidad. Genera 335 posiciones de material con estados estables y 351 geometrías de un cubo: 343 heredadas y ocho recortes de núcleo legible. El estado `warland_meteor:readable` mantiene material anterior o activa corteza/núcleo nuevos; trayectoria y barrido siguen derivados de la entidad. Los núcleos siguen siendo 24. Los materiales de bloque del minivídeo R6 rechazado no se usan en la nueva formación. [Fuentes de arte](../models_src/README.md).

## Comprobar y publicar

Desde `venue/addon/`:

```bash
npm ci
npm run typecheck
npm run build
npm test
```

Requiere Node/npm, Python 3 y FFmpeg con libvorbis. `build` genera recursos y versión desde `package.json`, compila TypeScript a `behavior_packs/scripts/` y verifica enlaces/huellas. `test` regenera `.test/`; eliminar esa caché no borra pruebas ni código.

Para publicar una nueva entrega autorizada, actualizar versión, documentación y guion; después ejecutar `npm run package`. Este comando vuelve a compilar, ejecuta pruebas y empaqueta BP/RP en un `.mcaddon` con SHA-256. No sobrescribe una entrega distinta con el mismo número. **Publicar en `venue/paquetes/` activa el actualizador del servidor y su reinicio.** Guardar documentación no publica nada. [Integración](../integracion_servidor/README.md).

No se necesita compilar ni aumentar versión para ordenar documentación. La entrega 0.1.27 pasa **442 pruebas**, seis casos de cocción/estaciones y reinicio nativo de los cuatro objetos; 129 archivos/46 JSON cotejados con paquete, aislado e instalación. [Evidencia 0.1.27](../evidencias/0.1.27/README.md). Los escenarios nativos se ejecutan únicamente en `venue/servidor_local`, mundo `Venue Smoke`, con guardias de aislamiento; no en el mundo compartido.

Excepción del supervisor actual: cualquier cambio dentro de `venue/paquetes/`, incluso su README, provoca reinicio con la misma entrega. Preparar ese índice antes de publicar; los documentos fuera de esa carpeta no lo activan. [Detalle comprobado](../integracion_servidor/README.md).

## Comandos administrativos

Todos usan el espacio de nombres `warland_venue:`.

| Comando | Efecto |
|---|---|
| `menu`, `desarrollo` | Administración e interruptores de laboratorio. |
| `estado` | Versión, fase, ajustes, cursores y conflicto. |
| `parcela x y z` | Autoriza coordenadas de referencia para un inicio fijo. |
| `iniciar`, `aleatorio` | Un meteorito fijo o a 128–256 bloques del jugador más cercano, separado al menos 128 de todos los del Overworld. |
| `ajuste clave true/false` | Ajusta `enabled`, `reduced`, `camera` o `diagnostics`. |
| `cancelar` | Retira recursos propios; recuperación del terreno si la formación no se confirmó. |
| `recuperar` | Reintenta la retirada conservadora tras un conflicto. |
| `camara` | Devuelve la vista del propio operador; no cancela el evento. |
| `excluir x1 y1 z1 x2 y2 z2` | Guarda una exclusión para el respaldo plano. |
| `ensayo` | Laboratorio de inventario 0A, aún pendiente de validación humana. |

## Límites y recuperación

Sondeo, limpieza y rutas anteriores conservan 32 unidades lógicas de trabajo de terreno por tick. La formación anterior con Despeje al paso conserva 96 y ocho destinos. La formación sólida oficial permite 160 y hasta 16 destinos, con ocho de base y margen de 3 ms después de la tanda base para trabajo adicional entre celdas. El despeje agrupado de eventos nuevos permite 640 unidades durante falling, listas de hasta 64 posiciones homogéneas y una llamada nativa por evento/tick. Revalida antes de escribir y confirma cada posición después. El máximo real puede reducirse por presupuesto, protección o apoyos. Estos contadores no miden CPU, llamadas totales, FPS ni latencia del cliente.

Máximo 2.500 destinos modificados. El cráter exterior conserva su profundidad local máxima de tres bloques; el corredor por encima de la base despeja obstáculos atravesados. Se protegen contenedores y datos especiales. Relevo fluido clasifica materiales ordinarios por sus componentes y conserva datos especiales. La conciliación de enredadera solo admite pérdida de caras o desaparición nativa, nunca crecimiento ni cambios arbitrarios. También concilia tierra/césped vanilla sin datos antes de escribir, guardando lo observado. Audio de caída/impacto sin corte a distancia, con ganancia decreciente y piso 0,18 para la dimensión del evento.

El reloj visual espera el despeje confirmado. Los sólidos se colocan tras la pose asentada F42 y su aplicación diferida; la cámara retorna al confirmar el relevo, con fundido breve y salidas de emergencia. Los eventos nuevos ocultan la entidad pasando handoff de 0 a 10 bajo polvo, con dos ticks de envío antes de retirarla; no es acuse de recepción del cliente. El diario distingue estados original/intermedio/final y conserva intención antes de cada escritura o grupo. Hay hasta 120 s de preparación y otros 120 s de formación; una espera de ocupación renueva este último plazo y sigue intentando el empuje, sin cancelarse por estar ocupado. Cancelar mantiene la recuperación manual. El tiempo real depende del terreno y del servidor.

Esquema 5 y `formation_v4` para despeje agrupado; conserva lectura de 4 para Relevo fluido, 3 para corredor anterior, 2 para formación anterior y 1 sin esos eventos. No convierte planes guardados. Una ventana pendiente admite hasta 64 destinos de despeje; la colocación sólida sigue admitiendo una celda incierta. Recargar durante preparación/formación inicia recuperación; no repite caída ni daño. Una intención sin recibo durable no distingue una extracción ajena idéntica al aire esperado: el rollback puede restaurar ese original. Un bloque diferente o contenedor sigue protegido. No bajar de versión con un evento nuevo pendiente. Los resultados humanos solo los declara el usuario.


R8: `generate_fractured_body.mjs` genera datos tipados de 281 celdas fuente; los 335 índices de superficie anteriores siguen estables. Las extensiones/reubicaciones reutilizan su posición de material fuente. `PlanSlice` consume hasta 256 unidades/8 ms cooperativos; guardado separado del cálculo. No es techo duro del tick ni nuevas consultas ilimitadas al mundo.
