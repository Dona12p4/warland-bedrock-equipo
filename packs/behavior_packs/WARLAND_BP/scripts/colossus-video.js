// A short prerecorded shot, transported as UI textures, not a live camera.
// No MP4 decoder is exposed to addons. Keep one image control and one frame
// packet per tick; missed frames are skipped against the soundtrack clock.
export const COLOSSUS_VIDEO=Object.freeze({fps:20,frames:379,width:768,height:326,packet:'WL_PAST|VIDEO',prefix:'textures/ui/colossus_video/f'});
export function colossusVideoFrame(seconds){
 if(!Number.isFinite(seconds)||seconds<0)return null;
 const index=Math.max(0,Math.min(COLOSSUS_VIDEO.frames-1,Math.floor(seconds*COLOSSUS_VIDEO.fps)));
 return {index,texture:COLOSSUS_VIDEO.prefix+String(index).padStart(3,'0')};
}
