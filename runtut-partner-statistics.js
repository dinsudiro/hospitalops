export function createPartnerStatistics({ load, esc, formatError }) {
 const cache = new WeakMap();
 let mounted;
 let epoch = 0;
 let wasm;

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
  mounted?.destroy();
  mounted = null;
 }

 async function fetchPage(root, workspace, page, dates) {
  release();
  const request = epoch;
  Object.assign(state(workspace), dates);
  if (dates.from > dates.to) {
   root.textContent = 'Tanggal sampai harus sama dengan atau setelah tanggal mulai.';
   return;
  }
  root.textContent = 'Menghitung statistik di Supabase…';
  try {
   wasm ??= import('./runtut_partners.js?v=20261212-rust1').then(async module => {
    await module.default();
    return module;
   }).catch(error => { wasm = null; throw error; });
   const [module, response] = await Promise.all([wasm, load(workspace, { ...dates, page })]);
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
    button.addEventListener('click', () => void fetchPage(root, workspace, next, dates));
    navigation.append(button);
   }
   root.replaceChildren(container, navigation);
   mounted = module.mount_partner_statistics(container, response);
  } catch (error) {
   if (root.isConnected && request === epoch) root.textContent = formatError(error);
  }
 }

 return { view, release, fetchPage };
}
