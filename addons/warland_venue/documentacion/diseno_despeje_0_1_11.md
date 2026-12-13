# Venue · atlas continuo y despeje al paso · 0.1.11

[Inicio de Venue](README.md) · [Archivo documental](docs/README.md)

2 de diciembre de 2026. **Implementación autorizada; Por validar en cliente.** El usuario aprobó la textura de la entidad R6, rechazó la textura del cuerpo de bloques del vídeo comparativo y pidió integrar las correcciones de superposición. Confirmó **Despeje al paso ON** para el lote. La forma aprobada no se rediseña.

## Material y alcance

La entidad conserva el PNG R6 aprobado, sin regenerarlo. Los bloques del nuevo cuerpo proyectan ese mismo atlas por coordenada, conservando grandes campos y vetas en lugar de repetir el mosaico rechazado. El cuerpo completo mantiene 335 bloques y 24 núcleos; estos usan recortes de las ventanas del mismo atlas, con posiciones, sello, luz y botín anteriores. No toda veta pintada en la roca representa mineral extraíble.

Tres estados propios y estables seleccionan 335 posiciones. El valor cero conserva la apariencia anterior en meteoritos ya guardados y bloques colocados manualmente. Las lecturas normalizan únicamente esos defaults visuales, para no invalidar recuperación de diarios viejos. Se mantienen los UUID e identificadores existentes y el paquete independiente. [Criterio técnico, fuentes y límites de proyección](evidencias/0.1.11/materiales/criterio.md), [comparación del cuerpo](evidencias/0.1.11/materiales/cuerpo_proyectado.png).

## Destrucción y sincronización

- El cuerpo completo sustituye el terreno que antes lo recortaba por dentro. El corredor usa los cubos del modelo, rotación, escala y trayectoria; incluye salientes con margen conservador de medio bloque. No equivale a destruir toda una caja alrededor del meteorito.
- Solo añade despeje por encima de la base final (Y relativo ≥0). El cráter exterior conserva el perfil según relieve, radio y profundidad local máxima de 3. Un obstáculo lateral alto atravesado puede perder más de 3 bloques de altura: es el corredor solicitado, no una excavación más profunda bajo el impacto.
- Se sondean destino y vecinos antes de modificar, preservando contenedores y datos especiales. Se permite destrucción permanente de obstáculos tras completar el evento. Cancelación o recarga antes del compromiso final sigue recuperación de lo escrito.
- `getTopmostBlock` permite omitir lecturas de cielo por encima de una superficie confirmada. Si no devuelve bloque no se presupone aire; se leen las muestras. El sondeo y la limpieza conservan 32 operaciones por tick; la formación de esta variante permite hasta 96 operaciones y 8 destinos por tick, con comprobación de todos los ocupantes de esa tanda. [API oficial](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/dimension?view=minecraft-bedrock-stable).
- El reloj visual espera a que se confirme el despeje de cada tramo. No avanza atravesando un bloque aún pendiente. El fotograma inicial también se despeja antes de crear la entidad. Los destinos se ordenan una sola vez antes de persistirlos.
- El primer contacto de masa aplica una sola vez el daño/empuje existente antes de intentar colocar sólidos. Los empujes de recuperación usan tiempo real desde ese contacto; no esperan un fotograma futuro bloqueado. No se teletransportan jugadores ni se escribe dentro de su cuerpo. El sonido/efectos finales permanecen en el contacto con el suelo.
- Al confirmar masa y corredor comienza el relevo, sin esperar la cola exterior del cráter. Se persiste la retirada visual antes de borrar la entidad. Cámara, estela y pose usan el mismo reloj; hay retorno por relevo, por impacto +80 ticks efectivos o por recuperación de seguridad.

## Persistencia y límites

Esquema 3 durante eventos de esta variante; delta separado del lector anterior. Conserva intención antes de escritura, lectura de confirmación, propiedad, rebases limitados de hojas/líquidos y rollback. `impactApplied` no sustituye a `hadImpact`: este último solo confirma el evento completo. Un reinicio durante formación recupera; no repite el daño ni la animación.

Máximo 2.500 destinos modificados. Las muestras geométricas no son todas escrituras: el aire se descarta. Hasta 120 s para preparar y otros 120 s para formar; al agotarse se cancela con recuperación. Contenedores, datos protegidos, altura fuera del mundo o volumen excesivo pueden rechazar un sitio; no se silencian para lograr la apariencia. Un ocupante que impida una escritura segura puede pausar ese tramo y devolver la cámara.

**Despeje al paso OFF** conserva formación/recorte anteriores; no reordena eventos ya guardados. OFF explícito se mantiene; un ajuste ausente adopta ON aprobado para este lote. No se retiran los respaldos anteriores. Antes de usar una versión anterior con otro lector, se debe terminar la recuperación del evento nuevo.

## Limpieza de enredaderas aparecidas después del impacto

Se observó un bloqueo previo de 0.1.10 en meteor_82: una enredadera vecina impedía retirar roca propia. La corrección permite ese vecino únicamente durante limpieza de un impacto confirmado, al retirar un bloque que pertenece al evento. La lectura nativa comprueba tipo exacto, estado de caras 0–15, ausencia de agua, inventario, componentes de datos y componentes ajenos. Destino directo, rollback, construcción y cualquier otro bloque conservan su guardia.

No se escribe aire manualmente en la planta. Al perder el apoyo puede desprenderse por física del juego; es destrucción vegetal posterior al impacto, no una restauración vegetal garantizada. El caso nativo confirma retiro de roca/enredadera; otro caso confirma que un barril vecino conserva apoyo y siete diamantes, y exige resolver el obstáculo antes de reintentar.

## Recuperación y comprobación

| Fallo | Respuesta |
|---|---|
| Descarga o lectura transitoria durante sondeo | No avanzar la muestra fallida; no escribir un plan incompleto. |
| Contenedor en el corredor o su soporte inmediato | Rechazar antes de la caída; guardia adicional antes de cada mutación. |
| Jugador/objeto dentro de un sólido futuro | Daño/empuje según reglas previas; esperar espacio verificable. No sustituir inventario ni forzar asfixia. |
| Caída sin progreso | Devolver cámara por vigilancia; plazo máximo cancela y recupera. |
| Corte entre intención, escritura y confirmación | Reconciliar único destino pendiente; no adoptar roca ajena. |
| Reinicio después del relevo y antes de terminar el cráter | Marcador de entidad retirada; rollback de los bloques confirmados. |
| Cambio ajeno durante limpieza | Conservar evidencia y conflicto recuperable; no sobrescribirlo a ciegas. |

Las pruebas automáticas y BDS aislado se registran en [evidencias](evidencias/0.1.11/README.md). La apariencia, fluidez real, muerte/inventario y rendimiento móvil siguen por confirmar. El [guion único](PRUEBA_VISUAL_0_1_11.md) concentra la revisión humana en una caída y su limpieza. Inventario/PvP/producción no se amplían en este lote.
