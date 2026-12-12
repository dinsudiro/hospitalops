import {memoizeBounded} from './runtut-performance.js?v=20261209-smooth1';
import {compactImportUndo,restoreImportUndo} from './runtut-import-undo.js?v=20261208-upload2';
import {uniquePatientRows,mergePatientBuckets} from './hospitalops-patient-store.js?v=20261209-smooth1';
import {info} from './runtut-ui.js?v=20261206-runtut1';
import {compareSortValues,prepareSortValue,comparePreparedSortValues} from './hospitalops-table-sort.js?v=20261209-smooth1';
import {patientRevenue,patientRevenueSource} from './hospitalops-patient-metrics.js?v=20261202-revenuezero1';
import {norm} from './hospitalops-import.js';
import {clean,matchKey,visitKey,patientKey,mappingFields,guessMapping,guessHeader,referenceGuess,parsePatientReferences,parseMappedPatients,parseMappedPatientsAsync} from './hospitalops-patient-model.js?v=20261209-smooth1';
export {patientDate,patientAmount} from './hospitalops-patient-model.js?v=20261209-smooth1';

export const patientColumns=['No','No RM','No Registrasi','No SEP','Nama Pasien','Tgl Masuk','Tgl Keluar','Kategori Unit','Unit','Penjamin','Grup Jaminan','Total Tarif Eklaims','Total Amount Billing'];
export const companyColumns=['No','No.RM','No.Reg','Nama Pasien','Nama Dokter','Tanggal Masuk','Tanggal Keluar','UNIT','Penjamin','Hak Kelas','Kelas Perawatan','Perusahaan','No. SEP','No Pegawai/No.Polis','Nama Pegawai','Bagian','Group','Hubungan','Total Billing','Jenis_Asuransi','Total Asuransi','Total Inacbgs','Ket.'];
const companyView=[0,1,2,4,15,5,6,8,9,16,17,18,3,19,20,21,22,23,12,24,25,26,27];
const shortMonths={jan:1,feb:2,mar:3,apr:4,mei:5,may:5,jun:6,jul:7,agu:8,ags:8,agt:8,agust:8,aug:8,sep:9,okt:10,oct:10,nop:11,nov:11,des:12,dec:12};
export async function readPatientDocument(file,onProgress=()=>{}){
 if(!file?.size)throw Error('Pilih file Excel atau CSV yang berisi data.');
 if(!/\.(xlsx|xls|csv)$/i.test(file.name))throw Error('Pilih file .xls, .xlsx, atau .csv.');
 return new Promise((resolve,reject)=>{
  const worker=new Worker(new URL('./hospitalops-patient-worker.js?v=20261209-smooth1',import.meta.url));
  worker.onmessage=({data})=>{if(data.progress){onProgress(data.progress);return;}worker.terminate();data.error?reject(Error(data.error)):resolve(data.sections)};
  worker.onerror=()=>{worker.terminate();reject(Error('Pembacaan Excel gagal. Coba muat ulang halaman dan unggah kembali.'))};
  worker.postMessage({file});
 });
}
const key=visitKey;
export function patientSheets(sections){return sections.map(section=>({...section,header:guessHeader(section.rows),format:'mapped'}))}
export function parsePatientSheet(section){return parseMappedPatients(section,section.mapping||guessMapping(section.rows[section.header]))}
export function createPatients(ui){
 const {records,data,heading,panel,button,table,esc,show,form,fmt,money,options}=ui;
 let previewRequest=0;
 let pending=null,sections=[],fileName='',selectedSheet=0,refSheet=-1,mapping={},refMapping={},profileName='',scope=null,query='',category='',unit='',payor='',payerType='',labExam='',from='',to='',page=1;
 let size=25,viewMode='auto',dateBasis='discharged',quality='',visibleColumns=new Set(['Nama Pasien','Tanggal Keluar','UNIT','Penjamin','Pendapatan']);
 let sortColumn=6,sortDescending=true;
 const enriched=()=>ui.revision?enrichVersion(all(),ui.revision()):ui.enrich(all());
 const enrichVersion=memoizeBounded((rows,version)=>ui.enrich(rows),1);
 const columnsCached=memoizeBounded((fields,category)=>fields.filter(f=>f.scope!=='program'&&(!category||!f.category||f.category===category)),1);
 const extraColumns=()=>columnsCached(ui.customFields(),category);
 const displayColumns=()=>[...companyColumns,'Tipe Penjamin','Kategori Sumber',...extraColumns().map(f=>f.label),'Pendapatan'];
 const allCached=memoizeBounded(buckets=>uniquePatientRows(buckets.flatMap(b=>b.rows||[])),1);
 const all=()=>allCached(records('patient-buckets'));
 function sync(){
  if(scope!==data()){scope=data();query='';category='';unit='';payor='';payerType='';labExam='';from='';to='';page=1;pending=null;sortColumn=6;sortDescending=true;quality='';dateBasis='discharged';viewMode='auto'}
 }
 const totalLabel=n=>n.toLocaleString('id-ID');
 const compactMoney=n=>{const tier=[[1e12,'triliun'],[1e9,'miliar'],[1e6,'juta']].find(([base])=>Math.abs(n)>=base);return tier?'Rp '+new Intl.NumberFormat('id-ID',{maximumFractionDigits:2}).format(n/tier[0])+' '+tier[1]:money(n);};
 const chevron='<span aria-hidden="true">›</span>';
 const act=(title,action,extra='',cls='')=>'<button type="button" class="pt-button '+cls+'" data-patients="'+action+'" '+extra+'>'+title+'</button>';
 const filterDefinitions=()=>[['category','Sumber layanan',category,7],['unit','Unit / poli',unit,8],['payor','Grup jaminan',payor,10],['type','Tipe penjamin',payerType,13],...(ui.customFields().some(f=>f.id==='patient-lab-exam')?[['lab-exam',ui.customFields().find(f=>f.id==='patient-lab-exam').label,labExam,14]]:[])];
 const activeFilters=()=>[...filterDefinitions().filter(f=>f[2]).map(([id,label,value])=>({id,label,value})),...(from?[{id:'from',label:dateBasis==='discharged'?'Keluar dari':'Masuk dari',value:fmt(from)}]:[]),...(to?[{id:'to',label:dateBasis==='discharged'?'Keluar sampai':'Masuk sampai',value:fmt(to)}]:[]),...(quality?[{id:'quality',label:'Kualitas data',value:quality==='revenue'?'Tanpa pendapatan':'Belum terpetakan'}]:[])];
 function filterControls(){const list=enriched();return '<div class="pt-filter-grid">'+filterDefinitions().map(([id,label,value,col])=>'<label>'+esc(label)+'<select id="patients-'+id+'">'+options([['','Semua'],...[...new Set(list.map(r=>r[col]))].filter(Boolean).sort()],value)+'</select></label>').join('')+'<label>Acuan tanggal<select id="patients-date-basis">'+options([['discharged','Tanggal keluar'],['admitted','Tanggal masuk']],dateBasis)+'</select></label><label>Dari<input id="patients-from" type="date" value="'+esc(from)+'"></label><label>Sampai<input id="patients-to" type="date" value="'+esc(to)+'"></label></div>';}
 function metrics(){const rows=selected(),counted=ui.analysisFilter?ui.analysisFilter(rows):rows,excluded=rows.length-counted.length,unique=new Set(rows.map(patientKey)).size,revenue=counted.reduce((sum,r)=>sum+(patientRevenue(r)??0),0);return '<div class="pt-metrics"><div><span>Kunjungan</span><strong>'+totalLabel(rows.length)+'</strong></div><div class="pt-unique"><span>Pasien unik</span><strong>'+totalLabel(unique)+'</strong>'+info('Dihitung dari No. RM yang valid. Identitas yang tidak valid dihitung terpisah per kunjungan.','Info pasien unik')+'</div><div><span>Pendapatan</span><strong class="pt-metric-full" title="'+esc(money(revenue))+'">'+esc(money(revenue))+'</strong><strong class="pt-metric-short" aria-label="'+esc(money(revenue))+'" title="'+esc(money(revenue))+'">'+esc(compactMoney(revenue))+'</strong><small>'+totalLabel(counted.length)+' kunjungan dihitung '+info('Pendapatan mengikuti filter dan cakupan analisis organisasi. '+totalLabel(excluded)+' kunjungan dikecualikan. Total Asuransi bukan nol diprioritaskan; bila kosong atau nol, gunakan Total Billing. Kedua kolom tidak dijumlahkan.','Info pendapatan')+'</small></div></div>';}
 function summary(){const rows=enriched(),counted=ui.analysisFilter?ui.analysisFilter(rows):rows;return {visits:rows.length,counted:counted.length,revenue:counted.reduce((sum,r)=>sum+(patientRevenue(r)??0),0)};}
 function view(){
  sync();if(!ui.customFields().some(f=>f.id==='patient-lab-exam'))labExam='';
  const columns=displayColumns();
  const picker='<details class="pt-disclosure pt-columns"><summary>Kolom</summary><div class="pt-popover"><header><strong>Kolom tabel</strong>'+act('Tutup','close-tools')+'</header>'+columns.map((label,index)=>'<label class="pt-column-choice"><input type="checkbox" data-patient-column="'+index+'" '+(visibleColumns.has(label)?'checked':'')+' '+(index===3?'disabled':'')+'>'+esc(label)+'</label>').join('')+'</div></details>';
  return '<div class="pt-page">'+heading('Data pasien','',(ui.pendingUpload?.()?button('Lanjutkan upload tertunda','data-upload-resume="true"')+button('Batalkan antrean','data-upload-discard="true"'):'')+button('Upload','data-patients="upload"','content',true))+
   (ui.demo?info(ui.persistentDemo?'Data demo disimpan di browser dan perangkat ini.':'Data demo berlaku pada sesi ini.','Penyimpanan demo'):'')+
   '<div id="patients-summary">'+metrics()+'</div><section class="pt-data" aria-label="Daftar kunjungan pasien"><div class="pt-toolbar"><div class="pt-search"><span aria-hidden="true">⌕</span><input id="patients-query" aria-label="Cari pasien" type="search" placeholder="Cari nama, RM, atau registrasi" value="'+esc(query)+'"></div><details class="pt-disclosure pt-filters"><summary>Filter <span id="patients-filter-count">'+(activeFilters().length||'')+'</span></summary><div class="pt-popover"><header><strong>Filter kunjungan</strong>'+act('Tutup','close-tools')+'</header>'+filterControls()+'</div></details>'+picker+'</div><div id="patients-results">'+results()+'</div></section></div>';
 }
 function selected(){return selectedCached(enriched(),query,category,unit,payor,payerType,labExam,from,to,sortColumn,sortDescending,extraColumns(),dateBasis,quality);}
 const orderedCached=memoizeBounded((list,sortColumn,sortDescending,extras)=>{
  const columnCount=companyColumns.length+2+extras.length+1;
  const sortValue=r=>sortColumn===columnCount-1?patientRevenue(r):sortColumn>=25?ui.readCustom(r,extras[sortColumn-25]):sortColumn===24?r[7]:r[sortColumn<23?companyView[sortColumn]:13];
  return list.map(row=>({row,value:prepareSortValue(sortValue(row)),search:[row[1],row[2],row[4],row[9]].join(' ').toLowerCase()})).sort((a,b)=>comparePreparedSortValues(a.value,b.value,sortDescending)||a.row[2].localeCompare(b.row[2]));
 },1);
 const selectedCached=memoizeBounded((list,query,category,unit,payor,payerType,labExam,from,to,sortColumn,sortDescending,extras,dateBasis,quality)=>{
  const text=query.toLowerCase();
  return orderedCached(list,sortColumn,sortDescending,extras).filter(({row:r,search})=>(!category||r[7]===category)&&(!unit||r[8]===unit)&&(!payor||r[10]===payor)&&(!payerType||r[13]===payerType)&&(!labExam||r[14]===labExam)&&(!from||!!r[dateBasis==='discharged'?6:5]&&r[dateBasis==='discharged'?6:5]>=from)&&(!to||!!r[dateBasis==='discharged'?6:5]&&r[dateBasis==='discharged'?6:5]<=to)&&(!quality||(quality==='revenue'?patientRevenue(r)===null:r[13]==='Belum terpetakan'))&&search.includes(text)).map(v=>v.row);
 },1);
 function cells(row,index,previewValues={}){
  const view=[...companyView.map(i=>row[i]),row[13],row[7],...extraColumns().map(f=>ui.formatCustom(previewValues[f.id]??ui.readCustom(row,f))),patientRevenue(row)];
  return '<tr>'+view.map((v,i)=>'<td'+([18,20,21].includes(i)||i===view.length-1?' class="rt-number"':'')+'>'+(i===3?'<button type="button" class="rowbtn" data-patients="detail" data-patient-key="'+esc(key(row))+'">'+esc(v||'—')+'</button>':esc(i===0?row[0]||index+1:i===5||i===6?fmt(v):
   ([18,20,21].includes(i)||i===view.length-1)?v===null||v===undefined?'—':money(v):v||'—'))+'</td>').join('')+'</tr>';
 }
 function valueFor(row,index){return index===displayColumns().length-1?patientRevenue(row):index>=25?ui.formatCustom(ui.readCustom(row,extraColumns()[index-25])):index===24?row[7]:index===23?row[13]:row[companyView[index]];}
 function grid(rows){const columns=displayColumns(),visible=i=>i===3||visibleColumns.has(columns[i]);return '<div class="pt-table-scroll" tabindex="0" role="region" aria-label="Tabel pasien, geser untuk melihat kolom lain" data-no-table-sort><table class="pt-table"><thead><tr>'+columns.map((label,i)=>'<th scope="col" '+(!visible(i)?'hidden ':'')+'aria-sort="'+(sortColumn===i?(sortDescending?'descending':'ascending'):'none')+'">'+act(esc(i===3?'Pasien':i===7?'Layanan':label)+'<span class="pt-sort-icon" aria-hidden="true">'+(sortColumn===i?(sortDescending?'↓':'↑'):'↕')+'</span>','sort','data-column="'+i+'" aria-label="Urutkan berdasarkan '+esc(label)+'"')+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+columns.map((label,i)=>{const v=valueFor(r,i),amount=[18,20,21,columns.length-1].includes(i);return '<td '+(!visible(i)?'hidden ':'')+'class="'+(i===3?'pt-identity':amount?'pt-amount':'')+'">'+(i===3?act('<strong>'+esc(r[4]||'—')+'</strong><small>RM '+esc(r[1]||'—')+' · Reg '+esc(r[2]||'—')+'</small>','detail','data-patient-key="'+esc(key(r))+'"','pt-patient-name'):esc(i===5||i===6?fmt(v):amount?v===null||v===undefined?'—':money(v):v||'—'))+'</td>';}).join('')+'</tr>').join('')+'</tbody></table></div>';}
 function mobileRows(rows){return '<div class="pt-list" aria-label="Kunjungan pasien">'+rows.map(r=>act('<span class="pt-list-person"><strong>'+esc(r[4]||'—')+'</strong><small>RM '+esc(r[1]||'—')+' · Reg '+esc(r[2]||'—')+'</small><span>'+esc(r[8]||'—')+' · '+esc(r[9]||'—')+'</span></span><span class="pt-list-value"><time>'+esc(fmt(r[6]))+'</time><strong>'+esc(patientRevenue(r)===null?'—':money(patientRevenue(r)))+'</strong></span>'+chevron,'detail','data-patient-key="'+esc(key(r))+'"','pt-visit')).join('')+'</div>';}
 function results(){
  const rows=selected(),pages=Math.max(1,Math.ceil(rows.length/size));page=Math.max(1,Math.min(page,pages));
  const counted=ui.analysisFilter?ui.analysisFilter(rows):rows,missing=rows.filter(r=>r[13]==='Belum terpetakan').length,noRevenue=rows.filter(r=>patientRevenue(r)===null).length;
  const current=rows.slice((page-1)*size,page*size),filters=activeFilters(),columns=displayColumns();
  const scopeInfo='<details class="pt-scope"><summary>Cakupan analisis '+chevron+'</summary><p>'+totalLabel(counted.length)+' dari '+totalLabel(rows.length)+' kunjungan masuk perhitungan pendapatan. Daftar tetap menampilkan seluruh kunjungan sesuai filter.</p></details>';
  return '<div class="pt-filter-chips">'+filters.map(f=>act(esc(f.value)+' <span aria-hidden="true">×</span>','remove-filter','data-filter="'+f.id+'" aria-label="Hapus filter '+esc(f.label)+'"','pt-chip')).join('')+(filters.length||query?act('Reset','reset'):'')+scopeInfo+'</div>'+
   '<div class="pt-view-tools"><label>Urutkan<select id="patients-order" aria-label="Urutkan kunjungan">'+options([["6:desc","Keluar terbaru"],["6:asc","Keluar terlama"],["3:asc","Nama A–Z"],["3:desc","Nama Z–A"],[String(columns.length-1)+":desc","Pendapatan terbesar"],[String(columns.length-1)+":asc","Pendapatan terkecil"]],sortColumn+':'+(sortDescending?'desc':'asc'))+'</select></label><div class="pt-view-switch" role="group" aria-label="Tampilan pasien">'+act('Daftar','view','data-view="list" aria-pressed="'+(viewMode==='list'||viewMode==='auto'&&!!globalThis.matchMedia?.('(max-width:760px)').matches)+'"')+act('Tabel','view','data-view="table" aria-pressed="'+(viewMode==='table'||viewMode==='auto'&&!globalThis.matchMedia?.('(max-width:760px)').matches)+'"')+'</div></div>'+
   (from&&to&&from>to?'<p role="alert">Tanggal sampai harus sama dengan atau setelah tanggal dari.</p>':'')+
   (noRevenue?'<div class="pt-warning"><span>'+totalLabel(noRevenue)+' kunjungan tanpa pendapatan</span>'+act(quality==='revenue'?'Tampilkan semua':'Periksa','quality','data-quality="revenue"')+'</div>':'')+
   (missing?'<details class="pt-quality"><summary>'+totalLabel(missing)+' kunjungan belum terpetakan</summary><p>Lengkapi nama penjamin di Ref Direktori.</p>'+act('Lihat kunjungan','quality','data-quality="unmapped"')+'</details>':'')+
   '<div class="pt-results" data-view-mode="'+viewMode+'">'+(rows.length?grid(current)+mobileRows(current):'<div class="pt-empty"><strong>Tidak ada kunjungan yang sesuai</strong><p>Ubah filter atau unggah laporan pasien.</p>'+act('Reset filter','reset')+'</div>')+'</div>'+
   '<div class="pt-pagination"><span>'+totalLabel(rows.length?(page-1)*size+1:0)+'–'+totalLabel(Math.min(page*size,rows.length))+' dari '+totalLabel(rows.length)+' kunjungan</span><div>'+act('‹','previous','aria-label="Halaman sebelumnya" '+(page===1?'disabled':''))+'<span>'+page+' / '+pages+'</span>'+act('›','next','aria-label="Halaman berikutnya" '+(page===pages?'disabled':''))+'</div><label class="pt-page-size"><select id="patients-size" aria-label="Kunjungan per halaman">'+options([['25','25 / halaman'],['50','50 / halaman'],['100','100 / halaman']],String(size))+'</select></label></div>'+importHistory();
 }
 function refresh(){const summary=document.getElementById('patients-summary');if(summary)summary.innerHTML=metrics();const count=document.getElementById('patients-filter-count');if(count)count.textContent=activeFilters().length?String(activeFilters().length):'';document.getElementById('patients-results').innerHTML=results();}
 function syncInputs(){for(const [id,,value] of filterDefinitions()){const el=document.getElementById('patients-'+id);if(el)el.value=value;}for(const [id,value] of [['query',query],['from',from],['to',to],['date-basis',dateBasis]]){const el=document.getElementById('patients-'+id);if(el)el.value=value;}}
 function closeTools(){document.querySelectorAll?.('.pt-disclosure[open]').forEach(d=>d.open=false);}
 function importHistory(){if(ui.importHistoryReady&&!ui.importHistoryReady())return button('Muat riwayat upload','data-patients="history"');const imports=records('patient-imports');return '<details id="patient-import-history"><summary>Riwayat upload ('+imports.length+')</summary>'+table(['File / waktu','Sheet / profil','Baris valid','Dilewati','Pengunggah','Aksi'],imports.slice().reverse().map((r,i)=>'<tr><td>'+esc(r.fileName)+'<div class="sub">'+esc(r.uploadedAt)+'</div></td><td>'+esc(r.sheet||'–')+' / '+esc(r.profileName||'–')+'</td><td>'+Number(r.count??r.added??0)+'</td><td>'+Number(r.skipped||0)+'</td><td>'+esc(r.actor||'Manager')+'</td><td>'+(i===0&&r.undo?button('Batalkan impor terakhir','data-patients="undo" data-import-id="'+esc(r.id)+'"'):'–')+'</td></tr>').join('')||'<tr><td colspan="6">Belum ada upload.</td></tr>')+'</details>'}
 function dialog(){
  if(ui.pendingUpload?.()){show('Upload tertunda','<p>Upload sebelumnya sudah masuk antrean dan belum aktif. Lanjutkan antrean tersebut terlebih dahulu.</p><div class="actions">'+button('Lanjutkan upload tertunda','data-upload-resume="true"','',true)+button('Batalkan antrean','data-upload-discard="true"')+'</div>');return;}
  previewRequest++;pending=null;sections=[];
  show('Upload data pasien',form('patient-upload',
   '<p class="sub">Excel/CSV tanpa batas ukuran dari aplikasi. Pilih sheet Raw, cocokkan komponen, lalu gunakan Ref untuk penjamin dan kategori sumber.</p>'+
   '<label>File Excel<input id="patient-file" type="file" accept=".xls,.xlsx,.csv" required></label>'+
   '<label>Mode upload<select id="patient-mode"><option value="merge">Tambah dan perbarui registrasi yang sama</option><option value="replace">Ganti seluruh data pasien dengan file ini</option></select></label>'+
   '<p id="patient-upload-progress" role="status" aria-live="polite"></p><div id="patient-mapping"></div><div id="patient-preview" aria-live="polite">Pilih file untuk melihat pemetaan.</div>','Simpan hasil upload'));
  ui.wide();document.querySelector('[data-form="patient-upload"] button.primary').disabled=true;
 }
 function columnChoices(section){return [['-1','Tidak dipetakan'],...(section.rows[section.header]||[]).map((v,i)=>[String(i),'Kolom '+(i+1)+' · '+String(v||'(tanpa judul)').slice(0,90)])]}
 function mappingControls(){
  const s=sections[selectedSheet],signature=JSON.stringify(s.rows[s.header].map(norm)),saved=records('patient-import-profiles').filter(p=>p.signature===signature);
  const mapSelect=(field,col)=>'<select data-patient-map="'+esc(field)+'" aria-label="Pemetaan '+esc(col)+'">'+options(columnChoices(s),String(mapping[field]??-1))+'</select>';
  document.getElementById('patient-mapping').innerHTML='<div class="ops-grid"><label>Sheet data pasien<select id="patient-sheet">'+options(sections.map((s,i)=>[String(i),s.name]),String(selectedSheet))+'</select></label>'+
   '<label>Baris judul kolom<input id="patient-header" type="number" min="1" max="'+Math.min(s.rows.length,100)+'" value="'+(s.header+1)+'"></label>'+
   '<label>Profil pemetaan tersimpan<select id="patient-profile">'+options([['','Pemetaan otomatis'],...saved.map(p=>[p.id,p.name])],'')+'</select></label>'+
   '<label>Nama profil (simpan untuk upload berikutnya)<input id="patient-profile-name" type="text" maxlength="120" value="'+esc(profileName)+'"></label></div>'+
   '<details '+(['name','registration','admitted','unit'].some(k=>mapping[k]<0)?'open':'')+'><summary>Pemetaan kolom · periksa sebelum menyimpan</summary><p class="sub">Wajib: Nama Pasien, No. Registrasi, Tanggal Masuk, Unit. Pendapatan mengutamakan Total Asuransi; jika kosong atau 0 memakai Total Billing. Petakan kedua kolom sesuai sumber. Kolom lain opsional.</p><div class="ops-grid">'+mappingFields.map(([k,l])=>'<label>'+esc(l)+mapSelect(k,l)+'</label>').join('')+'</div>'+
   '<h3>Kolom custom (opsional)</h3><div class="ops-grid">'+ui.customFields().filter(f=>f.scope!=='program').map(f=>'<label>'+esc(f.label)+mapSelect('custom:'+f.id,f.label)+'</label>').join('')+'</div><p class="sub">Kolom custom yang dipetakan hanya memperbarui nilai terisi. Isian manual lainnya tetap disimpan.</p></details>'+
   '<label>Sheet acuan Ref<select id="patient-ref-sheet">'+options([['-1','Tanpa impor Ref (pakai referensi tersimpan)'],...sections.map((s,i)=>[String(i),s.name])],String(refSheet))+'</select></label>'+
   (refSheet>=0?'<details><summary>Pemetaan Ref · penjamin dan sumber layanan</summary><div class="ops-grid">'+[['payer','Nama penjamin'],['type','Tipe penjamin'],['unit','Unit / layanan'],['category','Kategori sumber']].map(([k,l])=>'<label>'+l+'<select data-patient-ref="'+k+'">'+options(columnChoices(sections[refSheet]),String(refMapping[k]??-1))+'</select></label>').join('')+'</div><p class="sub">Pemetaan unit membaca seluruh sheet, termasuk pasangan unit/kategori di baris pertama.</p></details>':'');
 }
 function chooseSheet(index){selectedSheet=index;const s=sections[index];s.header=guessHeader(s.rows);mapping=guessMapping(s.rows[s.header]);const signature=JSON.stringify(s.rows[s.header].map(norm)),profile=records('patient-import-profiles').find(p=>p.signature===signature);if(profile){mapping={...mapping,...profile.mapping};profileName=profile.name}else profileName='Format '+s.name;mappingControls();preview()}
 function referencePreview(){return refSheet>=0?parsePatientReferences(sections[refSheet],refMapping):{payers:[],sources:[],errors:[],warnings:[]}}
 let previewController;
 function importCounts(rows){
  const old=new Map(all().map(row=>[key(row),row]));
  const equivalent=row=>JSON.stringify(row.slice(1,28));
  const result={added:0,updated:0,unchanged:0};
  for(const row of rows){
   const prior=old.get(key(row));
   if(!prior)result.added++;
   else if(equivalent(prior)===equivalent(row))result.unchanged++;
   else result.updated++;
  }
  return result;
 }
 async function preview(){
  previewController?.abort();
  const controller=previewController=new AbortController();
  const ticket=++previewRequest,scope=data(),area=document.getElementById('patient-preview');pending=null;updateSave();
  const active=()=>{try{const dialog=area?.closest?.('dialog');return ticket===previewRequest&&area?.isConnected&&(!dialog||dialog.open)&&scope===data();}catch{return false;}};
  try{
  const refs=referencePreview(),existingSources=records('patient-source-directory'),sources=[...new Map([...existingSources,...refs.sources].map(r=>[matchKey(r.unit),r])).values()];
  const s=sections[selectedSheet],opts={sources,payers:[...ui.references(),...refs.payers],fields:ui.customFields()},map={...mapping};
  const parsed=s.rows.length>5000?await parseMappedPatientsAsync(s,map,opts,(done,total)=>{if(!active())return false;area.textContent='Memvalidasi '+done.toLocaleString('id-ID')+' / '+total.toLocaleString('id-ID')+' baris…';return true;}):parseMappedPatients(s,map,opts);
  if(!parsed||!active())return;
  const combinedErrors=[...refs.errors,...parsed.errors];pending={...parsed,errors:combinedErrors,conflicts:parsed.conflicts+refs.errors.length,scope:data(),refs};
  let counts;
  if(ui.previewImport){
   area.textContent='Memeriksa kunjungan yang sudah ada…';
   const summary=await ui.previewImport(parsed.rows,controller.signal);
   if(!active())return;
   counts=summary.added+' baru · '+summary.existing+' sudah ada';
  }else{
   const result=importCounts(parsed.rows);
   counts=result.added+' baru · '+result.updated+' diperbarui · '+result.unchanged+' sama';
  }
  const custom=Object.entries(mapping).some(([k,v])=>k.startsWith('custom:')&&Number(v)>=0);
  document.getElementById('patient-preview').innerHTML='<p>'+parsed.rows.length+' kunjungan valid · '+counts+'.</p>'+
   '<p class="sub">'+parsed.duplicates+' duplikasi · '+parsed.summaries+' baris total dilewati. '+refs.payers.length+' acuan penjamin dan '+refs.sources.length+' acuan sumber akan digabungkan.</p>'+
   (Number(mapping.revenue)<0?'<p role="status">Total Asuransi belum dipetakan. Pendapatan memakai Total Billing jika tersedia. Nilai kolom sumber tetap dipertahankan.</p>':'')+
   ([...(s.warnings||[]),...refs.warnings].length?'<p role="status">'+[...(s.warnings||[]),...refs.warnings].map(esc).join(' ')+'</p>':'')+
   (combinedErrors.length?'<p role="alert">'+combinedErrors.length+' masalah perlu diperiksa.</p><ul>'+combinedErrors.slice(0,8).map(e=>'<li>'+esc(e)+'</li>').join('')+'</ul>'+(!pending.conflicts&&parsed.rows.length?'<label><input type="checkbox" id="patient-skip-invalid"> Simpan '+parsed.rows.length+' baris valid saja dan lewati '+combinedErrors.length+' baris bermasalah.</label>':''):'')+
   (custom?'<label><input type="checkbox" id="patient-custom-confirm"> Saya setuju memperbarui nilai custom dari kolom yang dipetakan (nilai kosong dilewati).</label>':'')+
   table(displayColumns(),ui.previewEnrich(parsed.rows.slice(0,5)).map((r,i)=>cells(r,i,parsed.custom.find(c=>key(c.row)===key(r))?.values||{})).join(''))+'<p class="sub">Pratinjau hingga 5 baris. Ref terpilih diterapkan saat menyimpan. Isian tambahan dan log kontrol tetap melekat pada identitas yang sama.</p>';
  pending.needsCustomConfirm=custom;updateSave();
  }catch(error){if(active()){pending=null;area.textContent=error.message;updateSave();}}
 }
 function updateSave(){document.querySelector('[data-form="patient-upload"] button.primary').disabled=!pending?.rows.length||!!pending.conflicts||!!pending.errors.length&&!pending.skipInvalid||pending.needsCustomConfirm&&!pending.customConfirmed}
 let request=0;
 async function change(target){
  if(target.id==='patient-skip-invalid'){if(pending)pending.skipInvalid=target.checked;updateSave();return true}
  if(target.id==='patient-custom-confirm'){if(pending)pending.customConfirmed=target.checked;updateSave();return true}
  if(target.id==='patient-profile-name'){profileName=target.value;return true}
  if(target.dataset.patientMap){mapping[target.dataset.patientMap]=Number(target.value);preview();return true}
  if(target.dataset.patientRef){refMapping[target.dataset.patientRef]=Number(target.value);preview();return true}
  if(target.id==='patient-sheet'){chooseSheet(Number(target.value));return true}
  if(target.id==='patient-header'){const n=Number(target.value);if(Number.isInteger(n)&&n>=1&&n<=Math.min(sections[selectedSheet].rows.length,100)){sections[selectedSheet].header=n-1;mapping=guessMapping(sections[selectedSheet].rows[n-1]);mappingControls();preview()}return true}
  if(target.id==='patient-profile'){const p=records('patient-import-profiles').find(p=>p.id===target.value);mapping=p?{...p.mapping}:guessMapping(sections[selectedSheet].rows[sections[selectedSheet].header]);if(p)profileName=p.name;mappingControls();preview();return true}
  if(target.id==='patient-ref-sheet'){refSheet=Number(target.value);if(refSheet>=0)refMapping=referenceGuess(sections[refSheet]);mappingControls();preview();return true}
  if(target.id==='patient-file'){
   previewController?.abort();previewRequest++;const current=++request,f=target.form,file=target.files?.[0],workspace=data();pending=null;document.querySelector('[data-form="patient-upload"] button.primary').disabled=true;document.getElementById('patient-mapping').innerHTML='';const area=document.getElementById('patient-preview');area.textContent='Membaca file…';
   try{const sheets=patientSheets(await readPatientDocument(file,p=>{if(current===request&&f.isConnected)area.textContent=p.message;}));if(current!==request||!f.isConnected||workspace!==data())return true;if(!sheets.length)throw Error('Tidak ada sheet data.');fileName=file.name;sections=sheets;refSheet=sections.findIndex(s=>norm(s.name)==='ref');if(refSheet>=0)refMapping=referenceGuess(sections[refSheet]);const raw=sections.findIndex(s=>norm(s.name)==='raw');chooseSheet(raw>=0?raw:sections.reduce((best,s,i)=>Object.values(guessMapping(s.rows[s.header]||[])).filter(v=>v>=0).length>Object.values(guessMapping(sections[best].rows[sections[best].header]||[])).filter(v=>v>=0).length?i:best,0));}
   catch(e){if(current===request&&f.isConnected)area.textContent=e.message}return true;
  }
  if(target.dataset?.patientColumn!==undefined){const label=displayColumns()[Number(target.dataset.patientColumn)];if(label&&label!=='Nama Pasien'){target.checked?visibleColumns.add(label):visibleColumns.delete(label);refresh();}return true;}
  if(target.id==='patients-order'){const [col,direction]=target.value.split(':');sortColumn=Number(col);sortDescending=direction==='desc';page=1;refresh();return true;}
  if(target.id==='patients-size'){if([25,50,100].includes(Number(target.value)))size=Number(target.value);page=1;refresh();return true;}
  if(target.id==='patients-date-basis'){dateBasis=target.value==='admitted'?'admitted':'discharged';page=1;refresh();return true;}
  const filters={'patients-query':v=>query=v,'patients-category':v=>category=v,'patients-unit':v=>unit=v,
   'patients-payor':v=>payor=v,'patients-type':v=>payerType=v,'patients-lab-exam':v=>labExam=v,'patients-from':v=>from=v,'patients-to':v=>to=v};
  if(filters[target.id]){filters[target.id](target.value);page=1;refresh();return true}
  return false;
 }
 const undoModules=['patient-buckets','ref-directory','patient-source-directory','patient-extra-buckets','patient-import-profiles'];
 const fingerprint=()=>{let h=2166136261;for(const c of JSON.stringify(undoModules.map(k=>records(k))))h=Math.imul(h^c.charCodeAt(0),16777619);return String(h>>>0)};
 function verifyImport(){
  if(!pending||pending.scope!==data()||pending.conflicts||pending.errors.length&&!pending.skipInvalid||!pending.rows.length||pending.needsCustomConfirm&&!pending.customConfirmed)throw Error('Periksa pemetaan dan pratinjau upload terlebih dahulu.');
 }
 function applyImportReferences(){
  if(pending.refs.payers.length)ui.putReferences(pending.refs.payers);
  const sourceList=records('patient-source-directory'),sourceMap=new Map(sourceList.map(r=>[matchKey(r.unit),r]));for(const r of pending.refs.sources)sourceMap.set(matchKey(r.unit),{...r,id:sourceMap.get(matchKey(r.unit))?.id||'source-'+ui.unique()});data().records['patient-source-directory']=[...sourceMap.values()];
  const signature=JSON.stringify(sections[selectedSheet].rows[sections[selectedSheet].header].map(norm));profileName=clean(document.getElementById('patient-profile-name')?.value||profileName).slice(0,120);
  if(profileName){const old=records('patient-import-profiles').find(p=>p.signature===signature),profile={id:old?.id||'profile-'+ui.unique(),name:profileName,signature,mapping:{...mapping}};data().records['patient-import-profiles']=old?records('patient-import-profiles').map(p=>p.id===old.id?profile:p):[...records('patient-import-profiles'),profile]}

 }
 function importHistoryRecord(){
  return {id:ui.unique(),fileName,sheet:sections[selectedSheet].name,profileName,mapping:{...mapping},
   refSheet:sections[refSheet]?.name||'',count:pending.rows.length,skipped:pending.errors.length,
   actor:ui.actor?.()||'Manager',uploadedAt:new Date().toISOString()};
 }
 function prepareServerImport(){
  verifyImport();
  const mode=document.getElementById('patient-mode').value;
  if(!['merge','replace'].includes(mode))throw Error('Mode impor tidak valid.');
  applyImportReferences();
  return {rows:pending.rows,custom:pending.custom,header:{...importHistoryRecord(),mode}};
 }
 function mutate(f){
  if(f?.dataset.form==='patient-undo'){
   const history=records('patient-imports').at(-1);if(!history?.undo||history.id!==f.dataset.id||history.undone)throw Error('Impor ini tidak dapat dibatalkan.');if(fingerprint()!==history.undo.after)throw Error('Data atau referensi telah berubah setelah impor. Pembatalan ditunda agar perubahan baru tidak hilang.');if(history.undo.version===2){const restored=restoreImportUndo(history.undo,data().records);for(const [k,rows] of Object.entries(restored))data().records[k]=rows;}else{for(const k of undoModules)data().records[k]=history.undo.before[k];}data().records['patient-imports']=records('patient-imports').map(r=>r.id===history.id?{...r,undone:true,undo:null}:r);return {page:'patients',message:'Impor terakhir dibatalkan. Data sebelum impor dipulihkan.'};
  }
  verifyImport();
  const {added,updated,unchanged}=importCounts(pending.rows);
  const before=Object.fromEntries(undoModules.map(k=>[k,structuredClone(records(k))]));
  const replace=document.getElementById('patient-mode').value==='replace';
  data().records['patient-buckets']=mergePatientBuckets(records('patient-buckets'),pending.rows,{replace});
  applyImportReferences();
  ui.writeCustomBatch(pending.custom);
  const history={...importHistoryRecord(),added,updated,unchanged,undo:{...compactImportUndo(before,data().records),after:fingerprint()}};
  data().records['patient-imports']=[...records('patient-imports').map(({undo,...r})=>r),history];return {page:'patients',uploadCount:pending.rows.length,message:pending.rows.length+' kunjungan tersimpan. '+pending.errors.length+' baris dilewati.'};
 }
 return {view,summary,change,mutate,all,importHistory,prepareServerImport,sort(column,descending){sortColumn=column;sortDescending=descending;page=1;refresh()},click(d){
  if(d.patients==='sort'){const column=Number(d.column);sortDescending=sortColumn===column?!sortDescending:false;sortColumn=column;page=1;refresh();document.querySelector?.('[data-patients=sort][data-column="'+column+'"]')?.focus({preventScroll:true});}
  if(d.patients==='view'){viewMode=d.view==='list'?'list':'table';refresh();}
  if(d.patients==='close-tools')closeTools();
  if(d.patients==='quality'){quality=quality===d.quality?'':d.quality;page=1;refresh();}
  if(d.patients==='reset'){query=category=unit=payor=payerType=labExam=from=to=quality='';page=1;syncInputs();refresh();}
  if(d.patients==='remove-filter'){const clear={category:()=>category='',unit:()=>unit='',payor:()=>payor='',type:()=>payerType='', 'lab-exam':()=>labExam='',from:()=>from='',to:()=>to='',quality:()=>quality=''};clear[d.filter]?.();page=1;syncInputs();refresh();}
  if(d.patients==='upload')dialog();
  if(d.patients==='detail'){const row=enriched().find(r=>key(r)===d.patientKey);if(row)ui.detail(row)}
  if(d.patients==='undo'){const r=records('patient-imports').find(r=>r.id===d.importId);if(r?.undo)show('Batalkan impor terakhir',form('patient-undo','<p>Memulihkan data pasien, pemetaan, dan referensi sebelum upload '+esc(r.fileName)+'. Perubahan setelah impor harus belum terjadi.</p>','Pulihkan data sebelum impor','data-id="'+esc(r.id)+'"'));}
  if(d.patients==='previous'||d.patients==='next'){page+=d.patients==='next'?1:-1;refresh()}
 }};
}
