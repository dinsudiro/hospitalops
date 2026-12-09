# HospitalOps

HospitalOps mendukung operasional sales dan marketing rumah sakit. Halaman utama memakai Supabase Auth dan Database. Akses catatan dibatasi menurut keanggotaan organisasi. Pemilik bisa menambahkan UID akun Supabase sebagai Manager.

- Halaman utama: `index.html`.
- Demo dengan data simulasi dan penyimpanan browser: `demo.html`.
- Halaman untuk mengakses akun dan data Firebase sebelumnya: `firebase-legacy.html`.
- Skema Supabase untuk proyek baru: `hospitalops-schema.sql`. Migrasi ini sudah diterapkan pada proyek yang digunakan oleh situs.
- Impor menerima XLSX, XLS, CSV, DOCX, dan PDF teks. Preview memperlihatkan kolom yang dipetakan dan baris bermasalah. File mentah diproses di browser, dan catatan yang disetujui disimpan ke organisasi yang aktif.
- PKS/MoU menampilkan sisa hari serta riwayat perubahan dan perpanjangan.

Proyek Supabase perlu mengizinkan URL konfirmasi dan reset yang dipakai aplikasi, yaitu `https://dinsudiro.github.io/hospitalops/index.html` dan `https://dinsudiro.github.io/hospitalops/index.html?recovery=1`. Akun Firebase dan catatannya belum disalin ke Supabase.


## Kontribusi PIC

Menu **My Workspace** menampilkan kontribusi pribadi dan perbandingan agregat PIC.
Menu **Workspace Team** menyediakan daftar PIC, pembagian per kunjungan maupun massal
(maksimal 200 kunjungan), target bulanan, rincian pasien, dan riwayat perubahan.

- Cakupan layanan mengikuti Monitoring Target (Non-JKN, BPJS TK, JR), Tanggal Keluar,
  pemetaan layanan eksklusif dan aturan kelayakan kelas Ranap.
- Pendapatan memakai Total Asuransi nonnol, lalu Total Billing nonnol sebagai cadangan.
- PIC account terpisah dari PIC penanganan. Default mengikuti kategori penjamin
  dari Ref Direktori: Asuransi/Resty; Perusahaan/Syaeful; Komunitas dan BPJS TK/Candra;
  Mitra Rumah Sakit/Syaeful. Kategori lain belum ditentukan. PIC khusus profil mitra
  didahulukan; pembagian eksplisit per kunjungan tetap dipertahankan.
- Profil tiap pasien menampilkan kedua PIC. PIC lain mengajukan pergantian per
  registrasi + unit; PIC utama account wajib konfirmasi mengetahui sebelum Manager
  menyetujui. Account tidak berubah. Alokasi dan kontribusi baru berlaku setelah ACC.
  Tanpa PIC utama, pengajuan langsung menunggu Manager.
- Pengajuan mencatat alasan, porsi kontribusi, status, dan riwayat. Pengaju dapat
  membatalkan; Manager dapat menolak dengan alasan. Perubahan identitas atau PIC
  saat pengajuan berjalan menghalangi ACC; pengajuan usang dapat dibatalkan/ditolak.
- Daftar pengajuan ada pada My Workspace, Workspace Team, dan profil pasien.
  Demo menyediakan pemilihan simulasi PIC; versi login memakai UID akun yang ditautkan.
  Roster default merupakan profil sementara dan tidak membuat akun login.
- Pengaturan approval memakai penyimpanan entries dan izin organisasi yang sudah ada;
  validasi urutan dan UID dilakukan aplikasi. Belum menambahkan pembatas transisi
  khusus di database atau provisioning role staf baru.
- Pembagian disimpan berdasarkan registrasi + unit, dengan identitas pasien untuk
  mendeteksi perubahan identitas pada unggahan ulang. Pendapatan mengikuti sumber terkini.
- Target PIC berbeda per bulan dan satuan volume. Persentase target tidak dibandingkan
  ketika filter satu layanan aktif. Jumlah kunjungan ditangani dapat tumpang tindih;
  volume dan pendapatan kontribusi dihitung menurut porsi.
