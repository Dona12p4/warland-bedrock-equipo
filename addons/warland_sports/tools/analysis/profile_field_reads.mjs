// Observador de tests Node/VM; no reescribe TS, JS del addon ni expectativas.
import vm from 'node:vm';
import {syncBuiltinESMExports} from 'node:module';
import {writeFileSync} from 'node:fs';
const counts={methods:{},parse:{FieldMembership:0,FieldMatchStore:0},parsed_member_entries:0,
  validated_text_repeats:{FieldMembership:0,FieldMatchStore:0},validated_text_changes:{FieldMembership:0,FieldMatchStore:0}};
const contexts=new WeakSet(), classes=new WeakSet(), modules=[];
const lastValid=new WeakMap(), activeReads=[];
const originalNew=vm.runInNewContext, originalEvaluate=vm.Module?.prototype.evaluate;
const originalModule=vm.SourceTextModule;
function countParse(stack, value, successful, raw) {
  const type=stack.includes('FieldMatchStore.read')?'FieldMatchStore':stack.includes('FieldMembership.read')?'FieldMembership':null;
  if(!type)return;
  const frame=activeReads.at(-1);
  if(frame?.name===type)frame.raw=raw;
  if(!successful)counts.parse[type]++;
  else if(type==='FieldMembership'&&value?.members&&typeof value.members==='object'&&!Array.isArray(value.members))counts.parsed_member_entries+=Object.keys(value.members).length;
}
function install(context) {
  if(!context||contexts.has(context))return;
  if(!vm.isContext(context))vm.createContext(context);
  contexts.add(context);context.__warlandReadProfile=countParse;
  vm.runInContext(`{
    const nativeParse=JSON.parse;
    globalThis.JSON=Object.create(JSON);
    JSON.parse=function(...args){
      const stack=new Error().stack;
      __warlandReadProfile(stack,undefined,false,args[0]);
      const value=Reflect.apply(nativeParse,this,args);
      __warlandReadProfile(stack,value,true,args[0]);
      return value;
    };
  }`,context);
}
function wrap(value) {
  if(!value||typeof value!=='object')return;
  for(const name of ['FieldMembership','FieldMatchStore']) {
    const ctor=value[name];if(typeof ctor!=='function'||classes.has(ctor))continue;
    classes.add(ctor);
    for(const method of Object.getOwnPropertyNames(ctor.prototype)) {
      if(method==='constructor')continue;
      const d=Object.getOwnPropertyDescriptor(ctor.prototype,method);if(typeof d.value!=='function')continue;
      Object.defineProperty(ctor.prototype,method,{...d,value:function(...args){
        const key=`${name}.${method}`;counts.methods[key]=(counts.methods[key]??0)+1;
        if(method!=='read')return Reflect.apply(d.value,this,args);
        const frame={name,instance:this,raw:undefined};activeReads.push(frame);
        try {
          const result=Reflect.apply(d.value,this,args);
          if(typeof frame.raw==='string') {
            if(lastValid.get(this)===frame.raw)counts.validated_text_repeats[name]++;
            else counts.validated_text_changes[name]++;
            lastValid.set(this,frame.raw);
          }
          return result;
        } finally {activeReads.pop();}
      }});
    }
  }
}
vm.runInNewContext=function(code,context={},options) {
  install(context);const result=Reflect.apply(originalNew,this,[code,context,options]);
  wrap(result);wrap(context);wrap(context.api);return result;
};
if(originalModule) {
  vm.SourceTextModule=new Proxy(originalModule,{construct(target,args){
    install(args[1]?.context);const module=Reflect.construct(target,args);modules.push(module);return module;
  }});
  vm.Module.prototype.evaluate=async function(...args){
    const result=await Reflect.apply(originalEvaluate,this,args);
    for(const module of modules)if(module.status==='evaluated')wrap(module.namespace);
    return result;
  };
}
syncBuiltinESMExports();
process.on('exit',code=>{
  const report={test:process.argv[1],exit_code:code,...counts,
    limits:['Observación de escenarios simulados Node/VM, no ticks de Bedrock.',
      'methods.read cuenta invocaciones; una identidad inválida puede fallar antes de consultar el store.',
      'Los wrappers de métodos se instalan al completar evaluate; parseos de inicialización sí se observan.',
      'parsed_member_entries cuenta tamaños de objetos parseados, no validaciones completadas.']};
  if(process.env.WARLAND_FIELD_PROFILE)writeFileSync(process.env.WARLAND_FIELD_PROFILE,JSON.stringify(report,null,2)+'\n');
  else console.log('FIELD_PROFILE '+JSON.stringify(report));
});
