// Signed UCC agreements share the existing organization-scoped entry transaction.
// No public bucket, external URL, database migration or credential is introduced.
export const mouMaxBytes=5*1024*1024;
const chunkSize=192*1024;
export function validatedBank(values={}){
 const text=(key,max)=>{const v=String(values[key]??'').trim();if(v.length>max)throw Error('Data rekening terlalu panjang.');return v;};
 const accountNumber=text('accountNumber',80).replace(/[\s.-]/g,'');
 if(accountNumber&&!/^\d{4,34}$/.test(accountNumber))throw Error('Nomor rekening harus 4–34 digit. Nol di depan tetap disimpan.');
 return {accountNumber,bankName:text('bankName',100),accountHolder:text('accountHolder',180),bankBranch:text('bankBranch',140)};
}
export const bankComplete=p=>['accountNumber','bankName','accountHolder','bankBranch'].every(k=>String(p?.[k]||'').trim());
export const bankSnapshot=p=>Object.fromEntries(['accountNumber','bankName','accountHolder','bankBranch'].map(k=>[k,p?.[k]||'']));
export const sameBank=(a,b)=>JSON.stringify(bankSnapshot(a))===JSON.stringify(bankSnapshot(b));
export function payoutRequirements(partner,hasMou){const reasons=[];if(!partner?.mouConsent)reasons.push('Kesediaan membuat MoU belum dicentang');if(!hasMou)reasons.push('MoU bertanda tangan belum diunggah');if(!bankComplete(partner))reasons.push('Lengkapi nomor rekening, bank, atas nama, dan kantor cabang');return reasons;}
function fileType(bytes,name){
 const ext=String(name||'').split('.').pop().toLowerCase();
 if(ext==='pdf'&&String.fromCharCode(...bytes.slice(0,5))==='%PDF-')return 'application/pdf';
 if(['jpg','jpeg'].includes(ext)&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255)return 'image/jpeg';
 if(ext==='png'&&[137,80,78,71,13,10,26,10].every((b,i)=>bytes[i]===b))return 'image/png';
 throw Error('Pilih PDF, JPG, atau PNG asli. Format berkas tidak sesuai.');
}
const digest=async bytes=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(b=>b.toString(16).padStart(2,'0')).join('');
export async function encodeSignedMou(file,{id,partnerId,actor,at=new Date().toISOString()}){
 if(!file?.size||file.size>mouMaxBytes)throw Error('MoU maksimal 5 MB.');
 const bytes=new Uint8Array(await file.arrayBuffer());if(bytes.length!==file.size||bytes.length>mouMaxBytes)throw Error('Ukuran berkas MoU tidak sesuai.');
 const type=fileType(bytes,file.name),parts=[];
 for(let offset=0;offset<bytes.length;offset+=chunkSize){const slice=bytes.slice(offset,offset+chunkSize);let binary='';for(let i=0;i<slice.length;i+=8192)binary+=String.fromCharCode(...slice.slice(i,i+8192));parts.push({id:id+'-'+parts.length,fileId:id,partnerId,index:parts.length,data:btoa(binary)});}
 return {attachment:{id,name:String(file.name).replace(/[\u0000-\u001f/\\]/g,'_').slice(0,200),size:bytes.length,type,sha256:await digest(bytes),chunkIds:parts.map(p=>p.id),signed:true,uploadedBy:actor,uploadedAt:at},parts};
}
export function hasSignedMou(partner,parts=[]){const a=partner?.mouAttachment;if(!a?.signed||!/^[a-f0-9]{64}$/.test(a.sha256||'')||!Number.isInteger(a.size)||a.size<1||a.size>mouMaxBytes||!Array.isArray(a.chunkIds)||!a.chunkIds.length||a.chunkIds.length>Math.ceil(mouMaxBytes/chunkSize))return false;const map=new Map(parts.map(p=>[p.id,p]));return a.chunkIds.every((id,index)=>{const p=map.get(id);return p?.fileId===a.id&&p.partnerId===partner.id&&p.index===index&&!!p.data;});}
export async function decodeSignedMou(partner,parts=[],attachment=partner?.mouAttachment){
 if(!hasSignedMou({...partner,mouAttachment:attachment},parts))throw Error('Berkas MoU belum lengkap. Unggah ulang.');
 const map=new Map(parts.map(p=>[p.id,p])),bytes=new Uint8Array(attachment.size);let offset=0;
 for(const id of attachment.chunkIds){const text=atob(map.get(id).data);if(offset+text.length>bytes.length)throw Error('Ukuran berkas MoU tidak sesuai.');for(let i=0;i<text.length;i++)bytes[offset++]=text.charCodeAt(i);}
 if(offset!==bytes.length||await digest(bytes)!==attachment.sha256)throw Error('Berkas MoU tidak utuh. Unggah ulang.');
 if(fileType(bytes,attachment.name)!==attachment.type)throw Error('Format MoU tidak sesuai.');return bytes;
}
export async function downloadSignedMou(partner,parts,attachment){const a=attachment||partner?.mouAttachment,bytes=await decodeSignedMou(partner,parts,a),url=URL.createObjectURL(new Blob([bytes],{type:a.type}));const link=document.createElement('a');link.href=url;link.download=a.name;link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}
