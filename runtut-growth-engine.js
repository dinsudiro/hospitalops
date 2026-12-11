import {patientRevenue} from './hospitalops-patient-metrics.js';
import {patientDate,visitKey,patientKey} from './hospitalops-patient-model.js?v=20261209-smooth1';
export const key=v=>String(v??'').trim().replace(/\s+/g,' ').toLocaleLowerCase('id-ID');
export const segments=['Champion','Loyal','Potential','Need Attention','Lost'];
export const rfmDefaults={months:12,recentDays:60,lostDays:180,activeMonths:3,medium:5000000,high:20000000};
export function validateRfm(p){for(const k of Object.keys(rfmDefaults))if(!Number.isFinite(+p[k])||+p[k]<1)throw Error('Parameter RFM harus positif.');if(p.months>120||p.recentDays>=p.lostDays||p.medium>=p.high||p.activeMonths>p.months)throw Error('Periksa rentang hari, bulan aktif, dan ambang pendapatan.');return Object.fromEntries(Object.keys(rfmDefaults).map(k=>[k,+p[k]]));}
export function rfmPeriod(asof,params=rfmDefaults,period={}){
 const end=patientDate(asof),mode=period.mode||'rolling';if(!end)return {error:'Tanggal acuan belum valid'};
 let from='',to=end;
 if(mode==='rolling'){const start=new Date(end+'T00:00:00Z');start.setUTCDate(1);start.setUTCMonth(start.getUTCMonth()-(params.months||12)+1);from=start.toISOString().slice(0,10);}
 if(mode==='month'){if(!/^\d{4}-\d{2}$/.test(period.month||''))return {error:'Pilih bulan'};from=patientDate(period.month+'-01');if(!from)return {error:'Bulan belum valid'};const d=new Date(from+'T00:00:00Z');d.setUTCMonth(d.getUTCMonth()+1);d.setUTCDate(0);to=d.toISOString().slice(0,10);}
 if(mode==='year'){if(!/^\d{4}$/.test(period.year||'')||+period.year<1900||+period.year>9999)return {error:'Tahun belum valid'};from=period.year+'-01-01';to=period.year+'-12-31';}
 if(mode==='range'){from=patientDate(period.from);to=patientDate(period.to);if(!from||!to)return {error:'Lengkapi tanggal mulai dan selesai'};}
 if(!['rolling','all','month','year','range'].includes(mode))return {error:'Periode belum valid'};
 if(to>end)to=end;if(from&&from>to)return {error:'Periode harus dimulai sebelum atau pada tanggal acuan'};
 return {from,to,mode};
}
export function isAggregatePayer(name){return ['umum','pribadi','umum / pribadi','umum/pribadi','jaminan pribadi','pembayaran pribadi'].includes(key(name));}
export function rfm(rows,asof,params=rfmDefaults,period={}){
 const p={...rfmDefaults,...params},range=rfmPeriod(asof,p,period),empty={r:null,f:0,m:null,visits:0,missing:0,issues:0,provisional:false};
 if(range.error)return {...empty,segment:'Periode belum valid',reason:range.error};
 const {from:since,to:end}=range,seen=new Set(),valid=[];let issues=0;
 for(const r of rows){if(seen.has(visitKey(r)))continue;seen.add(visitKey(r));const d=patientDate(r[6]);if(!d){issues++;continue}if(d<=end)valid.push({r,d});}
 if(!valid.length)return {...empty,issues,segment:issues?'Tanggal belum tersedia':'Belum ada transaksi',reason:issues?'Tanggal Keluar belum tersedia pada '+issues+' kunjungan':'Belum ada transaksi sampai '+end,from:since,to:end};
 const last=valid.reduce((a,b)=>a.d>b.d?a:b).d,R=Math.floor((Date.parse(end+'T00:00:00Z')-Date.parse(last+'T00:00:00Z'))/86400000),window=valid.filter(v=>!since||v.d>=since),F=new Set(window.map(v=>v.d.slice(0,7))).size,missing=window.filter(v=>patientRevenue(v.r)===null).length,M=window.length&&missing===window.length?null:window.reduce((s,v)=>s+(patientRevenue(v.r)??0),0);
 const segment=M===null?'Pendapatan belum tersedia':R>=p.lostDays?'Lost':R<=p.recentDays&&F>=p.activeMonths&&M>=p.high?'Champion':R<=p.recentDays&&F>=p.activeMonths&&M>=p.medium?'Loyal':M>=p.high?'Potential':'Need Attention';
 return {segment,r:R,f:F,m:M,last,visits:window.length,missing,issues,provisional:!!(issues||missing),from:since,to:end,reason:`R ${R} hari · F ${F} bulan aktif · M ${M===null?'belum tersedia':'Rp'+M.toLocaleString('id-ID')} · ${since||'Awal data'}–${end}`};
}
// PERDIR 66/PERDIR-DIR/XI/2026, pages 2–4; Non-JKN >100m clarified by the user on 6 December 2026. Rp500,000 belongs to the Rp50,000 tier (user clarification, 9 December 2026). Other boundaries unchanged.
export function referralFee(v,partner={}){const reasons=[];if(!partner.verified)reasons.push('Mitra belum diverifikasi');if(!v.newPatient)reasons.push('Status pasien baru belum diverifikasi');if(!v.preArrival||!v.evidence)reasons.push('Bukti rujukan sebelum kedatangan belum lengkap');if(!v.closeBill)reasons.push('Pembayaran belum close bill');if(!['umum','asuransi','bpjstk','jkn-cost'].includes(v.payer))reasons.push('Jaminan belum memenuhi ketentuan');const base=Number(v.base);if(!Number.isFinite(base)||base<=0)reasons.push('Dasar billing belum valid');if(!v.baseVerified)reasons.push('Dasar billing belum diverifikasi');let amount=null;
if(!reasons.length){if(v.scheme==='travel'){if(partner.type!=='Travel')reasons.push('Skema hanya untuk mitra Travel');else amount=Math.round(base*.1);}else if(v.payer==='jkn-cost'){const tiers=[[100000000,3000000],[50000000,2000000],[20000000,700000],[10000000,500000],[5000000,200000],[1000000,70000],[20000,20000]];amount=tiers.find(([b])=>base>b)?.[1]??null;if(amount===null)reasons.push('Billing cost sharing ≤Rp20.000 belum diatur');}else if(v.scheme==='penunjang'){if(!['umum','asuransi'].includes(v.payer))reasons.push('Persentase penunjang untuk jaminan ini belum diatur');else amount=Math.round(base*(v.payer==='umum'?.07:.05));}else if(v.scheme==='nonjkn'){amount=base===500000?50000:base<500000?20000:[[100000000,3500000],[50000000,2500000],[20000000,1000000],[10000000,700000],[5000000,300000],[1000000,100000],[500000,50000]].find(([b])=>base>b)?.[1]??null;}else reasons.push('Pilih skema layanan');}
return {amount:reasons.length?null:amount,reasons,eligible:!reasons.length&&amount!==null,policy:'66/PERDIR-DIR/XI/2026 · 19 November 2026',basis:base,policyRevision:'2026-12-09-fee3'};}
export function linkedReferrals(refs,rows){const map=new Map(rows.map(r=>[visitKey(r),r])),earliest=new Map();for(const row of rows){const id=patientKey(row),date=patientDate(row[5]);if(date&&(!earliest.has(id)||date<earliest.get(id)))earliest.set(id,date);}return refs.map(r=>{const row=map.get(r.visitKey),valid=row&&patientKey(row)===r.patientKey;return {...r,row:valid?row:null,hasPriorVisit:!!(valid&&patientDate(row[5])&&earliest.get(r.patientKey)<patientDate(row[5]))};});}
export function periodStats(refs,month){const prev=new Date(month+'-01T00:00:00Z');prev.setUTCMonth(prev.getUTCMonth()-1);const previous=prev.toISOString().slice(0,7),lastYear=String(+month.slice(0,4)-1)+month.slice(4),sum=m=>{const list=refs.filter(r=>r.row&&patientDate(r.row[6]).startsWith(m));return {volume:list.length,revenue:list.reduce((s,r)=>s+(patientRevenue(r.row)??0),0),missing:list.filter(r=>patientRevenue(r.row)===null).length};},current=sum(month),before=sum(previous),year=sum(lastYear),ytd=refs.filter(r=>r.row&&patientDate(r.row[6]).slice(0,4)===month.slice(0,4)&&patientDate(r.row[6]).slice(0,7)<=month);return {current,before,year,ytd:{volume:ytd.length,revenue:ytd.reduce((s,r)=>s+(patientRevenue(r.row)??0),0)},mom:current.revenue-before.revenue,yoy:current.revenue-year.revenue};}

