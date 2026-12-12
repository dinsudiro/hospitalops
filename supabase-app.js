import {createPartnerStatistics} from './runtut-partner-statistics.js?v=20261212-responsive';
import {idleMilliseconds,createIdleGuard,installIdleGuard,mfaRequired,safeQrSource} from './runtut-security.js?v=20261210-security1';
import {memoizeBounded,delayedTask} from './runtut-performance.js?v=20261209-smooth1';
import {installRuntutUI} from './runtut-ui.js?v=20261210-patients1';
import {createAccountsUI} from './hospitalops-accounts.js?v=20261206-managed1';
import {validateAuthForm,authErrorMessage,authCallbackIssue,cleanAuthUrl} from './hospitalops-auth.js?v=20261211-read-cursor1';
import {installTableSorting} from './hospitalops-table-sort.js?v=20261209-smooth1';
import {createDispositions} from './hospitalops-dispositions.js?v=20261209-smooth1';
import {createPartnerPatients} from './hospitalops-partner-patients.js?v=20261211-rfm2';
import {createLabTariffs} from './hospitalops-lab-tariffs.js?v=20261211-design1';
import {createGrowth} from './runtut-growth.js?v=20261212-live9';
import {enrichPatientSources} from './hospitalops-patient-model.js?v=20261209-smooth1';
import {createDirectory,enrichPatients} from './hospitalops-directory.js?v=20261211-design1';
import {createWorkspace} from './hospitalops-workspace.js?v=20261209-smooth1';
import {createTeam} from './hospitalops-team.js?v=20261209-smooth1';
import {createTargets} from './hospitalops-targets.js?v=20261211-design1';
import {createVisuals} from './hospitalops-visuals.js?v=20261211-design1';
import {createPatientFields,patientExtraModules,extraEntity} from './hospitalops-patient-fields.js?v=20261211-design1';
import {createAnalysisScope} from './hospitalops-analysis-scope.js?v=20261211-design1';
import {createPatients} from './hospitalops-patients.js?v=20261212-server-import';
import { createOperations } from './hospitalops-operations.js?v=20261206-runtut1';
import { createB2B, pipelineStages } from './hospitalops-b2b.js';
import {
 mfaStatus, enrollMfa, verifyMfa, watchUser, login, register, logout, resetPassword, updatePassword, resendConfirmation, listOrganizations,
 createOrganization, joinOrganization, grantManager, loadOrganization, loadOrganizationPatients, loadPatientImportHistory, loadOverviewGroups, loadPatientTotals, loadPartnerStatistics, loadPartnerVisitPage, loadRfmSummary, loadFilteredPatientPage, previewPatientImport, saveServerPatientImport, undoServerPatientImport, entriesFromData, patientRecordKeys, withoutPatientRecords, saveModuleVisibility, saveChanges, manageStaffAccounts, resumePatientUpload, discardPatientUpload,
} from './supabase-client.js?v=20261212-server-import';

