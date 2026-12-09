import {patientDate,visitKey} from './hospitalops-patient-model.js?v=20261209-smooth1';
import {patientRevenue} from './hospitalops-patient-metrics.js?v=20261202-revenuezero1';
import {matchesCondition,textValue} from './hospitalops-analytics.js?v=20261209-smooth1';
import {effectiveDays,monthDays} from './hospitalops-target-calendar.js?v=20261205-target1';
export const normalize=v=>textValue(v).toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
function segmentText(p){const tk=/bpjs\s*(ketenagakerjaan|tk)|bpjstk|jamsostek/.test(p),jr=/jasa\s*raharja|(^| )jr( |$)/.test(p);if(tk&&jr)return 'uncertain';if(tk)return 'bpjstk';if(jr)return 'jr';if(/bpjs\s*kesehatan|(^| )jkn( |$)|(^| )bpjs( |$)/.test(p)&&!/(non jkn|non bpjs)/.test(p))return 'jkn';return ''}
export function payerSegment(r){return segmentText(normalize(r[9]))||segmentText(normalize([r[10],r[13]].join(' ')))||'nonjkn'}
const make=(id,name,tier,category='',segment='nonjkn',terms='')=>({id,name,tier,category,segment,terms,matchField:'service',conditions:[],logic:'and',unit:'kunjungan',volumeField:'',available:true,enabled:true});
export const defaultIndicators=[
 {...make('upgrade','Upgrade Kelas dari JKN','special','','all'),available:false},
 make('nonjkn-igd','IGD Non-JKN','regular','IGD'),make('nonjkn-poli','Poli Non-JKN','regular','RAWAT JALAN'),
 make('secretome','Injeksi Secretome','special','','all','secretome'),make('nonjkn-ranap','Ranap Non-JKN reguler','regular','RAWAT INAP'),
 make('cathlab','Cathlab','special','','all','cathlab;cath lab'),make('sc-syariah','SC Syariah','special','','all','sc syariah'),{...make('sc','SC / Persalinan Normal','special','','all','sectio;caesarea;sesar;persalinan normal;sc'),excludeTerms:'sc syariah'},
 make('hemoroid','Laser Hemoroidektomi','special','','all','hemoroid;haemorrhoid'),make('evla','EVLA','special','','all','evla'),make('laparoskopi','Laparoskopi Bedah / Obgyn','special','','all','laparoskopi;laparoscopy'),
 make('mcu','MCU','special','','all','mcu;medical check up'),make('vaksin','Vaksin','special','','all','vaksin;vaksinasi;imunisasi'),make('micro','Lab Mikrobiologi','special','','all','mikro;mikrobiologi;microbiology'),make('pa','Lab Patologi Anatomi','special','','all','pa;patologi anatomi'),
 make('tk-rj','Rajal BPJS TK','regular','RAWAT JALAN','bpjstk'),make('tk-ri','Ranap BPJS TK reguler','regular','RAWAT INAP','bpjstk'),make('arthroscopy','Arthroscopy / ACL','special','','all','arthroscopy;arthroskopi;artroskopi;acl'),make('jr-rj','Rajal JR','regular','RAWAT JALAN','jr'),make('jr-ri','Ranap JR reguler','regular','RAWAT INAP','jr')
];
export const careClassChoices=[['class1','Kelas 1'],['class2','Kelas 2'],['class3','Kelas 3'],['vip','VIP'],['suite','Suite'],['presidential','Presidential Suite']];
export function normalizeCareClass(value){
 let text=normalize(value);if(!text||/\b(perina|nicu|picu|icu|hcu)(?=\d|\b)/.test(text))return '';
 text=text.replace(/^(kelas|kls|class)\s*/,'');
 const level=text.match(/^(iii|ii|i|[123])(?:$|\s)/);if(level)return 'class'+({i:'1',ii:'2',iii:'3'}[level[1]]||level[1]);
 if(/^(presidential|president|presiden|presidensial)\s*(suite|suit)(?:$|\s)/.test(text))return 'presidential';
 if(/^vip(?:$|\s)/.test(text))return 'vip';if(/^(suite|suit)(?:$|\s)/.test(text))return 'suite';return '';
}
export const restrictVolumeClass=rule=>rule.volumeClassMode==='approved'||rule.volumeClassMode!=='all'&&rule.tier==='regular'&&normalize(rule.category)==='rawat inap';
export function volumeContribution(row,rule={}){
 if(restrictVolumeClass(rule)){const key=normalizeCareClass(row[17]),allowed=rule.volumeCareClasses||careClassChoices.map(([id])=>id);if(!key||!allowed.includes(key))return {value:0,excluded:true,reason:!textValue(row[17])?'Kelas perawatan kosong':!key?'Kelas di luar daftar / belum dikenali':'Kelas tidak diizinkan pada aturan volume',careClass:key};}
 const raw=rule.volumeField?row[29]?.[rule.volumeField.replace(/^custom:/,'')]:1,value=raw===null||raw===undefined||String(raw).trim()===''?null:Number(raw);return {value:value!==null&&Number.isInteger(value)&&value>=0?value:null,excluded:false,reason:'',careClass:normalizeCareClass(row[17])};
}
export function indicatorRules(overrides=[]){const map=new Map(overrides.map(r=>[r.id,r]));return [...defaultIndicators.map(r=>({...r,...map.get(r.id)})),...overrides.filter(r=>!defaultIndicators.some(d=>d.id===r.id))]}
function serviceText(row,fields=[]){return [row[8],row[14],...fields.filter(f=>/tindakan|perawatan|pemeriksaan|lab/i.test(f.label)&&(['select','multiselect'].includes(f.type)||f.type==='text'&&/^(nama tindakan|jenis tindakan|jenis pemeriksaan|cek lab|jenis lab)$/i.test(f.label.trim()))).map(f=>row[29]?.[f.id])].map(textValue).join(' ; ')}
function termMatch(text,term){const a=' '+normalize(text)+' ',b=normalize(term);return !!b&&(b.length<=3?a.includes(' '+b+' '):a.includes(b))}
export function matchesIndicator(row,rule,fields=[]){
 if(rule.enabled===false||rule.available===false)return false;const segment=payerSegment(row);
 if(rule.segment!=='all'&&segment!==rule.segment||rule.category&&normalize(row[7])!==normalize(rule.category))return false;
 if(rule.terms||rule.excludeTerms){const value=rule.matchField==='service'?serviceText(row,fields):rule.matchField==='labExam'?row[14]:rule.matchField==='unit'?row[8]:row[29]?.[String(rule.matchField).replace(/^custom:/,'')];if(rule.excludeTerms&&rule.excludeTerms.split(';').some(t=>termMatch(value,t)))return false;if(rule.terms&&!rule.terms.split(';').some(t=>termMatch(value,t)))return false}
 else if(rule.tier==='special'&&!rule.conditions?.length)return false;
 const conditions=rule.conditions||[];return !conditions.length||(rule.logic==='or'?conditions.some(f=>matchesCondition(row,f)):conditions.every(f=>matchesCondition(row,f)));
}
export function missingRuleFields(rule,fields=[]){const ids=[rule.matchField,rule.volumeField,...(rule.conditions||[]).map(f=>f.field)].filter(k=>k?.startsWith('custom:')).map(k=>k.slice(7));return ids.filter(id=>!fields.some(f=>f.id===id))}
export function allocateRow(row,rules,fields=[]){
 if(payerSegment(row)==='jkn')return {status:'excluded',matches:[]};
 const invalid=rules.filter(r=>r.enabled!==false&&r.available!==false&&missingRuleFields(r,fields).length&&(r.segment==='all'||r.segment===payerSegment(row))&&(!r.category||normalize(r.category)===normalize(row[7])));if(invalid.length)return {status:'unallocated',matches:invalid.map(r=>r.id),reason:'Custom field pemetaan tidak tersedia'};
 if(payerSegment(row)==='uncertain')return {status:'unallocated',matches:[]};
 for(const tier of ['special','regular']){const matches=rules.filter(r=>r.tier===tier&&matchesIndicator(row,r,fields));if(matches.length===1)return {status:'allocated',id:matches[0].id,matches:[matches[0].id]};if(matches.length>1)return {status:'conflict',matches:matches.map(r=>r.id)}}
 return {status:'unallocated',matches:[]};
}
function bucket(){return {volume:0,revenue:0,revenueCount:0,visits:0,missingRevenue:0,missingVolume:0,volumeExcluded:0,volumeExcludedEntries:[],entries:[]}}
function add(b,entry,rule){b.entries.push(entry);b.visits++;const contribution=volumeContribution(entry.row,rule);if(contribution.excluded){b.volumeExcluded++;b.volumeExcludedEntries.push(entry)}else if(contribution.value===null)b.missingVolume++;else b.volume+=contribution.value;if(entry.revenue===null)b.missingRevenue++;else {b.revenue+=entry.revenue;b.revenueCount++}}

