# UX de Lanza y Guadaña · 0.1.50

**Por validar en cliente.** Ajustes solicitados por el usuario; no se cambian controles de script, animaciones, modelos, texturas, daño, costes ni tiempos de habilidad. Sin nuevos interruptores.

## Resultado recibido

El usuario confirma: «En celular tambien funcionan bien la lanza y guadaña». Registrar **Pasa [móvil]** para el funcionamiento general observado en la versión previa a esta entrega. No se indicó modelo de teléfono, esquema táctil, versión de cliente ni casos individuales; no se extiende a Absorción, reconexión de recargas, forja personal o PvP regional. No se declara ningún hito Hecho.

## Cambio autorizado e implementado

- `minecraft:interact_button: false` para ambas armas, desde `tools/equipment_assets.mjs`. Oculta el botón contextual de usar; conserva los componentes de uso y los eventos existentes. No elimina controles globales del cliente. Comprobar el gesto habitual en el esquema táctil del usuario.
- La recarga se muestra mediante `setActionBar`, sobre la barra de experiencia/hotbar, para el arma sostenida: **12 → 11 → … → 1 → listo** en Pulso y **14 → 13 → … → 1 → listo** en Corte.
- Un estado breve (resultado, drenaje, carga imbuida o carga agotada) ocupa la primera línea; el reloj continúa en la segunda. No se oculta mientras la guadaña absorbe vida. Ejemplo exacto: `§c[Drenando vida: 0.5/2 corazones]` + salto de línea + `§5[Corte de Marchitamiento: 14s]`.
- Reintentar durante la recarga ya no envía segundos al chat. El HUD usa el plazo persistente de la habilidad, no un contador paralelo. Cambiar arma o reconectar no reinicia ese plazo.
- Se reutiliza la revisión cada 5 ticks; se envía texto solo cuando cambia el segundo o el estado. Con retraso del servidor puede saltarse un segundo visual; nunca prolonga ni reinicia la recarga. Al vencer: `§b[Pulso listo: Agacharse + Usar]` o `§5[Corte listo: Usar · coste 2 corazones]`.
- El HUD cede durante cámara de meteorito y al equipo rojo/azul de Sports; no se añade otro temporizador ni consultas de entidades. Los avisos de fallo/coste insuficiente conservan su canal actual.

## Verificación y límites

535 tests pasan. Casos nuevos: todos los segundos incluso bajo resultados/drenaje/carga; spam sin mensajes ni coste extra; cambio de arma/reconexión sin reinicio del plazo; cesión de HUD; ambos botones ocultos conservando uso. Dos caracterizaciones históricas se ajustan exclusivamente para la diferencia aprobada de `interact_button`; los archivos de R20 y de releases anteriores no se modifican.

63 JSON / 158 archivos comprobados. Frente a 0.1.49 cambian siete archivos de paquete y 151 quedan idénticos. En los JSON de ambas armas, la única diferencia es el booleano del botón; todos los recursos visuales conservan sus bytes salvo la versión del manifiesto. Conservada corrección del meteorito `cleanup-target`.

Carga en BDS aislado 1.26.62.1 sin errores de contenido/script. `testfor @a` devuelve `No targets matched selector` como comprobación esperada de ausencia de jugadores. Esa carga no acredita la posición del HUD ni el acceso táctil: la comprobación humana siguiente es necesaria.

[Build](../../evidencias/0.1.50/build.log) · [tests](../../evidencias/0.1.50/tests.log) · [comparación](../../evidencias/0.1.50/cambios_paquete.json) · [carga aislada](../../evidencias/0.1.50/bds_carga_ux.log). Fuentes previas en `evidencias/0.1.50/respaldo_fuentes/`; paquete 0.1.49 conservado para respaldo.

## Instalación verificada

Instalada el 03/12 a las 19:58. **158 archivos iguales** entre compilado, paquete, aislado y compartido; **1181 archivos protegidos intactos**. Sports 1.10.50 y Venue 0.1.50 cargados sin errores nuevos; TCP 19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_195835_420916447`. SHA `566f027be8583c1b6834e03fb94ffc6256b69008eb75c1426cf814d06b421539`. [Verificación](../../evidencias/0.1.50/entrega_verificada.json).

## Prueba breve única · un jugador · unos 30–40 segundos

Usar las armas existentes en móvil y anotar el esquema táctil. Sin necesidad de crear un mundo ni nuevas muestras.

| Orden | Acción / esperado | Resultado |
|---|---|---|
| 1 | Sostener ambas: no aparece el botón contextual; el gesto habitual de uso permite activar Pulso agachado y Corte. | [ ] No probado |
| 2 | Activar Pulso: reloj sobre experiencia 12…1, luego Pulso listo; reintentos no escriben tiempo en el chat ni cobran otra vez. | [ ] No probado |
| 3 | Activar Corte: se ve drenaje/carga y recarga simultáneos; 14…1, luego Corte listo. | [ ] No probado |
| 4 | Durante una recarga cambiar de arma y volver: muestra el tiempo real restante y no lo reinicia. | [ ] No probado |

Resultado: Pasa / Falla / Rechazo conservador / No probado. Si falla, anotar texto exacto, dispositivo, esquema táctil y qué había cerca. No se exige repetir todas las pruebas visuales o de combate aceptadas.

## Fuentes oficiales

- [minecraft:interact_button](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/itemreference/examples/itemcomponents/minecraft_interact_button?view=minecraft-bedrock-stable): booleano que controla la visibilidad del botón táctil. Se modifica solo este componente.
- [ScreenDisplay.setActionBar](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/screendisplay?view=minecraft-bedrock-stable#setactionbar): texto sobre hotbar. Verificados además los tipos instalados de API 2.6.0 mediante compilación.

## Archivos fuente

`addon/tools/equipment_assets.mjs`, `addon/src/bedrock/Equipment.ts`, `addon/src/config/Equipment.ts`, tests `equipment_adapter`, `equipment_assets`, `scythe_third_person`, versión en `package.json`/lock y `Version.ts` generado. Compilado y paquete listados en la comparación. Documentación actualizada en Inicio, plan, changelog, historial, funciones, índices y esta ficha.