const drawings={
plus:'<path d="M12 5v14M5 12h14"/>',brand:'<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',home:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',tasks:'<rect x="4" y="4" width="16" height="17" rx="2"/><path d="m8 12 3 3 5-6M9 4V2h6v2"/>',sales:'<path d="M3 20h18M5 17V9m5 8V5m5 12v-5m5 5V3"/>',people:'<circle cx="9" cy="8" r="3"/><path d="M2 20v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2m2-16a3 3 0 0 1 0 6m0 4a4 4 0 0 1 4 4v2"/>',pin:'<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',digital:'<path d="m3 11 16-6v14L3 14zm4 4 2 5h4l-2-4m10-7v6"/>',content:'<path d="M5 3h11l3 3v15H5zM8 9h8m-8 4h8m-8 4h5"/>',video:'<rect x="3" y="5" width="13" height="14" rx="2"/><path d="m16 9 5-3v12l-5-3"/>',heart:'<path d="M20 5a5 5 0 0 0-7 0l-1 1-1-1a5 5 0 0 0-7 7l8 8 8-8a5 5 0 0 0 0-7z"/><path d="M7 12h2l2-3 2 6 2-3h2"/>',settings:'<circle cx="12" cy="12" r="3"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4M5 5l3 3m8 8 3 3M5 19l3-3m8-8 3-3"/><circle cx="12" cy="12" r="8"/>',chev:'<path d="m7 10 5 5 5-5"/>',arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>',bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 8-3 8h18s-3-1-3-8m-8 12h4"/>',menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',close:'<path d="m6 6 12 12M6 18 18 6"/>',flow:'<rect x="2" y="8" width="6" height="8" rx="1"/><rect x="16" y="8" width="6" height="8" rx="1"/><path d="M8 12h8"/>',money:'<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M6 12h1m10 0h1"/>'
};
function icon(name){return '<svg class="icon icon-'+name+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(drawings[name]||drawings.content)+'</svg>'}
const previewRole='Manager';
const modules=[
['overview','Ringkasan','home','Ruang kerja'],['my-workspace','Workspace','people','Ruang kerja'],['workspace-team','Workspace Team','sales','Ruang kerja'],['import-doc','Impor Dokumen','content','Ruang kerja'],['pks','PKS / MoU','content','Sales & Relasi'],['dispositions','Surat Disposisi','content','Sales & Relasi'],['calendar','Kalender Terpadu','calendar','Ruang kerja'],['tasks','Delegasi Tugas','tasks','Ruang kerja'],
['ucc','Ummi Care Club','people','Sales & Relasi'],['b2b-insights','Segmentasi Mitra','sales','Pelaporan & analisis'],['partners','Mitra B2B','people','Sales & Relasi'],['pipeline','Pipeline Sales B2B','sales','Sales & Relasi',[4,7]],['referrals','Rujukan Mitra','people','Sales & Relasi',[4,7]],['canvass','Canvassing','pin','Sales & Relasi',[4]],['visits','Laporan Visit','content','Sales & Relasi',[4,7]],
['digital','Digital Marketing','digital','Digital Marketing',[1,6]],['leads','Leads Tracking','people','Digital Marketing',[1,6]],['spend','Kontrol Ads Spend','money','Digital Marketing',[1,6]],['conv','Konversi Ads','sales','Digital Marketing',[1,6]],['social','Planner Media Sosial','calendar','Digital Marketing',[1,2,5,6]],['articles','Planner Artikel Website','content','Digital Marketing',[1,2,6]],['promo','Jadwal Campaign Promo','digital','Digital Marketing',[1,2,4,6,7]],['video','Planner Produksi Video','video','Digital Marketing',[1,2,5,6]],
['events','Event Activation','calendar','Program & layanan',[3,4,5,6,7]],['pkrs','Planner Promkes','heart','Program & layanan',[3,5,6]],['mcu','Jadwal MCU Onsite','brand','Program & layanan',[4,7]],['accounts','Kelola Akun Staf','people','Organisasi'],['directory','Ref Direktori','content','Organisasi'],['lab-tariffs','Tarif Lab B2B','money','Organisasi'],['patients','Data Pasien','people','Pelaporan & analisis',[4]],['targets','Monitoring Target','sales','Pelaporan & analisis'],['visuals','Visualisasi Data','sales','Pelaporan & analisis'],['report','Pelaporan','content','Pelaporan & analisis',[1,3,4,6,7]],['analysis','Analisis Kinerja','sales','Pelaporan & analisis',[1,6,7]],['patient-fields','Pengaturan Field & Formulir','settings','Organisasi'],['analysis-scope','Cakupan Analisis','settings','Organisasi'],['settings','Pengaturan Modul','settings','Organisasi',[]]
];
function campaigns(){return Object.fromEntries(records('promo').map(r=>[r.campaign||r.id,r.name]))}
const planIds=['canvass','visits','digital','social','articles','promo','video','events','pkrs','mcu','tasks'];
const stages=['Prospek','Kualifikasi','Proposal','Negosiasi','Menang'];
const statuses=['Terjadwal','Diproses','Selesai'];
let state={org:null,orgs:[],workspace:null};
let page='overview',period='Bulanan',chartType='out',query='',statusFilter='',patientFilters={},calendarMonth=currentDate().slice(0,7),toastTimer;
const org=()=>state.workspace;
const data=()=>org().data;
const mod=id=>[...modules,...data().custom].find(m=>m[0]===id);
const canAdmin=()=>['owner','manager'].includes(state.workspace?.role);
const staffMenus=['my-workspace','patients','partners','directory','calendar','tasks','pipeline','pks','events','pkrs','mcu','promo'];
const allowed=m=>m&&!data().disabled.includes(m[0])&&(canAdmin()||staffMenus.includes(m[0]));
const emptyRecords=Object.freeze([]);
const records=id=>data().records[id]||emptyRecords;
let projectionToken={};
const invalidateProjections=()=>{projectionToken={};};
const projectionRevision=()=>projectionToken;
function currentDate(){return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())}
const fixedDate=currentDate();
function dateWindow(){
 const date=new Date(fixedDate+'T00:00:00Z');
 const iso=d=>d.toISOString().slice(0,10);
 if(period==='Harian')return [fixedDate,fixedDate];
 if(period==='Mingguan'){
   date.setUTCDate(date.getUTCDate()-(date.getUTCDay()+6)%7);
   const first=iso(date);
   date.setUTCDate(date.getUTCDate()+6);
   return [first,iso(date)];
 }
 return [fixedDate.slice(0,7)+'-01',iso(new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,0)))];
}
const money=n=>'Rp '+Number(n).toLocaleString('id-ID');
const num=n=>Number(n).toLocaleString('id-ID');
const percent=(a,b)=>b?(a/b*100).toLocaleString('id-ID',{maximumFractionDigits:1})+'%':'0%';
const fmt=d=>d?new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(d+'T00:00:00Z')):'–';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const initials=(s)=>s.split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase();
function toast(msg){const box=document.querySelector('#toast');box.hidden=false;box.textContent=msg;clearTimeout(toastTimer);toastTimer=setTimeout(()=>box.hidden=true,3200)}
function button(label,action,ic='',primary=false){return '<button type="button" class="btn '+(primary?'primary':'')+'" '+action+'>'+ (ic?icon(ic):'')+esc(label)+'</button>'}
function pill(s){return '<span class="pill '+(['Proposal','Negosiasi','Diproses'].includes(s)?'warn':['Terjadwal','Prospek','Kualifikasi'].includes(s)?'neutral':'')+'">'+esc(s)+'</span>'}
function goto(id){
 if(!allowed(mod(id)))return;
 if(page==='partners')partnerStatistics.release();
 if(page==='visuals'&&id!=='visuals')visuals.release?.();
 if(page==='patients'&&id!=='patients'&&org().useCompletePatients){
  org().useCompletePatients=false;
  org().completePatientRead?.abort();
 }
 if(page==='partners'&&id!=='partners')org().useCompletePartners=false;
 page=id;query='';statusFilter='';patientFilters={};
 document.querySelector('#sidebar').classList.remove('open');
 if(id==='patients'?!org().overviewGroups:['overview','pks'].includes(id)&&!overviewReady())void warmOverview(org());
 render();
 if(id==='patients'&&!org().useCompletePatients&&(!org().patientList||Date.now()-org().patientList.receivedAt>60000))void fetchPatientList(org(),1,org().patientList?.filters);
 if(patientPages.has(id)&&!org().patientsReady&&!org().patientLoading&&!org().patientLoadError)void warmPatients(org());
 window.scrollTo(0,0);
}
function nav(id){return 'data-nav="'+esc(id)+'"'}
let chromeKey='';
function render(){
 document.body.dataset.page=page;
  const nextChrome=[org().id,org().name,org().role,page,projectionToken];
  const updateChrome=!chromeKey||nextChrome.some((v,i)=>v!==chromeKey[i]);
  if(updateChrome){chromeKey=nextChrome;
  const visible=[...modules,...data().custom].filter(allowed).filter(m=>canAdmin()||m[0]==='my-workspace');
  const groups=[...new Set(visible.map(m=>m[3]))];
  document.querySelector('#sidebar').innerHTML='<div class="brand"><span class="logo"><img src="./runtut.svg" alt=""></span><div>runtut</div><button type="button" class="nav-toggle" data-action="sidebar-collapse" aria-label="Ciutkan atau perluas navigasi" title="Ciutkan atau perluas navigasi">'+icon('menu')+'</button></div><button class="org" data-action="org"><span class="orgmark">'+initials(org().name)+'</span><span>'+esc(org().name)+'<small>Organisasi</small></span>'+icon('chev')+'</button><nav>'+groups.map(g=>'<details class="nav-group" '+(visible.some(m=>m[3]===g&&m[0]===page)||g==='Ruang kerja'?'open':'')+'><summary>'+esc(g)+'</summary>'+visible.filter(m=>m[3]===g).map(m=>'<button title="'+esc(m[1])+'" aria-label="'+esc(m[1])+'" class="navbtn '+(page===m[0]?'active':'')+'" '+nav(m[0])+(page===m[0]?' aria-current="page"':'')+'>'+icon(m[2])+'<span class="nav-text">'+esc(m[1])+'</span></button>').join('')+'</details>').join('')+(!canAdmin()?'<button class="navbtn" data-action="org">Akun &amp; Organisasi</button>':'')+'</nav><footer><button class="person" data-action="org" aria-label="Buka akun"><span class="avatar" aria-hidden="true">'+initials(accountName())+'</span><span>'+esc(accountName())+'<small>'+esc(accountRole())+'</small></span></button></footer>';
  document.querySelector('#topbar').innerHTML='<button class="iconbtn mobile" data-action="menu" aria-label="Buka menu">'+icon('menu')+'</button><div class="bread"><span>'+esc(org().name)+'</span><span>/</span><strong>'+esc(mod(page)[1])+'</strong></div><div class="tools"><button type="button" class="rt-connection" data-action="connection" aria-label="Status penyimpanan" title="Status penyimpanan">'+icon('tasks')+'</button><button class="iconbtn" data-action="notifications" aria-label="Pengaturan notifikasi">'+icon('bell')+'</button></div>';
  }
  const content=document.querySelector('#content');
  if(page==='pks'&&!overviewReady()){
   content.innerHTML=heading(mod(page)[1],'')+'<section class="panel card" role="status"><p>'+esc(org().overviewError||'Memuat daftar penjamin…')+'</p>'+
    (org().overviewError?button('Coba lagi','data-overview-retry="true"'):'')+'</section>';
   return;
  }
  const views={'analysis-scope':analysisScope.view,ucc:growth.uccView,'b2b-insights':growth.rfmView,accounts:accountAdmin.view,overview,'my-workspace':workspace.view,'workspace-team':team.view,patients:patientData.view,directory:directory.view,'patient-fields':patientFields.view,'lab-tariffs':labTariffs.view,visuals:visuals.view,targets:targets.view,calendar,'import-doc':operations.importView,pks:operations.pksView,dispositions:dispositions.view,referrals:operations.referralView,partners:partnerPatients.view,pipeline:b2b.view,leads:leadsView,tasks:recordView,spend:()=>adsView(false),conv:()=>adsView(true),report:()=>reportView(false),analysis:()=>reportView(true),settings};
  if(page==='partners'&&(!org().useCompletePartners||!org().patientsReady)){content.innerHTML=partnerProfilesFirst(org());applyAccess();
   const root=content.querySelector('#rust-partner-statistics');
   void partnerStatistics.open(root,org());return;}
  if(page==='patients'&&(!org().useCompletePatients||!org().patientsReady)){content.innerHTML=patientListView(org());applyAccess();return;}
  if(patientPages.has(page)&&!org().patientsReady){content.innerHTML=heading(mod(page)[1],'')+'<section class="panel card" role="status"><p>'+esc(org().patientLoadError||org().patientProgress||'Memuat data pasien…')+'</p>'+ (org().patientLoadError?button('Coba lagi','data-patient-retry="true"'):'')+'</section>';return;}
  content.innerHTML=(['overview','my-workspace','workspace-team','targets','partners','visuals','b2b-insights','ucc','analysis','report'].includes(page)?(org().patientsReady?analysisScope.banner(page==='visuals'&&visuals.includesExcluded()):''):'')+(views[page]||recordView)();applyAccess();
}
function heading(title,sub,actions='',tag=''){return '<div class="heading"><div>'+(tag?'<div class="eyebrow">'+esc(tag)+'</div>':'')+'<h1>'+esc(title)+'</h1><p class="sub">'+esc(sub)+'</p></div><div class="actions">'+actions+'</div></div>'}
function panel(title,sub,body,action=''){return '<section class="panel card"><div class="panel-head"><div><h2>'+esc(title)+'</h2><p class="sub">'+esc(sub)+'</p></div>'+action+'</div>'+body+'</section>'}
function link(id,label='Lihat semua →'){return allowed(mod(id))?'<button class="link" '+nav(id)+'>'+esc(label)+'</button>':''}
const overviewCategories={
 in:['RAWAT INAP','ICU','PICU','NICU DAN PERINA II'],
 out:['RAWAT JALAN','REHABILITASI MEDIK','MCU DAN VAKSIN']
};
function total(type){
 const categories=overviewCategories[type];
 if(!org().patientsReady&&org().overviewGroups){
  const rows=org().overviewGroups.map(group=>Object.assign(Array(30).fill(null),{
   7:group.source_category,8:group.unit,9:group.payer_name,13:group.payer_type_source,
   28:{sourceInput:group.source_input},29:Number(group.visits)
  }));
  if(rows.length)return analysisScope.filter(enrichPatientSources(enrichPatients(rows,directory.entries()),records('patient-source-directory')))
   .reduce((sum,row)=>sum+(categories.includes(row[7].toUpperCase())?row[29]:0),0);
 }
 if(patientData.all().length)return analysisRows().filter(r=>categories.includes(r[7].toUpperCase())).length;
 return data().patients[type].reduce((sum,r)=>sum+r[4],0);
}
const overviewReady=()=>org().patientsReady||Boolean(org().overviewGroups);
function adsTotal(field){return data().ads.reduce((acc,r)=>acc+r[field],0)}
function periodRows(id){const [start,end]=dateWindow();return records(id).filter(r=>r.date>=start&&r.date<=end)}
function metric(label,value,detail,change,ic,color,id){if(id==='out'||id==='in')id='patients';return '<button class="card metric" '+nav(id)+'><div class="metric-top">'+esc(label)+'<span class="tile-icon '+color+'">'+icon(ic)+'</span></div><b>'+esc(value)+'</b><div class="metric-foot"><span class="pill">'+esc(change)+'</span>'+esc(detail)+'</div></button>'}
function flow(){
 const steps=[['Plan','Jadwal & agenda','calendar','calendar'],['Eksekusi','Delegasi & tindak lanjut','tasks','tasks'],['Reporting','Rekap hasil','content','report'],['Analyzing','Evaluasi kinerja','sales','analysis']];
 return '<section class="workflow"><div class="workflow-title">'+icon('flow')+'Alur kerja tim</div><div class="steps">'+steps.filter(s=>allowed(mod(s[3]))).map(([title,sub,ic,id])=>'<button class="step" '+nav(id)+'>'+icon(ic)+'<span><strong>'+title+'</strong><small>'+sub+'</small></span>'+icon('arrow')+'</button>').join('')+'</div></section>';
}
function overview(){
 const metrics=[
 ['Rawat Jalan',overviewReady()?num(total('out')):'—','pasien tercatat','RJ','people','','out'],['Rawat Inap',overviewReady()?num(total('in')):'—','pasien tercatat','RI','heart','blue','in'],
 ['Peluang Sales',num(periodRows('pipeline').filter(r=>!['Won','Lost'].includes(b2b.stage(r))).length),'dalam periode','Aktif','sales','amber','pipeline'],['Belanja Iklan',money(adsTotal('spend')),'anggaran terpakai',percent(adsTotal('spend'),adsTotal('budget')),'money','purple','spend'],
 ['Leads Tercatat',num(periodRows('leads').length),'dalam periode','Leads','people','','leads'],['Konversi Iklan',percent(adsTotal('booking'),adsTotal('leads')),'leads ke booking','Booking','sales','blue','conv'],['Tugas Aktif',num(periodRows('tasks').filter(r=>r.status!=='Selesai').length),'dalam periode','Tugas','tasks','amber','tasks'],['Agenda Terjadwal',num(agenda().length),'agenda terjadwal','Agenda','calendar','','calendar']
 ].filter(r=>allowed(mod(['out','in'].includes(r[6])?'patients':r[6]))).slice(0,4);
 const left=allowed(mod('patients'))?chartPanel():panel('Tugas Tim','Daftar tugas tim',agendaList(records('tasks'),'tasks'),link('tasks'));
 const right=allowed(mod('pipeline'))?pipelinePanel():panel('Agenda Mendatang','Kalender program dan campaign',agendaList(agenda(),''),link('calendar'));
 return heading('Ringkasan Operasional','Pantau penjualan, marketing, dan aktivitas tim '+org().name+'.','<select class="inline-select" id="period" aria-label="Periode aktivitas">'+options(['Harian','Mingguan','Bulanan'],period)+'</select>'+button('Buat aktivitas','data-action="activity"','plus',true),'RUANG KERJA')+flow()+'<section class="metrics">'+metrics.map(r=>metric(...r)).join('')+'</section><div class="grid">'+left+right+'</div>'+(allowed(mod('patients'))||allowed(mod('pipeline'))?'<div class="grid">'+panel('Agenda Mendatang','Jadwal program dan campaign',agendaList(agenda(),''),link('calendar'))+panel('Tugas Tim','Delegasi dan tenggat',agendaList(records('tasks'),'tasks'),link('tasks'))+'</div>':'');
}
function chartPanel(){
 const care=chartType==='out'?'Rawat Jalan':'Rawat Inap';
 const tabs='<div class="chart-toggle">'+[['out','Rawat Jalan'],['in','Rawat Inap']].filter(([id])=>allowed(mod('patients'))).map(([k,l])=>'<button type="button" data-chart="'+k+'" class="'+(chartType===k?'on':'')+'" aria-pressed="'+(chartType===k)+'">'+l+'</button>').join('')+'</div>';
 if(!overviewReady()){
  const message=org().overviewError||'Memuat ringkasan kunjungan…';
  const retry=org().overviewError?button('Coba lagi','data-overview-retry="true"'):'';
  return panel('Kunjungan Pasien',care,'<div role="status"><p>'+esc(message)+'</p>'+retry+'</div>',tabs);
 }
 const value=total(chartType);
 return panel('Kunjungan Pasien',care,value?'<p class="numeric">'+num(value)+' pasien tercatat</p>':'<div class="empty">Belum ada data kunjungan.</div>',tabs);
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
 const rows=data().ads.map(a=>'<tr><td><button class="rowbtn" data-ads="'+esc(a.id)+'">'+esc(a.name)+'</button></td>'+ (conversion?[num(a.leads),num(a.booking),percent(a.booking,a.leads),a.booking?money(Math.round(a.spend/a.booking)):'–']:[money(a.budget),money(a.spend),money(a.budget-a.spend),percent(a.spend,a.budget)]).map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('');
 return heading(mod(page)[1],conversion?'Pantau konversi dari lead menjadi booking.':'Bandingkan realisasi dengan anggaran tiap campaign.',button('Tambah iklan','data-action="newads"','plus',true))+panel('Kinerja Campaign','Data iklan tercatat',table(titles,rows));
}
function table(titles,rows){
 return '<div class="tablewrap"><table><thead><tr>'+titles.map(t=>'<th>'+esc(t)+'</th>').join('')+'</tr></thead><tbody>'+rows+'</tbody></table></div>';
}
let campaignFilter='';
function reportView(analysis){
 const campaignEntries=Object.entries(campaigns());
 const [from,to]=dateWindow();
 const rows=campaignEntries.filter(([id])=>!campaignFilter||id===campaignFilter).map(([id,name])=>{
  const linked=[...planIds,'leads','pipeline',...data().custom.map(m=>m[0])].filter(m=>allowed(mod(m))).flatMap(m=>periodRows(m).filter(r=>r.campaign===id).map(r=>({...r,status:m==='pipeline'?b2b.stage(r):r.status,module:m})));
  const ads=data().ads.filter(a=>a.campaign===id);
  return {id,name,linked,ads,spend:ads.reduce((s,a)=>s+a.spend,0),budget:ads.reduce((s,a)=>s+a.budget,0),leads:ads.reduce((s,a)=>s+a.leads,0),bookings:ads.reduce((s,a)=>s+a.booking,0)};
 });
 const showAds=allowed(mod('spend'))||allowed(mod('conv'));
 const filters='<div class="filters"><select id="campaignFilter" aria-label="Filter campaign">'+options([['','Semua campaign'],...campaignEntries],campaignFilter)+'</select><select id="period" aria-label="Periode aktivitas">'+options(['Harian','Mingguan','Bulanan'],period)+'</select></div>';
 const body=analysis?'<div class="insights">'+rows.map(r=>'<div class="insight"><strong>'+esc(r.name)+'</strong><p class="sub">'+(showAds?'Konversi lead ke booking '+percent(r.bookings,r.leads)+' dari '+num(r.leads)+' lead iklan. Belanja '+percent(r.spend,r.budget)+' dari anggaran tercatat. ':'')+num(r.linked.filter(x=>!['Selesai','Won','Lost'].includes(x.status)).length)+' catatan aktif dalam periode terpilih.</p></div>').join('')+'</div>':table(['Campaign','Catatan terkait','Selesai / Menang',...(showAds?['Belanja iklan','Lead Ads','Booking Ads']:[])],rows.map(r=>'<tr><td><button class="rowbtn" data-campaign="'+esc(r.id)+'">'+esc(r.name)+'</button></td><td>'+num(r.linked.length)+'</td><td>'+num(r.linked.filter(x=>['Selesai','Won'].includes(x.status)).length)+'</td>'+(showAds?'<td>'+money(r.spend)+'</td><td>'+num(r.leads)+'</td><td>'+num(r.bookings)+'</td>':'')+'</tr>').join(''));
 const details=campaignFilter?panel('Catatan Terhubung','Klik catatan untuk melihat detail dari modul asal.',table(['Aktivitas','Modul','Status'],rows.flatMap(r=>r.linked).map(r=>'<tr><td><button class="rowbtn" data-edit="'+esc(r.id)+'" data-module="'+esc(r.module)+'">'+esc(r.name)+'</button></td><td>'+esc(mod(r.module)[1])+'</td><td>'+pill(r.status)+'</td></tr>').join('')||'<tr><td colspan="3">Belum ada catatan di periode ini.</td></tr>')):'';
 return (analysis?'<div class="actions">'+button('Analisis Data Pasien',nav('visuals'))+'</div>':'')+heading(analysis?'Analisis Kinerja':'Pelaporan','Evaluasi campaign dengan data aktivitas, pipeline, dan iklan yang terhubung.',allowed(mod('leads'))?button('Dashboard Leads',nav('leads'),'people'):'')+'<div class="list">'+panel('Rekap Campaign',fmt(from)+' – '+fmt(to),filters+body)+details+'</div>';
}
function settings(){
 return heading('Pengaturan Modul','Aktifkan modul atau tambah modul sesuai kebutuhan organisasi.',button('Tambah modul','data-action="module"','plus',true))+panel('Modul Organisasi','Atur visibilitas menu untuk '+org().name+'.',[...modules,...data().custom].filter(m=>m[0]!=='overview'&&m[0]!=='settings').map(m=>'<div class="settings-row"><div><strong>'+esc(m[1])+'</strong><div class="sub">'+esc(m[3])+'</div></div><label><input type="checkbox" data-toggle-module="'+esc(m[0])+'" '+(!data().disabled.includes(m[0])?'checked':'')+'> Aktif</label></div>').join(''));
}
const modal=document.querySelector('#modal');
const labTariffs=createLabTariffs({records,data,heading,panel,button,table,esc,label,input,select,show,form,money,unique,page:()=>page,examOptions:()=>patientFields.labField().options});
const directory=createDirectory({render,sourcesPanel:()=>patientFields.sourcesPanel(),pendingEntries:()=>growth.referenceCandidates(),filterPanel:()=>growth.filterPanel(),matches:name=>growth.matches(name),badge:name=>growth.badge(name),records,data,heading,panel,button,table,esc,label,input,show,form,
 wide:()=>modal.classList.add('lead-dialog'),labPanel:labTariffs.referencePanel,enrichLab:rows=>patientFields.enrichLab(labTariffs.enrich(rows))});
const directoryProjection=memoizeBounded((rows,token)=>directoryUncached(rows),1),directoryUncached=directory.patients;
directory.patients=rows=>directoryProjection(rows,projectionToken);
function patientFieldsDisplay(v){return v===null||v===undefined?'—':Array.isArray(v)?v.join('; '):typeof v==='boolean'?v?'Ya':'Tidak':String(v)}
const analysisScope=createAnalysisScope({records,data,rows:()=>directory.patients(patientData.all()),references:directory.entries,heading,panel,button,esc,show,form,money,unique,isManager:canAdmin,actor:()=>currentUser?.email||previewRole});
const analysisRows=()=>patientFields.hydrate(analysisScope.filter(directory.patients(patientData.all())));
const patientData=createPatients({previewImport:(rows,signal)=>previewPatientImport(org(),rows,signal),revision:projectionRevision,importHistoryReady:()=>!!state.workspace?.importHistoryReady,pendingUpload:()=>!!state.workspace?.uploadPending,analysisFilter:analysisScope.filter,records,data,heading,panel,button,table,esc,show,form,fmt,money,options,unique,enrich:directory.patients,previewEnrich:labTariffs.enrich,customFields:()=>patientFields.fields(),readCustom:(r,f)=>f?patientFields.valueFor(r,f):null,formatCustom:patientFieldsDisplay,writeCustomBatch:items=>patientFields.putBatch(items),putReferences:directory.put,references:directory.entries,detail:row=>patientFields.detail(row),actor:()=>currentUser?.email||previewRole,
  demo:false,wide:()=>modal.classList.add('lead-dialog')});
const patientFields=createPatientFields({drawer:()=>{modal.classList.remove('lead-dialog');modal.classList.add('ds-drawer');},analysisFilter:analysisScope.filter,contributionAction:row=>team.patientAction(row)+growth.patientCard(row),records,data,heading,panel,button,table,label,input,select,options,esc,show,form,fmt,unique,rows:()=>directory.patients(patientData.all()),labAutomatic:row=>labTariffs.enrich([row])[0][14],labExplain:labTariffs.explain,goto,close:()=>modal.close(),actor:()=>currentUser?.email||previewRole,wide:()=>modal.classList.add('lead-dialog')});
const hydrateUncached=patientFields.hydrate,hydrateProjection=memoizeBounded((rows,token)=>hydrateUncached(rows),2);
patientFields.hydrate=rows=>hydrateProjection(rows,projectionToken);
const team=createTeam({revision:projectionRevision,analysisFilter:analysisScope.filter,rows:()=>patientFields.hydrate(directory.patients(patientData.all())),customFields:()=>patientFields.fields().filter(f=>f.scope!=='program'),records,data,heading,panel,button,table,label,input,select,esc,show,form,money,unique,render,goto,toast,scope:()=>state.workspace?.id||'',actor:()=>currentUser?.email||previewRole,isManager:()=>['owner','manager','director'].includes(state.workspace?.role),currentUser:()=>currentUser?{id:currentUser.id,email:currentUser.email,name:currentUser.user_metadata?.full_name||currentUser.user_metadata?.name}:null,demo:false,page:()=>page,patientDetail:row=>row&&patientFields.detail(row),wide:()=>modal.classList.add('lead-dialog')});
const growth=createGrowth({revision:projectionRevision,isRfmPage:()=>page==='b2b-insights',loadRfm:(rules,partner)=>loadRfmSummary(org(),rules,partner),errorMessage:authErrorMessage,demo:false,heading,records,data,esc,button,panel,table,label,input,select,form,show,money,team,rows:()=>patientFields.hydrate(directory.patients(patientData.all())),patient:row=>patientFields.detail(row),isManager:()=>['owner','manager','director'].includes(state.workspace?.role),actor:()=>currentUser?.email||'Pengguna',analysisFilter:analysisScope.filter,currentPic:()=>team.currentPic(),render,toast,wide:()=>modal.classList.add('lead-dialog')});
const workspace=createWorkspace({ucc:scope=>growth.uccView(scope),team,records,rows:analysisRows,scope:()=>state.workspace?.id||'',org:()=>org().name,demo:false,esc,button,panel,table,money,heading,render,today:()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()),stage:r=>b2b.stage(r),patient:r=>patientFields.detail(r),partner:id=>partnerPatients.detailByKey(id),pipeline:id=>b2b.detailById(id),agreement:id=>{operations.click({ops:'detail',opsId:id});modal.classList.add('lead-dialog')},record:(module,id)=>{if(canAdmin())return edit(module,id);const r=records(module).find(r=>r.id===id);if(r)show(r.name,'<dl>'+[['PIC',r.owner||r.assignee||'Belum ditentukan'],['Tanggal',r.date||'—'],['Deadline',r.deadline||'—'],['Status',r.status||'—'],['Hasil / Catatan',r.note||'—']].map(([k,v])=>'<dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd>').join('')+'</dl>')}});

