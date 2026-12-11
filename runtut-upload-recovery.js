// An aborted request can still finish on the server. Retain the local queue
// until a confirmed cancellation; repeating the same upload ID is safe.
export async function discardQueuedUpload(api,{onProgress=()=>{},timeoutMs=20000}={}){
 const bounded=operation=>{const controller=new AbortController();let timer;const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error('Konfirmasi pembatalan belum diterima dari server. Antrean di perangkat ini tetap disimpan. Coba batalkan lagi; jangan hapus data browser.'));},timeoutMs);});return Promise.race([Promise.resolve().then(()=>operation(controller.signal)),timeout]).finally(()=>clearTimeout(timer));};
 onProgress('Memeriksa antrean…');const meta=await bounded(()=>api.meta());if(!meta)return {status:'empty'};
 onProgress('Memeriksa status upload…');if(await bounded(signal=>api.committed(meta.id,signal)))throw Error('Upload sudah tersimpan. Pilih Lanjutkan upload tertunda untuk memuat hasilnya.');
 onProgress('Membatalkan antrean di server…');
 try{await bounded(signal=>api.cancel(meta.id,signal));}catch(error){if(error.code==='55000')throw Error('Upload sudah tersimpan. Pilih Lanjutkan upload tertunda untuk memuat hasilnya.');if(error.code==='57014'||error.code==='55P03')throw Error('Server belum dapat menyelesaikan pembatalan; proses upload mungkin masih berjalan. Antrean lokal tetap disimpan. Coba batalkan lagi setelah proses server selesai.');throw error;}
 onProgress('Membersihkan antrean di perangkat…');await api.remove();return {status:'cancelled'};
}