export function targetMetrics(target,actual,calendar,ready=true){
 const T=target===null||target===undefined||target===''?null:Number(target),{total:H,elapsed:h,remaining}=calendar;
 return {target:T,actual,targetToDate:T!==null&&H?T*h/H:null,gap:T!==null&&H&&actual!==null?actual-T*h/H:null,attainment:T>0&&actual!==null?actual/T*100:null,dailyTarget:T!==null&&H?T/H:null,dailyActual:h&&actual!==null?actual/h:null,projection:ready&&h&&actual!==null?actual/h*H:null,needed:T!==null&&remaining&&actual!==null?Math.max(T-actual,0)/remaining:null,projectedGap:ready&&h&&T!==null&&actual!==null?actual/h*H-T:null};
}
export function monitorTargets(rows,{month,cutoff='',confirmed=false,rules=indicatorRules(),targets=[],calendar={},fields=[]}={}){
 const effective=effectiveDays(month,cutoff,calendar),buckets=new Map(rules.filter(r=>r.enabled!==false).map(r=>[r.id,bucket()])),unallocated=bucket(),conflicts=bucket(),total=bucket(),missingDates=[],duplicates=[],seen=new Map(),duplicateConflicts=bucket();let excluded=0;
 const entries=[];
 for(const row of rows){const date=patientDate(row[6]);if(!date){if(payerSegment(row)!=='jkn')missingDates.push({row,date:'',revenue:patientRevenue(row),status:'missingDate',matches:[]});continue}if(!date.startsWith(month)||!cutoff||date>cutoff)continue;
  const key=visitKey(row),entry={row,date,revenue:patientRevenue(row),...allocateRow(row,rules,fields)};
  if(entry.status==='excluded'){excluded++;continue}
  if(seen.has(key)){duplicates.push(entry);if(JSON.stringify(seen.get(key).row)!==JSON.stringify(row))seen.get(key).duplicateConflict=true;continue}seen.set(key,entry);entries.push(entry);
 }
 for(const entry of entries){if(entry.duplicateConflict)entry.revenue=null;add(total,entry);if(entry.duplicateConflict){entry.status='duplicateConflict';add(duplicateConflicts,entry);continue}if(entry.status==='allocated')add(buckets.get(entry.id),entry,rules.find(r=>r.id===entry.id));else add(entry.status==='conflict'?conflicts:unallocated,entry)}
 const metrics=[...buckets].map(([id,b])=>{const r=rules.find(r=>r.id===id),t=targets.find(t=>t.indicatorId===id&&t.month===month)||{},available=r.available!==false,allocationIssues=entries.filter(e=>e.status!=='allocated'&&(e.matches||[]).includes(id)).length;return {id,rule:r,...b,available,allocationIssues,volumeMetrics:available?targetMetrics(t.volume,b.missingVolume||allocationIssues?null:b.volume,effective,confirmed&&!b.missingVolume):null,revenueMetrics:available?targetMetrics(t.revenue,b.missingRevenue||allocationIssues?null:b.revenue,effective,confirmed&&!b.missingRevenue):null,target:t}});
 const daily=monthDays(month).map(date=>{const dayEntries=entries.filter(e=>e.date===date),b=bucket();dayEntries.forEach(e=>add(b,e));return {date,...b,effective:effective.days.find(d=>d.date===date).effective}});
 return {month,cutoff,confirmed,effective,metrics,total,unallocated,conflicts,duplicateConflicts,missingDates,duplicates,excluded,entries,daily};
}
export function suggestedMonth(rows,today){const dates=rows.map(r=>patientDate(r[6])).filter(d=>d&&d<=today).sort();return dates.at(-1)?.slice(0,7)||today.slice(0,7)}
