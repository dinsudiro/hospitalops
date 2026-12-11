import {memoizeBounded} from './runtut-performance.js?v=20261209-smooth1';
import {installRuntutUI} from './runtut-ui.js?v=20261210-patients1';
import {installTableSorting} from './hospitalops-table-sort.js?v=20261209-smooth1';

import {createDispositions} from './hospitalops-dispositions.js?v=20261209-smooth1';

import {restoreDemoPatients,saveDemoPatients} from './hospitalops-demo-patient-store.js?v=20261209-smooth1';
import {createPartnerPatients} from './hospitalops-partner-patients.js?v=20261211-rfm2';
import {createLabTariffs} from './hospitalops-lab-tariffs.js?v=20261211-design1';
import {createGrowth} from './runtut-growth.js?v=20261211-rfm2';
import {createDirectory} from './hospitalops-directory.js?v=20261211-design1';
import {createWorkspace} from './hospitalops-workspace.js?v=20261209-smooth1';
import {createTeam} from './hospitalops-team.js?v=20261209-smooth1';
import {createTargets} from './hospitalops-targets.js?v=20261211-design1';
import {createVisuals} from './hospitalops-visuals.js?v=20261211-design1';
import {createPatientFields,patientExtraModules} from './hospitalops-patient-fields.js?v=20261211-design1';
import {createAnalysisScope} from './hospitalops-analysis-scope.js?v=20261211-design1';
import {createPatients} from './hospitalops-patients.js?v=20261210-patients1';
import { createOperations } from './hospitalops-operations.js?v=20261206-runtut1';
import { createB2B, pipelineStages } from './hospitalops-b2b.js';
import { openCohortDemo } from './hospitalops-cohort-demo.js?v=20261209-smooth1';

