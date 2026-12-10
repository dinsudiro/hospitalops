import {disclosure,actionMenu} from './runtut-design.js?v=20261211-design1';
import {createAnalysisRunner} from './runtut-analysis-runner.js?v=20261209-smooth1';
import {memoizeBounded} from './runtut-performance.js?v=20261209-smooth1';
import {dimensions,metrics,operators,metricOf,isDeparture,dateBasis,textValue,valueOf,groupValue,normalizeConfig,analyze,measure,previousPeriod,aggregatePatients,filteredRows} from './hospitalops-analytics.js?v=20261209-smooth1';
import {patientRevenueDetail} from './hospitalops-patient-metrics.js?v=20261202-revenuezero1';
export {aggregatePatients};
const types=[['bar','Diagram batang'],['line','Diagram garis'],['pie','Diagram lingkaran'],['table','Tabel ringkasan'],['pivot','Pivot table'],['kpi','Kartu angka']];
const currencies=new Set(['revenue','average','sourceBilling','claims']);
const labelOf=(list,key)=>list.find(([id])=>id===key)?.[1]||key;
const number=v=>Number(v).toLocaleString('id-ID',{maximumFractionDigits:2});
const dateLabel=(key,field)=>{
 if(key==='Belum diisi')return key;
 const month=['month','dischargeMonth'].includes(field),day=['day','dischargeDay'].includes(field);if(!month&&!day)return key;
 const d=new Date(key+(month?'-01':'')+'T00:00:00Z');return isNaN(d)?key:new Intl.DateTimeFormat('id-ID',month?{month:'short',year:'numeric',timeZone:'UTC'}:{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(d);
};
export function createVisuals(ui){
 const {rows:baseRows,records,data,heading,panel,button,table,label,input,select,esc,show,form,money,unique}=ui;
 const segmentFields=new Set(['rfmSegment','rfmAutomatic','uccPartner','uccStatus']);
 const needsSegments=c=>[c.group,c.group2,c.group3,c.pivot,...(c.conditions||[]).map(f=>f.field)].some(k=>segmentFields.has(k));
 const rows=()=>{const source=baseRows();return ui.enrichSegments&&[...(records('visualizations')||[]).filter(c=>!c.archived),...(draft?[draft]:[]),current()].some(needsSegments)?ui.enrichSegments(source):source;};
 const customFields=()=>ui.customFields?.()||[];
 const groupChoices=()=>[...dimensions,...customFields().map(f=>['custom:'+f.id,'Field: '+f.label])];
 const metricChoices=()=>[...metrics,...customFields().filter(f=>f.type==='number').map(f=>['custom:'+f.id,'Jumlah nilai: '+f.label])];
 const filterChoices=()=>[...groupChoices(),['name','Nama pasien'],['rm','No. RM'],['registration','No. Registrasi'],['revenue','Pendapatan'],['sourceBilling','Total Billing (sumber)']];
 const asyncRunner=createAnalysisRunner(()=>{if(ui.isActive&&!ui.isActive())return;if(draft){const preview=document.getElementById('visual-preview');if(preview)preview.innerHTML=renderVisual(draft,rows(),dashboards().find(d=>d.id===draft.dashboardId)||current());else{draft=null;ui.render?.();}}else ui.render?.();});
 const analyzeCached=memoizeBounded((source,c,d)=>analyze(source,JSON.parse(c),JSON.parse(d)),16);
 const calculate=(source,c,d={})=>{const {name,id,order,width,...math}=c;const {name:dn,id:di,...filters}=d;const result=asyncRunner.request(source,math,filters);return result===undefined?analyzeCached(source,JSON.stringify(math),JSON.stringify(filters)):result;};
 const saved=()=>records('visualizations');
 const dashboards=()=>[{id:'main',name:'Dashboard utama',...(records('visualDashboards').find(d=>d.id==='main')||{})},...records('visualDashboards').filter(d=>d.id!=='main')];
 let editing=false,active='main',draft=null,drill=null,drillPage=0;let refs=new Map(),refIndex=0;
 const current=()=>dashboards().find(d=>d.id===active)||dashboards()[0];
 const format=(v,m)=>v===null||v===undefined?'—':currencies.has(metricOf(m))?money(Math.round(v*100)/100):number(v);
 const act=(name,action,id='',primary=false)=>button(name,'data-visual="'+action+'" data-visual-id="'+esc(id)+'"',primary?'plus':'',primary);
 function begin(reset=false){if(reset){refs=new Map();refIndex=0}}
 function detailButton(content,c,d,parts=null,column=null){const id=String(++refIndex);refs.set(id,{config:c,dashboard:d,parts,column,fromEditor:!!draft});return '<button type="button" class="bi-value" data-visual="drill" data-visual-id="'+id+'" title="Lihat kunjungan pembentuk nilai">'+esc(content)+'</button>'}
 const newConfig=()=>({name:'Analisis pasien',type:'table',group:'month',group2:'',group3:'',pivot:'insurance',metric:'visits',metric2:'revenue',metric3:'',sort:'category',limit:12,columnLimit:12,order:saved().filter(r=>!r.archived&&(r.dashboardId||'main')===current().id).length+1,width:'full',dateBasis:'auto',dashboardId:current().id,conditions:[],logic:'and',from:'',to:''});
 function checkFields(c){
  const ids=[c.group,c.group2,c.group3,c.type==='pivot'?c.pivot:'',c.metric,c.metric2,c.metric3,...(c.conditions||[]).map(f=>f.field)].filter(Boolean).filter(k=>k.startsWith('custom:')).map(k=>k.slice(7));
  if(c.customField)ids.push(c.customField);if(c.labExam||c.group==='labExam')ids.push('patient-lab-exam');
  return ids.every(id=>customFields().some(f=>f.id===id));
 }
 function renderVisual(raw,source=rows(),dashboard=current()){
  const c=normalizeConfig(raw);
  if(!checkFields(c))return '<p role="status">Field pada visualisasi ini telah dihapus atau dinonaktifkan. Pulihkan melalui Pengaturan Field & Formulir atau pilih field lain melalui Atur.</p>';
  source=ui.scopeRows?ui.scopeRows(source,dashboard.includeExcluded===true):source;
  const a=calculate(source,c,dashboard);if(!a)return '<p role="status">Menghitung analisis…</p>';const total=measure(a.total,c.metric);
  const titles=a.dims.map(d=>labelOf(groupChoices(),d));
  const note='<p class="bi-note ds-visual-stats">'+number(a.visits)+' kunjungan · '+number(a.total.patients.size)+' pasien unik'+(a.missingRM?' · '+number(a.missingRM)+' No. RM perlu diperiksa':'')+(a.missingDate?' · '+number(a.missingDate)+' kunjungan tanpa Tanggal '+(dateBasis(c)==='discharge'?'Keluar':'Masuk')+' (Belum diisi)':'')+'</p>';
  const revenueNote='<details class="ds-visual-info"><summary>Kualitas & perhitungan</summary><p class="bi-note">'+(dashboard.includeExcluded===true?'Semua data: pengecualian organisasi disertakan.':'Mengikuti cakupan analisis organisasi.')+'</p><p class="bi-note">Pendapatan: Total Asuransi; jika kosong atau 0 memakai Total Billing. Keduanya kosong/0 dilewati. Pasien unik dan rata-rata pada total dihitung ulang dari seluruh data terfilter.</p></details>';
  if(!a.visits)return '<div class="empty">Belum ada data pada filter ini.</div>';
  const overall='<div class="bi-total"><span>'+esc(labelOf(metricChoices(),c.metric))+'</span><strong>'+detailButton(format(total,c.metric),c,dashboard)+'</strong>'+comparison(c,dashboard,source,total)+'</div>';
  if(c.type==='kpi')return note+overall+revenueNote;
  const truncated=(a.groups>a.rows.length||c.type==='pivot'&&a.columnCount>a.columns.length)?'<p class="bi-note">Menampilkan '+a.rows.length+' dari '+a.groups+' kelompok'+(c.type==='pivot'?' dan '+a.columns.length+' dari '+a.columnCount+' kolom':'')+'. Total mencakup seluruh data terfilter, termasuk kelompok/kolom yang tidak ditampilkan.</p>':'';
  if(!a.rows.length)return note+overall+'<p class="empty">Nilai untuk metrik ini belum tersedia.</p>'+revenueNote;
  if(c.type==='table'){
   const share=['visits','revenue','sourceBilling','claims'].includes(c.metric)&&total>0&&a.rows.every(g=>measure(g.bucket,c.metric)>=0);
   return note+overall+table([...titles,...a.metrics.map(m=>labelOf(metricChoices(),m)),...(share?['% dari total']:[])],a.rows.map(g=>'<tr>'+g.parts.map((p,i)=>'<td>'+esc(dateLabel(p,a.dims[i]))+'</td>').join('')+a.metrics.map(m=>'<td data-sort-value="'+(measure(g.bucket,m)??'')+'">'+detailButton(format(measure(g.bucket,m),m),c,dashboard,g.parts)+'</td>').join('')+(share?'<td>'+number(measure(g.bucket,c.metric)/total*100)+'%</td>':'')+'</tr>').join('')).replace('</table>','<tfoot><tr><th colspan="'+a.dims.length+'" scope="row">Total seluruh data</th>'+a.metrics.map(m=>'<td>'+detailButton(format(measure(a.total,m),m),c,dashboard)+'</td>').join('')+(share?'<td>100%</td>':'')+'</tr></tfoot></table>')+truncated+revenueNote;
  }
  if(c.type==='pivot'){
   const head=[...titles,...a.columns.map(col=>dateLabel(col,c.pivot)),'Total baris'];
   const body=a.rows.map(g=>'<tr>'+g.parts.map((p,i)=>'<td>'+esc(dateLabel(p,a.dims[i]))+'</td>').join('')+a.columns.map(col=>{const v=measure(g.cells.get(col),c.metric);return '<td data-sort-value="'+(v??'')+'">'+(g.cells.has(col)?detailButton(format(v,c.metric),c,dashboard,g.parts,col):'—')+'</td>'}).join('')+'<td><strong>'+detailButton(format(measure(g.bucket,c.metric),c.metric),c,dashboard,g.parts)+'</strong></td></tr>').join('');
   const foot='<tfoot><tr><th scope="row" colspan="'+a.dims.length+'">Total seluruh data</th>'+a.columns.map(col=>'<td>'+detailButton(format(measure(a.columnTotals.get(col),c.metric),c.metric),c,dashboard,null,col)+'</td>').join('')+'<td>'+detailButton(format(total,c.metric),c,dashboard)+'</td></tr></tfoot>';
   return note+overall+'<p class="bi-note">Kolom: '+esc(labelOf(groupChoices(),c.pivot))+' · Nilai: '+esc(labelOf(metricChoices(),c.metric))+'</p>'+table(head,body).replace('</table>',foot+'</table>')+truncated+revenueNote;
  }
  const pairs=a.rows.map(g=>({parts:g.parts,label:g.parts.map((p,i)=>dateLabel(p,a.dims[i])).join(' / '),value:measure(g.bucket,c.metric)}));
  return note+overall+chart(pairs,c,dashboard)+truncated+revenueNote;
 }
 function comparison(c,d,source,value){
  if(c.compare!=='true'&&c.compare!==true)return '';
  const period={...c};if(d.from||d.to){if(dateBasis(c)!==dateBasis(d))return '<small>Perbandingan memerlukan tanggal acuan visualisasi dan dashboard yang sama.</small>';period.from=[c.from,d.from].filter(Boolean).sort().at(-1)||'';period.to=[c.to,d.to].filter(Boolean).sort()[0]||'';}
  const previous=previousPeriod(period);if(!previous)return '<small>Isi tanggal dari dan sampai pada visualisasi untuk membandingkan periode.</small>';
  const before=calculate(source,previous,{...d,from:'',to:''});if(!before)return '<small role="status">Menghitung periode pembanding…</small>';
  const old=measure(before.total,c.metric),delta=value!==null&&old!==null?value-old:null;
  return '<small>Periode sebelumnya ('+esc(previous.from)+' – '+esc(previous.to)+'): '+esc(format(old,c.metric))+' · Selisih '+esc(format(delta,c.metric))+(old&&delta!==null?' ('+number(delta/Math.abs(old)*100)+'%)':' · Persentase tidak tersedia')+'</small><small>Periode sebelumnya berdurasi sama dengan rentang aktif. Filter non-tanggal dashboard tetap berlaku.</small>';
 }
 function chart(pairs,c,d){
  const link=p=>detailButton(p.label+' · '+format(p.value,c.metric),c,d,p.parts);
  if(c.type==='pie'){
   if(pairs.some(p=>p.value<0))return '<p role="status">Ada nilai negatif. Gunakan batang, garis, atau tabel.</p>';
   const sum=pairs.reduce((s,p)=>s+p.value,0);if(!sum)return '<div class="empty">Nilai total nol.</div>';
   const colors=['#087b63','#449ed0','#dba32d','#8672bf','#cf756e','#48b5a1','#717e97'];let offset=0;
   const circles=pairs.map((p,i)=>{const percent=p.value/sum*100,s='<circle cx="60" cy="60" r="42" pathLength="100" fill="none" stroke="'+colors[i%colors.length]+'" stroke-width="25" stroke-dasharray="'+percent+' '+(100-percent)+'" stroke-dashoffset="'+(-offset)+'" transform="rotate(-90 60 60)"><title>'+esc(p.label+' · '+number(percent)+'%')+'</title></circle>';offset+=percent;return s}).join('');
   return '<div class="viz-pie"><svg viewBox="0 0 120 120" role="img" aria-label="Distribusi '+esc(labelOf(metricChoices(),c.metric))+'">'+circles+'</svg><ul>'+pairs.map((p,i)=>'<li><i style="background:'+colors[i%colors.length]+'"></i>'+link(p)+' · '+number(p.value/sum*100)+'%</li>').join('')+'</ul></div><p class="bi-note">Persentase diagram dihitung dari kelompok yang ditampilkan; pasien unik dapat muncul di lebih dari satu kelompok.</p>';
  }
  const min=Math.min(0,...pairs.map(p=>p.value)),max=Math.max(0,...pairs.map(p=>p.value)),range=max-min||1;
  if(c.type==='bar')return '<div class="bi-bars">'+pairs.map(p=>'<div>'+link(p)+'<div class="bi-bar-track"><i style="left:'+((Math.min(0,p.value)-min)/range*100)+'%;width:'+(Math.abs(p.value)/range*100)+'%"></i></div></div>').join('')+'</div>';
  const x=i=>45+i*510/Math.max(1,pairs.length-1),y=v=>195-(v-min)/range*160;
  return '<svg class="viz-chart" viewBox="0 0 610 250" role="img" aria-label="Tren '+esc(labelOf(metricChoices(),c.metric))+'"><line x1="45" x2="555" y1="'+y(0)+'" y2="'+y(0)+'" stroke="#b8cfc6"/><polyline points="'+pairs.map((p,i)=>x(i)+','+y(p.value)).join(' ')+'" fill="none" stroke="#087b63" stroke-width="3"/>'+pairs.map((p,i)=>'<circle cx="'+x(i)+'" cy="'+y(p.value)+'" r="5" fill="#087b63"><title>'+esc(p.label+' · '+format(p.value,c.metric))+'</title></circle><text x="'+x(i)+'" y="225" text-anchor="middle">'+esc((i===0||i===pairs.length-1||i%Math.max(1,Math.ceil(pairs.length/5))===0)?p.label.slice(0,16):'')+'</text>').join('')+'</svg><details class="bi-chart-data"><summary>Lihat angka & rincian kunjungan</summary>'+pairs.map(p=>'<p>'+link(p)+'</p>').join('')+'</details>';
 }
 function view(){
  draft=null;begin(true);const d=current();active=d.id;const source=ui.scopeRows?ui.scopeRows(rows(),d.includeExcluded===true):rows(),list=saved().filter(r=>!r.archived&&(r.dashboardId||'main')===d.id).sort((a,b)=>Number(a.order)-Number(b.order)||a.id.localeCompare(b.id));
  const picker=select('visualDashboard',dashboards().map(x=>[x.id,x.name]),d.id,'data-visual-dashboard="true" aria-label="Dashboard"');
  const toolbar='<div class="ds-toolbar">'+picker+act('Filter dashboard','dashboard-filter',d.id)+'<div class="ds-mode" role="group" aria-label="Mode dashboard"><button type="button" data-visual="mode" data-visual-id="view" aria-pressed="'+!editing+'">Lihat</button><button type="button" data-visual="mode" data-visual-id="edit" aria-pressed="'+editing+'">Edit</button></div>'+actionMenu(act('Dashboard baru','dashboard-new'),'Dashboard lainnya')+'</div><div class="ds-chips">'+[d.from||d.to?(d.from||'Awal')+' – '+(d.to||'Akhir'):'Seluruh tanggal',d.category||'Semua layanan',dateBasis(d)==='discharge'?'Tanggal keluar':'Tanggal masuk'].map(t=>'<span>'+esc(t)+'</span>').join('')+'</div>';
  const cards=list.map(c=>'<div class="bi-widget '+(c.width==='half'?'bi-half':'bi-full')+'">'+panel(c.name,'',renderVisual(c,source,d),actionMenu(act('Atur','edit',c.id)+act('Salin','copy',c.id)+act('Arsipkan','archive',c.id),'Aksi '+c.name))+'</div>').join('');
  const archived=saved().filter(c=>c.archived&&(c.dashboardId||'main')===d.id);
  return '<div class="ds-page ds-visuals" data-editing="'+editing+'">'+heading('Visualisasi data','',editing?act('Visualisasi','new','',true):'')+toolbar+(!source.length?'<div class="ds-empty">Unggah laporan di Data Pasien untuk mulai menganalisis.</div>':'')+(list.length?'<div class="bi-dashboard">'+cards+'</div>':'<section class="ds-surface ds-empty"><h2>Mulai analisis</h2>'+act('Buat visualisasi','new','',true)+act('Buat pivot','template')+'</section>')+(archived.length?disclosure('Arsip visualisasi ('+archived.length+')','<div class="actions">'+archived.map(c=>act('Pulihkan '+c.name,'restore',c.id)).join('')+'</div>'):'')+'</div>';
 }
 function conditionControls(c){
  return '<fieldset class="bi-conditions"><legend>Filter gabungan</legend>'+label('Hubungan antar aturan',select('logic',[['and','DAN — semua aturan cocok'],['or','ATAU — salah satu aturan cocok']],c.logic))+'<p class="bi-note">Filter periode, kategori, dan dashboard selalu berlaku bersama filter ini.</p>'+(c.conditions||[]).map((f,i)=>'<div class="bi-condition">'+label('Field aturan '+(i+1),select('conditionField'+i,filterChoices(),f.field))+label('Operator aturan '+(i+1),select('conditionOp'+i,operators,f.op))+label('Nilai aturan '+(i+1),input('conditionValue'+i,f.value||'','text','maxlength="2000" list="bi-filter-values"'))+act('Hapus aturan '+(i+1),'remove-condition',String(i))+'</div>').join('')+(c.conditions.length<8?act('Tambah aturan','add-condition'):'<p>Maksimal 8 aturan.</p>')+'<datalist id="bi-filter-values">'+[...new Set(rows().flatMap(r=>[r[7],r[8],r[9],r[13],r[15]]).filter(Boolean))].slice(0,500).map(v=>'<option value="'+esc(v)+'"></option>').join('')+'</datalist></fieldset>';
 }
 function editor(raw){
  begin();const c=normalizeConfig(raw||newConfig());draft=c;
  const no=[['','Tidak digunakan'],...groupChoices()];
  const sources=[...new Set(rows().map(r=>r[7]).filter(Boolean))].sort();
  const controls='<div class="bi-editor"><div class="bi-editor-controls"><h3>Susunan visualisasi</h3><div class="ops-grid">'+label('Judul visualisasi',input('name',c.name,'text','required maxlength="100"'))+label('Dashboard tujuan',select('dashboardId',dashboards().map(d=>[d.id,d.name]),c.dashboardId||'main'))+label('Bentuk visualisasi',select('type',types,c.type))+label('Lebar di desktop',select('width',[['full','Penuh'],['half','Setengah']],c.width||'full'))+label('Kelompok data',select('group',groupChoices(),c.group==='labExam'?'custom:patient-lab-exam':c.group))+label('Kelompok tingkat 2',select('group2',no,c.group2))+label('Kelompok tingkat 3',select('group3',no,c.group3))+label('Kolom pivot',select('pivot',groupChoices(),c.pivot))+label('Nilai yang dihitung',select('metric',metricChoices(),c.metric))+label('Metrik tambahan 1 (tabel)',select('metric2',[['','Tidak digunakan'],...metricChoices()],c.metric2||''))+label('Metrik tambahan 2 (tabel)',select('metric3',[['','Tidak digunakan'],...metricChoices()],c.metric3||''))+label('Urutkan',select('sort',[['category','Kategori / waktu A–Z'],['descending','Nilai terbesar'],['ascending','Nilai terkecil']],c.sort||'category'))+label('Jumlah kelompok',input('limit',c.limit,'number','required min="1" max="100" step="1"'))+label('Jumlah kolom pivot',input('columnLimit',c.columnLimit,'number','required min="1" max="36" step="1"'))+label('Posisi di dashboard',input('order',c.order||1,'number','required min="1" max="999" step="1"'))+'</div><h3>Periode & pembatas data</h3><div class="ops-grid">'+label('Tanggal acuan',select('dateBasis',[['auto','Otomatis dari kelompok utama'],['admission','Tanggal masuk'],['discharge','Tanggal keluar']],c.dateBasis||'auto'))+label('Kategori sumber',select('category',[['','Semua sumber'],...new Set([...sources,...(c.category?[c.category]:[])])],c.category||''))+label('Tanggal '+(dateBasis(c)==='discharge'?'keluar':'masuk')+' dari',input('from',c.from||'','date'))+label('Tanggal '+(dateBasis(c)==='discharge'?'keluar':'masuk')+' sampai',input('to',c.to||'','date'))+label('Bandingkan periode sebelumnya',select('compare',[['false','Tidak'],['true','Ya — durasi sama']],String(c.compare||false)))+'</div>'+legacyControls(c)+conditionControls(c)+'</div><section class="bi-editor-preview"><h3>Pratinjau langsung</h3><p class="bi-note">Tanggal kosong masuk Belum diisi tanpa filter periode. Kolom pivot hanya dipakai pada Pivot table; metrik tambahan hanya pada Tabel ringkasan.</p><div id="visual-preview">'+renderVisual(c,rows(),dashboards().find(d=>d.id===(c.dashboardId||'main'))||current())+'</div></section></div>';
  show(c.id?'Atur visualisasi':'Tambah visualisasi',form('visual-save',controls,'Simpan visualisasi','data-id="'+esc(c.id||'')+'"')+(c.id?'<div class="actions">'+act('Arsipkan visualisasi','archive',c.id)+'</div>':''));ui.wide();
 }
 function legacyControls(c){
  return [['insurance','Grup jaminan',10],['payerType','Tipe Penjamin',13],['labExam','Filter lab tersimpan (lama)',14]].filter(([key])=>c[key]).map(([key,name,index])=>label(name,select(key,[['','Tanpa filter'],...new Set(rows().map(r=>r[index]).filter(Boolean)),c[key]],c[key]))).join('')+(c.customField?label('Filter custom field tersimpan',select('customField',[['','Tanpa filter'],...customFields().map(f=>[f.id,f.label])],c.customField))+label('Nilai custom sama dengan',input('customValue',c.customValue||'')):'');
 }
 function readConfig(values){
  const c={...values,conditions:[]};for(let i=0;i<8;i++)if(values['conditionField'+i])c.conditions.push({field:values['conditionField'+i],op:values['conditionOp'+i],value:values['conditionValue'+i]||''});
  for(const k of Object.keys(c))if(k.startsWith('conditionField')||k.startsWith('conditionOp')||k.startsWith('conditionValue'))delete c[k];const normalized=normalizeConfig(c);for(const k of ['limit','columnLimit'])if(c[k]!==undefined)normalized[k]=c[k];return normalized;
 }
 function validate(c){
  if(!c.name?.trim())throw Error('Isi judul visualisasi.');
  if(!['category','ascending','descending'].includes(c.sort))throw Error('Periksa urutan visualisasi.');
  if(!types.some(([id])=>id===c.type))throw Error('Pilih bentuk visualisasi.');
  for(const key of ['group','group2','group3','pivot'])if(c[key]&&!groupChoices().some(([id])=>id===c[key]))throw Error('Periksa kelompok data.');
  for(const key of ['metric','metric2','metric3'])if(c[key]&&!metricChoices().some(([id])=>id===metricOf(c[key])))throw Error('Periksa metrik.');
  const dims=[c.group,c.group2,c.group3].filter(Boolean);if(new Set(dims).size!==dims.length)throw Error('Setiap tingkat pengelompokan harus berbeda.');
  if(c.type==='pivot'&&dims.includes(c.pivot))throw Error('Kolom pivot harus berbeda dari kelompok baris.');
  if(c.group3&&!c.group2)throw Error('Pilih kelompok tingkat 2 terlebih dahulu.');
  if(!['auto','admission','discharge'].includes(c.dateBasis||'auto'))throw Error('Periksa tanggal acuan.');
  for(const [k,max] of [['limit',100],['columnLimit',36],['order',999]])if(!Number.isInteger(Number(c[k]))||Number(c[k])<1||Number(c[k])>max)throw Error('Periksa batas kelompok, kolom, dan urutan.');
  if(c.from&&c.to&&c.from>c.to)throw Error('Tanggal sampai harus sama dengan atau setelah tanggal dari.');
  for(const f of c.conditions){if(!filterChoices().some(([id])=>id===f.field)||!operators.some(([id])=>id===f.op))throw Error('Periksa aturan filter.');if(!['empty','notEmpty'].includes(f.op)&&!String(f.value).trim())throw Error('Isi nilai aturan filter.');if(['gte','lte'].includes(f.op)&&!Number.isFinite(Number(f.value)))throw Error('Perbandingan besar/kecil memerlukan nilai angka.');}
  if(!checkFields(c))throw Error('Custom field tidak tersedia.');
 }
 function change(target){
  if(target.dataset?.visualDashboard){active=target.value;draft=null;ui.render?.();return true}
  if(target.form?.dataset.form!=='visual-save')return false;
  if(['name','order','width'].includes(target.name))return true;
  const c=readConfig(Object.fromEntries(new FormData(target.form)));c.id=target.form.dataset.id||'';draft=c;
  for(const [key,end] of [['from',false],['to',true]]){const node=target.form.elements.namedItem(key)?.parentElement?.firstChild;if(node?.nodeType===3)node.nodeValue='Tanggal '+(dateBasis(c)==='discharge'?'keluar':'masuk')+' '+(end?'sampai':'dari');}
  const preview=document.getElementById('visual-preview');begin();try{validate(c);preview.innerHTML=renderVisual(c,rows(),dashboards().find(d=>d.id===c.dashboardId)||current())}catch(e){preview.textContent=e.message}return true;
 }
 function dashboardEditor(id){
  const d=id?dashboards().find(x=>x.id===id):{name:'Dashboard baru',dateBasis:'admission'};draft=null;
  show(id?'Filter & nama dashboard':'Dashboard baru',form('visual-dashboard','<div class="ops-grid">'+label('Nama dashboard',input('name',d.name,'text','required maxlength="100"'))+label('Cakupan data',select('includeExcluded',[['false','Ikuti cakupan organisasi'],['true','Sertakan data yang dikecualikan']],String(d.includeExcluded===true)))+label('Tanggal acuan dashboard',select('dateBasis',[['admission','Tanggal masuk'],['discharge','Tanggal keluar']],d.dateBasis||'admission'))+label('Dari',input('from',d.from||'','date'))+label('Sampai',input('to',d.to||'','date'))+label('Kategori sumber',select('category',[['','Semua sumber'],...new Set(rows().map(r=>r[7]).filter(Boolean))],d.category||''))+'</div><p class="bi-note">Kosongkan tanggal dan pilih Semua sumber untuk melepas filter bersama. Pengaturan disimpan per organisasi.</p>','Simpan dashboard','data-id="'+esc(id||'')+'"'));ui.wide();
 }
 function showDrill(){
  if(!drill)return;const config=normalizeConfig(drill.config),a={config,dims:[config.group,config.group2,config.group3].filter(Boolean)},source=ui.scopeRows?ui.scopeRows(rows(),drill.dashboard.includeExcluded===true):rows(),all=filteredRows(source,config,drill.dashboard).filter(r=>(!drill.parts||a.dims.every((dim,i)=>groupValue(r,dim)===drill.parts[i]))&&(drill.column===null||groupValue(r,a.config.pivot)===drill.column));
  const size=50,pages=Math.max(1,Math.ceil(all.length/size));drillPage=Math.max(0,Math.min(drillPage,pages-1));
  const title=drill.parts?drill.parts.map((v,i)=>dateLabel(v,a.dims[i])).join(' / '):'Seluruh data terfilter';
  const body='<p>'+esc(title)+(drill.column!==null?' · '+esc(dateLabel(drill.column,a.config.pivot)):'')+'</p><p class="bi-note">'+number(all.length)+' kunjungan pembentuk kelompok. Pendapatan kosong ditampilkan —. Rincian mengikuti seluruh filter; pasien dapat memiliki beberapa kunjungan.</p>'+table(['Nama pasien','No. RM','Registrasi','Tanggal masuk','Tanggal keluar','Unit / poli','Dokter','Penjamin','Pendapatan','Sumber pendapatan'],all.slice(drillPage*size,(drillPage+1)*size).map((r,i)=>{const amount=patientRevenueDetail(r);return '<tr><td>'+act(r[4]||'Tanpa nama','patient',String(i))+'</td>'+[r[1],r[2],r[5],r[6],r[8],r[15],r[9],format(amount.amount,'revenue'),amount.source||'—'].map(v=>'<td>'+esc(v||'—')+'</td>').join('')+'</tr>'}).join(''))+'<div class="bi-toolbar">'+act('Sebelumnya','drill-prev')+'<span>Halaman '+(drillPage+1)+' / '+pages+'</span>'+act('Berikutnya','drill-next')+'</div>'+(drill.fromEditor?act('Kembali ke pengaturan','back-editor'):'');
  drill.visible=all.slice(drillPage*size,(drillPage+1)*size);show('Rincian kunjungan',body);ui.wide();
 }
 function mutate(f,v){
  if(f.dataset.form==='visual-dashboard'){
   if(!v.name?.trim())throw Error('Isi nama dashboard.');if(v.from&&v.to&&v.from>v.to)throw Error('Periksa rentang tanggal.');
   const id=f.dataset.id||unique(),next={id,name:v.name.trim(),dateBasis:v.dateBasis,from:v.from||'',to:v.to||'',category:v.category||'',includeExcluded:v.includeExcluded==='true'},all=records('visualDashboards');data().records.visualDashboards=all.some(d=>d.id===id)?all.map(d=>d.id===id?next:d):[...all,next];active=id;return {page:'visuals',message:'Dashboard tersimpan.'};
  }
  const id=f.dataset.id,old=saved().find(r=>r.id===id);if(id&&!old)throw Error('Visualisasi tidak ditemukan.');let next;
  if(f.dataset.form==='visual-archive')next={...old,archived:v.archived==='true'};
  else if(f.dataset.form==='visual-copy')next={...old,id:unique(),name:old.name+' (salinan)',order:Number(old.order||1)+1,archived:false};
  else{const c=readConfig(v);validate(c);next={...c,id:id||unique(),name:c.name.trim(),archived:false};}
  data().records.visualizations=old&&f.dataset.form!=='visual-copy'?saved().map(r=>r.id===id?next:r):[...saved(),next];active=next.dashboardId||'main';draft=null;return {page:'visuals',message:'Pengaturan visualisasi tersimpan.'};
 }
 function click(d){if(d.visual==='mode'){editing=d.visualId==='edit';ui.render?.();return;}
  if(d.visual==='new')return editor();
  if(d.visual==='template')return editor({...newConfig(),name:'Pendapatan per dokter & bulan keluar',type:'pivot',group:'doctor',pivot:'dischargeMonth',metric:'revenue',dateBasis:'discharge'});
  if(d.visual==='dashboard-new')return dashboardEditor();if(d.visual==='dashboard-filter')return dashboardEditor(d.visualId);
  if(d.visual==='add-condition'||d.visual==='remove-condition'){const c={...draft,conditions:[...draft.conditions]};if(d.visual==='add-condition'&&c.conditions.length<8)c.conditions.push({field:'payer',op:'neq',value:''});else if(d.visual==='remove-condition')c.conditions.splice(Number(d.visualId),1);return editor(c)}
  if(d.visual==='drill'){drill=refs.get(d.visualId);drillPage=0;return showDrill()}
  if(d.visual==='drill-prev'||d.visual==='drill-next'){drillPage+=d.visual==='drill-prev'?-1:1;return showDrill()}
  if(d.visual==='patient')return ui.patientDetail?.(drill?.visible?.[Number(d.visualId)]);
  if(d.visual==='back-editor')return editor(draft);
  const c=saved().find(r=>r.id===d.visualId);if(!c)return;
  if(d.visual==='edit')return editor(c);
  const copy=d.visual==='copy',restore=d.visual==='restore';show(copy?'Salin visualisasi':restore?'Pulihkan visualisasi':'Arsipkan visualisasi',form(copy?'visual-copy':'visual-archive','<p>'+esc(c.name)+'</p><input type="hidden" name="archived" value="'+(!restore)+'">',copy?'Simpan salinan':restore?'Pulihkan':'Arsipkan','data-id="'+esc(c.id)+'"'));
 }
 return {release:()=>asyncRunner.reset(),view,change,mutate,click,includesExcluded:()=>current().includeExcluded===true};
}
