// Maqueta de terreno para revisar el impacto. No es excavación en Minecraft.
// Radio 6,5; fondo escalonado hasta 6 bloques. La seguridad del script se diseña aparte.
import {BoxGeometry as VenueBox,InstancedMesh as VenueInstances,MeshStandardMaterial as VenueStone,Matrix4 as VenueMatrix,Color as VenueColor,Group as VenueGroup} from 'three';
function crearCraterPreview(stage){
 const groups=[new VenueGroup(),new VenueGroup()];
 const geo=new VenueBox(1,1,1),materials=[];
 for(let mode=0;mode<2;mode++){
  const cells=[];
  for(let x=-15;x<15;x++)for(let z=-15;z<15;z++){
   if(x*x+z*z>15*15)continue;
   const r=Math.hypot(x+.5,z+.5);
   const depth=mode&&r<6.5?Math.min(6,Math.floor(Math.sqrt(6.5**2-r*r))):0;
   // Columnas sólidas muestran paredes y suelo al abrirse el hueco.
   for(let y=-7;y< -depth;y++)cells.push({x,y,z,r,top:y===-depth-1,depth});
  }
  const mat=new VenueStone({roughness:1});materials.push(mat);
  const mesh=new VenueInstances(geo,mat,cells.length),matrix=new VenueMatrix();
  for(let i=0;i<cells.length;i++){
   const c=cells[i],n=((c.x*17+c.z*23+c.y*11)%7+7)%7/7;
   let color=c.top&&c.depth===0?[.13+n*.035,.18+n*.04,.10+n*.025]:[.17+n*.045,.14+n*.035,.15+n*.04];
   if(mode&&c.r<7.5&&c.top)color=[.095+n*.035,.07+n*.025,.12+n*.04];
   matrix.makeTranslation(c.x+.5,c.y+.5,c.z+.5);mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,new VenueColor(...color));
  }
  mesh.castShadow=true;mesh.receiveShadow=true;groups[mode].add(mesh);stage.scene.add(groups[mode]);
 }
 return{update(t){groups[0].visible=t<1.6;groups[1].visible=t>=1.6;},dispose(){for(const g of groups)stage.scene.remove(g);geo.dispose();materials.forEach(m=>m.dispose());}};
}