// Tariff estimate only; this does not establish payout eligibility.
export function estimateReferralFee(v,partner={}){return referralFee({...v,newPatient:true,preArrival:true,evidence:'tariff-estimate',closeBill:true,baseVerified:true},{...partner,verified:true});}
// Attribute claim snapshots to the selected service visits, never add a live fee to its claim.
export function referralFeeSummary(refs,claims,estimate,eligible){
 const byReferral=new Map();for(const c of claims){if(c.status==='Ditolak')continue;for(const item of c.items||[])if(!byReferral.has(item.id))byReferral.set(item.id,{item,status:c.status});}
 const result={total:0,unsubmitted:0,processing:0,paid:0,outstanding:0,ready:0,unverified:0,unknown:0},seen=new Set();
 for(const r of refs){const identity=r.visitKey||r.id;if(seen.has(identity))continue;seen.add(identity);const claim=byReferral.get(r.id);if(claim){const amount=Number(claim.item.amount);if(!Number.isFinite(amount)||amount<0){result.unknown++;continue;}result.total+=amount;result[claim.status==='Dibayar'?'paid':'processing']+=amount;}else{const f=estimate(r);if(f.amount===null||!Number.isFinite(f.amount)){result.unknown++;continue;}result.total+=f.amount;result.unsubmitted+=f.amount;if(eligible(r).eligible)result.ready+=f.amount;else result.unverified++;}}
 result.outstanding=result.unsubmitted+result.processing;return result;
}
