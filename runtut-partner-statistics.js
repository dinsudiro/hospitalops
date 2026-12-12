export function createPartnerStatistics({ load, loadVisits, esc, formatError }) {
 const cache = new WeakMap();
 let mounted;
 let epoch = 0;
 let wasm;
 let active;

 const jakartaDay = () => new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit'
 }).format(new Date());

 function state(workspace) {
  if (!cache.has(workspace)) {
   const to = jakartaDay();
   cache.set(workspace, { from: to.slice(0, 7) + '-01', to });
  }
  return cache.get(workspace);
 }

 function view(workspace) {
  const { from, to } = state(workspace);
  return '<form data-partner-statistics-form class="form">' +
   '<label>Dari tanggal keluar<input required type="date" name="from" value="' + esc(from) + '"></label>' +
   '<label>Sampai tanggal keluar<input required type="date" name="to" value="' + esc(to) + '"></label>' +
   '<button type="submit" class="btn">Tampilkan statistik</button></form>' +
   '<div id="rust-partner-statistics" aria-live="polite"></div>';
 }

 function release() {
  epoch++;
  active?.abort();
  active=null;
  mounted?.destroy();
  mounted = null;
 }

 async function fetchPage(root, workspace, page, dates, partner = null, returnPage = 1) {
  active?.abort();
  active = new AbortController();
  const signal=active.signal;
  const request = ++epoch;
  Object.assign(state(workspace), dates);
  if (dates.from > dates.to) {
   showStatus(root,'Tanggal sampai harus sama dengan atau setelah tanggal mulai.');
   return;
  }
  showStatus(root,'Memuat statistik…');
  try {
   wasm ??= import('./runtut_partners.js?v=20261212-rust2').then(async module => {
    await module.default({module_or_path:new URL('./runtut_partners_bg.wasm?v=20261212-rust2',import.meta.url)});
    return module;
   }).catch(error => { wasm = null; throw error; });
   const responseRequest = partner
    ? loadVisits(workspace, { ...dates, partner, page, signal })
    : load(workspace, { ...dates, page, signal });
   const [module, response] = await Promise.all([wasm, responseRequest]);
   if (!root.isConnected || request !== epoch) return;
   const container = document.createElement('div');
   const navigation = document.createElement('div');
   navigation.className = 'ds-pagination';
   for (const [label, next, available] of [
    ['Sebelumnya', page - 1, page > 1], ['Berikutnya', page + 1, response.more]
   ]) {
    if (!available) continue;
    const button = document.createElement('button');
    button.className = 'btn';
    button.textContent = label;
    button.addEventListener('click', () => void fetchPage(root, workspace, next, dates, partner, returnPage));
    navigation.append(button);
   }
   mounted?.destroy();
   mounted=null;
   if (partner) {
    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'btn';
    back.textContent = 'Kembali ke statistik';
    back.addEventListener('click', () => void fetchPage(root, workspace, returnPage, dates));
    const title = document.createElement('h3');
    title.textContent = partner;
    root.replaceChildren(back, title, container, navigation);
    mounted = module.mount_partner_visits(container, response);
   } else {
    root.replaceChildren(container, navigation);
    container.addEventListener('click', event => {
     const button = event.target.closest('[data-stat-partner]');
     if (button) void fetchPage(root, workspace, 1, dates, button.dataset.statPartner, page);
    });
    mounted = module.mount_partner_statistics(container, response);
   }
  } catch (error) {
   if (root.isConnected && request === epoch) {
    const status=showStatus(root,formatError(error));
    const retry=document.createElement('button');
    retry.type='button';
    retry.className='btn';
    retry.textContent='Coba lagi';
    retry.addEventListener('click',()=>void fetchPage(root,workspace,page,dates,partner,returnPage));
    status.append(' ',retry);
   }
  }
 }

 function showStatus(root,message){
  let status=root.querySelector('[role=status]');
  if(!status){
   status=document.createElement('p');
   status.setAttribute('role','status');
   root.prepend(status);
  }
  status.textContent=message;
  return status;
 }

 return { view, release, fetchPage, open:(root,workspace)=>fetchPage(root,workspace,1,{...state(workspace)}) };
}
