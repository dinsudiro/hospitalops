// Streaming CSV tokenizer: text runs are retained per chunk, never one node per character.
self.readPatientCsv=async function(file,onProgress=()=>{}){
 const sample=new TextDecoder().decode(await file.slice(0,65536).arrayBuffer()),counts={',':0,';':0,'\t':0};let quoted=false;
 for(let i=0;i<sample.length;i++){const c=sample[i];if(c==='"'){if(quoted&&sample[i+1]==='"'){i++;continue;}quoted=!quoted;}else if(!quoted){if(c==='\r'||c==='\n')break;if(c in counts)counts[c]++;}}
 const delimiter=Object.keys(counts).sort((a,b)=>counts[b]-counts[a])[0],rows=[];let row=[],parts=[],inQuotes=false,closing=false,skipLF=false;
 const append=text=>{if(text)parts.push(text)},field=()=>{row.push(parts.join(''));parts=[];},record=()=>{field();rows.push(row);row=[];};
 function text(run){if(!run)return;if(closing){inQuotes=false;closing=false;}skipLF=false;append(run);}
 function token(c){
  if(closing){if(c==='"'){append('"');closing=false;return;}inQuotes=false;closing=false;}
  if(inQuotes){if(c==='"')closing=true;else append(c);return;}
  if(skipLF){skipLF=false;if(c==='\n')return;}
  if(c==='"'&&!parts.length){inQuotes=true;return;}
  if(c===delimiter){field();return;}
  if(c==='\r'||c==='\n'){record();skipLF=c==='\r';return;}
  append(c);
 }
 function feed(chunk){let last=0;const tokens=/[",;\t\r\n]/g;for(let match;match=tokens.exec(chunk);){text(chunk.slice(last,match.index));token(match[0]);last=match.index+1;}text(chunk.slice(last));}
 const decoder=new TextDecoder(),block=4*1024*1024;
 for(let offset=0;offset<file.size;offset+=block){feed(decoder.decode(await file.slice(offset,Math.min(offset+block,file.size)).arrayBuffer(),{stream:true}));onProgress({message:'Membaca CSV '+Math.min(100,Math.round((offset+block)/file.size*100))+'% · '+rows.length.toLocaleString('id-ID')+' baris'});}
 feed(decoder.decode());if(inQuotes&&!closing)throw Error('Tanda kutip CSV belum ditutup. Periksa file sumber.');if(parts.length||row.length||closing)record();
 return [{name:'Raw',rows,warnings:[],cellText:{},rowOffset:0}];
};