- Demo menyimpan pengaturan serta pembagian di IndexedDB. Versi organisasi menggunakan
  modul entries Supabase yang sudah ada, tanpa migrasi skema.
- Profil PIC memakai ID tetap; UID opsional menautkan akun yang sudah mempunyai akses
  organisasi. Penautan UID tidak membuat akun atau memberikan akses baru.
  Izin backend tetap mengikuti keanggotaan organisasi yang sudah ada (owner/manager).

Verifikasi perhitungan dan kontrak integrasi:

```sh
node --experimental-vm-modules hospitalops-pic-flow.test.mjs
node --experimental-vm-modules hospitalops-team.test.mjs
node --experimental-vm-modules hospitalops-targets.test.mjs
node --experimental-vm-modules hospitalops-analytics.test.mjs
```


## Autentikasi akun RS dan pendaftaran staf

Status 6 Desember 2026:

- Login akun pemilik, pemilihan Ummi Hospital, reload sesi, keluar, dan masuk kembali
  telah diuji pada situs publik.
- Site URL dan dua redirect konfirmasi/reset sudah diarahkan ke index.html HospitalOps.
- Pendaftaran publik dinonaktifkan pada Supabase dan di aplikasi. Akun staf dibuat oleh
  Administrator/Manager. Password tidak dikumpulkan lewat chat atau disimpan dalam kode.
- Menu Kelola Akun Staf dan pratinjau formulir disiapkan. Tombol membuat akun tetap
  tidak aktif sampai layanan backend tersedia. Belum ada akun staf baru yang dibuat.
- Migrasi `hospitalops-accounts-schema.sql` dan Edge Function pada
  `hospitalops-accounts-server.js` dan `hospitalops-accounts-deploy.json` adalah rancangan yang BELUM diterapkan.
  Review otomatis menolak perubahan produksi pada RLS/izin dan pemasangan endpoint
  admin berprivilege; persetujuan eksplisit diperlukan sebelum menerapkannya.

Perubahan backend yang disiapkan untuk persetujuan:

1. Role owner, manager, staff; staf membaca data organisasi dan mengajukan/mengetahui
   pergantian PIC; perubahan data operasional dibatasi ke Administrator/Manager.
2. Akun baru memakai password sementara, wajib membuat password pribadi sebelum
   membaca data RS. Nama tampilan berasal dari metadata; izin berasal dari database.
3. Endpoint server membuat akun, keanggotaan, dan tautan PIC. Service-role key hanya
   dipakai pada server. Gateway JWT verification tetap true, disertai pemeriksaan
   token ke Supabase Auth dan keanggotaan aktif setiap permintaan.
4. Manager hanya dapat membuat Staf; hanya pemilik dapat membuat Manager. Akun lama
   dengan email sama tidak diubah. Jika penautan gagal, akun baru yang belum memiliki
   akses dibatalkan. Tidak ada password yang dikembalikan pada respons API.
5. Guard database untuk konfirmasi PIC utama, ACC Manager, audit server, dan histori
   pengajuan yang tidak dapat dihapus. Aturan ini perlu diuji setelah migrasi disetujui.

SMTP khusus belum dikonfigurasi. Akun yang dibuat admin tidak memerlukan email
undangan; pengiriman tautan lupa password ke seluruh staf memerlukan SMTP.

Verifikasi kode (tidak menggantikan uji migrasi/deployment produksi):

```sh
node --experimental-vm-modules hospitalops-auth.test.mjs
node --experimental-vm-modules hospitalops-accounts.test.mjs
node --experimental-vm-modules hospitalops-team.test.mjs
node --experimental-vm-modules hospitalops-pic-flow.test.mjs
```


### Segmentasi mitra dan Ummi Care Club

