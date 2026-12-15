# Revisión de Armas actualizado · corrección 0.1.32

03/12/2026. Fuente: `evidencias/Armas.mp4`, actualizado13:37, duración74,15s,1920×1080. [Contacto conservado](../../evidencias/0.1.32/revision_video/contacto.jpg) y [fotograma41s](../../evidencias/0.1.32/revision_video/agarre_41.jpg). El archivo reutiliza el nombre del anterior; no confundir con el vídeo de60s de la revisión previa.

## Resultado observado

- **Pasa [ind], alcance visual limitado:** la hoja de Guadaña tiene mejor dirección; el usuario confirma mejora. No acredita todos los ataques/activas.
- **Falla:** Guadaña separada de la mano en tercera persona. El pivote de herramienta elegido anteriormente no era el punto de mano del binding.
- **Falla por reporte y muestra:** armas planas, especialmente Lanza comparada con netherite. Su PNG1254 se combinaba con profundidad ligada al texel.
- Dispositivo y versión exacta de esta grabación: por confirmar. No se heredan de vídeos anteriores. No hay aviso de error legible vinculado a estos dos defectos.

## Corrección aplicada

Guadaña R5: traslación completa al anclaje `[0,24,0]`, grosor1 centrado,179 cubos originales y poses conservadas. Lanza: profundidad1 en espacio de entidad. Conservadas texturas, siluetas frontales, animaciones, daño, alcance, forja y recargas. [Fuente, derivación y referencias oficiales](../../models_src/items/weapons/revision_05/README.md) · [Comparativa con brazo](../../previews/armas/revision_05/index.html).

Un ayudante revisa vídeo, binding y documentación sin escribir; coordinador edita/exporta en Blockbench, compara con brazo, integra y verifica. 490 pruebas automáticas pasan. Esto no valida el cliente. Estado exacto: ajuste visual **Por validar**, A2 **En desarrollo**, ningún hito Hecho.

## Una prueba breve con armas existentes

Una persona, aproximadamente1 minuto; no hace falta recibir muestras ni forjar otra vez. Entrar con los recursos0.1.32 descargados. Primero Guadaña en tercera persona, después ambas en primera. Sin otros participantes necesarios; terreno abierto para ver contornos.

| Orden | Comprobar | Esperado | Resultado |
|---|---|---|---|
| 1 | Guadaña: girar cámara alrededor de la mano, reposo y un golpe | Mango pasa por la mano y la acompaña durante el swing, sin flotar | [ ] Pasa [ ] Falla [ ] Rechazo conservador [ ] No probado |
| 2 | Lanza y Guadaña: observar canto y dar un golpe en primera/tercera | Grosor visible comparable a arma vanilla; misma textura y orientación; encuadre usable | [ ] Pasa [ ] Falla [ ] Rechazo conservador [ ] No probado |

Anotar dispositivo, versión, modo gráfico, tipo de brazo/skin, qué había cerca y texto exacto de cualquier aviso. No se añaden mensajes nuevos a esta actualización. Si falla, grabar la perspectiva concreta. Pruebas completas de activas, forja personal, custodia/PvP regional y móvil no se consideran validadas por este recorrido.
