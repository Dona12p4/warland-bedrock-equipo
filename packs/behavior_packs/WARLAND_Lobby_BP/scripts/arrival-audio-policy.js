// Both arrangements share the approved sky camera. Intro is an optional lead-in,
// never a replacement for the spiral or the distant mid-descent shot.
export const ARRIVAL_AUDIO_KEY='warland:arrival_audio_v1';
export const ARRIVAL_AUDIO=Object.freeze({
 reverse:Object.freeze({intro:0,sound:'warland.arrival.reverse',volume:1,impactVolume:1}),
 drama:Object.freeze({intro:124,sound:'warland.arrival.drama',volume:1,impactVolume:.95})
});
export const ARRIVAL_IMPACT='warland.arrival.impact';
export const ARRIVAL_INTRO_PACKET='WL_ARRIVAL|INTRO';
export const ARRIVAL_DEATH_PACKET='WL_ARRIVAL|INTRO_DEATH';
export const ARRIVAL_OFF_PACKET='WL_ARRIVAL|OFF';
export const ARRIVAL_SCENE_PACKET='WL_ARRIVAL|SCENE';
export const ARRIVAL_SOUNDS=Object.freeze(['warland.arrival.wind','warland.arrival.void',ARRIVAL_IMPACT,...Object.values(ARRIVAL_AUDIO).map(v=>v.sound)]);
export const arrivalVariant=value=>Object.hasOwn(ARRIVAL_AUDIO,value)?value:'reverse';
