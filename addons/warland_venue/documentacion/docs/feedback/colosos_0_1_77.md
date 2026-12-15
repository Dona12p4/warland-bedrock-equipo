# Colosos errantes · revisión 0.1.77

En la grabación de cuatro minutos se aprecia la pisada de la geoda en la ladera (0:26–0:38), la comparación del horno con el alto horno (2:00–2:27) y el ciempiés con un flanco vacío y una sola pinza visible (aprox. 3:00–3:25). [Grabación del jugador](../../evidencias/Colosos.mp4).

| Modo | Distancia objetivo | Vida | Daño por lote del 10 % |
|---|---:|---:|---:|
| Prueba de 1 minuto | 32 → 96 bloques | 100 → 500 | 50 |
| Completo, 15–20 minutos | 750 → 900 bloques | 2000 → 3000 | 300 |

Son valores de este lote. La distancia efectiva depende del terreno y la marcha termina antes si se agota la vida.

**Ciempiés R5.** Los 13 pares de patas, sus articulaciones y las dos pinzas tienen nombres explícitos por lado en el modelo editable, la geometría del RP y los seis clips. Se cotejaron los fotogramas de los seis clips con R4 y los pivotes de los pares. Hipótesis de la corrección: los identificadores antiguos de un flanco podían confundirse al interpretar los nombres en el cliente. La imagen de estudio muestra ambos flancos. [Vista dorsal](../../evidencias/0.1.77/ciempies_dorsal.png) · [Convención de huesos de Bedrock](https://learn.microsoft.com/en-us/minecraft/creator/documents/entitymodelingandanimation?view=minecraft-bedrock-stable).

**Geoda R8.** La pata levantada avanza hacia los cuernos y el casco plantado se desplaza hacia atrás respecto al cuerpo. La articulación del pie compensa el giro y el ciclo de marcha ajusta su velocidad a la velocidad prevista de la ruta. La pisada, la sacudida y la petrificación conservan sus clips.

**Mineral.** Cada lote ganado queda registrado antes del movimiento. La criatura cruje, inicia su sacudida y, después de 18 ticks, expulsa 2–3 fragmentos. Al cruzar varios umbrales cada lote espera su propia sacudida, incluido el último. Un recorrido con los diez umbrales sigue dando 24–30 fragmentos. Los dos materiales requieren combustible y la estación «alto horno» u «horno de fusión», según el idioma del cliente. [Recetas de fundición en Bedrock](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/recipereference/examples/recipedefinitions/recipe_furnace).

## Prueba en una sola sesión

Un operador, desde **/warland_venue:desarrollo → Colosos errantes**, en terreno seco. Lleva un arma, un alto horno, un horno común y combustible.

| Paso | Qué observar | Resultado en cliente |
|---|---|---|
| Invocar el ciempiés de 1 minuto y rodearlo mientras camina | Patas a cada lado y dos pinzas al mirar la cabeza de frente | No probado |
| Golpear hasta quitar un tramo de la barra | Primero crujido y sacudida, después fragmentos. La barra baja más despacio | No probado |
| Invocar la geoda de 1 minuto y observar de lado junto a un bloque fijo | Los cuernos avanzan en el rumbo del recorrido y cada casco se levanta hacia delante | No probado |
| Probar un fragmento de cada especie con combustible | El alto horno da placa de quitina o pieza de geoda. El horno común deja el fragmento crudo | No probado |

Pruebas técnicas en BDS 1.26.70.3: [umbrales, hornos y reinicio](../../evidencias/0.1.77/bds_colosos.log), [marcha sobre terreno de ensayo](../../evidencias/0.1.77/guardias.log) e [invocación en la copia de la sabana](../../evidencias/0.1.77/invocacion_video.log).
