# 0.1.20 · continuidad visual final

**Por validar; publicada e instalada.** El usuario autoriza aplicar y verificar los tres puntos recomendados tras «caida feedback»: conservar la forma, corregir polvo/fogonazo sin prolongar cámara y preparar una sola prueba de caída/minado/limpieza. No se modifica PvP ni custodia. No se añaden interruptores.

Hecho: el actor nuevo asentado ocupaY 0..9 respecto al centro del evento; el polvo anterior nace en una esfera rellena de radio 5 centradaY +0,5, incluso dentro de la roca. Se centrará en la posición visual asentada+4,5 (sin sumar el anclaje físico de luz), con cáscara exterior de radio 6. Misma cantidad 80, vida 0,85 s y dos emisiones. Tamaño2→2,4 y opacidad mantenida durante el cambio; densidad y cobertura efectiva son por confirmar en cliente.

El flash actual usa un único billboard aditivo 7→10, textura 16×16 con borde recortado y centro Y+4,5; es un candidato a los planos lilas, no una causa aislada en renderer. Se conserva PNG/posición/vida 0,18 s/cantidad 1 y se reduce tamaño1,8→3,2 y alpha inicial0,45. La dirección aprobada es polvo breve, no aumentar esperas.

Se mantienen los4 ticks antes de ocultar y2 antes de retirar, cámara y límites de recuperación. Planificador,24 núcleos, texturas, geometría, cráter, audio, daño y diarios iguales a 0.1.19. Registros antiguos continúan su plan; el polvo se sitúa según su offset visual real.

Verificación: hashes de módulos/recursos conservados; suite existente y regresión focal de posición para offset 0/6/líquidos, sin anclaje de luz; una sonda BDS de pared con relevo4+2 y limpieza. El motor sin cliente no valida partículas ni minado. La muestra humana será una sola caída en pendiente, apertura reducida10s, extracción con pico válido y limpieza; el usuario decide el cierre antes de Hito 0A.

API oficial: [emisor esférico y surface_only](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/particlesreference/examples/particlecomponents/emitter_shape_sphere?view=minecraft-bedrock-stable). La geometría de emisión no garantiza ocultación de píxeles.

## Resultado posterior

El usuario acepta el ciclo visual/minado/limpieza de «prueba.mp4»: Pasa [ind] en la muestra, con 3 fragmentos conservados tras limpiar. [Informe](../feedback/revision_feedback_0_1_20.md). Sin hito Hecho ni validación de custodia ante muerte/respawn.
