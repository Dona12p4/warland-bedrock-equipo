# Colosos errantes · Venue 0.1.75

Primera integración jugable del [diseño aprobado](../../evento_de_colosos_errantes.md). **Por validar en cliente.** Las exportaciones de Blockbench proceden del Ciempiés Astral R4 (284 cubos, 115 huesos, seis clips) y del Coloso de Geoda R7 (160 cubos, 24 huesos, cinco clips). El generador coteja los atlas del RP con las texturas incrustadas de los modelos y añade los sonidos de contacto a los clips exportados. [Ciempiés de referencia](../../previews/ciempies_astral/revision_04/criatura_y_coccion.png) · [Coloso de referencia](../../previews/coloso_geoda/revision_07/enredaderas.png).

## Prueba breve

Un operador puede hacer los dos recorridos individuales en la misma sesión. Lleva una espada, combustible y un horno normal. En el Overworld usa `/locate biome savanna` o `/locate biome desert` si necesitas encontrar el bioma. Sitúate en tierra seca y mira hacia un claro. Abre **/warland_venue:desarrollo → Colosos errantes**. La opción de un minuto recorre hasta 32 bloques y usa 100 puntos de vida. Al golpear, cada 10 puntos acumulados desde el inicio libera un lote. Apártate seis bloques cuando la geoda se petrifique.

| Caso | Quién | Qué observar | Resultado |
|---|---|---|---|
| Coloso de Geoda · sabana · 1 min | Un operador | Cuernos marfil, musgo y enredaderas pintadas. Camina en la dirección anunciada. Al cabo de 15 s prepara la pisada y levanta polvo en el contacto. | No probado |
| Ciempiés Astral · desierto · 1 min | Un operador | Quitina ámbar, cuerpo bajo, marcha ondulante. Ponte delante de las mandíbulas para ver el mordisco y escucha el cierre. | No probado |
| Un umbral de cada criatura | Un jugador | Barra de jefe, sacudida, 2–3 fragmentos de su especie. El ciempiés empuja y aplica Lentitud I durante 2 s a corta distancia. | No probado |
| Retirada y horno | Un jugador | El ciempiés se entierra. En un espacio libre el coloso deja piedra, andesita y toba. Un fragmento y combustible dan una placa de quitina o una pieza de geoda. | No probado |
| Limpieza de prueba | Un operador | «Cancelar / limpiar formación de prueba» retira el recorrido activo o la formación guardada. Si la formación ya había terminado desaparecen sus bloques registrados. | No probado |
| PvP en movimiento | Dos jugadores | Con PvP habilitado en el mundo, ambos entran en los 100 bloques y reciben «[Venue] Zona del coloso · PvP activo.» Al salir aparece «[Venue] Has salido de la zona del coloso.» Comprobar combate vanilla y un arma astral. | No probado |

Si falla un caso, registrar dispositivo, versión, texto exacto y qué había junto a la criatura. El rechazo «[Venue] No encontré un claro de sabana delante de ti.» (o «desierto») indica que falló la selección del origen o de su corredor. Cambiar de rumbo o probar otro claro.

## Funcionamiento y límites

- **Recorrido completo.** El operador dispone del menú y de `/warland_venue:spawn_colossus` o `/warland_venue:spawn_centipede`. La configuración inicial es 750 bloques, 15–20 minutos, 2000 HP y aparición automática apagada. La llegada al último umbral precipita la retirada. La zona sigue al jefe durante la marcha. Se conserva la regla global del mundo y la protección del herrero y del meteorito. La configuración de compilación está en [config.json](../../addon/assets/colossi/config.json).
- **Economía.** Diez lotes de 2–3, con un total de 24–30 si se alcanzan todos los umbrales. Si expira el recorrido se libera como máximo un último lote. Los objetos salen por detrás con una protección inicial de 2,5 s en el manejador de daño. El diario reserva el lote antes de crearlo. Una interrupción exactamente entre esas dos operaciones puede perder ese lote. Cada fragmento se cocina por separado en horno normal, uno por pieza.
- **Terreno.** Se comprueban el bioma en el origen, el agua sobre el suelo y la ruta en tandas mediante carga temporal. Se respetan las exclusiones registradas. Si un jugador modifica el suelo tras la inspección, la criatura puede detenerse hasta que se despeje o termine su plazo. La petrificación solo ocupa aire sobre terreno permitido y espera hasta 15 s si hay jugadores cerca. En la prueba corta queda registrada para limpiar. En un recorrido completo la formación final queda en el mundo. Los bloques naturales colocados por jugadores pueden ser indistinguibles del terreno generado.
- **Comprobación técnica.** El ensayo aislado usa Bedrock dedicado 1.26.70.3, dos biomas reales y un claro preparado. Reduce la vida del jefe mediante la API y recoge datos de movimiento, lotes, retirada, horno y limpieza. El reinicio nativo adicional conservó la entidad y el umbral pagado. Tras reanudar, la cancelación retiró el recorrido. La postura, el sonido percibido, la interacción de combate, el cruce completo sobre terreno natural y el rendimiento móvil necesitan una prueba con cliente. [Registro del servidor aislado](../../evidencias/0.1.75/bds_colosos.log).