const drawings={
plus:'<path d="M12 5v14M5 12h14"/>',brand:'<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',home:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',tasks:'<rect x="4" y="4" width="16" height="17" rx="2"/><path d="m8 12 3 3 5-6M9 4V2h6v2"/>',sales:'<path d="M3 20h18M5 17V9m5 8V5m5 12v-5m5 5V3"/>',people:'<circle cx="9" cy="8" r="3"/><path d="M2 20v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2m2-16a3 3 0 0 1 0 6m0 4a4 4 0 0 1 4 4v2"/>',pin:'<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',digital:'<path d="m3 11 16-6v14L3 14zm4 4 2 5h4l-2-4m10-7v6"/>',content:'<path d="M5 3h11l3 3v15H5zM8 9h8m-8 4h8m-8 4h5"/>',video:'<rect x="3" y="5" width="13" height="14" rx="2"/><path d="m16 9 5-3v12l-5-3"/>',heart:'<path d="M20 5a5 5 0 0 0-7 0l-1 1-1-1a5 5 0 0 0-7 7l8 8 8-8a5 5 0 0 0 0-7z"/><path d="M7 12h2l2-3 2 6 2-3h2"/>',settings:'<circle cx="12" cy="12" r="3"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4M5 5l3 3m8 8 3 3M5 19l3-3m8-8 3-3"/><circle cx="12" cy="12" r="8"/>',chev:'<path d="m7 10 5 5 5-5"/>',arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>',bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 8-3 8h18s-3-1-3-8m-8 12h4"/>',menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',close:'<path d="m6 6 12 12M6 18 18 6"/>',flow:'<rect x="2" y="8" width="6" height="8" rx="1"/><rect x="16" y="8" width="6" height="8" rx="1"/><path d="M8 12h8"/>',money:'<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M6 12h1m10 0h1"/>'
};
function icon(name){return '<svg class="icon icon-'+name+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(drawings[name]||drawings.content)+'</svg>'}
const previewRole='Manager';
const modules=[
['overview','Ringkasan','home','Ruang kerja'],['my-workspace','Workspace','people','Ruang kerja'],['workspace-team','Workspace Team','sales','Ruang kerja'],['import-doc','Impor Dokumen','content','Ruang kerja'],['pks','PKS / MoU','content','Sales & Relasi'],['dispositions','Surat Disposisi','content','Sales & Relasi'],['calendar','Kalender Terpadu','calendar','Ruang kerja'],['tasks','Delegasi Tugas','tasks','Ruang kerja'],
['ucc','Ummi Care Club','people','Sales & Relasi'],['b2b-insights','Segmentasi Mitra','sales','Pelaporan & analisis'],['partners','Mitra B2B','people','Sales & Relasi'],['pipeline','Pipeline Sales B2B','sales','Sales & Relasi',[4,7]],['referrals','Rujukan Mitra','people','Sales & Relasi',[4,7]],['canvass','Canvassing','pin','Sales & Relasi',[4]],['visits','Laporan Visit','content','Sales & Relasi',[4,7]],
['digital','Digital Marketing','digital','Digital Marketing',[1,6]],['leads','Leads Tracking','people','Digital Marketing',[1,6]],['spend','Kontrol Ads Spend','money','Digital Marketing',[1,6]],['conv','Konversi Ads','sales','Digital Marketing',[1,6]],['social','Planner Media Sosial','calendar','Digital Marketing',[1,2,5,6]],['articles','Planner Artikel Website','content','Digital Marketing',[1,2,6]],['promo','Jadwal Campaign Promo','digital','Digital Marketing',[1,2,4,6,7]],['video','Planner Produksi Video','video','Digital Marketing',[1,2,5,6]],
['events','Event Activation','calendar','Program & layanan',[3,4,5,6,7]],['pkrs','Planner Promkes','heart','Program & layanan',[3,5,6]],['mcu','Jadwal MCU Onsite','brand','Program & layanan',[4,7]],['directory','Ref Direktori','content','Organisasi'],['lab-tariffs','Tarif Lab B2B','money','Organisasi'],['patients','Data Pasien','people','Pelaporan & analisis',[4]],['targets','Monitoring Target','sales','Pelaporan & analisis'],['visuals','Visualisasi Data','sales','Pelaporan & analisis'],['report','Pelaporan','content','Pelaporan & analisis',[1,3,4,6,7]],['analysis','Analisis Kinerja','sales','Pelaporan & analisis',[1,6,7]],['patient-fields','Pengaturan Field & Formulir','settings','Organisasi'],['analysis-scope','Cakupan Analisis','settings','Organisasi'],['settings','Pengaturan Modul','settings','Organisasi',[]]
];
const examples={
pipeline:[['MCU PT Sinar Pangan','Proposal','Koordinator MCU','2026-11-20','campaign-mcu'],['Kemitraan Klinik Pratama','Kualifikasi','Koordinator Marketing','2026-11-23','campaign-jantung'],['MCU PT Nusa Logistik','Negosiasi','Koordinator MCU','2026-11-25','campaign-mcu'],['MCU PT Cipta Utama','Menang','Koordinator MCU','2026-11-27','campaign-mcu'],['Kemitraan Asuransi Sejahtera','Prospek','Koordinator Marketing','2026-11-28','campaign-jantung']],
leads:[['PT Sinar Pangan · permintaan penawaran','Diproses','Koordinator MCU','2026-11-18','campaign-mcu','Canvassing'],['Booking Poli Jantung · formulir web','Selesai','Digital Marketing','2026-11-19','campaign-jantung','Google Ads'],['PT Nusa Logistik · MCU karyawan','Terjadwal','Koordinator MCU','2026-11-20','campaign-mcu','Rujukan']],
canvass:[['Pemetaan perusahaan kawasan Bogor','Diproses','Koordinator Marketing','2026-11-18','campaign-mcu']],visits:[['Visit PT Sinar Pangan','Selesai','Admin Support','2026-11-16','campaign-mcu']],
digital:[['Google Ads · Poli Jantung','Diproses','Digital Marketing','2026-11-19','campaign-jantung'],['Meta Ads · Corporate MCU','Terjadwal','Digital Marketing','2026-11-20','campaign-mcu']],
social:[['Carousel persiapan MCU','Terjadwal','Digital Marketing','2026-11-20','campaign-mcu'],['Reels kenali risiko penyakit jantung','Diproses','Koordinator Media','2026-11-21','campaign-jantung']],
articles:[['Kapan perlu periksa kesehatan jantung?','Diproses','Copywriter','2026-11-20','campaign-jantung']],
promo:[['Bulan Peduli Jantung','Diproses','Digital Marketing','2026-11-19','campaign-jantung'],['Corporate MCU Onsite','Terjadwal','Koordinator MCU','2026-11-20','campaign-mcu']],
video:[['Syuting video edukasi jantung','Terjadwal','Videografer & Fotografer','2026-11-19','campaign-jantung']],
events:[['Health talk jantung untuk komunitas','Terjadwal','Koordinator Marketing','2026-11-22','campaign-jantung']],
pkrs:[['Edukasi pencegahan diabetes','Terjadwal','PKRS','2026-11-24','']],
mcu:[['MCU onsite · PT Sinar Pangan','Terjadwal','Koordinator MCU','2026-11-25','campaign-mcu']],
tasks:[['Finalisasi proposal MCU PT Sinar Pangan','Diproses','Koordinator MCU','2026-11-20','campaign-mcu'],['Review naskah edukasi jantung','Terjadwal','Koordinator Media','2026-11-19','campaign-jantung'],['Rekap konversi campaign mingguan','Selesai','Digital Marketing','2026-11-18','campaign-jantung']]
};
function campaigns(){return Object.fromEntries(records('promo').map(r=>[r.campaign||r.id,r.name]))}
const planIds=['canvass','visits','digital','social','articles','promo','video','events','pkrs','mcu','tasks'];
const stages=['Prospek','Kualifikasi','Proposal','Negosiasi','Menang'];
const statuses=['Terjadwal','Diproses','Selesai'];
const key='hospitalops-public-demo-v1';
function seed(variant){
  const records=Object.fromEntries(Object.entries(examples).map(([id,rows])=>[id,(variant===1||id==='promo'?rows:rows.slice(0,1)).map((r,i)=>({id:id+'-'+i,name:variant===1?r[0]:r[0].replace(/PT Sinar Pangan/g,'PT Tirta Karya'),status:r[1],owner:r[2],date:r[3],campaign:r[4],source:r[5]||'',note:''}))]));
  records.promo.forEach(r=>r.objective='Konversi');
  if(variant===1){
   Object.assign(records.leads[1],{date:'2026-10-28',channel:'Formulir web',segment:'Umum',followUpDate:'2026-10-29',visitDate:'2026-11-03',treatmentDate:'2026-11-12',billing:650000});
   Object.assign(records.leads[0],{channel:'Kunjungan lapangan',segment:'Perusahaan'});
  }
  return {records,leadCosts:variant===1?{'2026-11':{'campaign-jantung':250000,'campaign-mcu':175000}}:{},disabled:[],custom:[],email:'',emailOn:false,ads:[{id:'ads-0',name:'Google Ads · Poli Jantung',campaign:'campaign-jantung',budget:8000000,spend:variant===1?4950000:1900000,leads:variant===1?78:29,booking:variant===1?23:7},{id:'ads-1',name:'Meta Ads · Corporate MCU',campaign:'campaign-mcu',budget:7000000,spend:variant===1?3500000:1600000,leads:variant===1?46:18,booking:variant===1?9:4}],patients:variant===1?{out:[['Jantung','dr. R. Aditya','Konsultasi','Umum',384],['Anak','dr. N. Maya','Konsultasi','Asuransi',312],['Obgyn','dr. L. Wulan','Konsultasi','JKN',285],['Penyakit Dalam','dr. M. Hasan','Konsultasi','Umum',267]],in:[['Obgyn','dr. L. Wulan','Sectio caesarea','Umum',48],['Ortopedi','dr. A. Rafi','Arthroscopy','Asuransi',26],['Penyakit Dalam','dr. M. Hasan','Observasi','JKN',102],['Bedah Umum','dr. S. Anwar','Laparoskopi','Asuransi',38]]}:{out:[['Anak','dr. K. Ayu','Konsultasi','Umum',286],['Jantung','dr. D. Ari','Konsultasi','Asuransi',88]],in:[['Penyakit Dalam','dr. J. Tina','Observasi','JKN',65]]}};
}
function fresh(){return {org:'ummi',orgs:[{id:'ummi',name:'RS Demo Utama',data:seed(1)},{id:'harmoni',name:'RS Demo Harmoni',data:seed(2)}]}}
let state;
try{state=JSON.parse(localStorage.getItem(key))||fresh()}catch{state=fresh()}
let page='overview',period='Bulanan',chartType='out',query='',statusFilter='',patientFilters={},calendarMonth='2026-11',toastTimer;
let cohortOrg=null,cohortMonth='',cohortLoading=false,patientSaving=false,documentSaving=false,patientStorageReady=false;
const patientScope=()=>cohortOrg?'cohort:'+state.org:state.org;
const workbookModule=['cohort-services','Rekap Layanan Cohort','sales','Pelaporan & analisis'];
const allModules=()=>cohortOrg?[...modules,workbookModule]:modules;
const org=()=>cohortOrg||state.orgs.find(o=>o.id===state.org);
const data=()=>org().data;
const mod=id=>[...allModules(),...data().custom].find(m=>m[0]===id);
const allowed=m=>m&&!data().disabled.includes(m[0]);
const records=id=>data().records[id]||[];
let fixedDate='2026-11-16';
const money=n=>'Rp '+Number(n).toLocaleString('id-ID');
const num=n=>Number(n).toLocaleString('id-ID');
const percent=(a,b)=>b?(a/b*100).toLocaleString('id-ID',{maximumFractionDigits:1})+'%':'0%';
const fmt=d=>d?new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(d+'T00:00:00Z')):'–';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const initials=(s)=>s.split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase();
let demoProjectionRevision={};
function save(){demoProjectionRevision={};if(cohortOrg)return;try{localStorage.setItem(key,JSON.stringify(state,(key,value)=>['patient-buckets','patient-imports',...patientExtraModules].includes(key)?[]:value))}catch{toast('Penyimpanan lokal tidak tersedia di browser ini.')}}
function toast(msg){const box=document.querySelector('#toast');box.hidden=false;box.textContent=msg;clearTimeout(toastTimer);toastTimer=setTimeout(()=>box.hidden=true,3200)}
function button(label,action,ic='',primary=false){return '<button type="button" class="btn '+(primary?'primary':'')+'" '+action+'>'+ (ic?icon(ic):'')+esc(label)+'</button>'}
function pill(s){return '<span class="pill '+(['Proposal','Negosiasi','Diproses'].includes(s)?'warn':['Terjadwal','Prospek','Kualifikasi'].includes(s)?'neutral':'')+'">'+esc(s)+'</span>'}
function goto(id){if(!allowed(mod(id)))return;page=id;query='';statusFilter='';patientFilters={};document.querySelector('#sidebar').classList.remove('open');render();window.scrollTo(0,0)}
function nav(id){return 'data-nav="'+id+'"'}
function render(){
 document.body.dataset.page=page;
  const visible=[...allModules(),...data().custom].filter(allowed);
  const groups=[...new Set(visible.map(m=>m[3]))];
  document.querySelector('#sidebar').innerHTML='<div class="brand"><span class="logo"><img src="./runtut.svg" alt=""></span><div>runtut</div><button type="button" class="nav-toggle" data-action="sidebar-collapse" aria-label="Ciutkan atau perluas navigasi" title="Ciutkan atau perluas navigasi">'+icon('menu')+'</button></div><button class="org" data-action="org"><span class="orgmark">'+initials(org().name)+'</span><span>'+esc(org().name)+'<small>Organisasi demo</small></span>'+icon('chev')+'</button><nav>'+groups.map(g=>'<details class="nav-group" '+(visible.some(m=>m[3]===g&&m[0]===page)||g==='Ruang kerja'?'open':'')+'><summary>'+esc(g)+'</summary>'+visible.filter(m=>m[3]===g).map(m=>'<button title="'+esc(m[1])+'" aria-label="'+esc(m[1])+'" class="navbtn '+(page===m[0]?'active':'')+'" '+nav(m[0])+(page===m[0]?' aria-current="page"':'')+'>'+icon(m[2])+'<span class="nav-text">'+esc(m[1])+'</span></button>').join('')+'</details>').join('')+'</nav><footer><div class="person"><span class="avatar" aria-hidden="true">'+initials(previewRole)+'</span><span>'+esc(previewRole)+'<small>Peran preview</small></span></div></footer>';
  document.querySelector('#topbar').innerHTML='<button class="iconbtn mobile" data-action="menu" aria-label="Buka menu">'+icon('menu')+'</button><div class="bread"><span>'+esc(org().name)+'</span><span>/</span><strong>'+esc(mod(page)[1])+'</strong></div><div class="tools"><a class="btn" href="./index.html">Masuk akun RS</a><span class="badge"><i class="dot"></i> '+(cohortOrg?'Cohort · sesi privat':'Demo · data simulasi')+'</span><button class="iconbtn" data-action="notifications" aria-label="Pengaturan notifikasi">'+icon('bell')+'</button></div>';
  const content=document.querySelector('#content');
  const views={'analysis-scope':analysisScope.view,ucc:growth.uccView,'b2b-insights':growth.rfmView,overview,'my-workspace':workspace.view,'workspace-team':team.view,patients:patientData.view,directory:directory.view,'patient-fields':patientFields.view,'lab-tariffs':labTariffs.view,visuals:visuals.view,targets:targets.view,calendar,'import-doc':operations.importView,pks:operations.pksView,dispositions:dispositions.view,referrals:operations.referralView,'cohort-services':cohortServices,partners:partnerPatients.view,pipeline:b2b.view,leads:leadsView,tasks:recordView,spend:()=>adsView(false),conv:()=>adsView(true),report:()=>reportView(false),analysis:()=>reportView(true),settings};
  content.innerHTML=(['overview','my-workspace','workspace-team','targets','partners','visuals','b2b-insights','ucc','analysis','report'].includes(page)?analysisScope.banner(page==='visuals'&&visuals.includesExcluded()):'')+(views[page]||recordView)();
}
function heading(title,sub,actions='',tag=''){return '<div class="heading"><div>'+(tag?'<div class="eyebrow">'+esc(tag)+'</div>':'')+'<h1>'+esc(title)+'</h1><p class="sub">'+esc(sub)+'</p></div><div class="actions">'+actions+'</div></div>'}
function panel(title,sub,body,action=''){return '<section class="panel card"><div class="panel-head"><div><h2>'+esc(title)+'</h2><p class="sub">'+esc(sub)+'</p></div>'+action+'</div>'+body+'</section>'}
function link(id,label='Lihat semua →'){return allowed(mod(id))?'<button class="link" '+nav(id)+'>'+esc(label)+'</button>':''}
function patientRows(type,month=cohortMonth){return cohortOrg?cohortOrg.workbook.patientMonths[type][month]||[]:data().patients[type]}
function total(type,month){
 if(patientData.all().length)return analysisRows().filter(r=>type==='in'?['RAWAT INAP','ICU','PICU','NICU DAN PERINA II'].includes(r[7].toUpperCase()):
  ['RAWAT JALAN','REHABILITASI MEDIK','MCU DAN VAKSIN'].includes(r[7].toUpperCase())).length;
 return patientRows(type,month).reduce((sum,r)=>sum+r[4],0)}
