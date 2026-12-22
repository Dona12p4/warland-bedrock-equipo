import {deflateSync,crc32} from 'node:zlib';
import {writeFileSync} from 'node:fs';
const int=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n);return b};
function chunk(id,data){const body=Buffer.concat([Buffer.from(id),data]);return Buffer.concat([int(data.length),body,int(crc32(body))])}
function paint(id,palette,rows){
 const pixels=Buffer.alloc(65*16);
 for(const [y,row] of rows.entries())for(const [x,k] of [...row].entries()){
  if(k!=='.')pixels.writeUInt32BE(parseInt(palette[Number(k)]+'ff',16),65*y+1+4*x);
 }
 writeFileSync(new URL('../packs/resource_packs/WARLAND_Dark_RP/textures/items/wl_'+id+'.png',import.meta.url),
 Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',Buffer.concat([int(16),int(16),Buffer.from([8,6,0,0,0])])),chunk('IDAT',deflateSync(pixels)),chunk('IEND',Buffer.alloc(0))]));
}
paint('corona_resina',['371829','734032','b76021','f69832','ffdb62','fff6c0','18796e','62fcd0'],[
'................','.......00.......','......0450......','..0...0340...0..','.0450.0230.0540.','.03400132004320.','..023410014320..','0.011002300110.0','0500230750320040','0430120760210330','.02340100134320.','.01454544544310.','..031232323210..','..012344432110..','...0001111000...','......0000......']);
paint('perla_tormenta',['0e1536','1e3063','21529c','287dc5','29cbe7','91f8fa','efffff','a585ff'],[
'..........0.....','......000050....','....004356000...','...04545633210..','..0544355222310.','.04523566221340.','.04423666662150.','.03655556632160.','.02543356321250.','.01423552221340.','..0725631123410.','..013522223470..','...0534444770...','..0500011100....','..0....000......','................']);
