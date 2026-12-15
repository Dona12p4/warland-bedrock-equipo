# Lote único · habilidades y controles · 0.1.46

[Inicio](../../README.md) · [Cambios y límites](../disenos/habilidades_y_lote_0_1_46.md). **No probado en cliente**. FP y TP de Guadaña ya aceptadas [ind]; no repetir el estudio del modelo.

## Preparación y orden

Usar las armas/muestras existentes. Entrar con el RP0.1.46 descargado, fuera de cámara/evento, en una zona de ensayo, inicialmente en **Supervivencia**, con salud suficiente y sin comer durante la captura del drenaje. No hace falta forjar otra vez. Si faltan armas, el laboratorio sigue siendo Desarrollo → Laboratorio del Herrero; no usar equipo personal para forjar.

Preparar4 objetivos de ensayo delante, a2–3bloques, y un obstáculo para la prueba de pared. Evitar mascotas/objetos valiosos. La lanza conserva mínimo de alcance nativo de2bloques; un golpe pegado no demuestra un fallo. No se cambia automáticamente dificultad, modo, PvP ni reglas del mundo.

Orden recomendado H01→H06 individual; H07 requiere auxiliar voluntario y solo si está disponible; H08 en los dispositivos disponibles. Estimación5–10min más preparación, no duración garantizada. Agrupar todo en un vídeo continuo; comparar cantidades/corazones y registrar caso/minuto. Dejar recargar12/14s cuando corresponda. No necesitas provocar un cierre del servidor.

## Casos con resultados

| Caso | Quién / depende de | Acción y resultado esperado | Resultado |
|---|---|---|---|
| H01 · controles normales | Individual, armas existentes | Ataques normales con las dos armas siguen dañando como antes. Usar normal con Lanza mantiene el cinético; Agacharse+Usar activa Pulso. Guadaña: atacar no cobra vida; Usar inicia drenaje. | [ ] No probado |
| H02 · Pulso y coste | Individual, H01 | Agacharse+Usar con objetivo delante: onda turquesa y señal ascendente si recibe Caída Lenta, empuje, efecto3s, coste12 durabilidad y recarga12s. Sin objetivo, muestra0 objetivos y también cobra el lanzamiento. El HUD debe indicar el resultado y pasar a cuenta atrás. | [ ] No probado |
| H03 · drenaje/carga/golpe | Individual, H01; salud>2corazones | Usar Guadaña: baja medio corazón cuatro veces, aproximadamente0,8s, con motas rojas/violetas. Luego carga violeta y contador5s. Golpear al principal antes de que termine: WitherII3s solo en él, trazos descendentes; hasta2 secundarios reciben el barrido habitual. No hay segundo cobro al golpear. Un ataque durante el drenaje aún es normal. | [ ] No probado |
| H04 · vencimiento e interrupción | Individual, H03 | Tras recargar, activar y dejar vencer los5s sin golpear: aviso de carga agotada, sin devolución de vida. En otra activación cambiar de ranura durante el drenaje: para los pagos restantes, no concede carga ni devuelve lo consumido, conserva recarga. Si no se consiguió interrumpir a tiempo, marcar ese subcaso No probado. | [ ] No probado |
| H05 · repetición y persistencia | Individual, H02/H03 | Mantener Usar más de14s: no se repite coste automáticamente; soltar y activar de nuevo sí. Toques rápidos no saltan recarga. Cambiar copia/ranura no la reinicia. Salir/entrar antes de terminar el cooldown: conserva lo que quede; si tardas más de12/14s, ese subcaso queda No probado. La carga o el drenaje no continúan tras salir. | [ ] No probado |
| H06 · selección y pared | Individual, H02/H03 | Objetivo detrás, más allá del alcance o tras pared: no recibe activa/daño secundario ni señal de impacto. Con4 delante, guadaña afecta principal y hasta2 secundarios; Wither solo principal. Un ataque al aire o bloqueado sin daño no aplica Wither; la ventana5s sigue corriendo. | [ ] No probado |
| H07 · PvP y protecciones generales | Dos jugadores; voluntarios con muestras | Comparar golpe vanilla/custom con auxiliar en Supervivencia donde PvP ya esté permitido. En Creativo/Espectador o PvP del mundo desactivado, no aplica activa/daño al auxiliar. No habilitar PvP para forzar el caso ni confundirlo con el futuro PvP regional. Si no está disponible el contexto, No probado. | [ ] No probado |
| H08 · móvil/PC y convivencia | Cada dispositivo disponible; auxiliar solo para Sports | Repetir una activa por arma con controles del dispositivo; confirmar que se lee coste/carga y no tapa la mira. Durante pertenencia real a un equipo Sports, Venue no debe sustituir su Action Bar al activar. No hace falta repetir un partido completo. Registrar qué parte se vio. | [ ] No probado |

