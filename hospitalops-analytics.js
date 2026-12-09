import {patientRevenue} from './hospitalops-patient-metrics.js?v=20261202-revenuezero1';
import {patientDate,patientKey} from './hospitalops-patient-model.js?v=20261209-smooth1';
export const dimensions=[['rfmSegment','Segmen mitra (terkini)'],['rfmAutomatic','Segmen mitra otomatis (terkini)'],['uccPartner','Mitra referral UCC'],['uccStatus','Status pengajuan fee UCC'],['month','Bulan masuk'],['day','Tanggal masuk'],['dischargeMonth','Bulan keluar'],['dischargeDay','Tanggal keluar'],['category','Kategori sumber'],['unit','Unit / poli'],['payer','Penjamin'],['insurance','Grup jaminan'],['payerType','Tipe Penjamin'],['doctor','Dokter'],['company','Perusahaan'],['careClass','Kelas perawatan'],['billStatus','Status billing']];
export const metrics=[['visits','Jumlah kunjungan'],['patients','Pasien unik (No RM)'],['revenue','Pendapatan'],['average','Rata-rata pendapatan / kunjungan terisi'],['sourceBilling','Total Billing (data sumber)'],['claims','Tarif e-Klaim / InaCBGs']];
export const operators=[['eq','Sama dengan'],['neq','Tidak sama dengan'],['contains','Mengandung'],['notContains','Tidak mengandung'],['in','Salah satu (; dipisah)'],['gte','Lebih besar / sama'],['lte','Lebih kecil / sama'],['empty','Kosong'],['notEmpty','Terisi']];
const positions={category:7,unit:8,payer:9,insurance:10,payerType:13,labExam:14,doctor:15,careClass:17,company:18,billStatus:27,name:4,rm:1,registration:2};
export const metricOf=m=>['billing','insuranceAmount'].includes(m)?'revenue':m||'visits';
export const isDeparture=d=>['dischargeMonth','dischargeDay'].includes(d);
export const dateBasis=c=>c.dateBasis&&c.dateBasis!=='auto'?c.dateBasis:isDeparture(c.group)?'discharge':'admission';
export const textValue=v=>v===null||v===undefined?'':Array.isArray(v)?v.join('; '):typeof v==='boolean'?v?'Ya':'Tidak':String(v).trim();
const folded=v=>textValue(v).toLocaleLowerCase('id-ID');
const missing=v=>v===null||v===undefined||textValue(v)==='';
const numeric=v=>missing(v)||!Number.isFinite(Number(v))?null:Number(v);
export function valueOf(row,field){
 if(field==='month'||field==='day'){const d=patientDate(row[5]);return field==='month'?d.slice(0,7):d}
 if(isDeparture(field)){const d=patientDate(row[6]);return field==='dischargeMonth'?d.slice(0,7):d}
 if(['rfmSegment','rfmAutomatic','uccPartner','uccStatus'].includes(field))return row[30]?.[field];
 if(field==='revenue')return patientRevenue(row);
 if(field==='sourceBilling')return numeric(row[12]);
 if(field==='claims')return numeric(row[11]);
 return field?.startsWith('custom:')?row[29]?.[field.slice(7)]:row[positions[field]];
}
export function groupValue(row,field){return textValue(valueOf(row,field))||'Belum diisi'}
export function normalizeConfig(c={}){return {...c,group:c.group||'month',metric:metricOf(c.metric),group2:c.group2||'',group3:c.group3||'',pivot:c.pivot||'month',limit:Math.min(100,Math.max(1,Number(c.limit)||12)),columnLimit:Math.min(36,Math.max(1,Number(c.columnLimit)||12)),conditions:Array.isArray(c.conditions)?c.conditions:[],logic:c.logic==='or'?'or':'and'}}
export function matchesCondition(row,f){
 const raw=valueOf(row,f.field),text=folded(raw),wanted=folded(f.value);
 switch(f.op){
  case 'eq':return text===wanted;case 'neq':return text!==wanted;
  case 'contains':return text.includes(wanted);case 'notContains':return !text.includes(wanted);
  case 'in':return String(f.value||'').split(';').some(v=>folded(v)===text);
  case 'empty':return missing(raw);case 'notEmpty':return !missing(raw);
  case 'gte':case 'lte':{const n=numeric(raw),v=numeric(f.value);return n!==null&&v!==null&&(f.op==='gte'?n>=v:n<=v)}
  default:return false;
 }
}
export function matchesRow(row,config={}){
 const d=patientDate(row[dateBasis(config)==='discharge'?6:5]);
 if(config.from&&(!d||d<config.from)||config.to&&(!d||d>config.to))return false;
 for(const [key,index] of [['category',7],['insurance',10],['payerType',13],['labExam',14]])if(config[key]&&textValue(row[index])!==String(config[key]))return false;
 if(config.customField&&textValue(row[29]?.[config.customField])!==textValue(config.customValue))return false;
 const conditions=config.conditions||[];
 return !conditions.length||(config.logic==='or'?conditions.some(f=>matchesCondition(row,f)):conditions.every(f=>matchesCondition(row,f)));
}
export const filteredRows=(rows,config,dashboard={})=>rows.filter(r=>matchesRow(r,config)&&matchesRow(r,dashboard));
function bucket(){return {visits:0,patients:new Set(),revenue:0,revenueCount:0,sourceBilling:0,billingCount:0,claims:0,claimsCount:0,custom:new Map()}}
function rowFacts(r,customMetrics){const id=patientKey(r);return {patient:id.startsWith('rm:')?id:null,revenue:patientRevenue(r),billing:numeric(r[12]),claims:numeric(r[11]),custom:customMetrics.map(m=>[m,numeric(valueOf(r,m))])};}
function accumulate(b,f){
 b.visits++;if(f.patient)b.patients.add(f.patient);
 if(f.revenue!==null){b.revenue+=f.revenue;b.revenueCount++;}
 if(f.billing!==null){b.sourceBilling+=f.billing;b.billingCount++;}
 if(f.claims!==null){b.claims+=f.claims;b.claimsCount++;}
 for(const [m,n] of f.custom)if(n!==null){const a=b.custom.get(m)||{sum:0,count:0};a.sum+=n;a.count++;b.custom.set(m,a);}
}
export function measure(b,m){
 if(!b)return null;m=metricOf(m);
 if(m==='patients')return b.patients.size;
 if(m==='revenue')return b.revenueCount?b.revenue:null;
 if(m==='average')return b.revenueCount?b.revenue/b.revenueCount:null;
 if(m==='sourceBilling')return b.billingCount?b.sourceBilling:null;
 if(m==='claims')return b.claimsCount?b.claims:null;
 if(m.startsWith('custom:'))return b.custom.get(m)?.count?b.custom.get(m).sum:null;
 return b.visits;
}
export function analyze(rows,config,dashboard={}){
 const c=normalizeConfig(config),dims=[c.group,c.group2,c.group3].filter(Boolean),selectedMetrics=[...new Set([c.metric,c.metric2,c.metric3].filter(Boolean).map(metricOf))],customMetrics=selectedMetrics.filter(m=>m.startsWith('custom:'));
 const groups=new Map(),columns=new Map(),total=bucket();let missingRM=0,missingDate=0;
 const source=filteredRows(rows,c,dashboard);
 for(const r of source){
  const facts=rowFacts(r,customMetrics);if(!facts.patient)missingRM++;
  if(!patientDate(r[dateBasis(c)==='discharge'?6:5]))missingDate++;
  const parts=dims.map(d=>groupValue(r,d)),key=JSON.stringify(parts),col=groupValue(r,c.pivot);
  if(!groups.has(key))groups.set(key,{key,parts,bucket:bucket(),cells:new Map()});
  const g=groups.get(key);if(!g.cells.has(col))g.cells.set(col,bucket());if(!columns.has(col))columns.set(col,bucket());
  for(const b of [total,g.bucket,g.cells.get(col),columns.get(col)])accumulate(b,facts);
 }
 const comparator=c.sort==='category'?(a,b)=>a.key.localeCompare(b.key,'id',{numeric:true}):(a,b)=>{const x=measure(a.bucket,c.metric),y=measure(b.bucket,c.metric);if(x===null||y===null)return x===y?0:x===null?1:-1;return (c.sort==='ascending'?x-y:y-x)||a.key.localeCompare(b.key)};
 const allGroups=[...groups.values()].sort(comparator),shown=allGroups.filter(g=>measure(g.bucket,c.metric)!==null).slice(0,c.limit),allColumns=[...columns.keys()].sort((a,b)=>a.localeCompare(b,'id',{numeric:true}));
 return {config:c,dims,metrics:selectedMetrics,source,total,rows:shown,groups:allGroups.length,columns:allColumns.slice(0,c.columnLimit),columnTotals:columns,columnCount:allColumns.length,visits:source.length,missingRM,missingDate};
}
export function previousPeriod(config){
 if(!config.from||!config.to)return null;
 const start=Date.parse(config.from+'T00:00:00Z'),end=Date.parse(config.to+'T00:00:00Z');if(!Number.isFinite(start)||!Number.isFinite(end)||end<start)return null;
 const day=86400000;return {...config,from:new Date(start-(end-start+day)).toISOString().slice(0,10),to:new Date(start-day).toISOString().slice(0,10),compare:false};
}
export function aggregatePatients(rows,config){
 const a=analyze(rows,config);return {rows:a.rows.map(g=>({key:g.parts[0],value:measure(g.bucket,a.config.metric)})),groups:a.groups,visits:a.visits,missingRM:a.missingRM,missingDate:a.missingDate};
}