- Ref Direktori / Mitra B2B: filter jamak kategori, pemetaan, PIC, transaksi, PKS/MoU dan segmen. OR dalam satu filter, AND antarfilter.
- Segmentasi Mitra: R = hari sejak Tanggal Keluar terakhir; F = jumlah bulan aktif pada periode observasi; M = Total Asuransi bukan nol, fallback Total Billing bukan nol. Parameter awal 12 bulan / recent 60 hari / lost 180 hari / rutin 3 bulan / sedang Rp5 juta / besar Rp20 juta dapat diganti secara global atau per kategori. Ini parameter awal operasional, bukan tolok ukur baku. Urutan Lost, Champion, Loyal, Potential, Need Attention; data yang belum cukup ditandai terpisah. Koreksi manual memiliki alasan dan audit; mode otomatis dapat dipulihkan. Snapshot bulan disimpan dengan tombol konfirmasi, tidak dijadwalkan ketika aplikasi ditutup.
- Visualisasi Data: dimensi segmen terkini, segmen otomatis, mitra UCC dan status pengajuan fee. Dimensi terkini tidak mengganti label historis pada snapshot bulanan.
- Ummi Care Club: mitra referral dan PIC, verifikasi identitas, checklist kesediaan membuat MoU, rekening pencairan, penandaan per kunjungan di profil pasien tab PIC, monitoring menurut Tanggal Keluar, ranking volume/pendapatan, MoM/YoY/YTD dan tren bulanan. YTD berarti Januari sampai bulan yang dipilih; bulan berjalan masih sementara. Volume UCC adalah kunjungan, bukan pasien unik.
- Fee berasal dari PERDIR 66/PERDIR-DIR/XI/2026, 19 November 2026, halaman 2–4. Pendapatan analitik dan dasar billing fee disimpan terpisah. Pasien baru, bukti rujukan sebelum kedatangan, close bill, jaminan, dan dasar billing harus diverifikasi. Perubahan sumber perlu verifikasi ulang. Dokumen PDF internal tidak disertakan dalam repositori publik.
- Penunjang: Umum 7%, Asuransi Kesehatan Tambahan 5%. Non-JKN memakai tingkatan billing dengan perbandingan **lebih besar**, bukan >=. Sesuai klarifikasi pengguna 6 Desember 2026, Non-JKN >Rp100 juta memakai fee Rp3,5 juta dan cost sharing >Rp100 juta memakai Rp3 juta. Non-JKN >Rp500 ribu mengikuti tier mulai Rp50 ribu; <Rp500 ribu Rp20 ribu. Sesuai klarifikasi pengguna 9 Desember 2026, tepat Rp500 ribu memakai fee Rp50 ribu; batas tier lain tetap memakai perbandingan semula. Cost sharing mengikuti tingkatan di PDF; ≤Rp20 ribu belum diatur. Travel vaksin haji/umrah 10%, minimal 20 rujukan layak pada pengajuan. Kasus belum jelas tidak dapat diklaim otomatis.
- Pengajuan: pratinjau → Diajukan → Disetujui → Dibayar, atau Ditolak. Satu billing tidak boleh diklaim dua kali. Sumber, fee dan verifikasi disnapshot; perubahan status dan referensi bukti dicatat. Tidak ada integrasi transfer pembayaran. Bukti rujukan tetap berupa referensi. MoU referral dapat diunggah sebagai PDF/JPG/PNG maksimal 5 MB, disertai konfirmasi telah ditandatangani. Berkas dan versi terdahulu disimpan pada entri organisasi yang sama, dalam bagian maksimum 192 KiB sebelum encoding; seluruh bagian dan metadata tersimpan dalam satu transaksi (di bawah batas 1.000 perubahan). SHA-256 diperiksa saat unduh/pengajuan; tidak ada bucket publik atau migrasi izin. Demo memakai IndexedDB. Nomor rekening berupa teks agar nol depan tidak hilang; tabel menampilkan nomor tersamar. Pengajuan menyimpan snapshot rekening dan MoU. Perubahan rekening setelah pengajuan mengharuskan pengajuan ulang; syarat diperiksa lagi pada persetujuan/pencatatan pembayaran.
- Manager mengelola verifikasi, persetujuan dan status pembayaran. PIC dapat mencatat rujukan pada kunjungan dalam penugasannya, mendaftarkan mitra dan mengajukan fee miliknya. Perubahan PIC utama tetap melalui alur konfirmasi dan persetujuan yang sudah ada. Akses backend tetap memakai RPC workspace yang sudah tersedia; tidak ada perubahan RLS atau provisioning akun dalam pembaruan ini.
- Demo menyimpan data tambahan bersama data pasien pada IndexedDB per organisasi. Akun organisasi menyimpan melalui Supabase menggunakan versi entri untuk mendeteksi konflik sesi.

