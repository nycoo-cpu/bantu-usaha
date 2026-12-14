# BANTU USAHA

**Biar usaha lebih mudah dikenal dan dipesan.**

BANTU USAHA adalah aplikasi web untuk pemilik warung, kedai, kafe, restoran, dan UMKM. Setiap pemilik mengelola profil, menu, kategori, dan pesanan milik usahanya sendiri. Pelanggan membuka menu melalui slug usaha dan dapat membuat pesanan tanpa akun.

## Status dan batasan

Source code mencakup antarmuka React, migrasi Supabase, kebijakan Row Level Security (RLS), Edge Functions, dan konfigurasi Cloudflare Workers Static Assets.

**Status deployment yang telah diverifikasi (14 Desember 2026):**

- Frontend tersedia di `https://bantu-usaha.aksha.workers.dev` dan merespons HTTP 200.
- Source terbaru telah di-push ke branch `main` repository GitHub `https://github.com/nycoo-cpu/bantu-usaha` pada commit `8224b14`.
- Workers Builds terhubung ke branch `main` dan deployment otomatis setelah push berhasil. Bundle live memuat URL proyek Supabase dan publishable key yang dikonfigurasi, tanpa nilai placeholder.
- Proyek Supabase Free `fnfxkmiebfzpopfldrit` (Singapore, PostgreSQL 17) memiliki dua migrasi tercatat dan lima Edge Functions aktif.
- Supabase Auth produksi memakai URL Worker tersebut dan pendaftaran publik dinonaktifkan. Secret Edge Function yang diperlukan sudah dikonfigurasi di Supabase.
- SMTP belum dikonfigurasi. Untuk alur aktivasi manual yang dipilih, SMTP bukan prasyarat.
- Cron langganan aktif di Supabase. Kunci WhatsApp admin belum diatur; jumlah profil Super Admin dan akun Auth `nicoandaroe@gmail.com` saat pemeriksaan adalah nol.

**Belum siap menerima data atau pembayaran produksi.** Akun Super Admin pertama belum dibuat, sehingga nomor WhatsApp admin belum dapat dikonfigurasi atau Owner diundang. Pengujian isolasi tenant pgTAP dan pengujian end-to-end autentikasi/order/pembayaran belum lulus. Buat akun Auth dan profil Super Admin terlebih dahulu, lalu jalankan pengujian sebelum menerima data nyata.

Jangan menerima pembayaran atau data pelanggan sungguhan sebelum menyelesaikan konfigurasi, menjalankan pengujian pada proyek milik Anda, dan memeriksa log serta kuota layanan.

### Hasil pemeriksaan pada source ini

- `npm.cmd run build`: lulus.
- `npm.cmd audit --audit-level=moderate`: 0 kerentanan.
- `npm.cmd run test:activation`: 3 pengujian pengalihan Super Admin/Owner lulus.
- `npm.cmd run test:payment-proof`: 2 pengujian validasi file lulus.
- `node --check` untuk semua Edge Functions: lulus.
- `npx.cmd supabase config validate`: konfigurasi valid.
- Build menghasilkan chunk utama sekitar 485 kB (di bawah ambang peringatan Vite 500 kB) setelah pemisahan route.
- Suite `tenant_isolation.test.sql` berisi 32 assertion, tetapi belum dijalankan; Docker tidak tersedia pada mesin ini. Pemeriksaan lint database remote juga tertahan karena kredensial password koneksi PostgreSQL tidak tersedia.
- Smoke test produksi: `/`, `/login`, dan `/menu/demo` merespons HTTP 200; heading halaman tampil dan viewport mobile 360 px tidak mengalami scroll horizontal. `/menu/demo` menampilkan fallback yang benar karena slug tersebut bukan usaha terdaftar.
- `git diff --check` dan pemeriksaan whitespace berkas yang disentuh lulus; perubahan sudah di-commit dan di-push ke GitHub.
- `npm.cmd run test:tenant` belum dapat tersambung ke database Supabase lokal (`127.0.0.1:54322`, koneksi ditolak) karena Docker/Supabase lokal tidak berjalan pada mesin ini. Jalankan langkah pengujian pgTAP di bawah setelah Docker tersedia.

