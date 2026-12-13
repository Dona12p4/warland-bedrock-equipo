/** Margen cooperativo para trabajo adicional sobre la tanda base de ocho.
 * Termina la celda y su confirmación antes de ceder.
 * No interrumpe una API nativa ni promete un máximo duro de milisegundos. */
export class WorkSlice {
 private end=Infinity;
 constructor(private readonly now:()=>number=Date.now){}
 start(milliseconds:number):void{this.end=this.now()+milliseconds;}
 available():boolean{return this.now()<this.end;}
}
