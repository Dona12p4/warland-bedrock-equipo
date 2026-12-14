/** Valores de laboratorio editables desde Programación; tiempos reales, no ticks. */
export const SMITH_VISIT = { limit: 2, radius: 15, shortMs: 180000, shortWarningMs: 60000, warningMs: 300000,
    quotaKey: 'warland_venue:smith_quota', scheduleKey: 'warland_venue:event_schedule', searchArea: 'warland_venue_smith_search', maxCandidates: 24 };
export const SMITH_VISIT_TEXT = {
    eventBusy: '[Venue] Retira el campamento o termina la búsqueda del Herrero antes de iniciar otro evento.',
    full: '[Venue] Ya usaste tus 2 forjas de esta visita. Espera a la próxima visita del Herrero.',
    recovering: '[Venue] Hay una forja pendiente. No se inicia otra compra hasta revisarla.',
    warning: '[Venue] El Herrero recoge su campamento en 5 minutos.', shortWarning: '[Venue] Prueba: el Herrero recoge su campamento en 1 minuto.',
    closing: '[Venue] La visita del Herrero ha terminado. Se está retirando el campamento.',
    searchFail: '[Venue] No encontré un claro seguro para el Herrero. No se ha modificado el terreno; reintentaré más tarde.',
    sanctuary: '[Venue] Santuario del Herrero: sin PvP ni empujes entre jugadores.',
};
