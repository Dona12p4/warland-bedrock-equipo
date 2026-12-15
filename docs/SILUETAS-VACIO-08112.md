# Guía de criaturas y ciudades del End

La versión de trabajo 0.8.112 reúne el aviso de 0.8.109, el Observatorio de 0.8.110 y la fauna de 0.8.111. Se preparó sin instalar en WARLAND 3 BETA, sin modificar Shared, el export oficial ni 19152.

## Guía

Las siete fichas con retratos en `textures/ui/grutas/` tienen su propia silueta de 38 × 38. Para reproducirlas se ejecuta `python tools/gruta_siluetas.py` en el entorno de los retratos. El Pescador usa un fotograma de carrera. El resto usa la geometría en reposo. El nombre oculto y las condiciones de descubrimiento se conservan. La prueba de Guía revisa los iconos de las 32 fichas antes y después de desbloquearlas.

## Vacío

El generador distinguía únicamente aire y piedra del End del resto de bloques. Conservaba torres nativas como si fueran edificaciones de los jugadores. La corrección consulta la [identificación de estructuras de Bedrock](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/dimension?view=minecraft-bedrock-stable#getgeneratedstructures) para las piezas candidatas. Ante falta del método conserva los bloques.

- En terreno nuevo, la arquitectura identificada deja paso a la generación habitual del Umbral.
- En zonas visitadas, el recorrido de chunks de los jugadores programa una revisión cooperativa de los chunks listos. Solo las celdas identificadas cambian por piedra, pilar o aire según la columna. No avanza la temporada ni se reinician chunks. El registro de inspecciones es acotado y se comparte entre jugadores.
- Se requiere la etiqueta nativa `minecraft:end_city`, una paleta limitada y un grupo conectado con al menos cuatro bloques de mampostería. La excepción para remates en un borde exige escaleras de púrpura con posibles varas del End, y 16 piezas de mampostería marcadas en ese mismo chunk.
- Los contenedores permanecen en su posición, incluso si pierden su apoyo. Se excluyen bloques anegados y se registran las colocaciones nuevas de esos materiales dentro del volumen de una ciudad. Las construcciones antiguas del mismo material dentro de ese volumen pueden ser indistinguibles de la arquitectura original. Antes de instalar, respaldar el mundo cerrado.

## Evidencia

La prueba de servidor usa una copia aislada con la semilla correspondiente a 129, 70, −1919. El informe inicial reconoce 3.520 bloques de ciudad en ocho chunks, entre ellos dos cofres. Tras generar el Vacío no quedan piezas de los 3.518 bloques de arquitectura. Al simular la visita a terreno convertido, se restauraron las piezas para la prueba y se protegió una como colocación manual. Permaneció esa pieza. Se conservaron además los dos cofres originales, un cofre de prueba con 17 diamantes y la construcción de control.

Para repetir se usa `tools/verify_unified_native.py --menu-probe` en laboratorio. Usar `WARLAND_ENDCITY_PROBE=1` con una copia cerrada de la semilla anterior a la visita o `WARLAND_GUIDE_PROBE=1` en un laboratorio vacío. No ejecutar sobre el mundo oficial. Los formularios son simulados y la lámina de iconos procede de los PNG del paquete. La prueba no acredita renderizado en un dispositivo.