const accountAdmin=createAccountsUI({heading,panel,button,table,label,input,select,esc,show,form,api:manageStaffAccounts,scope:()=>state.workspace?.id||'',role:()=>state.workspace?.role,staff:team.staff,render});
const targets=createTargets({revision:projectionRevision,rows:analysisRows,customFields:()=>patientFields.fields().filter(f=>f.scope!=='program'),records,data,heading,panel,button,table,label,input,select,esc,show,form,money,unique,render,patientDetail:row=>row&&patientFields.detail(row),scope:()=>state.workspace?.id||'',actor:()=>currentUser?.email||previewRole,wide:()=>modal.classList.add('lead-dialog')});
const visuals=createVisuals({isActive:()=>page==='visuals',scopeRows:analysisScope.filter,render,patientDetail:row=>row&&patientFields.detail(row),enrichSegments:rows=>growth.analyticsRows(rows),rows:()=>patientFields.hydrate(directory.patients(patientData.all())),customFields:()=>patientFields.fields().filter(f=>f.scope!=='program'),records,data,heading,panel,button,table,label,input,select,options,esc,show,form,money,unique,
 wide:()=>modal.classList.add('lead-dialog')});
const partnerPatients=createPartnerPatients({periodControls:()=>growth.periodControls(),periodRows:rows=>growth.periodRows(rows),filterPanel:()=>growth.filterPanel(),matches:name=>growth.matches(name),badge:name=>growth.badge(name),marketingAccounts:team.staff,rows:()=>analysisScope.filter(directory.patients(patientData.all())),profiles:()=>records('partners'),data,workspaceKey:()=>state.workspace?.id,
 heading,panel,button,table,esc,fmt,money,options,show,label,input,select,form,
 agreements:()=>allowed(mod('pks'))?records('pks'):[],setReferenceType:directory.setType,wide:()=>modal.classList.add('lead-dialog')});