## Fitur yang tersedia dalam source code

- Login pemilik dan Super Admin, aktivasi undangan, dan reset password melalui Supabase Auth.
- Dashboard Owner dan Super Admin dengan data dari Supabase.
- Pengelolaan profil usaha, kategori, produk, gambar, pesanan, notifikasi, dan riwayat.
- Menu publik `/menu/:slug`, pencarian, keranjang, dan checkout tanpa akun pelanggan.
- Pembuatan pesanan di server dengan validasi status usaha, produk, jumlah, harga database, dan total; data pesanan tersimpan sebelum pelanggan membuka `wa.me`.
- Owner meminta langganan satu bulan melalui WhatsApp. Owner dan Super Admin membahas QR/instruksi pembayaran secara langsung; Super Admin mencatat perpanjangan 30 hari hanya setelah pembayaran benar-benar diterima. Klik WhatsApp hanya membuka draft pesan; Owner tetap harus menekan tombol Kirim.
- Paket tunggal Bantu Usaha dengan harga awal Rp50.000, trial 7 × 24 jam, dan masa aktif 30 hari. Harga dapat diubah Super Admin pada pengaturan.
- RLS per usaha, histori verifikasi pembayaran, pembatasan laju order, dan tugas terjadwal untuk notifikasi trial/expired.

Pelanggan harus menekan tombol kirim sendiri pada WhatsApp. Aplikasi tidak mengirim pesan WhatsApp secara otomatis dan tidak menjamin pelanggan meneruskan pesanan. Untuk langganan, membuka atau mengirim pesan WhatsApp tidak mengaktifkan layanan; Super Admin harus memastikan pembayaran diterima dan mencatat perpanjangan.

## Teknologi dan versi

Versi dependensi dipatok di `package.json`:

| Komponen | Versi |
| --- | --- |
| React / React DOM | 19.1.1 |
| Vite | 6.4.6 |
| React Router DOM | 7.18.7 |
| Supabase JS | 2.120.0 |
| Lucide React | 0.544.0 |
| qrcode.react | 4.2.0 |
| @vitejs/plugin-react | 4.7.0 |
| Wrangler CLI | 4.173.1 |
| PostgreSQL proyek Supabase | major version 17 |

Gunakan Node.js 22.19 atau lebih baru dan npm (versi ini dibutuhkan Wrangler yang dipatok untuk deploy CLI). Docker Desktop diperlukan hanya untuk menjalankan Supabase lokal dan pengujian pgTAP. Aplikasi yang di-host tidak memerlukan server Node.js yang berjalan terus-menerus.

## Menjalankan frontend di Windows 11

1. Pasang Node.js LTS dan VS Code.
2. Buka folder proyek di VS Code, lalu pilih **Terminal → New Terminal**.
3. Buat berkas lokal dari template:

   ```powershell
   Copy-Item .env.example .env.local
   ```

4. Isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` dari **Supabase → Project Settings → API**. Nilai ini digunakan browser; RLS tetap wajib aktif. Jangan masukkan `service_role` key ke variabel `VITE_`, `.env.local`, atau kode frontend.
5. Pasang dependensi dan jalankan Vite:

   ```powershell
   npm.cmd install
   npm.cmd run dev
   ```

6. Buka URL localhost yang ditampilkan Vite. Tanpa konfigurasi Supabase, halaman publik tetap dapat dibuka tetapi operasi autentikasi dan data tidak berfungsi.

Pemeriksaan build:

```powershell
npm.cmd run build
npm.cmd run preview
```

## Menyiapkan proyek Supabase

### 1. Proyek Supabase yang sudah terpasang

Proyek produksi sudah dibuat di Supabase Free dengan ref `fnfxkmiebfzpopfldrit`, region Singapore, dan PostgreSQL 17. Jangan membuat proyek kedua untuk mengikuti panduan ini. Gunakan project URL di `.env.local` dan ambil publishable/anon key dari **Project Settings → API Keys**.

Untuk mengelola proyek dari terminal:

```powershell
npx.cmd supabase login
npx.cmd supabase link --project-ref fnfxkmiebfzpopfldrit
```

Kedua migrasi, konfigurasi Auth, dan Edge Functions `create-order`, `admin-create-owner`, `verify-payment`, `record-manual-payment`, serta `submit-payment` telah diterapkan pada proyek produksi. Jangan menerapkan ulang migrasi awal tanpa memeriksa status migrasi dan meninjau perubahan terlebih dahulu. Docker Desktop diperlukan hanya untuk tes Supabase lokal/pgTAP.

Site URL Supabase Auth produksi adalah `https://bantu-usaha.aksha.workers.dev`; redirect aktivasi/reset untuk Worker dan localhost sudah dikonfigurasi. Jika origin production berubah, perbarui Site URL dan daftar redirect di Auth. Perbarui juga origin Edge Function melalui Supabase CLI:

```powershell
npx.cmd supabase secrets set "APP_ORIGIN=http://localhost:5173,https://bantu-usaha.aksha.workers.dev" "SITE_URL=https://bantu-usaha.aksha.workers.dev"
```

Secret `ORDER_RATE_LIMIT_SECRET` telah dibuat langsung di Supabase. Jangan menaruh secret tersebut, password database, SMTP, atau service-role key di repository, `.env.local`, maupun Cloudflare build variables. Pendaftaran publik dinonaktifkan.

### 2. Buat Super Admin pertama

Pendaftaran publik dinonaktifkan. Buat pengguna pertama melalui **Supabase → Authentication → Users → Add user**. Gunakan alamat email milik Anda, tetapkan password kuat, dan konfirmasi email sesuai kebijakan proyek. Salin UUID pengguna, lalu jalankan SQL berikut melalui **SQL Editor** dengan mengganti UUID dan nama:

```sql
insert into public.profiles (id, role, business_id, display_name)
values ('UUID_PENGGUNA_AUTH', 'super_admin', null, 'Administrator');
```

Jangan memberikan role `super_admin` kepada Owner. Simpan akses Super Admin secara terbatas dan aktifkan autentikasi kuat pada akun.

### 3. Konfigurasi Edge Functions dan aktivasi Owner

Atur origin frontend yang tepat. Beberapa origin dipisahkan koma; jangan menambahkan slash di akhir origin:

```powershell
npx.cmd supabase secrets set "APP_ORIGIN=http://localhost:5173,https://DOMAIN_PAGES_ANDA" "SITE_URL=https://DOMAIN_PAGES_ANDA" "ORDER_RATE_LIMIT_SECRET=ISI_DENGAN_RANDOM_SECRET"
```

Buat nilai rahasia kuat, misalnya dengan Node.js:

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

Jangan commit nilai rahasia. `SUPABASE_SERVICE_ROLE_KEY` harus selalu server-side. Runtime Edge Functions Supabase menyediakan kredensial proyek; jangan salin service key ke frontend atau variabel `VITE_`.

Untuk alur yang dipilih, SMTP tidak diperlukan: di **Tambah Usaha**, pilih aktivasi manual dan berikan tautan aktivasi kepada Owner melalui WhatsApp atau saluran pribadi lain yang aman. Jangan menaruh tautan pada tiket publik atau log.

Jika kelak ingin mengirim undangan melalui email, konfigurasi SMTP pada **Authentication → SMTP Settings** terlebih dahulu. SMTP opsional dan bukan bagian yang sudah disiapkan pada proyek ini.