Validasi: `node --experimental-vm-modules runtut-growth.test.mjs`, beserta uji analytics/workspace/team/PIC/target dan UI yang ada.


### Perbaikan upload besar — 7 Desember 2026

Batas `hospitalops_save_entries` dinaikkan dari 100 menjadi 1.000 paket perubahan melalui migrasi `increase_atomic_upload_batch_capacity`. Upload dapat menyertakan 64 bucket pasien, 32 bucket Ref penjamin, 44 pemetaan sumber, serta profil/riwayat dalam **satu transaksi**. Batas ini menghitung paket penyimpanan, bukan jumlah baris pasien.

Pemeriksaan keanggotaan organisasi, SECURITY INVOKER, ACL, RLS, versi entri dan pembatalan transaksi tidak berubah. Tidak memakai beberapa request terpisah yang dapat meninggalkan upload parsial. Backend sudah aktif; halaman upload yang masih terbuka dapat mencoba Simpan kembali.

`hospitalops-upload-capacity.test.sql` diuji pada database sebagai role authenticated, menggunakan data sintetis dalam transaksi yang selalu diakhiri ROLLBACK. Memverifikasi 1.000 perubahan tersimpan, kegagalan versi setelah perubahan pertama membatalkan seluruh pemanggilan, 1.001 perubahan ditolak, dan akses organisasi lain ditolak. Tidak menyimpan data uji atau mengganti data pasien pengguna. File Excel pengguna belum diunggah ulang oleh agen; pengguna perlu mengulangi Simpan hasil upload.


### Perbaikan timeout upload — 8 Desember 2026

Error `57014` pada Simpan berbeda dari validasi file. Role API authenticated memiliki statement timeout 8 detik. Riwayat undo lama menyalin semua bucket pasien, sehingga unggahan tambahan 980 kunjungan mengirim ulang sekitar 8 MB data aktif ditambah sekitar 8 MB preimage. Uji request 16,4 MB mengonfirmasi pembatalan karena statement timeout.

- Migrasi `optimize_atomic_patient_upload_writes` mengganti loop per entri dengan satu operasi bulk berbasis CTE materialized, penguncian berurutan, validasi jumlah hasil, dan insert/update/delete dengan versi optimistis. Tetap SECURITY INVOKER, ACL/RLS/keanggotaan dan batas 1.000 paket; timeout role tidak dinaikkan. Konflik membatalkan seluruh panggilan.
- `runtut-import-undo.js` menyimpan preimage hanya untuk baris/record yang berubah, daftar penghapusan dan urutan semula. Riwayat v2 memulihkan merge maupun replace secara tepat; riwayat format lama tetap bisa dibatalkan. Tidak memotong file atau menyimpan beberapa transaksi parsial.
- Uji 25.000 pasien sintetis menurunkan undo dari 5.557.623 menjadi 1.073.444 byte. Uji database berukuran 9.537.890 byte / 65 paket berhasil dalam sekitar 0,74 detik pada batas 8 detik; seluruh data uji di-rollback. Angka ini hasil satu pengukuran, bukan jaminan durasi semua unggahan.
- Uji browser lokal menggunakan file (14) berhasil menyimpan 980 kunjungan, reload, lalu undo kembali ke 23.546 kunjungan semula. Uji SQL mencakup 1.000 paket, konflik/rollback, operasi campuran, batas 1.001, serta penolakan organisasi lain. Pesan `57014` kini menjelaskan timeout dan perlunya membuka ulang organisasi sebelum retry.

