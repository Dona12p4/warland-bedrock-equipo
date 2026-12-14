// Only the three vendors (the outer two carry their emblems) and the central sign.
export const anchors=[
 {type:'warland:mercado_salud',x:-11,y:1,z:-5,shop:0},
 {type:'warland:mercado_provisiones',x:0,y:1,z:-5,shop:1},
 {type:'warland:mercado_estilo',x:11,y:1,z:-5,shop:2},
 {type:'warland:mercado_moneda',x:0,y:7,z:-2.15625}
];
export const retired=new Set(['borde','gradas','faroles','rosa','retorno'].map(k=>'warland:mercado_'+k));
