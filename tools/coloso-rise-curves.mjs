// Shape-preserving cubic: keep real holds, carry velocity through the lift.
export function flowingCurve(t,keys,{endSlope=false}={}){
 if(t<=keys[0][0])return keys[0][1];
 if(t>=keys.at(-1)[0])return keys.at(-1)[1];
 const spans=keys.slice(1).map((p,i)=>p[0]-keys[i][0]);
 const slopes=keys.slice(1).map((p,i)=>(p[1]-keys[i][1])/spans[i]);
 const tangent=i=>{
  if(i===0)return endSlope?slopes[0]:0;
  if(i===keys.length-1)return endSlope?slopes.at(-1):0;
  const a=slopes[i-1],b=slopes[i];if(a*b<=0)return 0;
  const w1=2*spans[i]+spans[i-1],w2=spans[i]+2*spans[i-1];
  return (w1+w2)/(w1/a+w2/b);
 };
 let i=0;while(keys[i+1][0]<t)i++;
 const h=spans[i],u=(t-keys[i][0])/h,u2=u*u,u3=u2*u;
 return (2*u3-3*u2+1)*keys[i][1]+(u3-2*u2+u)*h*tangent(i)+(-2*u3+3*u2)*keys[i+1][1]+(u3-u2)*h*tangent(i+1);
}
export const riseDuration=8;
export const risePhase=t=>flowingCurve(t,[[0,0],[1.2,3],[2.4,6.5],[4.2,10],[5.5,13],[6.7,16],[8,20]],{endSlope:true});
export function timeAtPhase(phase){let lo=0,hi=riseDuration;for(let i=0;i<40;i++){const mid=(lo+hi)/2;if(risePhase(mid)<phase)lo=mid;else hi=mid;}return (lo+hi)/2;}