Uji regresi tambahan: `node --experimental-vm-modules runtut-import-undo.test.mjs`.


### Patient import identity (9 December 2026)

A visit is unique by trimmed registration + trimmed, uppercase unit throughout the workspace, independently of the storage bucket. Legacy imports used a different hash; checking only the destination bucket allowed a legacy and expanded record to coexist. Imports now merge globally and repartition consistently. Read projections prefer the expanded source over a legacy duplicate, without changing visit keys used by PIC and custom fields.

The database save RPC serializes patient changes per workspace and rejects duplicate visit keys across all buckets, atomically rolling back the batch. Revenue still selects nonzero Total Asuransi first, otherwise nonzero Total Billing.

`hospitalops-patient-dedup.sql` contains the RPC definition. The one-time repair script archives affected original bucket payloads and versions in the same protected workspace before excluding 3,158 duplicate legacy rows. It preserves all PIC/custom field modules. Existing sessions must reload to refresh optimistic versions.

Validation: `node --experimental-vm-modules hospitalops-patient-store.test.mjs` covers cross-bucket duplicates, repeated uploads, distinct units, 30k visits, revenue, replace and exact undo. `hospitalops-patient-dedup.test.sql` uses a rollback-only temporary workspace to verify authenticated duplicate rejection and atomic rollback.


### Cakupan Analisis (9 December 2026)

The organization-scoped `analysis-scope` record selects payer types excluded from calculated volume/revenue, CLV, current RFM, target realization and PIC contributions. Default: JKN. Unmapped types are explicitly flagged with volume/revenue and can optionally be excluded. Raw patient rows, reference records, assignments, referral/claim records and audit history remain available. Two exact BPJS Kesehatan reference names in Ummi Hospital are corrected from Pemerintah to JKN; other Pemerintah and BPJS TK/JR references are not broadly reclassified.

Managers edit **Cakupan Analisis**. Changes are stored by the existing atomic entries RPC with an audit record. Visual dashboards have their own **Cakupan data** option to include excluded visits, with explicit mode labels and matching drilldowns. Overrides do not affect targets, PIC or the organization default. Historical RFM snapshots and submitted fee claims remain historical snapshots.

Validation: `node --experimental-vm-modules hospitalops-analysis-scope.test.mjs`, plus analytics, auth, workspace, team, growth, procedures and patient-store regressions.


### Upload without an application file-size cap (9 December 2026)

Patient upload no longer rejects files above 75 MiB. CSV is tokenized directly in 4 MiB blocks, including quoted and multiline fields; Excel bytes are read in blocks inside the worker with progress. SheetJS still requires a complete Excel workbook in worker memory, so device memory/browser and PostgreSQL limits still apply. This is not a promise that arbitrarily large files will fit every phone. Format, mapping and row validation remain.

Patient saves now use an account/workspace-scoped IndexedDB recovery queue and 192 Ki-character transport parts, stored as `upload~...` entries under existing organization RLS. These parts are excluded from organization loading and every report source. **Lanjutkan upload tertunda** resumes missing parts after a connection failure or reload. **Batalkan antrean** discards an uncommitted queue. A committed receipt prevents reapplying an upload after a lost response.

`hospitalops_finish_upload` checks membership, the complete SHA-256 payload, all optimistic entry versions and cross-bucket visit uniqueness, then applies every change atomically. Reports see either the old data or the completed upload. The ordinary 1,000-change RPC cap remains for ordinary writes; staged finalization handles larger prepared batches. No role, RLS, access grants on tables or statement timeouts were relaxed. Finalization can still hit resource/time limits for very large datasets; the queue remains retryable and no partial report data is activated.

