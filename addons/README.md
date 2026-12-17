# Addons de Dark

Importación de los proyectos locales, actualizada el 15 de diciembre de 2026 (Warland Venue 0.1.186 y Warland Sports 1.10.52). Incluye Warland API 0.2.3 (`addons/warland_api`, antes Warland UI), la API común de formularios: enrutador único de `server_form.json`, coordinador de sesiones, SDK copiable, generador de piezas JSON UI, banco de pruebas en juego y guía para creadores (`addons/warland_api/docs/GUIA_CREADORES.md`). Validada en juego el 16 de diciembre de 2026 con Experiencias 0.15.4: el cuaderno de pesca y el catálogo de carpintería abren cada uno con su diseño. Trae el simulador de menús (`addons/warland_api/tools/simulador/`), que dibuja los formularios JSON UI en el navegador o sin navegador para revisar menús sin entrar al juego; los asistentes tienen su receta en el apartado «Para agentes» de `addons/warland_api/tools/simulador/README.md`. Actualizado el 16 de diciembre de 2026 con el registro automático de interfaces: `npm run registrar` deduce las entradas del registro a partir de los archivos de UI de cada addon y `npm run build` falla si un archivo mezcla pantallas o si una marca o un control no cuadran con el registro (ver §5 y §5 bis de la guía). Fuentes y paquetes BP/RP copiados byte por byte. Las dependencias instalables y los archivos temporales de pruebas quedan fuera del repositorio.

Antes de tocar menús, formularios o `ui/server_form.json` de cualquier addon, los asistentes deben leer `addons/warland_api/AGENTS.md` (Warland API es el único dueño de ese archivo).

## Warland Sports 1.10.52

Addon independiente para Minecraft Bedrock con Ultimate Frisbee y fútbol. Incluye canchas, equipos, partidos, marcador, temporizadores, menús administrativos y herramientas de prueba. La descripción literal del manifiesto es «Ultimate Frisbee y Futbol para Minecraft Bedrock».

El proyecto está en `warland_sports/`, con fuentes TypeScript, JavaScript compilado en el BP, RP, modelos, pruebas y herramientas de construcción originales. La documentación de método, decisiones, versiones y pruebas está en `warland_sports/documentacion/`. Consultar sus manifiestos y documentación para los requisitos exactos y las validaciones pendientes.

## Warland Venue 0.1.186

Addon independiente de eventos y equipamiento para Warland 3. Contiene meteoritos, progresión del mineral astral, forja del herrero, armas y armaduras, colosos errantes, Grietas del Vacío con oleadas, botín y encantamientos propios, agenda y bestiario. La actualización de Venue del 15 de diciembre de 2026 (0.1.186) conserva lo incorporado desde 0.1.171, que incluye el combate de Colosos 2.0, el frenesí y la ruptura, la búsqueda sin coordenadas y las cinemáticas de encuentro y despedida. El búho se retira volando. La descripción literal del manifiesto es «Impacto Astral · paquete independiente · pendiente de pruebas».

El proyecto está en `warland_venue/`, con fuentes TypeScript, BP/RP compilados, pruebas y generadores originales. Las fuentes de modelos se conservan en `fuentes_modelos_venue/`; para reproducir los generadores que usan rutas relativas, colocar ese directorio como `models_src/` junto al directorio del proyecto. La documentación original está en `warland_venue/documentacion/` (con la carpeta `docs/`). Sus manifiestos requieren motor mínimo 1.26.70 y API estable @minecraft/server 2.12.0. Algunas pruebas de recursos requieren las previews locales de Venue en `../previews/`, que no se distribuyen en esta rama. La revisión en cliente de la última entrega permanece pendiente.

Esta rama conserva los dos proyectos para revisión. La activación conjunta con los paquetes del mundo compartido requiere revisar sus dependencias, versiones y reglas de compatibilidad.