const b2b=createB2B({profileEditor:partnerPatients.editor,records,data,active:id=>allowed(mod(id)),heading,panel,button,table,label,input,select,options,esc,fmt,
  show,showWide:(title,body)=>{show(title,body);modal.classList.add('lead-dialog')},form,today:currentDate,unique,campaigns,
  newReferral:id=>operations.newReferral(id),newMCU:id=>edit('mcu',undefined,id)
});
const documentScope=()=>state.workspace?'workspace:'+state.workspace.id:'';
const patientPayers=()=>[...new Set((org().patientsReady?patientData.all().map(r=>r[9]):(org().overviewGroups||[]).map(r=>r.payer_name)).map(name=>String(name||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
const dispositions=createDispositions({records,data,heading,panel,button,table,label,input,select,esc,fmt,show,form,unique,today:currentDate,documentScope,render,toast,wide:()=>modal.classList.add('lead-dialog')});
const operations=createOperations({documentScope,patientPayers,wide:()=>modal.classList.add('lead-dialog'),allowed,mod,records,data,heading,panel,button,table,label,input,select,options,esc,fmt,show,form,render,
  today:currentDate,unique,campaigns,statuses,stages,
  referralContext:b2b.referralContext,
  modules:()=>['leads','promo','social','pipeline',...planIds.filter(id=>!['promo','social'].includes(id)),...data().custom.map(m=>m[0])]
});
installTableSorting({scope:()=>state.workspace?.data,context:()=>page,customSort:(table,column,descending)=>{
 if(table.closest('#patients-results')){patientData.sort(column,descending);return true}
 if(table.closest('.ds-rfm-table')){growth.sortRfm(column,descending);return true;}
 if(table.closest('#directory-results')){directory.sort(column,descending);return true}
 if(table.closest('#partner-detail-results')){partnerPatients.sortDetail(column,descending);return true}
 return false;
}});
function applyAccess(){document.body.dataset.access=state.workspace&&!canAdmin()?'staff':'admin';if(!state.workspace||canAdmin())return;document.querySelectorAll('form[data-form]').forEach(f=>{if(['team-pic-request','team-pic-transition','growth-ucc-partner','growth-ucc-mou','growth-ucc-patient','growth-ucc-claim-new','growth-ucc-claim-confirm'].includes(f.dataset.form))return;for(const el of f.querySelectorAll('input,select,textarea,button[type="submit"],button.primary'))el.disabled=true;});}
function show(title,body){
 modal.classList.remove('lead-dialog','account-dialog','ds-drawer');
 modal.innerHTML='<div class="modalhead"><h2 id="modal-title">'+esc(title)+'</h2><button type="button" class="iconbtn" aria-label="Tutup" data-action="close">'+icon('close')+'</button></div>'+body+'<p id="cloudError" role="alert"></p>';
 if(!modal.open) modal.showModal();applyAccess();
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
 show((r?'Edit ':'Tambah ')+m[1],form('record',label(activityName,input('name',r?.name??mcuLink?.title,'text','required maxlength="140"'))+assigneeField+mcuFields+label('Tanggal',input('date',r?.date||fixedDate,'date','required min="1900-01-01" max="2100-12-31"'))+label('Status',select('status',statuses,r?.status))+(id==='promo'?'':label('Campaign terkait',select('campaign',[['','Pilih campaign'],...Object.entries(campaigns())],r?.campaign||'')))+(id==='promo'?label('Objektif',input('objective',r?.objective,'text','maxlength="80"')):'')+label('Catatan / Tindak lanjut','<textarea name="note" maxlength="700">'+esc(r?.note)+'</textarea>'),'Simpan','data-module="'+esc(id)+'" data-id="'+esc(r?.id||'')+'" data-opportunity-id="'+esc(opportunityId||'')+'"'));
}
function editAds(id){
 const a=data().ads.find(r=>r.id===id);
 show(a?'Edit kinerja iklan':'Tambah iklan',form('ads',label('Nama iklan',input('name',a?.name,'text','required maxlength="140"'))+label('Campaign terkait',select('campaign',[['','Pilih campaign'],...Object.entries(campaigns())],a?.campaign,'required'))+['budget','spend','leads','booking'].map((f,i)=>label(['Anggaran (Rp)','Realisasi (Rp)','Lead iklan','Booking'][i],input(f,a?.[f]??0,'number','required min="0" max="1000000000000" step="1"'))).join('')+'<p class="sub" id="ads-error" aria-live="polite"></p>','Simpan','data-id="'+esc(a?.id||'')+'"'));
}
function action(name){
 if(name==='sidebar-collapse'){document.body.dataset.sidebar=document.body.dataset.sidebar==='compact'?'full':'compact';return;}

 if(name==='connection'){show('Penyimpanan','<p>'+esc(org().uploadPending?'Ada upload tertunda. Data baru belum diaktifkan.':working?'Perubahan sedang diproses.':org().patientLoadError?'Data pasien belum selesai dimuat.':!org().patientsReady?'Data pasien sedang dimuat.':'Data organisasi telah dimuat.')+'</p><p class="sub">Data tersimpan di Supabase. Status hasil penyimpanan ditampilkan setelah setiap perubahan.</p>');return;}
 if(name==='menu'){document.querySelector('#sidebar').classList.toggle('open');return}
 if(name==='close'){modal.close();return}
 if(name==='org')workspaceSettings();
 if(name==='activity'){
  const choices=[...planIds,'pipeline','leads',...data().custom.map(m=>m[0])].filter(id=>allowed(mod(id))).map(id=>[id,mod(id)[1]]);
  show('Buat Aktivitas',choices.length?form('activity',label('Modul',select('module',choices,'')),'Lanjutkan'):'<p class="sub">Aktifkan modul aktivitas di pengaturan organisasi.</p>');
 }
 if(name==='new')edit(page);
 if(name==='newads')editAds();
 if(name==='module')show('Tambah Modul',form('module',label('Nama modul',input('name','','text','required maxlength="60"')),'Tambah modul'));
 if(name==='notifications')show('Notifikasi Email',form('email','<p class="sub">Simulasi pengingat tenggat tugas dan agenda. Preferensi ini tersimpan di Supabase. Pengiriman otomatis belum diaktifkan.</p>'+label('Email tujuan',input('email',data().email,'email','maxlength="140"'))+'<label class="check"><input type="checkbox" name="enabled" '+(data().emailOn?'checked':'')+'> Simpan preferensi pengingat email</label>','Simpan preferensi'));
}
function reset(){leadState={month:fixedDate.slice(0,7),campaign:'',view:'active'};period='Bulanan';chartType='out';calendarMonth=currentDate().slice(0,7);campaignFilter='';goto('overview')}
function unique(){return Date.now().toString(36)+Math.random().toString(36).slice(2,9)}
let startupAuthIssue=authCallbackIssue(location.href);
let currentUser, working=false,authMode='loading',accountEmail='',accountMessage='',emailReadyAt=0;
const accountName=()=>currentUser?.user_metadata?.full_name||currentUser?.email||'Pengguna';
const accountRole=()=>({owner:'Pemilik organisasi',manager:'Manager',director:'Direktur',staff:'Staf'})[state.workspace?.role]||'Anggota';
const gate=document.querySelector('#account');
const shell=document.querySelector('.shell');
function textAction(title,action,cls=''){return '<button type="button" class="auth-text '+cls+'" data-account="'+action+'">'+title+'</button>';}
function accountIdentity(){const name=currentUser?.user_metadata?.full_name||'Akun saya';return '<div class="auth-identity"><span class="auth-avatar">'+initials(name==='Akun saya'?currentUser.email:name)+'</span><div><strong>'+esc(name)+'</strong><small>'+esc(currentUser.email)+'</small></div></div>';}
function accountRow(title,action,graphic='arrow',subtitle=''){return '<button type="button" class="auth-menu-row" data-account="'+action+'">'+icon(graphic)+'<span><strong>'+esc(title)+'</strong>'+(subtitle?'<small>'+esc(subtitle)+'</small>':'')+'</span><span class="auth-chevron" aria-hidden="true">›</span></button>';}
function accountView(mode){
  if(mode==='register'){mode='login';accountMessage='Akun staf didaftarkan oleh Administrator atau Manager RS.';}
  authMode=mode;shell.hidden=true;gate.hidden=false;gate.dataset.mode=mode;
  const brand='<div class="auth-brand">'+'<img src="./runtut.svg" alt="">'+'<strong>runtut</strong></div>';
  const status='<p id="accountMessage" class="auth-message" role="status">'+esc(accountMessage)+'</p><p id="accountError" role="alert"></p>';
  if(mode==='mfa'){gate.innerHTML=brand+'<h1>Verifikasi autentikator</h1><form class="form" data-form="security-mfa">'+label('Kode autentikator',input('code','','text','required inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6"'))+status+'<button type="submit" class="btn primary">Verifikasi</button></form>'+button('Keluar dari akun','data-account="logout"');return;}
  if(mode==='loading'){gate.innerHTML=brand+'<h1>Memuat akun</h1><p role="status">Memeriksa sesi masuk…</p>';return;}
  if(mode==='workspaces'){
    const entries=state.orgs.map(o=>'<button type="button" class="auth-workspace" data-open-org="'+esc(o.id)+'"><span class="auth-orgmark">'+initials(o.name)+'</span><span><strong>'+esc(o.name)+'</strong><small>'+esc(({owner:'Pemilik',manager:'Manager',director:'Direktur',staff:'Staf'})[o.role]||'Anggota')+'</small></span><span class="auth-round-arrow">'+icon('arrow')+'</span></button>').join('');
    gate.innerHTML=brand+'<h1>Ruang kerja.</h1>'+accountIdentity()+status+
      '<div class="auth-organizations">'+(entries||'<p class="sub">Belum ada ruang kerja. Minta admin menambahkan akses Anda.</p>')+'</div>'+accountRow('Tambah ruang kerja','spaces','plus')+
      '<footer class="auth-footer">'+textAction('Bantuan','help')+textAction('Keluar','logout','auth-danger')+'</footer>';return;
  }
  if(mode==='recovery'||mode==='setup'){
    gate.innerHTML=brand+'<h1>'+(mode==='setup'?'Buat password pribadi':'Buat kata sandi baru')+'</h1><p class="sub">'+esc(currentUser?.email||'')+'</p><form class="form" data-form="'+(mode==='setup'?'setup-password':'recovery')+'">'+label('Kata sandi baru',input('password','','password','required minlength="12" autocomplete="new-password"'))+label('Ulangi kata sandi baru',input('confirmPassword','','password','required minlength="12" autocomplete="new-password"'))+status+'<button type="submit" class="btn primary">Simpan kata sandi baru</button></form><p class="sub">Minimal 12 karakter. Setelah berhasil, masuk kembali menggunakan kata sandi baru.</p>';return;
  }
  const isReset=mode==='password',isResend=mode==='resend';
  const title=isReset?'Lupa kata<br>sandi?':isResend?'Verifikasi email':'Selamat<br>datang.';
  const intro=isReset?'Kami kirim tautan reset ke email Anda.':isResend?'Kirim ulang tautan verifikasi email Anda.':'Masuk ke ruang kerja Anda.';
  const fields=label('Email',input('email',accountEmail||currentUser?.email||'','email','required autocomplete="email" inputmode="email"'))+
    (isReset||isResend?'': '<label>Kata sandi<span class="auth-password">'+input('password','','password','required autocomplete="current-password" id="login-password"')+'<button type="button" class="auth-eye" data-account="toggle-password" aria-label="Tampilkan kata sandi" aria-pressed="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg></button></span></label>');
  gate.innerHTML=brand+(isReset||isResend?textAction('Kembali','login','auth-back'):'')+'<h1>'+title+'</h1><p class="auth-intro">'+intro+'</p><form class="form" data-form="'+mode+'">'+fields+(mode==='login'?'<div class="auth-forgot">'+textAction('Lupa kata sandi?','password')+'</div>':'')+status+'<button type="submit" class="btn primary auth-submit"><span>'+(isReset?'Kirim tautan':isResend?'Kirim ulang':'Masuk')+'</span>'+icon('arrow')+'</button></form>'+(mode==='login'?'<p class="auth-access">Belum punya akses? '+textAction('Hubungi admin','help')+'</p><footer class="auth-footer"><a href="./demo.html">Lihat demo '+icon('arrow')+'</a></footer>':'<p class="auth-hint">Periksa juga folder spam.</p>');

}
function cloudError(error){const message=authErrorMessage(error),target=modal.open?modal.querySelector('#cloudError'):gate.querySelector('#accountError');if(target&&(!gate.hidden||modal.open)){target.textContent=message;return;}if(shell.hidden){gate.innerHTML='<h1>runtut</h1><p role="alert">'+esc(message)+'</p>'+button('Coba lagi','data-account="retry"')+button('Kembali ke login','data-account="login"');}else toast(message);}
function clearWorkspace(){visuals.release?.();invalidateProjections();document.body.dataset.access='';state={org:null,orgs:[],workspace:null};modal.close();for(const id of ['sidebar','topbar','content'])document.getElementById(id).replaceChildren();}
const patientPages=new Set(['my-workspace','workspace-team','targets','visuals','directory','analysis-scope','ucc']);
const patientSummaryKey=workspace=>'runtut-patient-summary:'+workspace.id;
function readPatientSummaryCache(workspace){try{return JSON.parse(localStorage.getItem(patientSummaryKey(workspace))||'null')}catch{return null}}
function writePatientSummaryCache(workspace,summary){try{localStorage.setItem(patientSummaryKey(workspace),JSON.stringify({...summary,savedAt:Date.now()}))}catch{}}
function summaryStrip(workspace){
 const t=workspace.patientTotals;
 const failed=workspace.patientTotalsError;
 if(!t&&!workspace.patientTotalsLoading)return '<div id="patient-list-summary">'+(failed?'<p role="alert">'+esc(failed)+'</p>':'')+button(failed?'Coba lagi':'Tampilkan total kunjungan dan pendapatan','data-patient-totals="true"')+'</div>';
 return '<div class="pt-metrics" id="patient-list-summary"><div><span>Kunjungan</span><strong>'+(t?num(t.counted):failed?'—':'…')+'</strong></div>'+
  '<div><span>Pendapatan</span><strong>'+(t?esc(money(t.revenue)):failed?'—':'…')+'</strong>'+
  (t?'<small>'+num(t.noRevenue)+' kunjungan tanpa pendapatan</small>':failed?'<small>'+esc(failed)+'</small>':'')+'</div></div>';
}
function warmPatientTotals(workspace){
 if(workspace.patientTotalsLoading)return workspace.patientTotalsLoading;
 workspace.patientTotalsError='';
 workspace.patientTotalsLoading=loadPatientTotals(workspace).then(totals=>{
  workspace.patientTotals=totals;
 }).catch(error=>{workspace.patientTotalsError=authErrorMessage(error);}).finally(()=>{
  workspace.patientTotalsLoading=null;
  if(state.workspace===workspace&&page==='patients'&&!workspace.useCompletePatients){
   const strip=document.getElementById('patient-list-summary');
   if(strip)strip.outerHTML=summaryStrip(workspace);
  }
 });
 return workspace.patientTotalsLoading;
}
function fullLoadStatus(workspace){
 if(!workspace.useCompletePatients||workspace.patientsReady)return '';
 return '<section class="panel card" id="complete-patient-status" role="status"><p>'+esc(workspace.patientLoadError||workspace.patientProgress||'Menyiapkan pengelolaan data…')+'</p>'+
  button('Hentikan pemuatan','data-patient-full-cancel="true"')+
  (workspace.patientLoadError?button('Coba lagi','data-patient-retry="true"'):'')+'</section>';
}
function patientListResults(state){
 const displayed=state?.rows?state:state?.displayed;
 const status=state?.error?'<p role="alert">'+esc(state.error)+'</p>'+button('Coba lagi','data-patient-list-retry="true"'):
  state?.pending||!state?'<p role="status">'+(displayed?'Memperbarui kunjungan…':'Memuat kunjungan…')+'</p>':'';
 return status+(displayed?.rows?'<div class="pt-results"><div class="pt-patient-list">'+displayed.rows.map(row=>
   '<div class="pt-visit"><span><strong>'+esc(row.patient_name||'—')+'</strong><br><small>'+
   esc([row.mrn,row.registration,row.unit,row.payer_name].filter(Boolean).join(' · '))+
   '</small></span><span class="pt-list-value"><time>'+esc(fmt(row.discharged_on))+'</time>'+
   '<strong>'+esc(row.revenue==null?'—':money(row.revenue))+'</strong></span></div>').join('')+
   (!displayed.rows.length?'<p>Tidak ada kunjungan yang sesuai.</p>':'')+'</div></div>'+
   '<div class="pt-pagination"><span>Halaman '+num(displayed.page)+'</span><div>'+
   (!state.pending&&!state.error&&displayed.page>1?button('Sebelumnya','data-patient-list-page="'+(displayed.page-1)+'"'):'')+
   (!state.pending&&!state.error&&displayed.more?button('Berikutnya','data-patient-list-page="'+(displayed.page+1)+'"'):'')+'</div></div>':
   '');
}
function patientListView(workspace){
 const state=workspace.patientList;
 const actions=(workspace.uploadPending?button('Lanjutkan upload tertunda','data-upload-resume="true"'):'')+
  (canAdmin()?button('Impor pasien','data-patients="upload"'):'')+
  button('Pengelolaan lama','data-patient-full="true"');
 const filters=state?.filters||defaultPatientFilters();
 const field=(name,label,values)=>'<label>'+esc(label)+'<select name="'+name+'">'+options([['','Semua'],...values],filters[name]||'')+'</select></label>';
 const groups=workspace.overviewGroups||[];
 const choices=values=>[...new Set(values.filter(Boolean))].sort((a,b)=>a.localeCompare(b,'id'));
 return '<div class="pt-page">'+heading('Data pasien','',actions)+summaryStrip(workspace)+fullLoadStatus(workspace)+'<section class="pt-data">'+
  '<form class="pt-toolbar" id="patient-page-filters"><div class="pt-search"><input name="search" id="patient-list-query" type="search" aria-label="Cari pasien" placeholder="Nama, RM, registrasi, atau penjamin" maxlength="120" value="'+esc(filters.search||'')+'"></div>'+
  '<details class="pt-disclosure"><summary>Filter kunjungan</summary><div class="pt-popover"><div class="pt-filter-grid">'+
  field('category','Sumber layanan',choices(groups.map(g=>g.source_category)))+
  field('unit','Unit / poli',choices(groups.map(g=>g.unit)))+
  field('payerType','Tipe penjamin',choices([...groups.map(g=>g.payer_type_source),...directory.entries().map(r=>r.type),'Belum terpetakan','Perlu diperiksa']))+
  '<label>Grup jaminan<input name="payerGroup" maxlength="100" value="'+esc(filters.payerGroup||'')+'"></label>'+
  '<label>Acuan tanggal<select name="basis">'+options([['discharged','Tanggal keluar'],['admitted','Tanggal masuk']],filters.basis||'discharged')+'</select></label>'+
  '<label>Dari<input type="date" name="from" value="'+esc(filters.from||'')+'"></label>'+
  '<label>Sampai<input type="date" name="to" value="'+esc(filters.to||'')+'"></label>'+
  field('quality','Kualitas data',[['revenue','Tanpa pendapatan']])+'</div>'+
  '</div></details><button type="submit" class="btn">Terapkan</button></form>'+
  '<div id="patient-list-body">'+patientListResults(state)+'</div></section>'+(canAdmin()?patientData.importHistory():'')+'</div>';
}
function defaultPatientFilters(){
 const to=currentDate();
 return {basis:'discharged',from:to.slice(0,7)+'-01',to};
}
async function fetchPatientList(workspace,pageNumber=1,filters=defaultPatientFilters()){
 const previous=workspace.patientList;
 const filterKey=JSON.stringify(Object.entries(filters).filter(([,v])=>v).sort(([a],[b])=>a.localeCompare(b)));
 if(previous?.pending&&previous.page===pageNumber&&previous.filterKey===filterKey)return;
 previous?.controller?.abort();
 const cursors=previous?.filterKey===filterKey?[...previous.cursors]:[null];
 const before=cursors[pageNumber-1];
 if(before===undefined)return;
 const displayed=previous?.rows?{rows:previous.rows,page:previous.page,more:previous.more}:previous?.displayed;
 const request={page:pageNumber,filters,filterKey,cursors,displayed,pending:true,receivedAt:0,controller:new AbortController()};
 workspace.patientList=request;
 const update=()=>{
  if(state.workspace!==workspace||page!=='patients'||document.getElementById('patient-list-body')===null)return;
  document.getElementById('patient-list-body').innerHTML=patientListResults(workspace.patientList);
 };
 update();
 try{
  if(filters.from&&filters.to&&filters.from>filters.to)throw Error('Tanggal sampai harus sama dengan atau setelah tanggal dari.');
  Object.assign(request,await loadFilteredPatientPage(workspace,before,filters,request.controller.signal));
  delete request.displayed;
  request.receivedAt=Date.now();
  request.cursors.length=pageNumber;
  if(request.more&&request.next_cursor)request.cursors.push(request.next_cursor);
 }
 catch(error){request.error=authErrorMessage(error);}
 request.pending=false;
 if(workspace.patientList===request)update();
}
let patientListSearchTimer;
const partnerStatistics=createPartnerStatistics({load:loadPartnerStatistics,loadVisits:loadPartnerVisitPage,esc,formatError:authErrorMessage});
function partnerProfilesFirst(workspace){
 const list=records('partners').map(profile=>'<tr><td>'+esc(profile.name)+'</td><td>'+esc(profile.type||'—')+
  '</td><td>'+esc(profile.accountPicName||profile.accountPicUsername||'—')+'</td><td>'+
  button('Ubah profil','data-partner-patients="profile" data-profile-id="'+esc(profile.id)+'"')+'</td></tr>').join('');
 const status=workspace.useCompletePartners&&!workspace.patientsReady
  ? '<p role="status">'+esc(workspace.patientLoadError||workspace.patientProgress||'Menyiapkan edit massal…')+'</p>' : '';
 return heading('Mitra B2B','',button('Tambah mitra','data-b2b="partner-new"','plus',true))+
  panel('Profil mitra tersimpan','',table(['Mitra','Kategori','PIC','Aksi'],list||
   '<tr><td colspan="4">Belum ada profil tersimpan.</td></tr>'))+
  panel('Statistik kunjungan','',partnerStatistics.view(workspace)+status,
   workspace.useCompletePartners&&workspace.patientLoading?'':button(workspace.useCompletePartners&&workspace.patientLoadError?'Coba lagi':'Buka edit massal','data-partner-load-visits="true"'));
}
function warmOverview(workspace){
 if(workspace.overviewLoading)return workspace.overviewLoading;
 workspace.overviewLoading=refreshOverview(workspace).finally(()=>{workspace.overviewLoading=null;});
 return workspace.overviewLoading;
}
async function refreshOverview(workspace){
 workspace.overviewError='';
 try{workspace.overviewGroups=await loadOverviewGroups(workspace);}
 catch(error){workspace.overviewError=authErrorMessage(error);}
 if(state.workspace===workspace&&['overview','pks'].includes(page))render();
 if(state.workspace===workspace&&page==='patients'&&!workspace.useCompletePatients){
  const form=document.getElementById('patient-page-filters');
  if(!form)return;
  const template=document.createElement('template');template.innerHTML=patientListView(workspace);
  for(const name of ['category','unit','payerType']){
   const field=form.elements.namedItem(name),value=field.value;
   field.replaceChildren(...template.content.querySelector('select[name="'+name+'"]').childNodes);
   if(value)field.value=value;
  }
 }
}
function warmPatients(workspace){
 if(workspace.patientLoading)return workspace.patientLoading;
 workspace.patientLoadError='';
 workspace.patientProgress='';
 const controller=page==='patients'&&workspace.useCompletePatients?new AbortController():null;
 workspace.completePatientRead=controller;
 return loadOrganizationPatients(workspace,({loaded})=>{
  workspace.patientProgress='Memuat '+num(loaded)+' kunjungan…';
  if(state.workspace!==workspace||workspace.patientsReady)return;
  const status=document.querySelector(page==='patients'?'#complete-patient-status p':'#content [role=status] p');
  if(status&&(patientPages.has(page)||page==='partners'&&workspace.useCompletePartners||page==='patients'&&workspace.useCompletePatients))status.textContent=workspace.patientProgress;
 },controller?.signal).then(()=>{
  if(state.workspace!==workspace)return;
  invalidateProjections();
  workspace.patientSummary=patientData.summary();
  writePatientSummaryCache(workspace,workspace.patientSummary);
  if(page!=='patients'||workspace.useCompletePatients)render();
 }).catch(error=>{
  if(state.workspace!==workspace)return;
  if(controller?.signal.aborted){
   if(patientPages.has(page))void warmPatients(workspace);
   return;
  }
  workspace.patientLoadError=authErrorMessage(error);
  render();
 }).finally(()=>{
  if(workspace.completePatientRead===controller)workspace.completePatientRead=null;
 });
}
const lastWorkspaceKey='hospitalops-last-workspace';
function rememberWorkspace(){
 const workspace=state.workspace;
 if(!workspace||!currentUser)return;
 try{sessionStorage.setItem(lastWorkspaceKey,JSON.stringify({uid:currentUser.uid,id:workspace.id,at:Date.now()}));}catch{}
}
function forgetWorkspace(){
 try{sessionStorage.removeItem(lastWorkspaceKey);}catch{}
}
function recentWorkspace(user,organizations){
 try{
  const saved=JSON.parse(sessionStorage.getItem(lastWorkspaceKey)||'null');
  const elapsed=Date.now()-saved?.at;
  if(saved?.uid===user.uid&&elapsed>=0&&elapsed<idleMilliseconds&&organizations.some(org=>org.id===saved.id))return saved.id;
 }catch{}
 forgetWorkspace();
}
async function openOrganization(id){
  const user=currentUser;
  const loaded=await loadOrganization(id,user.uid,0,{deferPatients:true});
  if(currentUser!==user)return;
  modal.close();
  state.org=id;
  state.workspace=loaded;invalidateProjections();rememberWorkspace();
  gate.hidden=true;
  shell.hidden=false;
  if(canAdmin())reset();else goto('my-workspace');

}
async function refreshAccount(user,{force=false}={}){
  // Same signed-in user with a workspace already open: keep loaded patient data instead of rebuilding it.
  if(!force&&user&&currentUser?.id===user.id&&state.workspace)return;
  currentUser=user;idleGuard.reset();
  clearWorkspace();
  if(!user&&authMode==='recovery')accountMessage='Sesi pemulihan berakhir. Silakan masuk atau minta tautan baru.';
  accountView(user?'loading':'login');
  if(user?.app_metadata?.hospitalops_password_pending){accountView('setup');return;}
  if(!user){forgetWorkspace();if(startupAuthIssue){cloudError(startupAuthIssue);startupAuthIssue=null;}return;}
  try{
    const assurance=await mfaStatus(user);
    if(currentUser!==user)return;
    if(mfaRequired(assurance)){securityFactorId=assurance.factors[0]?.id||'';accountView('mfa');return;}
    const organizations=await listOrganizations(user.uid);
    if(currentUser!==user)return;
    state.orgs=organizations;
    const recent=recentWorkspace(user,organizations);
    if(recent){
      try{await openOrganization(recent);return;}
      catch(error){if(currentUser!==user)return;forgetWorkspace();accountMessage=authErrorMessage(error);}
    }
    accountView('workspaces');
  }catch(error){if(currentUser===user)cloudError(error)}
}
let securityFactorId='';
async function securitySettings(){
 const status=await mfaStatus();securityFactorId='';
 show('Keamanan akun','<p>Autentikator: <strong>'+esc(status.factors.length?'Aktif':'Belum aktif')+'</strong></p>'+(status.factors.length?'':button('Aktifkan autentikator','data-account="setup-mfa"'))+'<p class="sub">Sesi tampilan dikunci setelah 30 menit tanpa aktivitas. Upload yang sedang berjalan ditunggu sampai selesai. Antrean upload tertunda tetap disimpan untuk pemulihan.</p><p class="sub">Gunakan perangkat tepercaya. Antrean upload lokal belum dienkripsi aplikasi; keluar akun tidak menghapusnya. Gunakan Batalkan antrean pada Data Pasien bila tidak diperlukan.</p>');
}
async function setupMfa(){
 const result=await enrollMfa();securityFactorId=result.id;
 const qr=safeQrSource(result.totp?.qr_code);
 show('Aktifkan autentikator',form('security-mfa', '<p>Pindai QR dengan aplikasi autentikator, lalu masukkan kode 6 digit. Simpan akses pemulihan autentikator di tempat aman.</p>'+(qr?'<img alt="QR autentikator akun runtut" width="220" height="220" src="'+esc(qr)+'">':'')+'<details><summary>Kunci pengaturan manual</summary><code>'+esc(result.totp?.secret||'')+'</code></details>'+label('Kode autentikator',input('code','','text','required inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6"')),'Verifikasi & aktifkan'));
}
const idleGuard=createIdleGuard({active:()=>!!currentUser,busy:()=>working,expire:async()=>{clearWorkspace();accountMessage='Sesi dikunci setelah 30 menit tanpa aktivitas. Silakan masuk kembali.';try{await logout();}catch{currentUser=null;accountView('login');}}});
installIdleGuard(idleGuard);
for(const event of ['pointerdown','keydown','input','touchstart']){
 document.addEventListener(event,e=>{if(e.isTrusted)rememberWorkspace();},{passive:true,capture:true});
}
modal.addEventListener('close',()=>{if(!modal.open){modal.replaceChildren();securityFactorId='';}});
function accountAction(action){
  if(action==='toggle-password'){const field=gate.querySelector('#login-password'),control=gate.querySelector('.auth-eye');if(field){const visible=field.type==='password';field.type=visible?'text':'password';control.setAttribute('aria-pressed',String(visible));control.setAttribute('aria-label',visible?'Sembunyikan kata sandi':'Tampilkan kata sandi');}return;}
  if(action==='help'){show('Bantuan akses','<p>Akun staf dibuat oleh admin atau manager rumah sakit. Hubungi admin untuk meminta akses.</p>'+(currentUser?accountRow('Detail akun','details','content')+accountRow('Keamanan akun','security','settings'):''));return;}
  if(action==='spaces'){show('Tambah ruang kerja',(state.orgs.some(o=>o.role==='owner')?accountRow('Buat ruang kerja','create','plus'):'')+accountRow('Gabung ruang kerja','join','people')+accountRow('Detail akun','details','content'));return;}
  if(action==='details'){show('Detail akun','<dl class="auth-details"><dt>ID akun</dt><dd><code class="auth-uid">'+esc(currentUser.uid)+'</code></dd>'+(state.workspace?'<dt>ID ruang kerja</dt><dd><code class="auth-uid">'+esc(state.workspace.id)+'</code></dd>':'')+'</dl>'+button('Salin ID akun','data-account="copy-uid"'));return;}
  if(action==='profile'){const linked=team.staff().find(p=>p.userId===currentUser.uid&&!p.synthetic);show('Profil marketing','<p>'+esc(linked?.name||'Profil belum terhubung. Minta manager menautkan akun Anda ke profil marketing.')+'</p>'+(['owner','manager','director'].includes(state.workspace?.role)&&allowed(mod('workspace-team'))?accountRow('Kelola profil marketing','link-pic','people'):''));return;}
  if(action==='staff'){if(!canAdmin())return;modal.close();goto('accounts');return;}
  if(action==='logout'){forgetWorkspace();return logout();}
  if(action==='security')return securitySettings().catch(cloudError);
  if(action==='setup-mfa')return setupMfa().catch(cloudError);
  if(action==='copy-uid'){return navigator.clipboard.writeText(currentUser.uid).then(()=>toast('ID akun tersalin.'),()=>toast('Salin ID akun yang ditampilkan secara manual.'));}
  if(action==='link-pic'){if(!['owner','manager','director'].includes(state.workspace?.role))return;modal.close();goto('workspace-team');team.click({team:'tab',teamId:'members'});return;}
  if(['login','register','password','resend'].includes(action)){accountEmail=gate.querySelector('[name="email"]')?.value||accountEmail;accountMessage='';accountView(action);return;}
  if(action==='retry')return refreshAccount(currentUser,{force:true});
  if(action==='create'){
    show('Buat organisasi',form('create-org',label('Nama organisasi / rumah sakit',input('name','','text','required maxlength="60"')),'Buat organisasi'));
    return;
  }
  if(action==='join'){
    show('Akses organisasi tim',form('join-org','<p class="sub">Minta pemilik organisasi menambahkan UID akun Anda sebelum memasukkan ID organisasi.</p>'+
      label('ID organisasi',input('id','','text','required pattern="[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}"')),'Buka organisasi'));
    return;
  }
  accountView(action);
}
function workspaceSettings(){
  const org=state.workspace,linkedPic=team.staff().find(p=>p.userId===currentUser.uid&&!p.synthetic);
  show('Akun',accountIdentity()+'<span class="auth-role">'+esc(({owner:'Pemilik',manager:'Manager',director:'Direktur',staff:'Staf'})[org.role]||'Anggota')+'</span><p class="auth-section-label">RUANG KERJA</p><div class="auth-current-org"><span class="auth-orgmark">'+initials(org.name)+'</span><strong>'+esc(org.name)+'</strong>'+textAction('Ganti','choose')+'</div><div class="auth-menu">'+accountRow('Profil marketing','profile','people',linkedPic?.name||'Belum terhubung')+accountRow('Keamanan akun','security','settings','Autentikator & sesi')+(canAdmin()?accountRow('Kelola staf','staff','people'):'')+accountRow('Detail akun','details','content')+'</div><footer class="auth-footer">'+textAction('Keluar','logout','auth-danger')+'</footer>');
  modal.classList.add('account-dialog');
}

async function handleAccount(form,values){
  const kind=form.dataset.form;
  if(kind==='security-mfa'){if(!securityFactorId)throw Error('Buka ulang pengaturan autentikator.');await verifyMfa(securityFactorId,values.code);securityFactorId='';modal.close();await refreshAccount(currentUser,{force:true});return;}
  if(kind==='create-staff'){await accountAdmin.create(values);const id=state.workspace.id;modal.close();await openOrganization(id);goto('accounts');toast('Akun staf dibuat. Staf wajib mengganti password saat masuk pertama.');return;}
  if(['login','register','password','resend','recovery','setup-password'].includes(kind)){
    const v=validateAuthForm(kind==='setup-password'?'recovery':kind,values);if(v.email)accountEmail=v.email;
    if(kind==='login'){accountMessage='';await login(v.email,v.password);}
    if(kind==='register'){const result=await register(v.email,v.password,v.name);if(!result.session){accountMessage='Jika email belum terdaftar, tautan verifikasi akan dikirim. Periksa inbox dan spam, lalu buka tautannya di browser ini.';emailReadyAt=Date.now()+60000;accountView('resend');}}
    if(kind==='recovery'||kind==='setup-password'){
      if(!currentUser)throw Object.assign(Error('Sesi pemulihan berakhir.'),{code:'session_not_found'});
      if(kind==='setup-password')await manageStaffAccounts({action:'complete-password',password:v.password});else await updatePassword(v.password);history.replaceState(null,'',cleanAuthUrl(location.href));authMode='login';accountEmail=currentUser.email||accountEmail;accountMessage='Kata sandi berhasil diperbarui. Silakan masuk kembali.';await logout();
    }
    if(kind==='password'||kind==='resend'){
      if(Date.now()<emailReadyAt)throw Error('Tunggu '+Math.ceil((emailReadyAt-Date.now())/1000)+' detik sebelum meminta email lagi.');
      if(kind==='password')await resetPassword(v.email);else await resendConfirmation(v.email);
      emailReadyAt=Date.now()+60000;accountMessage=kind==='password'?'Periksa email Anda. Jika email terdaftar, tautan reset akan dikirim.':'Jika diperlukan, tautan verifikasi akan dikirim ke email Anda.';accountView(kind);
    }
    return;
  }
  if(kind==='create-org'||kind==='join-org'){
    const user=currentUser;
    if(kind==='create-org'&&!values.name.trim())throw new Error('Isi nama organisasi.');
    const id=kind==='create-org'?await createOrganization(user.uid,values.name.trim()):values.id;
    if(kind==='join-org')await joinOrganization(user.uid,id);
    if(currentUser!==user)return;
    state.orgs=await listOrganizations(user.uid);
    if(currentUser===user)await openOrganization(id);
  }
  if(kind==='grant-manager'){
    await grantManager(state.org,values.uid.trim());
    modal.close();
    toast('Akses Manager diberikan.');
  }
}

document.addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b)return;if(working){if(b.dataset.uploadDiscard||b.dataset.uploadConfirmDiscard||b.dataset.uploadResume)toast('Proses sebelumnya masih berjalan. Tunggu hasilnya sebelum melanjutkan atau membatalkan antrean.');return;}
 if(b.dataset.patientFull){show('Muat semua data pasien','<p>Semua kunjungan dimuat ke perangkat ini. Untuk organisasi dengan puluhan ribu kunjungan, proses bisa memakan beberapa menit di HP. Daftar tetap bisa dipakai dengan memilih "Batal".</p><div class="actions">'+button('Batal','data-action="close"')+button('Muat semua','data-patient-full-confirm="true"','',true)+'</div>');return;}
 if(b.dataset.patientFullCancel){org().useCompletePatients=false;org().completePatientRead?.abort();render();return;}
 if(b.dataset.patientFullConfirm){modal.close();org().useCompletePatients=true;render();if(!org().patientsReady)void warmPatients(org());return;}
 if(b.dataset.patientTotals){const workspace=org();void warmPatientTotals(workspace);document.getElementById('patient-list-summary').outerHTML=summaryStrip(workspace);return;}
 if(b.dataset.patientListPage||b.dataset.patientListRetry){
  const workspace=org(),list=workspace.patientList;
  if(list)void fetchPatientList(workspace,Number(b.dataset.patientListPage)||list.page,list.filters);
  return;
 }
 if(b.dataset.overviewRetry){void warmOverview(state.workspace);render();return;}
 if(b.dataset.partnerLoadVisits){if(state.workspace&&!state.workspace.patientLoading){state.workspace.useCompletePartners=true;if(!state.workspace.patientsReady)void warmPatients(state.workspace);render();}return;}
 if(b.dataset.patientRetry){void warmPatients(state.workspace);return;}
 if(b.dataset.staff){await accountAdmin.click(b.dataset.staff);return;}
 if(b.dataset.openOrg||b.dataset.account){
  working=true;
  try{
   if(b.dataset.openOrg)await openOrganization(b.dataset.openOrg);
   else if(b.dataset.account==='choose'){forgetWorkspace();modal.close();state.workspace=null;accountView('workspaces')}
   else await accountAction(b.dataset.account);
  }catch(error){cloudError(error)}
  finally{working=false}
  return;
 }
 if(!state.workspace&&b.dataset.action!=='close')return;
 if(b.dataset.uploadDiscard){show('Batalkan antrean upload?','<p>Bagian upload yang belum aktif akan dihapus. Data pasien yang sudah aktif tetap tersedia. Untuk mengunggah data ini lagi, Anda perlu memilih file sumber.</p><div class="actions">'+button('Kembali','data-action="close"')+button('Batalkan antrean','data-upload-confirm-discard="true"','',true)+'</div><p id="upload-discard-status" role="status" aria-live="polite"></p>');return;}
 if(b.dataset.uploadConfirmDiscard){const workspace=state.workspace;working=true;b.disabled=true;b.textContent='Membatalkan…';try{const result=await discardPatientUpload(workspace,{onProgress:message=>{if(state.workspace===workspace){const status=document.getElementById('upload-discard-status');if(status)status.textContent=message;}}});if(state.workspace===workspace){modal.close();render();toast(result.status==='empty'?'Antrean di perangkat ini sudah kosong.':'Antrean dibatalkan. Data pasien aktif tetap tersedia.');}}catch(error){if(state.workspace===workspace){const status=document.getElementById('upload-discard-status');if(status)status.textContent='Pembatalan belum selesai.';cloudError(error);}}finally{working=false;if(b.isConnected){b.disabled=false;b.textContent='Coba batalkan lagi';}}return;}
 if(b.dataset.uploadResume){const workspace=state.workspace;working=true;b.disabled=true;try{await resumePatientUpload(workspace,{onProgress:p=>{b.textContent=progressText(p)}});const fresh=await loadOrganization(workspace.id,currentUser.id,0,{deferPatients:true});if(state.workspace===workspace){state.workspace=fresh;modal.close();goto('patients');toast('Upload selesai dan data tersimpan.');}}catch(error){cloudError(error)}finally{working=false;if(b.isConnected){b.disabled=false;b.textContent='Lanjutkan upload tertunda';}}return;}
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
 if(b.dataset.patients){
  const action=b.dataset.patients;
  if(action==='history'){
   const workspace=org();
   b.disabled=true;
   b.textContent='Memuat riwayat impor…';
   try{
    await loadPatientImportHistory(workspace);
    if(state.workspace===workspace&&page==='patients'){
     render();
     document.querySelector('#patient-import-history')?.setAttribute('open','');
    }
   }catch(error){if(state.workspace===workspace&&page==='patients'){render();cloudError(error);}}
   return;
  }
  patientData.click(b.dataset);return;
 }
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
const queueSearch=delayedTask(220),queueVisual=delayedTask(260);
function handleAppInput(e){
 if(e.target.hasAttribute('data-procedure-name')){patientFields.change(e.target);return}
 if(!state.workspace)return;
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
}
document.addEventListener('input',e=>{
 if(e.target.id==='patient-list-query'){
  const workspace=org(),form=e.target.form;
  clearTimeout(patientListSearchTimer);
  patientListSearchTimer=setTimeout(()=>{if(state.workspace===workspace&&page==='patients'&&form.isConnected)void fetchPatientList(workspace,1,Object.fromEntries(new FormData(form)));},250);
  return;
 }


 const t=e.target,source=state.workspace;
 const search=t.matches?.('#field-search,#patients-query,#directory-query,#partner-patients-query,#partner-detail-query,#b2b-query,#disposition-search,[data-workspace-filter=search],[data-team-search],[data-growth-control=query]');
 if(search||t.form?.dataset.form==='visual-save'){(search?queueSearch:queueVisual)(()=>{if(source===state.workspace&&t.isConnected)handleAppInput({target:t});});return;}
 handleAppInput(e);
});
document.addEventListener('change',async e=>{
 if(!state.workspace)return;
 const t=e.target;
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
 if(t.dataset.toggleModule&&state.workspace){
  if(working){t.checked=!t.checked;return}
  const workspace=state.workspace,previousDisabled=data().disabled,id=t.dataset.toggleModule;invalidateProjections();
  data().disabled=t.checked?data().disabled.filter(x=>x!==id):[...data().disabled,id];
  working=true;
  try{await saveModuleVisibility(workspace);toast(t.checked?'Modul diaktifkan.':'Modul dinonaktifkan.')}
  catch(error){workspace.data.disabled=previousDisabled;invalidateProjections();cloudError(error)}
  finally{working=false;if(state.workspace===workspace){render();document.querySelector('[data-toggle-module="'+id+'"]')?.focus()}}
 }
});
document.addEventListener('submit',async e=>{
 if(e.target.matches('[data-partner-statistics-form]')){
  e.preventDefault();
  const target=document.getElementById('rust-partner-statistics');
  if(state.workspace&&target)void partnerStatistics.fetchPage(target,state.workspace,1,Object.fromEntries(new FormData(e.target)));
  return;
 }
 if(e.target.id==='patient-page-filters'){
  e.preventDefault();clearTimeout(patientListSearchTimer);
  void fetchPatientList(org(),1,Object.fromEntries(new FormData(e.target)));
  return;
 }

 const f=e.target,kind=f.dataset.form;if(!kind)return;e.preventDefault();
 if(working)return;
 const v=Object.fromEntries(new FormData(f));
 if(['security-mfa','login','register','password','resend','recovery','setup-password','create-staff','create-org','join-org','grant-manager'].includes(kind)){
  working=true;
  const submit=f.querySelector('button[type="submit"],button.primary'),previousText=submit?.textContent;if(submit){submit.disabled=true;submit.textContent='Memproses…';}
  try{await handleAccount(f,v)}catch(error){cloudError(error)}finally{working=false;if(submit?.isConnected){submit.disabled=false;submit.textContent=previousText;}}
  return;
 }
 const workspace=state.workspace;
 if(!workspace)return;
 const serverUndo=kind==='patient-undo'&&records('patient-imports').at(-1)?.undo?.version===3;
 if(kind==='patient-upload'||serverUndo){
  if(!canAdmin()){cloudError(Error('Impor hanya dapat dikelola Administrator atau Manager.'));return;}
  const submit=f.querySelector('button.primary');
  working=true;submit.disabled=true;
  let committed=false;
  try{
   if(serverUndo)await undoServerPatientImport(workspace,f.dataset.id);
   else{
    const modules=['ref-directory','patient-source-directory','patient-import-profiles'];
    const originals=modules.map(key=>workspace.data.records[key]);
    const before=entriesFromData(withoutPatientRecords(workspace.data));
    let prepared,metadata;
    try{
     prepared=patientData.prepareServerImport();
     metadata=[...entriesFromData(withoutPatientRecords(workspace.data))].flatMap(([id,payload])=>
      modules.some(key=>id.startsWith('record~'+key+'~'))&&JSON.stringify(before.get(id))!==JSON.stringify(payload)
       ? [{id,payload,version:workspace.baseline.get(id)??null}]:[]);
    }finally{
     modules.forEach((key,i)=>{if(originals[i])workspace.data.records[key]=originals[i];else delete workspace.data.records[key];});
    }
    const fields=new Map(patientFields.fields().map(field=>[field.id,field]));
    const custom=new Map();
    for(const item of prepared.custom)for(const [id,value] of Object.entries(item.values)){
     const field=fields.get(id);
     if(!field||field.deleted||field.scope==='program'||value===null)continue;
     const entity=extraEntity(field,item.row);
     if(!custom.has(entity))custom.set(entity,Object.create(null));
     custom.get(entity)[id]=value;
    }
    await saveServerPatientImport(workspace,{...prepared,custom,metadata},uploadProgress);
   }
   committed=true;
   const fresh=await loadOrganization(workspace.id,currentUser.id,0,{deferPatients:true});
   if(state.workspace===workspace){
    invalidateProjections();
    state.workspace=fresh;modal.close();goto('patients');
    toast(serverUndo?'Impor terakhir dibatalkan.':'Impor tersimpan.');
   }
  }catch(error){
   if(state.workspace===workspace){
    if(committed){clearWorkspace();accountView('workspaces');toast('Perubahan tersimpan. Buka kembali organisasi untuk memuat hasilnya.');}
    else{if(workspace.uploadPending)render();cloudError(error);}
   }
  }finally{working=false;submit.disabled=false;}
  return;
 }
 if(kind==='patient-undo'&&canAdmin()&&!workspace.patientsReady){
  working=true;
  try{await loadOrganizationPatients(workspace);invalidateProjections();}
  catch(error){cloudError(error);return;}
  finally{working=false;}
  if(state.workspace!==workspace||!f.isConnected)return;
 }
 const metadataOnly=['activity','module','email','record','leadcost','ads','partner-profile-save'].includes(kind)||kind.startsWith('growth-rfm-');
 if(!metadataOnly&&!workspace.patientsReady){cloudError(Error('Data pasien masih dimuat. Tunggu sampai selesai sebelum menyimpan perubahan.'));return;}
 if(!canAdmin()&&!['team-pic-request','team-pic-transition','growth-ucc-partner','growth-ucc-mou','growth-ucc-patient','growth-ucc-claim-new','growth-ucc-claim-confirm'].includes(kind)){cloudError(new Error('Perubahan data ini hanya untuk Administrator atau Manager.'));return;}
 const before=structuredClone(metadataOnly?withoutPatientRecords(data()):data());invalidateProjections();
 if(kind==='activity'){edit(v.module);return}
 if(kind==='analysis-scope-save'||kind.startsWith('growth-')||kind==='disposition-save'||kind.startsWith('partner-')||kind.startsWith('lab-tariff-')||kind.startsWith('directory-')||kind.startsWith('visual-')||kind.startsWith('target-')||kind.startsWith('team-')||kind.startsWith('patient-')||kind.startsWith('b2b-')||['ops-pks','ops-pks-link','ops-referral','ops-import'].includes(kind)){
  working=true;
  const submit=f.querySelector('button.primary');submit.disabled=true;
  try{
   const result=await (kind==='analysis-scope-save'?analysisScope:kind.startsWith('growth-')?growth:kind==='disposition-save'?dispositions:kind.startsWith('partner-')?partnerPatients:kind.startsWith('lab-tariff-')?labTariffs:kind.startsWith('directory-')?directory:kind.startsWith('visual-')?visuals:kind.startsWith('target-')?targets:kind.startsWith('team-')?team:['patient-upload','patient-undo'].includes(kind)?patientData:kind.startsWith('patient-')?patientFields:kind.startsWith('b2b-')?b2b:operations).mutate(f,v);
   invalidateProjections();
   if(result.pending)return;
   await saveChanges(workspace,before,{resumable:kind==='patient-upload',patientCount:result.uploadCount||0,onProgress:uploadProgress,metadataOnly});
   if(state.workspace!==workspace)return;
   if(['patient-upload','patient-undo'].includes(kind)){
    if(workspace.patientList)workspace.patientList.receivedAt=0;
    delete workspace.patientTotals;
    delete workspace.patientTotalsError;
    workspace.overviewGroups=null;
   }
   modal.close();goto(page==='my-workspace'?'my-workspace':result.page);if(result.patientKey)patientFields.detailByKey(result.patientKey);if(result.partnerKey&&workspace.patientsReady)partnerPatients.detailByKey(result.partnerKey);if(result.opportunityId)b2b.detailById(result.opportunityId);toast(result.message);
  }catch(error){if(metadataOnly){for(const key of patientRecordKeys){if(workspace.data.records[key])before.records[key]=workspace.data.records[key];}}workspace.data=before;invalidateProjections();if(state.workspace===workspace){if(workspace.uploadPending)render();cloudError(error)}}
  finally{working=false;submit.disabled=false}
  return;
 }
 if((['record','module','ads'].includes(kind))&&!v.name.trim()){
  f.elements.name.setCustomValidity('Isi nama.');f.elements.name.reportValidity();
  f.elements.name.addEventListener('input',()=>f.elements.name.setCustomValidity(''),{once:true});return;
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
   const invalidCompletion=linked&&v.status==='Selesai'&&(link?.closed||!(count>0)||v.date>currentDate());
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
 working=true;
 f.querySelector('button[type="submit"],button.primary').disabled=true;
 try{
  await saveChanges(workspace,before,{metadataOnly});
  if(state.workspace!==workspace)return;
  modal.close();
  if(newModule)goto(newModule);
  else render();
  toast('Perubahan tersimpan.');
 }catch(error){if(metadataOnly){for(const key of patientRecordKeys){if(workspace.data.records[key])before.records[key]=workspace.data.records[key];}}workspace.data=before;invalidateProjections();if(state.workspace===workspace){if(workspace.uploadPending)render();cloudError(error)}}
 finally{working=false;f.querySelector('button[type="submit"],button.primary').disabled=false}
});
accountView('loading');
if(startupAuthIssue)history.replaceState(null,'',cleanAuthUrl(location.href));
watchUser(refreshAccount,cloudError,user=>{currentUser=user;clearWorkspace();accountView('recovery');});

document.addEventListener('keydown',e=>{const b=e.target.closest?.('[role="tab"][data-workspace="tab"]');if(!b||!['ArrowRight','ArrowLeft','Home','End'].includes(e.key))return;const tabs=[...b.parentElement.querySelectorAll('[role="tab"]')],i=tabs.indexOf(b),next=e.key==='Home'?0:e.key==='End'?tabs.length-1:(i+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;e.preventDefault();workspace.click(tabs[next].dataset);});

installRuntutUI();

function progressText(p){return p.phase==='upgrade'?'Menata antrean lama ke batch baru…':p.phase==='prepare'?'Menyiapkan batch upload'+(p.total?' '+p.sent+' / '+p.total:'')+'…':p.phase==='commit'?'Memvalidasi dan mengaktifkan data…':p.phase==='done'?'Upload tersimpan.': 'Menyimpan batch '+p.sent+' / '+p.total+(p.patientCount?' · '+p.patientCount.toLocaleString('id-ID')+' kunjungan':'');}
function uploadProgress(p){const node=document.getElementById('patient-upload-progress');if(node)node.textContent=progressText(p);}
