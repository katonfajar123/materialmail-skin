# MaterialMail: Skin Roundcube Bergaya Material Design 3

**MaterialMail** adalah skin untuk [Roundcube Webmail](https://roundcube.net) dengan tampilan modern bergaya Material Design 3: kotak masuk yang bersih dan lega, sidebar yang bisa diciutkan, pencarian membulat di header, dan dukungan mode gelap. Skin ini mewarisi (`extends`) skin bawaan **Elastic**, jadi tidak ada file inti Roundcube yang diubah.

## Tangkapan Layar

### Halaman Login
![Halaman login MaterialMail](screenshots/login.png)

### Kotak Masuk
![Kotak masuk MaterialMail](screenshots/inbox.png)

## Fitur

- Header terpadu: tombol hamburger, logo + nama produk, kotak pencarian dengan opsi pencarian lanjutan, tombol mode gelap/terang, pintasan Pengaturan, dan avatar inisial dengan menu akun.
- Sidebar dengan tombol **Tulis** besar, ikon untuk tiap folder khusus, filter cepat **Berbintang**, dan penghitung pesan belum dibaca. Sidebar bisa diciutkan menjadi *icon rail*.
- Daftar pesan satu baris: centang, bintang, pengirim, subjek, ikon lampiran, dan tanggal kontekstual.
- Mode gelap mengikuti cookie mode gelap Elastic atau preferensi sistem operasi.
- Tanpa skrip *inline* (aman untuk CSP).
- Lokalisasi Bahasa Indonesia (`id_ID`) dan Inggris (`en_US`).

## Persyaratan

- Roundcube **1.6.x** atau **1.7.x**. Sudah diuji di Roundcube 1.7.7.
- Skin `elastic` harus tetap ada di `skins/elastic/`, karena MaterialMail memakai aset dasarnya.

## Instalasi

1. Clone repo ini, lalu salin folder skin ke instalasi Roundcube:

   ```bash
   git clone https://github.com/katonfajar123/materialmail-skin.git
   cp -r materialmail-skin/skins/materialmail /path/to/roundcube/skins/
   ```

2. Jadikan MaterialMail sebagai skin default di `/path/to/roundcube/config/config.inc.php`:

   ```php
   $config['skin'] = 'materialmail';
   ```

   User juga bisa memilihnya sendiri di **Pengaturan → Pilihan → Antarmuka pengguna → Skin**.

3. Muat ulang Roundcube di browser.

> Roundcube 1.7 mengharuskan *document root* web server mengarah ke folder `public_html/`. Aset skin dilayani lewat `static.php`, jadi pastikan URL `/static.php/...` diteruskan ke PHP.

### Update

```bash
cd materialmail-skin && git pull
cp -rf skins/materialmail /path/to/roundcube/skins/
```

## Plugin Pendamping (Opsional)

Skin ini berfungsi penuh tanpa plugin. Jika plugin `materialmail_ui` aktif, skin akan otomatis memakainya untuk menyimpan preferensi tampilan (misalnya status sidebar) ke akun user, bukan hanya ke `localStorage` browser.

## Lisensi

GNU General Public License v3.0 or later (GPL-3.0-or-later).

MaterialMail adalah proyek independen yang terinspirasi dari Material Design 3 dan tidak berafiliasi dengan Google LLC.