Negativas técnicas ya cubiertas automáticamente: salud≤4HP no inicia; salud insuficiente durante drenaje lo detiene sin rematar; durabilidad restante≤12 rechaza sin reservar; fallos de escritura no conceden carga; un callback de un Player anterior no cobra al nuevo. **No obligan a gastar un arma ni a buscar daño peligroso en cliente.** Si se prueban voluntariamente con muestras, registrar el subcaso por separado; no se marcan Pasa en cliente por los tests.

## Avisos exactos

El prefijo `§` indica color del texto, no caracteres visibles adicionales en pantalla.

- Listo: `§b[Pulso listo: Agacharse + Usar]` / `§5[Corte listo: Usar · coste 2 corazones]`.
- Resultado: `§b[Pulso: 1 objetivo · coste 12 durabilidad]`; con0 o2+ usa `objetivos`.
- Drenaje: `§c[Drenando vida: 0/2 corazones]`, `0.5/2`, `1/2`, `1.5/2`; al terminar cambia a carga.
- Carga: `§d[Corte imbuido: 5s · golpea un objetivo]`, cuenta hasta1s.
- Consumo: `§5[Marchitamiento aplicado: 3s]` o `§7[Corte consumido: sin Marchitamiento]` si no se aplica.
- Vencimiento: `§7[Corte: carga agotada]`.
- Recarga: `§b[Pulso Gravitatorio: 12s]` / `§5[Corte de Marchitamiento: 14s]`, con segundos restantes.
- `[Venue] Necesitas más de 2 corazones para activar Corte de Marchitamiento.`
- `[Venue] Drenaje detenido por falta de vida: sin carga. Se mantiene la recarga.`
- `[Venue] Drenaje interrumpido: sin carga. Se mantienen la recarga y la vida ya consumida.`
- `[Venue] El arma no tiene durabilidad suficiente para esta habilidad.`
- `[Venue] Esta pieza no permite confirmar el coste de durabilidad.`
- `[Venue] No puedes activar el arma durante la cámara del meteorito.`
- `[Venue] La habilidad no pudo completarse. Conserva la recarga; avisa al administrador.`

Fuentes: `addon/src/config/Equipment.ts` y adaptador `Equipment.ts`. Los avisos de chat tienen limitación de frecuencia; un intento repetido inmediato puede no generar otro mensaje. La cuenta atrás corre aunque se esté mostrando el resultado durante1,2s, de modo que no tiene por qué mostrar todos los enteros iniciales.

## Registro de resultados

- Fecha / paquete / SHA:
- Dispositivo y cliente / modo gráfico: [ind] [multi] [PC] [móvil], solo los vistos:
- Caso/subcaso → **Pasa / Falla / Rechazo conservador / No probado**:
- Tiempo del vídeo / texto literal / salud y durabilidad antes/después:
- Objetivos y elementos cercanos / efectos ajenos o regeneración:
- Pendientes:

Estado inicial de H01–H08: **No probado**. La aceptación anterior de las animaciones no se extiende a estas habilidades. «Hecho» solo por declaración del usuario sin validaciones pendientes.
