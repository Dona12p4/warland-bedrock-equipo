// All coordinates are in warland:el_pasado. The violet blocks are passive.
// Do not route by block ID alone: the End spur and farm panels are scenery.
export const BASES={b:[-2007,-263,828],d:[-1055,-1771,291]};
const dest=(x,y,z,yaw)=>({x,y,z,yaw});
export const LAND={
 ruins:dest(214.5,63,-781.5,-90),intact:dest(1238.5,63,-781.5,-90),
 ice:dest(28.5,115,-95.5,90),d:dest(-1054.5,-45,-1770.5,90),
 backD:dest(-133.5,115,-220.5,0),b:dest(-2006.5,64,-264.5,90),
 backB:dest(-257.5,115,-30.5,-90),west:dest(-2802.5,63,-232.5,-90),
 backWest:dest(-347.5,115,-30.5,-90)
};
// anchor block, horizontal axis of the aperture, width, destination
const GATES=[
 [212,63,-783,'z',4,'ice'],[1236,63,-783,'z',4,'ice'],
 [30,115,-97,'z',2,'origin'],[-135,115,-222,'x',2,'d'],
 [-260,115,-31,'z',2,'b'],[-350,115,-31,'z',2,'west'],
 [-1054,-45,-1767,'z',2,'backD'],[-2008,65,-263,'x',3,'backB'],
 [-2805,63,-233,'z',2,'backWest']
];
export function contact(p){
 for(const [x,y,z,axis,width,to] of GATES){
  if(p.y<y-(to==='backB'?1.2:.55)||p.y>y+2.95)continue;
  const along=axis==='x'?p.x-x:p.z-z,cross=axis==='x'?p.z-z:p.x-x;
  if(along<-.08||along>width+.08)continue;
  // In D the original upright trapdoors stop visitors before the surface.
  if(cross<(to==='backD'?-3.05:-.09)||cross>1.09)continue;
  return {x,y,z,axis,to};
 }
}
export function sector(p,extra=0){
 if(p.x>65+extra)return;
 if(p.y>=113-extra&&p.y<=119+extra){
  const box=(a,b,c,d)=>p.x>=a-extra&&p.x<=b+extra&&p.z>=c-extra&&p.z<=d+extra;
  if(box(-136,32,-98,-94)||box(-136,-132,-223,-28)||box(-136,-111,-127,-123)||
     box(-113,-105,-128,-121)||box(-351,-133,-32,-28)||box(-266,-253,-35,-29))return 'ice';
 }
 for(const name of ['b','d']){
  const [x,z,r]=BASES[name];
  if((p.x-x)**2+(p.z-z)**2<=(r+extra)**2&&p.y>=-62-extra&&p.y<=322+extra)return name;
 }
}
