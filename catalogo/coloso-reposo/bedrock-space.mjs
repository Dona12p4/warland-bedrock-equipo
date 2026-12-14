// Matches the approved ruins4-open-final.js cinematic renderer.
// Converting only rotations or only positions reverses the finger flexion.
export const bedrockPoint = ([x, y, z]) => [-x, y, z];
export const bedrockRotation = ([x, y, z]) => [-x, -y, z];