const monthLabel=month=>new Intl.DateTimeFormat('id-ID',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(month+'-01T00:00:00Z'));
function cohortMonthSelect(){
 return '<select class="inline-select" id="cohort-month" aria-label="Bulan data Cohort">'+
  options(cohortOrg.workbook.availableMonths.map(m=>[m,monthLabel(m)]),cohortMonth)+'</select>';
}
function cohortServices(){
 const rows=cohortOrg.workbook.services.filter(r=>r.month===cohortMonth).sort((a,b)=>a.source.localeCompare(b.source)||b.count-a.count);
 const linked=new Map();
 for(const r of records('referrals').filter(r=>r.date.startsWith(cohortMonth))){
  linked.set(r.service,(linked.get(r.service)||0)+r.count);
 }
 return heading('Rekap Layanan Cohort','Rekap bulan '+monthLabel(cohortMonth)+'. Pilih periode untuk melihat PA, Mikro, layanan ORLA lainnya, dan kunjungan TK / JR.',cohortMonthSelect())+
  panel('Volume per layanan','Registrasi unik per sheet. Rujukan terhubung adalah bagian dari ORLA yang cocok dengan mitra RS di Ref. Kunjungan TK / JR dapat tercatat juga di sheet lain.',
   table(['Layanan','Sumber','Registrasi','Rujukan terhubung'],rows.map(r=>'<tr><td>'+esc(r.service)+'</td><td>'+esc(r.source)+'</td><td>'+num(r.count)+
    '</td><td>'+(linked.has(r.service)?num(linked.get(r.service)):'—')+'</td></tr>').join('')||'<tr><td colspan="4">Belum ada data pada bulan ini.</td></tr>'));
}
function adsTotal(field){return data().ads.reduce((acc,r)=>acc+r[field],0)}
function periodRows(id){const start=period==='Harian'?'2026-11-16':period==='Mingguan'?'2026-11-16':'2026-11-01';const end=period==='Harian'?'2026-11-16':period==='Mingguan'?'2026-11-22':'2026-11-30';return records(id).filter(r=>r.date>=start&&r.date<=end)}
function metric(label,value,detail,change,ic,color,id){if(id==='out'||id==='in')id='patients';return '<button class="card metric" '+nav(id)+'><div class="metric-top">'+esc(label)+'<span class="tile-icon '+color+'">'+icon(ic)+'</span></div><b>'+esc(value)+'</b><div class="metric-foot"><span class="pill">'+esc(change)+'</span>'+esc(detail)+'</div></button>'}
function flow(){
 const steps=[['Plan','Jadwal & agenda','calendar','calendar'],['Eksekusi','Delegasi & tindak lanjut','tasks','tasks'],['Reporting','Rekap hasil','content','report'],['Analyzing','Evaluasi kinerja','sales','analysis']];
 return '<section class="workflow"><div class="workflow-title">'+icon('flow')+'Alur kerja tim</div><div class="steps">'+steps.filter(s=>allowed(mod(s[3]))).map(([title,sub,ic,id])=>'<button class="step" '+nav(id)+'>'+icon(ic)+'<span><strong>'+title+'</strong><small>'+sub+'</small></span>'+icon('arrow')+'</button>').join('')+'</div></section>';
}
function overview(){
 if(cohortOrg){
  const visitMonth=monthLabel(cohortMonth);
  const monthReferrals=records('referrals').filter(r=>r.date.startsWith(cohortMonth)).reduce((sum,r)=>sum+r.count,0);
  return heading('Ringkasan Operasional','Data Cohort dimuat di sesi browser ini. Transaksi terakhir dalam workbook '+fmt(cohortOrg.workbook.latest)+'.',
   cohortMonthSelect()+button('Kembali ke simulasi','data-action="cohort-exit"'),'RUANG KERJA')+
   '<section class="metrics">'+[
    ['Rawat Jalan',num(total('out')),visitMonth,'RJ','people','','out'],
    ['Rawat Inap',num(total('in')),visitMonth,'RI','heart','blue','in'],
    ['Mitra Terdaftar',num(records('partners').length),'dari sheet Ref','Mitra','people','amber','partners'],
    ['Rujukan Terhubung',num(monthReferrals),visitMonth,'ORLA','sales','purple','referrals']
   ].filter(item=>allowed(mod(['out','in'].includes(item[6])?'patients':item[6]))).map(item=>metric(...item)).join('')+'</section><div class="grid">'+
   (allowed(mod('patients'))&&allowed(mod('patients'))?chartPanel():'')+
   (allowed(mod('cohort-services'))?cohortServicesSummary():'')+'</div>';
 }
 const metrics=[
 ['Rawat Jalan',num(total('out')),'pasien, November','RJ','people','','out'],['Rawat Inap',num(total('in')),'pasien, November','RI','heart','blue','in'],
 ['Peluang Sales',num(periodRows('pipeline').filter(r=>!['Won','Lost'].includes(b2b.stage(r))).length),'dalam periode','Aktif','sales','amber','pipeline'],['Belanja Iklan',money(adsTotal('spend')),'anggaran terpakai',percent(adsTotal('spend'),adsTotal('budget')),'money','purple','spend'],
 ['Leads Tercatat',num(periodRows('leads').length),'dalam periode','Leads','people','','leads'],['Konversi Iklan',percent(adsTotal('booking'),adsTotal('leads')),'leads ke booking','Booking','sales','blue','conv'],['Tugas Aktif',num(periodRows('tasks').filter(r=>r.status!=='Selesai').length),'dalam periode','Tugas','tasks','amber','tasks'],['Agenda Terjadwal',num(agenda().length),'agenda terjadwal','Agenda','calendar','','calendar']
 ].filter(r=>allowed(mod(['out','in'].includes(r[6])?'patients':r[6]))).slice(0,4);
 const left=allowed(mod('patients'))?chartPanel():panel('Tugas Tim','Daftar tugas tim',agendaList(records('tasks'),'tasks'),link('tasks'));
 const right=allowed(mod('pipeline'))?pipelinePanel():panel('Agenda Mendatang','Kalender program dan campaign',agendaList(agenda(),''),link('calendar'));
 return heading('Ringkasan Operasional','Pantau penjualan, marketing, dan aktivitas tim '+org().name+'. Perubahan demo tersimpan di browser ini.','<select class="inline-select" id="period" aria-label="Periode aktivitas">'+options(['Harian','Mingguan','Bulanan'],period)+'</select>'+button('Muat Excel Cohort','data-action="cohort-load"','content')+button('Buat aktivitas','data-action="activity"','plus',true),'RUANG KERJA')+flow()+'<section class="metrics">'+metrics.map(r=>metric(...r)).join('')+'</section><div class="grid">'+left+right+'</div>'+(allowed(mod('patients'))||allowed(mod('pipeline'))?'<div class="grid">'+panel('Agenda Mendatang','Jadwal program dan campaign',agendaList(agenda(),''),link('calendar'))+panel('Tugas Tim','Delegasi dan tenggat',agendaList(records('tasks'),'tasks'),link('tasks'))+'</div>':'');
}
function cohortServicesSummary(){
 const rows=cohortOrg.workbook.services.filter(r=>r.month===cohortMonth&&['Patologi Anatomi (PA)','Mikrobiologi','Radiologi','Laboratorium','MCU','Kunjungan TK / JR'].includes(r.service));
 return panel('Volume Layanan',monthLabel(cohortMonth),
  table(['Layanan','Registrasi'],rows.map(r=>'<tr><td>'+esc(r.service)+'</td><td>'+num(r.count)+'</td></tr>').join('')||'<tr><td colspan="2">Belum ada data.</td></tr>'),
  link('cohort-services','Lihat rekap →'));
}
function chartPanel(){
 if(patientData.all().length)return panel('Data Pasien','Kunjungan dari laporan yang diunggah',
  '<p class="numeric">'+num(patientData.all().length)+' kunjungan</p>',link('patients','Buka data pasien →'));
 const sourceMonths=cohortOrg?.workbook.availableMonths.filter(month=>month<=cohortMonth).slice(-6);
 const labels=sourceMonths?sourceMonths.map(m=>monthLabel(m).split(' ')[0].slice(0,3)):['Jun','Jul','Agu','Sep','Okt','Nov'];
 const target=total(chartType);
 const actual=sourceMonths?sourceMonths.map(m=>total(chartType,m)):[.67,.76,.72,.91,.86,1].map(v=>Math.round(v*target));
 const max=Math.max(10,Math.ceil(Math.max(target,...actual)*1.2/40)*40);
 const marks=[0,.25,.5,.75,1],x=i=>48+i*460/Math.max(1,actual.length-1),y=v=>170-v/max*142;
 const points=actual.map((v,i)=>x(i)+','+y(v)).join(' ');
 const path='<svg class="chart" viewBox="0 0 535 198" role="img" aria-label="Tren kunjungan pasien">'+marks.map(v=>'<line x1="48" x2="511" y1="'+y(v*max)+'" y2="'+y(v*max)+'" stroke="#e5eeea" stroke-dasharray="3 4"/><text x="39" y="'+(y(v*max)+4)+'" text-anchor="end">'+num(v*max)+'</text>').join('')+'<polygon points="48,170 '+points+' '+x(actual.length-1)+',170" fill="#d9f2e9"/>'+(sourceMonths?'':'<line x1="48" x2="508" y1="'+y(Math.round(target*1.06))+'" y2="'+y(Math.round(target*1.06))+'" stroke="#9caad0" stroke-width="1.7" stroke-dasharray="5 5"/>')+'<polyline points="'+points+'" fill="none" stroke="#087b63" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'+actual.map((v,i)=>'<circle cx="'+x(i)+'" cy="'+y(v)+'" r="4" fill="white" stroke="#087b63" stroke-width="2"><title>'+labels[i]+': '+num(v)+' pasien</title></circle><text x="'+x(i)+'" y="189" text-anchor="middle">'+labels[i]+'</text>').join('')+'</svg>';
 const tabs='<div class="chart-toggle">'+[['out','Rawat Jalan'],['in','Rawat Inap']].filter(([id])=>allowed(mod('patients'))).map(([k,l])=>'<button data-chart="'+k+'" class="'+(chartType===k?'on':'')+'" aria-pressed="'+(chartType===k)+'">'+l+'</button>').join('')+'</div>';
 return panel('Tren Kunjungan Pasien',sourceMonths?sourceMonths.map(monthLabel).filter((_,i)=>i===0||i===sourceMonths.length-1).join(' – '):'Juni–November 2026',path+'<div class="legend"><span><i class="dot" style="color:#087b63"></i>Realisasi</span>'+(sourceMonths?'':'<span><i class="dot" style="color:#9caad0"></i>Target demo</span>')+'</div>',tabs);
}
function pipelinePanel(){
 const rows=periodRows('pipeline'),counts=pipelineStages.map(s=>rows.filter(r=>b2b.stage(r)===s).length);
 return panel('Pipeline Sales B2B','Peluang per tahap',pipelineStages.map((s,i)=>'<div class="stage"><div class="stage-label"><span>'+s+'</span><span>'+counts[i]+'</span></div><div class="track"><i style="background:'+(s==='Lost'?'#a3a9a7':'#258b72')+';width:'+counts[i]/Math.max(rows.length,1)*100+'%"></i></div></div>').join(''),link('pipeline','Buka pipeline →'));
}
function agenda(){
 return [...planIds,...data().custom.map(m=>m[0])].filter(id=>allowed(mod(id))).flatMap(id=>records(id).filter(r=>r.date&&r.status!=='Selesai').map(r=>({...r,module:id}))).sort((a,b)=>a.date.localeCompare(b.date));
}
function agendaList(rows,id){
 const selected=rows.filter(r=>r.date>=fixedDate).slice(0,3);
 return selected.length?selected.map(r=>'<div class="event"><span class="date">'+r.date.slice(-2)+'<small>'+esc(fmt(r.date).split(' ')[1].toUpperCase())+'</small></span><div><button class="rowbtn" data-edit="'+esc(r.id)+'" data-module="'+esc(id||r.module)+'">'+esc(r.name)+'</button><small>'+esc(r.owner)+'</small></div>'+pill(r.status)+'</div>').join(''):'<div class="empty">Belum ada agenda mendatang.</div>';
}
function options(items,selected){return items.map(i=>{const [v,t]=Array.isArray(i)?i:[i,i];return '<option value="'+esc(v)+'"'+(String(selected)===String(v)?' selected':'')+'>'+esc(t)+'</option>'}).join('')}
function calendar(){
 const [year,month]=calendarMonth.split('-').map(Number),first=new Date(Date.UTC(year,month-1,1)),shift=(first.getUTCDay()+6)%7,max=new Date(Date.UTC(year,month,0)).getUTCDate();
 const rows=agenda().filter(r=>r.date.startsWith(calendarMonth));
 const label=new Intl.DateTimeFormat('id-ID',{month:'long',year:'numeric',timeZone:'UTC'}).format(first);
 const cells=Array.from({length:Math.ceil((shift+max)/7)*7},(_,i)=>{const d=i-shift+1;return d<1||d>max?'<div class="day dim"></div>':'<div class="day"><strong>'+d+'</strong>'+rows.filter(r=>Number(r.date.slice(-2))===d).map(r=>'<button class="mini" data-edit="'+esc(r.id)+'" data-module="'+esc(r.module)+'">'+esc(r.name)+'</button>').join('')+'</div>'}).join('');
 return heading('Kalender Terpadu','Jadwal lintas modul dalam organisasi.',button('Buat aktivitas','data-action="activity"','plus',true))+panel(label,num(rows.length)+' agenda terjadwal','<div class="cal">'+['Sen','Sel','Rab','Kam','Jum','Sab','Min'].map(d=>'<div class="cal-head">'+d+'</div>').join('')+cells+'</div>','<div class="actions">'+button('‹','data-month="-1" aria-label="Bulan sebelumnya"')+button('›','data-month="1" aria-label="Bulan berikutnya"')+'</div>');
}
const descriptions={pipeline:'Kelola peluang kerja sama dengan perusahaan, instansi, lembaga, rumah sakit, dokter, dan bidan rujukan.',leads:'Catat sumber lead, hubungkan ke campaign, dan pantau tindak lanjut.',canvass:'Rencanakan pendekatan dan kunjungan ke calon mitra B2B dan mitra rujukan.',visits:'Catat hasil kunjungan ke mitra, PIC, dan tindak lanjut.',digital:'Kelola pekerjaan digital dan hubungkan aktivitas ke campaign.',social:'Rencanakan konten media sosial, PIC, dan tanggal tayang.',articles:'Kelola penulisan, review, dan publikasi artikel website.',promo:'Atur jadwal campaign dan lihat aktivitas yang terhubung.',video:'Kelola brief, jadwal syuting, dan produksi video.',events:'Rencanakan aktivasi dan tindak lanjut acara.',pkrs:'Jadwalkan edukasi kesehatan dan kegiatan PKRS.',mcu:'Kelola jadwal dan koordinasi MCU onsite.',tasks:'Delegasikan tugas ke peran tim dan pantau tenggatnya.'};
function recordView(){
 const id=page,title=mod(id)[1],rows=records(id);
 return heading(title,descriptions[id]||'Kelola aktivitas organisasi dalam modul ini.',button(id==='tasks'?'Delegasikan tugas':id==='promo'?'Tambah campaign':'Tambah catatan','data-action="new"','plus',true))+panel('Daftar aktivitas',num(rows.length)+' catatan', '<div class="filters"><input id="query" type="search" aria-label="Cari catatan" placeholder="Cari catatan…" value="'+esc(query)+'"><select id="statusFilter" aria-label="Filter status">'+options([['','Semua status'],...statuses],statusFilter)+'</select></div><div id="recordResults">'+recordResults()+'</div>');
}
function recordResults(){
 const id=page,rows=records(id).filter(r=>(!statusFilter||r.status===statusFilter)&&[r.name,r.owner,r.source,r.partnerType,r.referralType,campaigns()[r.campaign]].join(' ').toLowerCase().includes(query.toLowerCase()));
 const action=r=>'data-edit="'+esc(r.id)+'" data-module="'+esc(id)+'"';
 return rows.length?'<div class="tablewrap"><table><thead><tr><th>Aktivitas</th><th>PIC</th><th>Tanggal</th><th>Status</th><th>Campaign</th>'+'</tr></thead><tbody>'+rows.map(r=>'<tr><td><button class="rowbtn" '+action(r)+'>'+esc(r.name)+'</button></td><td>'+esc(r.owner)+'</td><td data-sort-value="'+esc(r.dispositionId&&r.noDeadline?'':r.date)+'">'+(r.dispositionId&&r.noDeadline?'Tanpa tenggat':fmt(r.date))+'</td><td>'+pill(r.status)+'</td><td>'+esc(campaigns()[r.campaign]||'–')+'</td>'+'</tr>').join('')+'</tbody></table></div>':'<div class="empty">Belum ada catatan yang cocok.</div>';
}
const leadViews=[
 ['active','Lead masuk atau tindakan bulan ini'],
 ['new','Lead baru · Tanggal event'],
 ['converted','Konversi / sales · Tanggal tindakan dan billing terisi'],
 ['all','Seluruh riwayat']
];
const leadFunnels=['Terjadwal','Diproses','Selesai','Lead baru','Follow-up','Booking','Visit awal','Tindakan','Tidak lanjut'];
const leadDateLimits='min="1900-01-01" max="2100-12-31"';
let leadState={month:fixedDate.slice(0,7),campaign:'',view:'active'};
const inLeadMonth=(date,month)=>typeof date==='string'&&date.slice(0,7)===month;
const hasBilling=r=>typeof r.billing==='number'&&Number.isFinite(r.billing);
function leadMonthlyRows(month){
 const labels=campaigns();
 const leads=records('leads');
 const costs=data().leadCosts?.[month]||{};
 const rows=Object.entries(labels).map(([id,name])=>({id,name}));
 for(const id of new Set(leads.map(r=>r.campaign||'none'))){
  if(!Object.hasOwn(labels,id))rows.push({id,name:id==='none'?'Tanpa campaign':'Campaign tidak ditemukan'});
 }
 return rows.map(({id,name})=>{
  const own=leads.filter(r=>(r.campaign||'none')===id);
  const newLeads=own.filter(r=>inLeadMonth(r.date,month));
  const converted=own.filter(r=>inLeadMonth(r.treatmentDate,month)&&hasBilling(r));
  const objective=records('promo').find(r=>(r.campaign||r.id)===id)?.objective;
  return {id,name,objective,newLeads,converted,cost:costs[id],sales:converted.reduce((sum,r)=>sum+r.billing,0)};
 });
}
function leadMetric(value,kind,campaign,description){
 return '<button class="rowbtn numeric" data-lead-view="'+kind+'" data-lead-campaign="'+esc(campaign)+'" aria-label="'+esc(description+' · '+value)+'">'+esc(value)+'</button>';
}
function leadsView(){
 const labels=campaigns();
 const monthLabel=new Intl.DateTimeFormat('id-ID',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(leadState.month+'-01T00:00:00Z'));
 const monthly=leadMonthlyRows(leadState.month);
 const rows=monthly.filter(r=>!leadState.campaign||r.id===leadState.campaign);
 const n=rows.reduce((s,r)=>s+r.newLeads.length,0),c=rows.reduce((s,r)=>s+r.converted.length,0);
 const sales=rows.reduce((s,r)=>s+r.sales,0);
 const costs=rows.filter(r=>r.cost!==undefined);
 const filters='<div class="filters lead-filters">'+label('Bulan laporan','<input id="leadMonth" type="month" value="'+leadState.month+'" min="1900-01" max="2100-12">')+label('Campaign','<select id="leadCampaign">'+options([['','Semua campaign'],...monthly.map(r=>[r.id,r.name])],leadState.campaign)+'</select>')+'</div>';
 const cards=[
  ['Lead baru',num(n),'Tanggal event','people','new'],
  ['Konversi',num(c),'Tindakan dengan billing terisi','sales','converted'],
  ['Sales',money(sales),'Billing tindakan pada bulan ini','money','converted'],
  ['Cost tercatat',costs.length?money(costs.reduce((s,r)=>s+r.cost,0)):'–',costs.length+' dari '+rows.length+' baris memiliki biaya','money','']
 ].map(([title,val,detail,ic,view])=>{
  const body='<div class="metric-top">'+title+'<span class="tile-icon blue">'+icon(ic)+'</span></div><b>'+val+'</b><div class="metric-foot">'+detail+'</div>';
  return view?'<button class="card metric" data-lead-view="'+view+'" data-lead-campaign="'+esc(leadState.campaign)+'">'+body+'</button>':'<div class="card metric">'+body+'</div>';
 }).join('');
 const tbody=rows.map(r=>'<tr><td>'+esc(r.name)+'</td><td>'+esc(r.objective||'–')+'</td><td>'+
 (Object.hasOwn(labels,r.id)?'<button class="rowbtn numeric" data-lead-cost="'+esc(r.id)+'" aria-label="'+esc('Atur cost '+r.name)+'">'+(r.cost===undefined?'Isi cost':money(r.cost))+'</button>':'–')+'</td><td>'+
 leadMetric(num(r.newLeads.length),'new',r.id,'Lihat lead baru '+r.name)+'</td><td>'+
 leadMetric(num(r.converted.length),'converted',r.id,'Lihat konversi '+r.name)+'</td><td>'+
 leadMetric(money(r.sales),'converted',r.id,'Lihat rincian sales '+r.name)+'</td></tr>').join('');
 const leadFilters='<div class="filters lead-filters">'+label('Tampilkan','<select id="leadView">'+options(leadViews,leadState.view)+'</select>')+label('Cari lead','<input type="search" id="leadQuery" placeholder="Nama, funnel, channel, atau sumber" value="'+esc(query)+'">')+'</div>';
 return heading('Leads Tracking','Catat lead hingga tindakan dan billing.',button('Tambah lead','data-action="new"','plus',true))+
 filters+'<section class="metrics" aria-label="Ringkasan Leads Tracking">'+cards+'</section><div class="list">'+
 panel('Dashboard Campaign',monthLabel+' · Klik angka untuk melihat catatan penyusunnya.',table(['Campaign','Objektif','Cost','Leads','Konversi','Sales'],tbody||'<tr><td colspan="6">Belum ada campaign. Tambahkan melalui Jadwal Campaign Promo.</td></tr>'))+
 '<div id="leadList" tabindex="-1">'+panel('Daftar Leads','Klik nama lead untuk membuka riwayatnya.',leadFilters+'<div id="leadResults">'+leadResults()+'</div>')+'</div></div>';
}
function leadResults(){
 const {month,campaign,view}=leadState;
 const needle=query.trim().toLowerCase();
 const labels=campaigns();
 const leads=records('leads').filter(r=>{
  if(campaign&&(r.campaign||'none')!==campaign)return false;
  const added=inLeadMonth(r.date,month), treated=inLeadMonth(r.treatmentDate,month);
  if(view==='active'&&!added&&!treated)return false;
  if(view==='new'&&!added)return false;
  if(view==='converted'&&!(treated&&hasBilling(r)))return false;
  return [r.name,r.status,r.channel,r.source,r.segment,labels[r.campaign]].join(' ').toLowerCase().includes(needle);
 });
 const rows=leads.map(r=>'<tr><td><button class="rowbtn" data-edit="'+esc(r.id)+'" data-module="leads">'+esc(r.name)+'</button></td><td>'+esc(labels[r.campaign]||'–')+'</td><td>'+fmt(r.date)+'</td><td>'+fmt(r.followUpDate)+'</td><td>'+fmt(r.visitDate)+'</td><td>'+fmt(r.treatmentDate)+'</td><td>'+pill(r.status||'–')+'</td><td class="numeric">'+(hasBilling(r)?money(r.billing):'–')+'</td></tr>').join('');
 return '<p class="sub lead-count" role="status">'+num(leads.length)+' catatan</p>'+table(['Nama lead','Campaign','Tanggal event','Tgl. follow-up','Visit awal','Tindakan','Funnel','Billing'],rows||'<tr><td colspan="8">Tidak ada lead yang cocok.</td></tr>');
}
function leadForm(r){
 const identity=label('Nama lead',input('name',r?.name,'text','required maxlength="140"'))+
 label('Nomor telepon',input('phone',r?.phone,'tel','maxlength="40"'))+
 label('Tanggal event / lead masuk',input('date',r?.date||fixedDate,'date','required '+leadDateLimits))+
 label('Campaign',select('campaign',[['','Tanpa campaign'],...Object.entries(campaigns())],r?.campaign||''))+
 label('Channel',input('channel',r?.channel,'text','maxlength="80"'))+
 label('Source',input('source',r?.source,'text','maxlength="80"'))+
 label('Segmen',input('segment',r?.segment,'text','maxlength="80"'))+
 label('Funnel',input('status',r?.status||'Lead baru','text','required maxlength="80" list="leadFunnels"'))+
 '<datalist id="leadFunnels">'+options([...new Set([...leadFunnels,...records('leads').map(x=>x.status).filter(Boolean)])])+'</datalist>';
 const journey=label('Tanggal follow-up',input('followUpDate',r?.followUpDate,'date',leadDateLimits))+
 label('Hasil follow-up',input('followUpResult',r?.followUpResult,'text','maxlength="240"'))+
 label('Tanggal visit awal',input('visitDate',r?.visitDate,'date',leadDateLimits))+
 label('Tanggal tindakan',input('treatmentDate',r?.treatmentDate,'date',leadDateLimits))+
 label('Rencana tanggal kontrol',input('controlDate',r?.controlDate,'date',leadDateLimits))+
 label('Rencana tindakan',input('treatmentPlan',r?.treatmentPlan,'text','maxlength="240"'));
 const followups=label('FU 1',input('followUp1',r?.followUp1,'text','maxlength="240"'))+
 label('FU 2',input('followUp2',r?.followUp2,'text','maxlength="240"'))+
 label('FU 3 (setelah kunjungan)',input('followUp3',r?.followUp3,'text','maxlength="240"'));
 const billing=label('Billing (Rp)',input('billing',r?.billing,'number','min="0" max="1000000000000" step="1"'))+
 '<p class="sub">Lead dihitung sebagai konversi jika tanggal tindakan dan billing terisi. Kosongkan billing jika nominal belum tercatat.</p>';
 const group=(title,fields)=>'<fieldset class="lead-fields"><legend>'+title+'</legend>'+fields+'</fieldset>';
 return group('Identitas dan sumber',identity)+group('Follow-up dan kunjungan',journey)+group('Riwayat follow-up',followups)+
 group('Billing dan catatan',billing+'<label class="wide">Catatan<textarea name="note" maxlength="700">'+esc(r?.note)+'</textarea></label>');
}
function editLeadCost(id){
 const name=campaigns()[id];
 if(!allowed(mod('leads'))||!name)return;
 show('Cost campaign',form('leadcost',
  '<p class="sub">'+esc(name)+' · '+esc(leadState.month)+'</p>'+
  label('Cost (Rp)',input('cost',data().leadCosts?.[leadState.month]?.[id],'number','min="0" max="1000000000000" step="1"'))+
  '<p class="sub">Kosongkan jika biaya belum tercatat.</p>',
  'Simpan','data-id="'+esc(id)+'" data-month="'+leadState.month+'"'));
}

