// SIMRS exports named .xls may be HTML. Parse table rows in bounded text blocks,
// without building a workbook or executing any markup/scripts from the document.
self.readPatientHtml=async function(file,onProgress=()=>{}){
 const sample=new TextDecoder().decode(await file.slice(0,65536).arrayBuffer());
 if(/<frameset\b/i.test(sample))throw Error('File ini hanya halaman penghubung Excel. Unduh laporan asli atau simpan sebagai .xlsx dari Excel.');
 const charset=sample.match(/charset\s*=\s*["']?\s*([\w-]+)/i)?.[1]||'utf-8';
 let decoder;try{decoder=new TextDecoder(charset);}catch{decoder=new TextDecoder();}
 const entities={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ',ndash:'–',mdash:'—',minus:'−',bull:'•',hellip:'…',copy:'©',reg:'®'};
 const decode=text=>text.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi,(all,k)=>{if(k[0]!=='#')return entities[k.toLowerCase()]??all;const n=parseInt(k.slice(k[1]?.toLowerCase()==='x'?2:1),k[1]?.toLowerCase()==='x'?16:10);return n>0&&n<=0x10ffff&&!(n>=0xd800&&n<=0xdfff)?String.fromCodePoint(n):'�';});
 const text=html=>decode(html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'').replace(/<br\s*\/?\s*>/gi,'\n').replace(/<[^>]*>/g,'')).replace(/\u00a0/g,' ').trim();
 const sections=[];let buffer='',rows=[],rowNumber=0,spans=new Map(),inTable=false,skipTag='';
 function closeTable(){if(rows.length)sections.push({name:sections.length?'Sheet '+(sections.length+1):'Raw',rows,warnings:[],cellText:{},rowOffset:0});rows=[];spans=new Map();rowNumber=0;inTable=false;}
 function parseRow(html){
  const row=[];let col=0;const fill=()=>{while(spans.has(col)){const s=spans.get(col);row[col]=s.value;if(s.end<=rowNumber)spans.delete(col);col++;}};
  for(const m of html.matchAll(/<(td|th)\b([^>]*)>([\s\S]*?)<\/\1\s*>/gi)){
   fill();const attr=m[2],value=text(m[3]),span=k=>{const n=Number(attr.match(new RegExp('\\b'+k+'\\s*=\\s*["\\\']?(\\d+)','i'))?.[1]||1);if(!Number.isSafeInteger(n)||n<1||n>16384)throw Error('Rentang kolom/baris tabel tidak valid. Periksa file sumber.');return n;},wide=span('colspan'),high=span('rowspan');
   if(col+wide>16384)throw Error('Jumlah kolom tabel melampaui format Excel.');
   for(let i=0;i<wide;i++){row[col]=i?'':value;if(high>1)spans.set(col,{value:row[col],end:rowNumber+high-1});col++;}
  }
  fill();if(row.length)rows.push(row);rowNumber++;
 }
 function feed(chunk,final=false){
  buffer+=chunk;
  for(;;){
   if(skipTag){const end=new RegExp('</'+skipTag+'\\s*>','i').exec(buffer);if(!end){buffer=buffer.slice(-32);break;}buffer=buffer.slice(end.index+end[0].length);skipTag='';continue;}
   const start=/<(script|style|table|tr)\b|<\/table\s*>/i.exec(buffer);
   if(!start){buffer=final?'':buffer.slice(-64);break;}
   buffer=buffer.slice(start.index);const tagEnd=buffer.indexOf('>');if(tagEnd<0)break;const tag=buffer.slice(0,tagEnd+1);
   if(/^<(script|style)\b/i.test(tag)){skipTag=tag.match(/^<(\w+)/)[1];buffer=buffer.slice(tagEnd+1);continue;}
   if(/^<table\b/i.test(tag)){if(inTable)throw Error('Tabel bersarang belum didukung. Simpan laporan sebagai .xlsx.');inTable=true;buffer=buffer.slice(tagEnd+1);continue;}
   if(/^<\/table/i.test(tag)){closeTable();buffer=buffer.slice(tagEnd+1);continue;}
   const end=/<\/tr\s*>/i.exec(buffer);if(!end){if(final)throw Error('Baris HTML belum lengkap. Unduh ulang laporan.');break;}
   if(inTable)parseRow(buffer.slice(0,end.index));buffer=buffer.slice(end.index+end[0].length);
  }
 }
 const block=2*1024*1024;
 for(let offset=0;offset<file.size;offset+=block){feed(decoder.decode(await file.slice(offset,Math.min(offset+block,file.size)).arrayBuffer(),{stream:true}));onProgress({message:'Mengekstrak laporan '+Math.min(100,Math.round((offset+block)/file.size*100))+'% · '+(sections.reduce((n,s)=>n+s.rows.length,0)+rows.length).toLocaleString('id-ID')+' baris'});}
 feed(decoder.decode(),true);if(inTable)closeTable();if(!sections.length)throw Error('Tabel data tidak ditemukan di laporan HTML.');return sections;
};
