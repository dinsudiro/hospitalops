import('./supabase-app.js?v=20261211-workspace-resume1').catch(() => {
    const gate=document.querySelector('#account');gate.hidden=false;
    document.querySelector('.shell').hidden=true;
    gate.innerHTML='<h1>runtut</h1><p role="alert">Halaman login belum dapat dimuat. Periksa koneksi lalu muat ulang halaman.</p><a class="btn" href="./index.html">Muat ulang login</a> <a class="btn" href="./demo.html">Buka demo</a>';
  });