Validation: `runtut-upload-transport.test.mjs` exercises interrupted/repeated transfer and Unicode boundaries; `runtut-large-file.test.mjs` parses an actual 80 MiB synthetic CSV in the production worker; `hospitalops-staged-upload.test.sql` is rollback-only and verifies authenticated 1,400-change finalization, missing parts, idempotent receipt, stale-version rollback, duplicate rejection and workspace isolation. Existing patient, analytics, scope, auth and undo regressions remain applicable.


### Typed patient storage (9 December 2026)

The active source is now `hospitalops_patient_visits`: one row per workspace + registration + normalized unit, with named text/date/numeric columns, generated single-source revenue, native stable row IDs and indexes for dates, MRN, patient name and payer. `hospitalops_patient_values` stores one JSONB field-value object per patient/visit/program identity; field definitions stay adjustable. PIC and referral identity keys remain unchanged.

The UI adapter reconstructs its existing row arrays in memory only. Saving compares individual visits/custom-value entities and sends only changed rows, rather than rewriting every patient bucket. Existing reports and screens retain their current client-side analysis engine; full server-side report computation is not introduced by this storage migration. Organization loading uses bounded parallel pages with a revision check to reject mixed snapshots during uploads.

The normalized dispatcher applies typed rows, custom values and metadata atomically, including resumable staged uploads. Unique constraints, optimistic versions, SECURITY INVOKER and organization membership/RLS remain enforced. Legacy bucket writes are rejected, and original buckets are retained privately under `archive~patient-rows-v1~` for recovery, excluded from active loading. Archives are not automatically purged; this migration does not claim immediate disk-space reduction while recovery copies remain.

Rollback-only verification matched every field in 27,166 source visits with zero mismatches and total source revenue Rp24,711,607,364 before analysis scope. No persisted custom values were present in that source snapshot; synthetic custom-value migration/write tests verify JSONB and identity preservation. Tests also cover update/delete, stable row IDs, stale-version rollback across metadata and patient rows, duplicate/identity rejection, membership isolation, 2,000-visit staged finalization, retry receipts and legacy-client rejection.

Run `hospitalops-normalized-patients.test.sql` against the normalized schema (always rolls back), `hospitalops-patient-row-adapter.test.mjs`, and the existing analysis-scope, analytics, workspace, team, growth, auth and upload-transport regressions. The older bucket-write SQL tests describe the pre-migration protocol and are superseded for patient persistence.

### Responsiveness and large SIMRS HTML exports (9 December 2026)

Opening an organization now loads its shell and ordinary metadata before patients, with patient loading progress and retry. Original dedup/reference backup payloads are excluded from normal reads without deleting them. Import undo is loaded with patients. Patient data activates only after the complete revision-checked read. Writes wait for patient readiness, preventing metadata saves from mistaking a background load for new patient inserts.

Reference-keyed bounded caches reuse the unique visit list, enrichment, active field definitions, scope, target reports, PIC snapshots, partner groups and RFM projections. Mutations/rollback/organization changes invalidate the projection token. Search reuses prepared sort keys and a preordered search index, with a short typing debounce. Sidebar/header updates are separate from content updates. Visual analytics run in a same-origin module worker with revision-checked results and configuration-only requests after source initialization; unavailable workers fall back to the same tested calculation engine. Changing a chart title/order/width does not rerun aggregation. Drilldowns filter the source without recalculating every pivot bucket. No revenue, scope, identity or approval rules changed. Patient reads still eventually load the full dataset for existing reports; server-side BI/paging is not claimed by this release.

SIMRS HTML tables with an .xls extension are detected before SheetJS and read in 2 MiB text blocks. Scripts/styles are ignored; identity strings, HTML entities, spans, encoding and hidden financial columns are retained. Actual binary XLS/XLSX continue through SheetJS. Validation yields between 500-row batches, preserves original row numbers and checks duplicates across batches; obsolete previews are cancelled. No arbitrary upload cap was added. Browser memory and database finalization resource limits still apply; reading a file successfully does not imply it has been committed to the database.