function adsView(conversion){
 const titles=conversion?['Campaign','Leads','Booking','Konversi','Biaya per booking']:['Campaign','Anggaran','Belanja','Sisa Anggaran','Pemakaian'];
 const rows=data().ads.map(a=>'<tr><td><button class="rowbtn" data-ads="'+a.id+'">'+esc(a.name)+'</button></td>'+ (conversion?[num(a.leads),num(a.booking),percent(a.booking,a.leads),a.booking?money(Math.round(a.spend/a.booking)):'–']:[money(a.budget),money(a.spend),money(a.budget-a.spend),percent(a.spend,a.budget)]).map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('');
 return heading(mod(page)[1],conversion?'Pantau konversi dari lead menjadi booking.':'Bandingkan realisasi dengan anggaran tiap campaign.',button('Tambah iklan','data-action="newads"','plus',true))+panel('Kinerja Campaign','November 2026',table(titles,rows));
}
function table(titles,rows){
 return '<div class="tablewrap"><table><thead><tr>'+titles.map(t=>'<th>'+esc(t)+'</th>').join('')+'</tr></thead><tbody>'+rows+'</tbody></table></div>';
}
let campaignFilter='';
function reportView(analysis){
 const campaignEntries=Object.entries(campaigns());
 const [from,to]=period==='Harian'?[fixedDate,fixedDate]:period==='Mingguan'?[fixedDate,'2026-11-22']:['2026-11-01','2026-11-30'];
 const rows=campaignEntries.filter(([id])=>!campaignFilter||id===campaignFilter).map(([id,name])=>{
  const linked=[...planIds,'leads','pipeline',...data().custom.map(m=>m[0])].filter(m=>allowed(mod(m))).flatMap(m=>periodRows(m).filter(r=>r.campaign===id).map(r=>({...r,status:m==='pipeline'?b2b.stage(r):r.status,module:m})));
  const ads=data().ads.filter(a=>a.campaign===id);
  return {id,name,linked,ads,spend:ads.reduce((s,a)=>s+a.spend,0),budget:ads.reduce((s,a)=>s+a.budget,0),leads:ads.reduce((s,a)=>s+a.leads,0),bookings:ads.reduce((s,a)=>s+a.booking,0)};
 });
 const showAds=allowed(mod('spend'))||allowed(mod('conv'));
 const filters='<div class="filters"><select id="campaignFilter" aria-label="Filter campaign">'+options([['','Semua campaign'],...campaignEntries],campaignFilter)+'</select><select id="period" aria-label="Periode aktivitas">'+options(['Harian','Mingguan','Bulanan'],period)+'</select></div>';
 const body=analysis?'<div class="insights">'+rows.map(r=>'<div class="insight"><strong>'+esc(r.name)+'</strong><p class="sub">'+(showAds?'Konversi lead ke booking '+percent(r.bookings,r.leads)+' dari '+num(r.leads)+' lead iklan. Belanja '+percent(r.spend,r.budget)+' dari anggaran November. ':'')+num(r.linked.filter(x=>!['Selesai','Won','Lost'].includes(x.status)).length)+' catatan aktif dalam periode terpilih.</p></div>').join('')+'</div>':table(['Campaign','Catatan terkait','Selesai / Menang',...(showAds?['Belanja (Nov)','Lead Ads (Nov)','Booking Ads (Nov)']:[])],rows.map(r=>'<tr><td><button class="rowbtn" data-campaign="'+r.id+'">'+esc(r.name)+'</button></td><td>'+num(r.linked.length)+'</td><td>'+num(r.linked.filter(x=>['Selesai','Won'].includes(x.status)).length)+'</td>'+(showAds?'<td>'+money(r.spend)+'</td><td>'+num(r.leads)+'</td><td>'+num(r.bookings)+'</td>':'')+'</tr>').join(''));
 const details=campaignFilter?panel('Catatan Terhubung','Klik catatan untuk melihat detail dari modul asal.',table(['Aktivitas','Modul','Status'],rows.flatMap(r=>r.linked).map(r=>'<tr><td><button class="rowbtn" data-edit="'+esc(r.id)+'" data-module="'+esc(r.module)+'">'+esc(r.name)+'</button></td><td>'+esc(mod(r.module)[1])+'</td><td>'+pill(r.status)+'</td></tr>').join('')||'<tr><td colspan="3">Belum ada catatan di periode ini.</td></tr>')):'';
 return (analysis?'<div class="actions">'+button('Analisis Data Pasien',nav('visuals'))+'</div>':'')+heading(analysis?'Analisis Kinerja':'Pelaporan','Evaluasi campaign dengan data aktivitas, pipeline, dan iklan yang terhubung.',allowed(mod('leads'))?button('Dashboard Leads',nav('leads'),'people'):'')+'<div class="list">'+panel('Rekap Campaign',fmt(from)+' – '+fmt(to),filters+body)+details+'</div>';
}
function settings(){
 return heading('Pengaturan Modul','Aktifkan modul atau tambah modul sesuai kebutuhan organisasi.',button('Tambah modul','data-action="module"','plus',true))+panel('Modul Organisasi','Atur visibilitas menu untuk '+org().name+'.',[...allModules(),...data().custom].filter(m=>m[0]!=='overview'&&m[0]!=='settings').map(m=>'<div class="settings-row"><div><strong>'+esc(m[1])+'</strong><div class="sub">'+esc(m[3])+'</div></div><label><input type="checkbox" data-toggle-module="'+esc(m[0])+'" '+(!data().disabled.includes(m[0])?'checked':'')+'> Aktif</label></div>').join(''));
}
const modal=document.querySelector('#modal');
const labTariffs=createLabTariffs({records,data,heading,panel,button,table,esc,label,input,select,show,form,money,unique,page:()=>page,examOptions:()=>patientFields.labField().options});
const directory=createDirectory({render,sourcesPanel:()=>patientFields.sourcesPanel(),pendingEntries:()=>growth.referenceCandidates(),filterPanel:()=>growth.filterPanel(),matches:name=>growth.matches(name),badge:name=>growth.badge(name),records,data,heading,panel,button,table,esc,label,input,show,form,
 wide:()=>modal.classList.add('lead-dialog'),labPanel:labTariffs.referencePanel,enrichLab:rows=>patientFields.enrichLab(labTariffs.enrich(rows))});
function patientFieldsDisplay(v){return v===null||v===undefined?'—':Array.isArray(v)?v.join('; '):typeof v==='boolean'?v?'Ya':'Tidak':String(v)}
const analysisScope=createAnalysisScope({records,data,rows:()=>directory.patients(patientData.all()),references:directory.entries,heading,panel,button,esc,show,form,money,unique,isManager:()=>true,actor:()=>previewRole});
const analysisRows=()=>patientFields.hydrate(analysisScope.filter(directory.patients(patientData.all())));
const patientData=createPatients({analysisFilter:analysisScope.filter,records,data,heading,panel,button,table,esc,show,form,fmt,money,options,unique,enrich:directory.patients,previewEnrich:labTariffs.enrich,customFields:()=>patientFields.fields(),readCustom:(r,f)=>f?patientFields.valueFor(r,f):null,formatCustom:patientFieldsDisplay,writeCustomBatch:items=>patientFields.putBatch(items),putReferences:directory.put,references:directory.entries,detail:row=>patientFields.detail(row),actor:()=>previewRole,
  demo:true,persistentDemo:true,wide:()=>modal.classList.add('lead-dialog')});
const patientFields=createPatientFields({drawer:()=>{modal.classList.remove('lead-dialog');modal.classList.add('ds-drawer');},analysisFilter:analysisScope.filter,contributionAction:row=>team.patientAction(row)+growth.patientCard(row),records,data,heading,panel,button,table,label,input,select,options,esc,show,form,fmt,unique,rows:()=>directory.patients(patientData.all()),labAutomatic:row=>labTariffs.enrich([row])[0][14],labExplain:labTariffs.explain,goto,close:()=>modal.close(),actor:()=>previewRole,wide:()=>modal.classList.add('lead-dialog')});
const team=createTeam({analysisFilter:analysisScope.filter,rows:()=>patientFields.hydrate(directory.patients(patientData.all())),customFields:()=>patientFields.fields().filter(f=>f.scope!=='program'),records,data,heading,panel,button,table,label,input,select,esc,show,form,money,unique,render,goto,toast,scope:patientScope,actor:()=>previewRole,isManager:()=>true,currentUser:()=>null,demo:true,page:()=>page,patientDetail:row=>row&&patientFields.detail(row),wide:()=>modal.classList.add('lead-dialog')});
const growth=createGrowth({demo:true,heading,records,data,esc,button,panel,table,label,input,select,form,show,money,team,rows:()=>patientFields.hydrate(directory.patients(patientData.all())),patient:row=>patientFields.detail(row),isManager:()=>true,actor:()=>previewRole,analysisFilter:analysisScope.filter,currentPic:()=>team.currentPic(),render,toast,wide:()=>modal.classList.add('lead-dialog')});
const workspace=createWorkspace({ucc:scope=>growth.uccView(scope),team,records,rows:analysisRows,scope:patientScope,org:()=>org().name,demo:true,esc,button,panel,table,money,heading,render,today:()=>fixedDate,stage:r=>b2b.stage(r),patient:r=>patientFields.detail(r),partner:id=>partnerPatients.detailByKey(id),pipeline:id=>b2b.detailById(id),agreement:id=>{operations.click({ops:'detail',opsId:id});modal.classList.add('lead-dialog')},record:(module,id)=>edit(module,id)});

const targets=createTargets({rows:analysisRows,customFields:()=>patientFields.fields().filter(f=>f.scope!=='program'),records,data,heading,panel,button,table,label,input,select,esc,show,form,money,unique,render,patientDetail:row=>row&&patientFields.detail(row),scope:patientScope,actor:()=>previewRole,wide:()=>modal.classList.add('lead-dialog')});
const demoVisualRows=memoizeBounded((rows,revision,fields)=>patientFields.hydrate(directory.patients(rows)),1);
const demoVisualSegments=memoizeBounded((rows,revision)=>growth.analyticsRows(rows),1);
const visuals=createVisuals({isActive:()=>page==='visuals',enrichSegments:rows=>demoVisualSegments(rows,demoProjectionRevision),scopeRows:analysisScope.filter,render,patientDetail:row=>row&&patientFields.detail(row),rows:()=>demoVisualRows(patientData.all(),demoProjectionRevision,JSON.stringify(patientFields.allFields())),customFields:()=>patientFields.fields().filter(f=>f.scope!=='program'),records,data,heading,panel,button,table,label,input,select,options,esc,show,form,money,unique,
 wide:()=>modal.classList.add('lead-dialog')});
const partnerPatients=createPartnerPatients({periodControls:()=>growth.periodControls(),periodRows:rows=>growth.periodRows(rows),filterPanel:()=>growth.filterPanel(),matches:name=>growth.matches(name),badge:name=>growth.badge(name),marketingAccounts:team.staff,rows:()=>analysisScope.filter(directory.patients(patientData.all())),profiles:()=>records('partners'),data,
 heading,panel,button,table,esc,fmt,money,options,show,label,input,select,form,
 agreements:()=>allowed(mod('pks'))?records('pks'):[],setReferenceType:directory.setType,wide:()=>modal.classList.add('lead-dialog')});
const b2b=createB2B({profileEditor:partnerPatients.editor,records,data,active:id=>allowed(mod(id)),heading,panel,button,table,label,input,select,options,esc,fmt,
  show,showWide:(title,body)=>{show(title,body);modal.classList.add('lead-dialog')},form,today:()=>fixedDate,unique,campaigns,
  newReferral:id=>operations.newReferral(id),newMCU:id=>edit('mcu',undefined,id)
});
const documentScope=()=> 'demo:'+patientScope();
const patientPayers=()=>[...new Set(patientData.all().map(r=>String(r[9]||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
const dispositions=createDispositions({records,data,heading,panel,button,table,label,input,select,esc,fmt,show,form,unique,today:()=>fixedDate,documentScope,render,toast,wide:()=>modal.classList.add('lead-dialog')});
const operations=createOperations({documentScope,patientPayers,wide:()=>modal.classList.add('lead-dialog'),allowed,mod,records,data,heading,panel,button,table,label,input,select,options,esc,fmt,show,form,render,
  today:()=>fixedDate,unique,campaigns,statuses,stages,
  referralContext:b2b.referralContext,
  modules:()=>['leads','promo','social','pipeline',...planIds.filter(id=>!['promo','social'].includes(id)),...data().custom.map(m=>m[0])]
});
function show(title,body){
 modal.classList.remove('lead-dialog','ds-drawer');
 modal.innerHTML='<div class="modalhead"><h2 id="modal-title">'+esc(title)+'</h2><button type="button" class="iconbtn" aria-label="Tutup" data-action="close">'+icon('close')+'</button></div>'+body+'<p id="cloudError" role="alert"></p>';
 if(!modal.open) modal.showModal();
}
function form(kind,fields,submit='Simpan',meta=''){
 return '<form class="form" data-form="'+kind+'" '+meta+'>'+fields+'<div class="actions">'+button('Batal','data-action="close"')+'<button class="btn primary">'+esc(submit)+'</button></div></form>';
}
function label(l,content){return '<label>'+esc(l)+content+'</label>'}
function input(name,val='',type='text',extra=''){return '<input name="'+name+'" type="'+type+'" value="'+esc(val)+'" '+extra+'>'}
function select(name,items,value,extra=''){return '<select name="'+name+'" '+extra+'>'+options(items,value)+'</select>'}
function edit(id,recordId,opportunityId){
 const m=mod(id);if(!allowed(m))return;
 if(id==='pipeline')return b2b.edit(recordId);
 const r=records(id).find(row=>row.id===recordId);
 if(recordId&&!r)return;
 if(id==='tasks'&&r?.dispositionId){if(allowed(mod('dispositions')))return dispositions.editor(r.dispositionId);toast('Aktifkan menu Surat Disposisi untuk memperbarui tugas ini.');return}
 if(id==='leads'){
  show(r?'Edit lead':'Tambah lead',form('record',leadForm(r),'Simpan','data-module="leads" data-id="'+esc(r?.id||'')+'"'));
  modal.classList.add('lead-dialog');
  return;
 }
 const activityName=id==='tasks'?'Nama tugas':'Nama catatan';
 const mcuLink=id==='mcu'?b2b.mcuContext(opportunityId||r?.opportunityId):null;
 if(opportunityId&&(!mcuLink||mcuLink.closed))return;
 const mcuFields=id==='mcu'?(mcuLink?'<p class="sub">Peluang B2B · '+esc(mcuLink.partner)+' · '+esc(mcuLink.title)+'</p>':'')+
  label('Jumlah peserta aktual',input('participants',r?.participants,'number','min="0" max="999999" step="1"')):'';
 const assigneeField=id==='tasks'?label('Nama PIC (opsional)',input('assignee',r?.owner,'text','maxlength="80"')):'';
 show((r?'Edit ':'Tambah ')+m[1],form('record',label(activityName,input('name',r?.name??mcuLink?.title,'text','required maxlength="140"'))+assigneeField+mcuFields+label('Tanggal',input('date',r?.date||fixedDate,'date','required min="1900-01-01" max="2100-12-31"'))+label('Status',select('status',statuses,r?.status))+(id==='promo'?'':label('Campaign terkait',select('campaign',[['','Pilih campaign'],...Object.entries(campaigns())],r?.campaign||'')))+(id==='promo'?label('Objektif',input('objective',r?.objective,'text','maxlength="80"')):'')+label('Catatan / Tindak lanjut','<textarea name="note" maxlength="700">'+esc(r?.note)+'</textarea>'),'Simpan','data-module="'+id+'" data-id="'+esc(r?.id||'')+'" data-opportunity-id="'+esc(opportunityId||'')+'"'));
}
function editAds(id){
 const a=data().ads.find(r=>r.id===id);
 show(a?'Edit kinerja iklan':'Tambah iklan',form('ads',label('Nama iklan',input('name',a?.name,'text','required maxlength="140"'))+label('Campaign terkait',select('campaign',[['','Pilih campaign'],...Object.entries(campaigns())],a?.campaign,'required'))+['budget','spend','leads','booking'].map((f,i)=>label(['Anggaran (Rp)','Realisasi (Rp)','Lead iklan','Booking'][i],input(f,a?.[f]??0,'number','required min="0" max="1000000000000" step="1"'))).join('')+'<p class="sub" id="ads-error" aria-live="polite"></p>','Simpan','data-id="'+esc(a?.id||'')+'"'));
}
function action(name){
 if(name==='sidebar-collapse'){document.body.dataset.sidebar=document.body.dataset.sidebar==='compact'?'full':'compact';return;}

 if(name==='menu'){document.querySelector('#sidebar').classList.toggle('open');return}
 if(name==='close'){modal.close();return}
 if(name==='cohort-load'){
  show('Muat Excel Cohort',form('cohort-load',
   '<p class="sub">Unduh workbook dari OneDrive lalu pilih file Excel. Data diproses di tab ini, dan akan hilang saat tab ditutup atau halaman dimuat ulang.</p>'+
   label('Workbook Excel','<input name="workbook" type="file" accept=".xlsx" required>'),'Muat data'));
  return;
 }
 if(name==='cohort-exit'){
  cohortOrg=null;cohortMonth='';fixedDate='2026-11-16';
  modal.close();reset();toast('Kembali ke data simulasi.');
  return;
 }
 if(name==='org'&&cohortOrg){
  show('Sesi data Cohort','<p class="sub">Workbook aktif hanya di tab ini.</p><div class="actions">'+
   button('Kembali ke simulasi','data-action="cohort-exit"')+'</div>');
  return;
 }
 if(name==='org'){
  show('Organisasi',form('org',label('Pilih organisasi demo',select('org',state.orgs.map(o=>[o.id,o.name]),state.org)),'Buka organisasi')+'<div style="margin-top:12px">'+button('Daftarkan organisasi demo','data-action="register"','plus')+'</div>');
 }
 if(name==='register')show('Daftarkan Organisasi',form('register','<p class="sub">Buat ruang kerja demo baru dengan catatan awal kosong. Ruang kerja dibuka dengan akses Manager.</p>'+label('Nama organisasi / rumah sakit',input('name','','text','required maxlength="60"')),'Buat ruang kerja'));
 if(name==='activity'){
  const choices=[...planIds,'pipeline','leads',...data().custom.map(m=>m[0])].filter(id=>allowed(mod(id))).map(id=>[id,mod(id)[1]]);
  show('Buat Aktivitas',choices.length?form('activity',label('Modul',select('module',choices,'')),'Lanjutkan'):'<p class="sub">Aktifkan modul aktivitas di pengaturan organisasi.</p>');
 }
 if(name==='new')edit(page);
 if(name==='newads')editAds();
 if(name==='module')show('Tambah Modul',form('module',label('Nama modul',input('name','','text','required maxlength="60"')),'Tambah modul'));
 if(name==='notifications')show('Notifikasi Email',form('email','<p class="sub">Simulasi pengingat tenggat tugas dan agenda. '+(cohortOrg?'Perubahan berlaku selama sesi Cohort.':'Perubahan pengaturan tersimpan di browser ini.')+'</p>'+label('Email tujuan',input('email',data().email,'email','maxlength="140"'))+'<label class="check"><input type="checkbox" name="enabled" '+(data().emailOn?'checked':'')+'> Aktifkan pengingat email demo</label>','Simpan preferensi'));
}
function reset(){leadState={month:fixedDate.slice(0,7),campaign:'',view:'active'};period='Bulanan';chartType='out';calendarMonth='2026-11';campaignFilter='';goto('overview')}
function unique(){return Date.now().toString(36)+Math.random().toString(36).slice(2,9)}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.pfield){patientFields.click(b.dataset);return}
 if(b.dataset.disposition){dispositions.click(b.dataset);return}
 if(b.dataset.partnerPatients){partnerPatients.click(b.dataset);return}
 if(b.dataset.labTariff){labTariffs.click(b.dataset);return}
 if(b.dataset.growth){growth.click(b.dataset);return}
 if(b.dataset.directory){directory.click(b.dataset);return}
 if(b.dataset.workspace){workspace.click(b.dataset);return}
 if(b.dataset.team){team.click(b.dataset);return}
 if(b.dataset.target){targets.click(b.dataset);return}
 if(b.dataset.visual){visuals.click(b.dataset);return}
 if(b.dataset.analysisScope){analysisScope.detail();return}
 if(b.dataset.patients){patientData.click(b.dataset);return}
 if(b.dataset.b2b){b2b.click(b.dataset);return}
 if(b.dataset.ops){operations.click(b.dataset);if(['import','detail'].includes(b.dataset.ops))modal.classList.add('lead-dialog');return}
 if(b.dataset.nav)goto(b.dataset.nav);
 if(b.dataset.action)action(b.dataset.action);
 if(b.dataset.edit)edit(b.dataset.module,b.dataset.edit);
 if(b.dataset.ads)editAds(b.dataset.ads);
 if(b.dataset.leadCost)editLeadCost(b.dataset.leadCost);
 if(b.dataset.leadView){
  leadState.view=b.dataset.leadView;
  leadState.campaign=b.dataset.leadCampaign;
  query='';
  render();
  document.querySelector('#leadList').focus();
 }
 if(b.dataset.chart){chartType=b.dataset.chart;render()}
 if(b.dataset.campaign){campaignFilter=b.dataset.campaign;render()}
 if(b.dataset.month){
  const [y,m]=calendarMonth.split('-').map(Number);
  calendarMonth=new Date(Date.UTC(y,m-1+Number(b.dataset.month),1)).toISOString().slice(0,7);render();
 }
});
document.addEventListener('input',e=>{
 if(e.target.hasAttribute('data-procedure-name')){patientFields.change(e.target);return}
 if(['ops-pks','disposition-save'].includes(e.target.form?.dataset.form)&&e.target.id!=='source-document')e.target.dataset.edited='true';
 if(e.target.id==='disposition-search'){dispositions.change(e.target);return}
 if(partnerPatients.change(e.target))return;
 if(e.target.id==='field-search'){patientFields.change(e.target);return;}
 if(e.target.id==='directory-query'){directory.change(e.target);return}
 if(growth.change(e.target)||workspace.change(e.target)||team.change(e.target)||targets.change(e.target)||visuals.change(e.target))return;
 if(e.target.id==='patients-query'){patientData.change(e.target);return}
 if(e.target.id==='b2b-query'){b2b.change(e.target);return}
 if(e.target.id==='leadQuery'){
  query=e.target.value;
  document.querySelector('#leadResults').innerHTML=leadResults();
 }
 if(e.target.id==='query'){query=e.target.value;document.querySelector('#recordResults').innerHTML=recordResults()}
 if(e.target.name==='email'||e.target.name==='enabled'){
  const f=e.target.form;if(f?.dataset.form==='email')f.elements.email.required=f.elements.enabled.checked;
 }
});
document.addEventListener('change',async e=>{
 const t=e.target;
 if(t.id==='cohort-month'&&cohortOrg?.workbook.availableMonths.includes(t.value)){
  cohortMonth=t.value;patientFilters={};render();document.querySelector('#cohort-month')?.focus();return;
 }
 if(growth.change(t)||workspace.change(t)||patientFields.change(t)||await dispositions.change(t)||partnerPatients.change(t)||await directory.change(t)||team.change(t)||targets.change(t)||visuals.change(t)||await patientData.change(t)||b2b.change(t)||await operations.change(t))return;
 if(t.id==='leadMonth'&&t.value&&t.validity.valid){
  leadState.month=t.value;
  render();document.querySelector('#leadMonth').focus();
 }
 if(t.id==='leadCampaign'){leadState.campaign=t.value;render();document.querySelector('#leadCampaign').focus()}
 if(t.id==='leadView'){leadState.view=t.value;document.querySelector('#leadResults').innerHTML=leadResults()}
 if(t.id==='period'){period=t.value;render();document.querySelector('#period')?.focus()}
 if(t.id==='campaignFilter'){campaignFilter=t.value;render();document.querySelector('#campaignFilter')?.focus()}
 if(t.id==='statusFilter'){statusFilter=t.value;document.querySelector('#recordResults').innerHTML=recordResults()}
 if(t.dataset.patientFilter){patientFilters[t.dataset.patientFilter]=t.value;render();document.querySelector('[data-patient-filter="'+t.dataset.patientFilter+'"]')?.focus()}
 if(t.dataset.toggleModule){
  const id=t.dataset.toggleModule;
  data().disabled=t.checked?data().disabled.filter(x=>x!==id):[...data().disabled,id];
  save();render();document.querySelector('[data-toggle-module="'+id+'"]')?.focus();toast(t.checked?'Modul diaktifkan.':'Modul dinonaktifkan.');
 }
});
document.addEventListener('submit',async e=>{
 const f=e.target,kind=f.dataset.form;if(!kind)return;e.preventDefault();
 const v=Object.fromEntries(new FormData(f));
 if(kind==='cohort-load'){
  if(cohortLoading)return;
  const submit=f.querySelector('button.primary'),error=modal.querySelector('#cloudError');
  error.textContent='';cohortLoading=true;submit.disabled=true;submit.textContent='Membaca Excel…';
  try{
   const workbook=await openCohortDemo(v.workbook);
   if(!modal.open||!f.isConnected)return;
   const nextCohort={name:'RS Ummi · Cohort',workbook,data:{records:workbook.records,leadCosts:{},disabled:[],custom:[],email:'',emailOn:false,ads:[],patients:{out:[],in:[]}}};
   await restoreDemoPatients('cohort:'+state.org,nextCohort.data);
   cohortOrg=nextCohort;
   fixedDate=workbook.latest;cohortMonth=workbook.availableMonths.at(-1);
   modal.close();reset();toast('Data Cohort dimuat untuk sesi ini.');
  }catch(err){if(f.isConnected)error.textContent=err.message}
  finally{cohortLoading=false;submit.disabled=false;submit.textContent='Muat data'}
  return;
 }
 if(kind==='analysis-scope-save'||kind.startsWith('growth-')||kind==='disposition-save'||kind.startsWith('partner-')||kind.startsWith('lab-tariff-')||kind.startsWith('directory-')||kind.startsWith('visual-')||kind.startsWith('target-')||kind.startsWith('team-')||kind.startsWith('patient-')||kind.startsWith('b2b-')||['ops-pks','ops-pks-link','ops-referral','ops-import'].includes(kind)){
  if(patientSaving||documentSaving)return;
  const isDocument=['ops-pks','disposition-save'].includes(kind),isPatient=kind==='analysis-scope-save'||kind.startsWith('growth-')||kind.startsWith('patient-')||kind.startsWith('team-'),targetData=data(),targetScope=patientScope(),submit=f.querySelector('button.primary');
  const previous=isPatient?structuredClone(targetData.records):null;
  const originalSubmitText=submit.textContent;
  if(isDocument){documentSaving=true;submit.disabled=true;submit.textContent='Menyimpan dokumen…'}
  if(isPatient){patientSaving=true;submit.disabled=true;submit.textContent='Menyimpan di browser…'}
  try{
   if(isPatient&&!patientStorageReady)throw Error('Data pasien tersimpan belum dapat dibaca. Muat ulang halaman setelah memeriksa izin penyimpanan situs.');
   const result=await (kind==='analysis-scope-save'?analysisScope:kind.startsWith('growth-')?growth:kind==='disposition-save'?dispositions:kind.startsWith('partner-')?partnerPatients:kind.startsWith('lab-tariff-')?labTariffs:kind.startsWith('directory-')?directory:kind.startsWith('visual-')?visuals:kind.startsWith('target-')?targets:kind.startsWith('team-')?team:['patient-upload','patient-undo'].includes(kind)?patientData:kind.startsWith('patient-')?patientFields:kind.startsWith('b2b-')?b2b:operations).mutate(f,v);
   if(result.pending)return;
   if(isPatient)await saveDemoPatients(targetScope,targetData);
   save();modal.close();goto(page==='my-workspace'?'my-workspace':result.page);if(result.patientKey)patientFields.detailByKey(result.patientKey);if(result.partnerKey)partnerPatients.detailByKey(result.partnerKey);if(result.opportunityId)b2b.detailById(result.opportunityId);toast(result.message);
  }catch(error){
   if(isPatient)targetData.records=previous;
   modal.querySelector('#cloudError').textContent=error.message;
  }finally{if(isDocument){documentSaving=false;submit.disabled=false;submit.textContent=originalSubmitText}if(isPatient){patientSaving=false;submit.disabled=false;submit.textContent=originalSubmitText}}
  return;
 }
 if(kind==='activity'){edit(v.module);return}
 if((['record','register','module','ads'].includes(kind))&&!v.name.trim()){
  f.elements.name.setCustomValidity('Isi nama.');f.elements.name.reportValidity();
  f.elements.name.addEventListener('input',()=>f.elements.name.setCustomValidity(''),{once:true});return;
 }
 if(kind==='org')state.org=v.org;
 if(kind==='register'){
  const id=unique();state.orgs.push({id,name:v.name.trim(),data:{records:{},disabled:[],custom:[],email:'',emailOn:false,ads:[],patients:{out:[],in:[]}}});state.org=id;
 }
 let newModule;
 if(kind==='module'){
  newModule='custom-'+unique();data().custom.push([newModule,v.name.trim(),'content','Modul Tambahan']);
 }
 if(kind==='email'){
  if(v.enabled&&!v.email){f.elements.email.required=true;f.elements.email.reportValidity();return}
  data().email=v.email.trim();data().emailOn=Boolean(v.enabled);
 }
 if(kind==='record'){
  const id=f.dataset.module;if(!allowed(mod(id)))return;
  const rows=records(id);
  const existing=rows.find(row=>row.id===f.dataset.id);
  const {assignee,...values}=v;
  const owner=assignee?.trim()||existing?.owner||previewRole;
  const r={id:existing?.id||unique(),...values,name:v.name.trim(),owner};
  if(id==='mcu'){
   const linked=f.dataset.opportunityId||existing?.opportunityId;
   const link=b2b.mcuContext(linked);
   const count=v.participants===''?null:Number(v.participants);
   const invalidLink=f.dataset.opportunityId&&(!link||link.closed);
   const invalidCount=count!==null&&(!Number.isInteger(count)||count<0||count>999999);
   const invalidCompletion=linked&&v.status==='Selesai'&&(link?.closed||!(count>0)||v.date>fixedDate);
   if(invalidLink||invalidCount||invalidCompletion){
    const error=invalidLink?'Peluang MCU tidak tersedia.':'Untuk MCU terhubung yang selesai, isi jumlah peserta aktual dan tanggal hingga hari ini.';
    modal.querySelector('#cloudError').textContent=error;
    return;
   }
   r.participants=count;
   if(linked)r.opportunityId=linked;
  }
  if(id==='promo')r.campaign=existing?.campaign||r.id;
  if(id==='leads')r.billing=v.billing?Number(v.billing):null;
  data().records[id]=existing?rows.map(row=>row.id===r.id?r:row):[...rows,r];
 }
 if(kind==='leadcost'){
  if(!allowed(mod('leads'))||!Object.hasOwn(campaigns(),f.dataset.id))return;
  const costs=data().leadCosts??={};
  const monthCosts=costs[f.dataset.month]??={};
  if(v.cost==='')delete monthCosts[f.dataset.id];
  else monthCosts[f.dataset.id]=Number(v.cost);
 }
 if(kind==='ads'){
  const a={id:f.dataset.id||unique(),...v,name:v.name.trim()};
  for(const k of ['budget','spend','leads','booking'])a[k]=Number(a[k]);
  if(a.booking>a.leads){document.querySelector('#ads-error').textContent='Jumlah booking tidak boleh melebihi jumlah lead iklan.';return}
  data().ads=f.dataset.id?data().ads.map(x=>x.id===a.id?a:x):[...data().ads,a];
 }
 save();modal.close();
 if(['org','register'].includes(kind))reset();
 else if(newModule)goto(newModule);
 else render();
 toast(kind==='email'?'Preferensi demo tersimpan.':'Perubahan tersimpan.');
});
installTableSorting({scope:data,context:()=>page,customSort:(table,column,descending)=>{
 if(table.closest('#patients-results')){patientData.sort(column,descending);return true}
 if(table.closest('.ds-rfm-table')){growth.sortRfm(column,descending);return true;}
 if(table.closest('#directory-results')){directory.sort(column,descending);return true}
 if(table.closest('#partner-detail-results')){partnerPatients.sortDetail(column,descending);return true}
 return false;
}});
document.getElementById('content').textContent='Memuat data pasien tersimpan…';
try{
 for(const organization of state.orgs)await restoreDemoPatients(organization.id,organization.data);
 patientStorageReady=true;
}catch(error){toast(error.message)}
render();
document.addEventListener('keydown',e=>{const b=e.target.closest?.('[role="tab"][data-workspace="tab"]');if(!b||!['ArrowRight','ArrowLeft','Home','End'].includes(e.key))return;const tabs=[...b.parentElement.querySelectorAll('[role="tab"]')],i=tabs.indexOf(b),next=e.key==='Home'?0:e.key==='End'?tabs.length-1:(i+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;e.preventDefault();workspace.click(tabs[next].dataset);});
installRuntutUI();