1. Pilih penyedia email transaksional yang mendukung SMTP.
2. Verifikasi domain pengirim pada penyedia tersebut dan terapkan catatan SPF/DKIM yang mereka berikan; tambahkan DMARC sesuai kebijakan domain.
3. Di pengaturan SMTP Supabase, masukkan host, port TLS yang direkomendasikan penyedia, username, password SMTP, alamat pengirim yang sudah diverifikasi, dan nama pengirim.
4. Simpan kredensial langsung di dashboard Supabase atau password manager. Jangan masukkan kredensial SMTP ke `.env`, Cloudflare Pages, atau repository.
5. Atur template undangan dan reset password, Site URL, dan redirect URL. Kirim undangan/reset uji ke alamat yang Anda kontrol sebelum membuka akses kepada Owner.

Deploy fungsi satu per satu:

```powershell
npx.cmd supabase functions deploy create-order --project-ref ID_PROYEK_ANDA
npx.cmd supabase functions deploy admin-create-owner --project-ref ID_PROYEK_ANDA
npx.cmd supabase functions deploy verify-payment --project-ref ID_PROYEK_ANDA
npx.cmd supabase functions deploy record-manual-payment --project-ref ID_PROYEK_ANDA
npx.cmd supabase functions deploy submit-payment --project-ref ID_PROYEK_ANDA
```

`create-order` menerima permintaan publik tetapi memvalidasi origin, isi, akses usaha, harga, dan batas laju di server/database. Fungsi sensitif lainnya memerlukan sesi terautentikasi dan memeriksa role Super Admin atau Owner. `record-manual-payment` membuat pembayaran dan mengaktifkan 30 hari dalam satu transaksi server, menolak usaha yang belum aktif, dan tidak dapat dipanggil langsung oleh Owner. Jangan mengubah pemeriksaan tersebut menjadi kepercayaan pada role dari browser.

Alur pembayaran Owner yang digunakan saat ini adalah WhatsApp. `submit-payment` tersedia sebagai endpoint unggah bukti bank yang terautentikasi, tetapi tidak dipanggil oleh UI dan bukan bagian dari alur WhatsApp.

### 4. Pengaturan aplikasi awal

1. Masuk sebagai Super Admin pada `/login`.
2. Buka **Pengaturan**, lalu isi nomor WhatsApp admin dalam format internasional tanpa `+` atau spasi, serta harga paket.
3. Buka **Tambah Usaha**. Pilih undangan email setelah SMTP diuji. Jika memilih aktivasi manual, kirim tautan hasilnya langsung kepada pemilik melalui saluran pribadi yang aman; jangan menaruhnya pada tiket publik atau log.
4. Trial dimulai ketika Owner membuka tautan, menetapkan password, dan mengaktifkan akunnya. Jika akun diaktifkan melalui tautan manual, pemilik harus menyelesaikan aktivasi/reset password sesuai instruksi Supabase.
5. Untuk langganan, Owner membuka chat WhatsApp, mengirim permintaan, lalu membahas QR atau instruksi pembayaran dengan Super Admin. Super Admin mencatat 30 hari aktif hanya setelah pembayaran diterima.
6. Pastikan pelanggan dapat membuka URL `/menu/slug-usaha`, mencoba order uji, dan melihat order tersimpan sebelum tombol WhatsApp pesanan dipakai.

## Pengujian

### Build dan pemeriksaan sintaks Edge Functions

```powershell
npm.cmd run build
npm.cmd run test:activation
npm.cmd run test:payment-proof
Get-ChildItem .\supabase\functions -Filter *.js -Recurse | ForEach-Object { node --check $_.FullName }
```

### Pengujian isolasi tenant dengan Supabase lokal

Pengujian pgTAP memerlukan Docker Desktop, Supabase CLI, dan Supabase lokal:

```powershell
npx.cmd supabase start
npx.cmd supabase db reset
npm.cmd run test:tenant
```

Tes di `supabase/tests/tenant_isolation.test.sql` menggunakan dua Owner untuk memeriksa batas baca/tulis, pengubahan role, status usaha, relasi order/item, menu publik, aktivasi trial, produk habis, histori/idempotensi pembayaran, dan transaksi pembayaran. Suite belum dijalankan karena Docker tidak tersedia. Untuk menghentikan layanan lokal setelah tes:

```powershell
npx.cmd supabase stop
```

Simulasi PostgreSQL lokal yang pernah dilakukan bukan pengganti tes pgTAP terhadap proyek atau konfigurasi produksi. Jalankan pengujian Supabase CLI di lingkungan Anda sebelum rilis.

### Daftar pemeriksaan manual sebelum rilis

- Uji tautan aktivasi manual dan reset password. Jika SMTP dikonfigurasi kemudian, uji juga undangan email.
- Pastikan Owner A tidak bisa membaca atau mengubah data Owner B.
- Pastikan Owner tidak bisa mengubah role, masa langganan, harga order, atau status aktivasi bisnis.
- Uji order untuk harga terbaru, produk habis, slug usaha terkunci, spam, dan kegagalan WhatsApp. Order tetap tersimpan sebelum WhatsApp dibuka.
- Pastikan membuka WhatsApp tidak mengaktifkan langganan. Setelah pembayaran benar-benar dikonfirmasi, catat pembayaran melalui **Langganan** sebagai Super Admin dan periksa histori, notifikasi, serta periode 30 hari.
- Pastikan Owner tidak dapat memanggil fungsi pencatatan pembayaran, mengubah harga paket, atau mengaktifkan masa langganan.
- Periksa `cron.job` untuk job `bantu-usaha-subscription-events` dan pastikan notifikasi trial/expired tercatat satu kali.
- Uji tampilan mobile, navigasi, reset password, dan expired.
- Tinjau log Supabase Auth, Edge Functions, Database, dan Cloudflare; jangan mencatat password, token, atau data pembayaran sensitif ke log.

## Deployment Cloudflare Workers (Static Assets + Workers Builds)

Untuk pilihan Git Anda, proyek ini menggunakan Workers Builds dan Workers Static Assets—jalur yang saat ini direkomendasikan Cloudflare untuk aplikasi Git baru. Aplikasi frontend hanya file statis React/Vite; database, Auth, Storage, SMTP, dan Edge Functions tetap di Supabase. Tidak ada server Node yang harus hidup di laptop dan tidak ada Worker API khusus yang berjalan pada setiap request asset.

`wrangler.jsonc` menetapkan nama awal Worker `bantu-usaha`, folder output `dist`, dan fallback SPA agar URL seperti `/menu/slug` bekerja saat dimuat langsung. File `public/_headers` diproses oleh Static Assets; fallback ditangani oleh `not_found_handling: "single-page-application"` tanpa aturan redirect tambahan. Ubah `name` pada `wrangler.jsonc` bila nama itu sudah dipakai akun Anda.

### Workers Builds melalui GitHub

Repository production `https://github.com/nycoo-cpu/bantu-usaha` tersambung ke Worker yang sudah aktif bernama `bantu-usaha`, pada branch `main`. URL publik tetap `https://bantu-usaha.aksha.workers.dev`; Worker kedua tidak dibuat.

Workers Builds menggunakan root directory `/`, build command `npm run build`, dan deploy command `npx wrangler deploy`. Build variables yang sudah dikonfigurasi:

```text
VITE_SUPABASE_URL=https://fnfxkmiebfzpopfldrit.supabase.co
VITE_SUPABASE_ANON_KEY=<ambil dari Supabase Project Settings → API Keys>
```

Build variables hanya tersedia di proses build. Jangan menambahkan service-role key, secret rate-limit, password database, SMTP, atau kredensial privat ke Cloudflare. Push ke branch `main` memicu build; build pertama sudah diuji pada commit `0da5432` dan deployment versi `4b976757` berhasil 100%. Verifikasi URL publik serta rute SPA `/login` dan `/menu/demo` memberi HTTP 200.

### Deploy manual dari Windows

