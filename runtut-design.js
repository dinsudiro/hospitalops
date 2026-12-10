// Shared, presentation-only conventions for runtut screens.
export const escapeUI=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const compactNumber=n=>new Intl.NumberFormat('id-ID',{maximumFractionDigits:2}).format(Number(n));
export function compactMoney(n){if(n===null||n===undefined)return '—';const tier=[[1e12,'triliun'],[1e9,'miliar'],[1e6,'juta']].find(([d])=>Math.abs(n)>=d);return 'Rp '+compactNumber(tier?n/tier[0]:n)+(tier?' '+tier[1]:'');}
export const disclosure=(title,body,cls='')=>'<details class="ds-disclosure '+cls+'"><summary>'+escapeUI(title)+'</summary><div class="ds-disclosure-body">'+body+'</div></details>';
export const actionMenu=(body,label='Aksi lainnya')=>'<details class="ds-menu"><summary aria-label="'+escapeUI(label)+'" title="'+escapeUI(label)+'">⋯</summary><div>'+body+'</div></details>';
export function segmentBadge(segment,reason=''){const ids={'Champion':'champion','Loyal':'loyal','Potential':'potential','Need Attention':'attention','Lost':'lost'};return '<span class="ds-badge '+(ids[segment]||'quality')+'" title="'+escapeUI(reason)+'">'+escapeUI(segment)+'</span>';}
export function progress(value){if(value===null||value===undefined||!Number.isFinite(value))return '<span class="ds-muted">—</span>';return '<span class="ds-progress" aria-label="Capaian '+escapeUI(compactNumber(value))+' persen"><i style="width:'+Math.min(100,Math.max(0,value))+'%"></i></span><span>'+compactNumber(value)+'%</span>';}
export const pairedViews=(desktop,mobile)=>'<div class="ds-desktop">'+desktop+'</div><div class="ds-mobile">'+mobile+'</div>';