The supplied 311,051,375-byte report previously reproduced a RangeError inside XLSX.read. The streaming reader plus production column mapping yielded 322,602 table rows / 23 columns, 322,598 valid visits, two summary rows and one invalid row. This was a read/validation test only, with no patient file or raw patient records included in this repository. Synthetic 27,166-row probes reduced one common-search computation from about 1.18 seconds to about 0.09 seconds on the test machine; these are not phone/browser timing guarantees.

Additional checks: `runtut-performance.test.mjs`, `runtut-patient-loading.test.mjs`, `runtut-patient-validation.test.mjs`, `runtut-html-reader.test.mjs`, and the existing auth, analytics, scope, target, team, workspace, patient-store, undo, procedure and upload-transport regressions.


### Bounded atomic upload activation (9 December 2026)

Patient upload protocol v2 stores independent JSON change batches (up to 500 changes / approximately 192 Ki characters, with a larger single metadata/undo entry kept intact). Each batch has a SHA-256 checksum. The finalizer decodes each batch once into session-private temporary relations, checks identities and optimistic versions, then activates metadata, typed visits, custom values, revision and completion receipt in a single transaction. A failure rolls back the complete activation. Reports continue using the old dataset until commit; retry receipts prevent double activation.

Legacy IndexedDB queues are converted on the same account/device without selecting the source file again. Their upload/receipt ID is retained. Unicode-aware source ranges allow the backend to reuse already transferred legacy parts inside the same member-protected workspace; absent legacy parts fall back to sending the corresponding local batch. No raw patient queue export is required. Cancellation clears legacy parts and v2 batches, and a committed receipt blocks cancellation. Opening a second upload directs users to the existing queue before parsing another file.

`hospitalops_finish_upload_v2` has a function-specific 55-second timeout supported by PostgREST. The authenticated role remains at 8 seconds; other functions, RLS, membership guards and privileges are unchanged. The finalizer and repacker remain SECURITY INVOKER with an empty search path, execution revoked from PUBLIC/anon and granted only to authenticated callers. There are no persistent staging tables or public file buckets. Old client activation is retained for compatibility; reload is needed to use v2.

Rollback-only authenticated tests activated 100,000 synthetic visits in approximately 10–13 seconds, checked correct revenue and stable native IDs, update/delete and retained custom history, checksum corruption, Unicode repacking, missing parts, retry idempotency, version conflicts across metadata/patients and workspace isolation. These are test timings, not guaranteed runtimes for every import. The existing patient data was not replaced by the tests. Run `hospitalops-bounded-upload.test.sql`, `runtut-bounded-upload.test.mjs`, and existing transport/loading/auth/scope regressions. The older SQL upload tests describe the legacy protocol.


### Ringkasan fee Ummi Care Club (9 Desember 2026)
Dashboard dan kontribusi mitra menampilkan estimasi tarif Perdir, fee belum diajukan, pengajuan aktif, estimasi belum dibayar dan fee tercatat Dibayar. Periode mengikuti Tanggal Keluar kunjungan serta filter PIC/mitra/cakupan analisis, termasuk pada My Workspace; ini bukan arus kas berdasarkan tanggal transfer. Estimasi tarif dapat muncul sebelum kelengkapan verifikasi, tetapi pencairan tetap memerlukan seluruh syarat pasien, bukti rujukan, close bill, verifikasi dasar fee, MoU dan rekening. Pengajuan aktif menggunakan nominal item snapshot, menggantikan estimasi kunjungan tersebut, sehingga tidak dijumlahkan dua kali; pengajuan Ditolak tidak mengunci rujukan. Dropdown pengajuan menampilkan mitra pada cakupan pengguna walau belum mempunyai rujukan layak. Memilih mitra menampilkan alasan kekurangan, status pengajuan sebelumnya dan batas tanggal. Tidak membuat atau membayar klaim otomatis, tidak mengubah RLS, dan tidak menulis ulang snapshot lama. Uji sintetis mencakup batas Rp499.999/Rp500.000/Rp500.001, tier lain, verifikasi, dropdown, filter, snapshot dan anti duplikasi.
