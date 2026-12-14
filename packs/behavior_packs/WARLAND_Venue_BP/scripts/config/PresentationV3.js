// Parámetros de la nueva presentación; la ruta V2 conserva sus constantes.
export const LIGHT_ANCHOR_Y = 10;
export const PRESENTATION_V3 = {
    startHeight: 120,
    obliqueEntry: { lateralRatio: .4, maxLateral: 40, sceneRadius: 48 },
    impactTick: 60,
    cameraStallMs: 30_000,
    cameraLeaseRefreshMs: 2_000,
    cameraTerrainClearance: 2,
    cameraPreset: 'warland_venue:cinematic',
    cameraStepTicks: 4,
    soundRadius: 160,
    fallSound: 'warland_meteor.fall_v3',
    // Primeros 20 ticks: entidad ya creada; siguientes 20: escena remota solicitada antes del descenso.
    sceneWarmupTicks: 40,
    cameraCutTick: 20,
    cameraFade: { fadeInTime: 0, holdTime: .5, fadeOutTime: .3 },
    fluidHandoff: {
        // Solicitar la escena antes, sin alargar los40ticks de preparación existente.
        cameraCutTick: 1,
        introFade: { fadeInTime: 0, holdTime: 1.25, fadeOutTime: .35 },
        finalViewTicks: 6, finalViewMs: 300,
        returnFade: { fadeInTime: .15, holdTime: .5, fadeOutTime: .3 },
        returnFadeInTicks: 3, returnFadeInMs: 150, returnMaxWaitMs: 1500,
        cameraHeight: 22, cameraTerrainClearance: 4,
        cameraOffsets: [{ x: 18, z: 18 }, { x: -18, z: 18 }, { x: 0, z: 2 }],
        sightStopRadius: 6, maxSightDistance: 64,
        settledFlushTicks: 2,
    },
};
export const PRESENTATION_V3_MSG = {
    cameraFormationFollowing: '[Venue] Cámara automática: caída de Impacto Astral. Volverás al jugador tras el impacto; la formación puede continuar.',
    cameraFollowing: '[Venue] Cámara automática: caída de Impacto Astral. Volverás al jugador al terminar el relevo.',
    cameraStalled: '[Venue] La presentación dejó de avanzar. Devolviendo la cámara al jugador.',
};
