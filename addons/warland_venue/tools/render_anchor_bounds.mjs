// Envolvente de las 81 poses enteras que puede enviar la propiedad de frame.
// Datos del modelo exportado, en bloques; no es una captura del renderer cliente.
export function renderAnchorBounds(prisms,poses,pivot,anchor){
  const min={x:Infinity,y:Infinity,z:Infinity},max={x:-Infinity,y:-Infinity,z:-Infinity};
  for(const pose of poses){
    const [rx,ry,rz]=pose.slice(3,6).map(degrees=>degrees*Math.PI/180);
    for(const box of prisms)for(const ix of [0,3])for(const iy of [1,4])for(const iz of [2,5]){
      let x=(box[ix]-pivot[0])*pose[6],y=(box[iy]-pivot[1])*pose[7],z=(box[iz]-pivot[2])*pose[8];
      [y,z]=[y*Math.cos(rx)-z*Math.sin(rx),y*Math.sin(rx)+z*Math.cos(rx)];
      [x,z]=[x*Math.cos(ry)+z*Math.sin(ry),-x*Math.sin(ry)+z*Math.cos(ry)];
      [x,y]=[x*Math.cos(rz)-y*Math.sin(rz),x*Math.sin(rz)+y*Math.cos(rz)];
      const point={x:x+pivot[0]+pose[0],y:y+pivot[1]+pose[1]-anchor,z:z+pivot[2]+pose[2]};
      for(const axis of ['x','y','z']){min[axis]=Math.min(min[axis],point[axis]);max[axis]=Math.max(max[axis],point[axis]);}
    }
  }
  return {min,max};
}

export function containsRenderBounds(description,bounds){
  const offset=description.visible_bounds_offset??[0,0,0];
  const half=[description.visible_bounds_width/2,description.visible_bounds_height/2,description.visible_bounds_width/2];
  return ['x','y','z'].every((axis,i)=>bounds.min[axis]>=offset[i]-half[i]&&bounds.max[axis]<=offset[i]+half[i]);
}
