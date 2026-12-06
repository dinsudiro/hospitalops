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


## Autentikasi akun RS

- `index.html` adalah pintu masuk akun riil. Demo tetap tersedia melalui `demo.html`
  dan menyediakan tombol **Masuk akun RS**. Data demo tidak otomatis dipindahkan.
- Email/password, pendaftaran dengan nama lengkap dan konfirmasi password, pengiriman
  ulang verifikasi, pemulihan password, pemeriksaan sesi melalui Supabase `getUser`,
  dan keluar akun dikelola oleh `hospitalops-auth.js`. Password tidak disimpan oleh
  kode aplikasi. Supabase SDK mengelola sesi menggunakan storage key yang sudah ada.
- Callback recovery tidak tertimpa pemuatan organisasi atau token refresh. Setelah
  password diperbarui, pengguna keluar dan diminta masuk kembali. Callback yang
  kedaluwarsa menampilkan panduan meminta tautan baru. Query callback dibersihkan.
- Nama pada metadata akun hanya untuk tampilan. Peran berasal dari keanggotaan RS
  di database. Pendaftaran tidak otomatis memberi akses ke organisasi yang sudah ada.
- Pemilik dapat menambahkan Manager melalui UID sesuai skema yang sudah terpasang.
  Role staf dan pengamanan persetujuan PIC khusus di server merupakan tahap lanjutan.
- **Akun & Organisasi** memperlihatkan identitas, peran, UID, dan status penautan PIC.
  Penautan dilakukan oleh Manager lewat Daftar PIC, tanpa pencocokan nama otomatis.

Konfigurasi dashboard Supabase yang harus diverifikasi sebelum penggunaan operasional:

1. Email/password aktif dan konfirmasi email tetap diaktifkan.
2. Site URL: `https://dinsudiro.github.io/hospitalops/index.html`.
3. Redirect allow list mencakup URL di atas dan
   `https://dinsudiro.github.io/hospitalops/index.html?recovery=1`.
4. Konfirmasi dan reset memakai template Supabase yang meneruskan RedirectTo.
   Karena memakai PKCE, buka email menggunakan browser yang meminta tautan.
5. Verifikasi pengiriman email/SMTP ke alamat staf yang akan digunakan.
6. Uji akun riil: daftar, konfirmasi, masuk, akses organisasi, reload, keluar, dan reset.
   Uji unit dan penolakan akun tidak ada tidak membuktikan pengiriman email atau
   berhasilnya akses organisasi untuk akun riil.

```sh
node --experimental-vm-modules hospitalops-auth.test.mjs
```