Wrangler 4.173.1 dipatok sebagai dev dependency (Node.js 22.19+). Login satu kali, isi `.env.local` dengan URL dan anon/publishable key Supabase, lalu jalankan:

```powershell
npx.cmd wrangler login
npm.cmd run deploy:worker
```

Perintah ini membangun `dist` dan mengirim aset Worker ke akun yang terautentikasi. Setelah Workers Builds tersambung, push ke branch `main` menjadi cara deployment normal; deploy manual hanya untuk rilis yang memang dimaksudkan.

### Domain, environment, dan verifikasi

1. Tambahkan domain kustom pada Worker jika Anda sudah memiliki domain. Domain gratis `workers.dev` dapat dipakai tanpa domain pribadi.
2. Gunakan origin HTTPS production tanpa path/slash akhir untuk Supabase secret `APP_ORIGIN`, dan URL penuh untuk `SITE_URL`.
3. Masukkan origin deployment pada Supabase Auth Site URL dan redirect URLs `/activate` serta `/reset-password`.
4. Perbarui build variables di Workers Builds dan jalankan build baru. Variabel `VITE_` tertanam ke bundle browser; isinya hanya project URL dan anon key.
5. Uji login, aktivasi, reset password, menu publik, order, Edge Functions, upload, email, security headers, fallback rute, dan CORS dari domain production.

Workers Free saat ini mencakup request asset statis tanpa biaya dan tanpa batas request asset; batas build, ukuran file, fitur Workers lain, serta kuota Supabase/SMTP mengikuti aturan layanan yang dapat berubah. Supabase Free saat ini dapat auto-pause setelah 1 minggu tidak aktif, memiliki batas project aktif, database, storage, dan egress; jeda ini tidak sama dengan trial 7 hari di aplikasi BANTU USAHA. Pantau kuota dan jangan menganggap layanan gratis memiliki kapasitas tak terbatas. Jangan upgrade paket atau mengaktifkan layanan berbayar tanpa persetujuan.

- [Harga Cloudflare](https://www.cloudflare.com/plans/)
- [Dokumentasi Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/)
- [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/)
- [Konfigurasi Wrangler](https://developers.cloudflare.com/workers/wrangler/configuration/)
- [Harga Workers](https://developers.cloudflare.com/workers/platform/pricing/)
- [Harga Supabase](https://supabase.com/pricing)
- [Dokumentasi Supabase Cron](https://supabase.com/docs/guides/cron)

## Struktur penting

```text
src/
  components/       Komponen bersama dan penjaga rute
  contexts/         Status autentikasi dan profil
  layouts/          Layout publik, Owner, dan Super Admin
  pages/            Halaman aplikasi
  services/         Klien Supabase browser
supabase/
  functions/        Edge Functions dan helper HTTP/auth
  migrations/       Skema, transaksi, RLS, Storage, dan cron
  tests/            Pengujian pgTAP isolasi tenant
public/
  _headers          Header keamanan Cloudflare Static Assets
wrangler.jsonc      Konfigurasi Workers Static Assets
.env.example        Template konfigurasi tanpa kredensial nyata
```

## Peringatan konfigurasi dan keamanan

- `.env.example` hanya template; jangan pernah menggantinya dengan secret nyata lalu commit.
- Kunci anon/publishable berada di frontend dan bukan pengganti RLS. Jangan pernah mengekspos service role key.
- Bucket `product-images` bersifat publik untuk menampilkan foto menu. Bucket `payment-proofs` privat dan memakai URL bertanda tangan berjangka pendek.
- Order publik dan verifikasi pembayaran dikerjakan melalui fungsi database transaksional. Jangan memberikan hak insert langsung ke tabel `orders`/`order_items` untuk pelanggan.
- Tidak ada penghapusan otomatis pelanggan, order, dan histori ketika langganan expired.
- Jika migrasi, SMTP, `pg_cron`, Edge Function, atau pengujian gagal, perbaiki dan ulangi pemeriksaan; jangan menganggap fitur tersebut aktif.
