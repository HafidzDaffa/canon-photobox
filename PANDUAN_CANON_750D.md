# Panduan Penggunaan Photobox — Canon EOS 750D (Mode HDMI Tanpa Delay)

Aplikasi Photobox ini dirancang khusus untuk kamera **Canon EOS 750D** menggunakan jalur **HDMI Capture Card (Tanpa Kabel USB Mini-B)** sehingga menghasilkan *LiveView* **Full HD 1080p @ 30/60fps** yang sangat mulus dan **pemotretan instan (0 ms delay)** tanpa jeda buka-tutup *mirror* mekanis maupun antrean transfer USB.

---

## 1. Peralatan Koneksi HDMI yang Dibutuhkan

1. **Kabel Mini-HDMI (Type-C) ke HDMI (Type-A)** — dicolokkan ke port *HDMI OUT* di sisi samping Canon EOS 750D.
2. **HDMI Video Capture Card (USB 3.0 / USB 2.0 UVC)** — seperti *USB 3.0 HDMI Capture (MS2130/MS2109)*, *Elgato Cam Link*, *UGREEN / Vention HDMI Capture*, atau *AVerMedia*.
3. *(Disarankan untuk operasional panjang)* **Dummy Battery LP-E17 (AC Adapter DR-E18)** agar baterai kamera tidak habis saat menyala berjam-jam.
4. **Lampu Continuous LED Studio** (karena pengambilan instan via HDMI tidak bergantung pada *hotshoe flash strobe*, gunakan pencahayaan LED studio konstan agar wajah terang merata dan tajam).

---

## 2. Setting Kamera Canon EOS 750D agar Clean HDMI (Bersih Tanpa Ikon & Tanpa Delay)

1. Colokkan kabel **Mini-HDMI** dari Canon 750D ke **HDMI Capture Card**, lalu colokkan Capture Card ke port USB komputer/laptop (**tidak perlu** memasang kabel USB Mini-B maupun aplikasi `digiCamControl`).
2. Geser tuas daya kamera ke posisi **Movie / Video (ikon 🎥)** untuk rasio penuh **16:9 (1920×1080)** tanpa tepi hitam, **ATAU** gunakan mode **M (Manual)** dengan LiveView menyala (aplikasi sudah dilengkapi fitur *Auto-Trim Bar Hitam HDMI* otomatis).
3. Di menu kamera Canon 750D:
   - Masuk ke tab **Wrench (⚙️) > Auto power off** → pilih **Disable (Nonaktif)** agar kamera tidak mati sendiri.
   - Masuk ke pengaturan **Movie rec. size** → pilih **1920×1080 (50p / 60p atau 25p / 30p)**.
4. **Menghilangkan Kotak Fokus & Tulisan di Layar HDMI (*Clean HDMI*):**
   - Atur fokus lensa terlebih dahulu ke kursi/titik berdiri pelanggan, lalu geser sakelar pada lensa Canon ke posisi **`MF` (Manual Focus)** — ini otomatis menghilangkan kotak putih *Autofocus* pada output HDMI sekaligus menjaga fokus selalu terkunci tajam!
   - Tekan tombol fisik **`INFO`** di belakang kamera beberapa kali sampai seluruh teks/indikator baterai/eksposur di layar hilang bersih.

---

## 3. Cara Menjalankan Aplikasi

1. Klik 2x file **[Start-Photobox.bat](file:///d:/project-gabut/canon-photobox/Start-Photobox.bat)** untuk menjalankan server dan membuka layar Photobox dalam mode *Fullscreen Kiosk*.
2. Atau jalankan lewat terminal di folder proyek:
   ```powershell
   node server.js
   ```
   Lalu buka `http://localhost:3030` di browser **Google Chrome** atau **Microsoft Edge** (izinkan akses kamera saat pertama kali diminta).
3. Aplikasi secara otomatis memprioritaskan perangkat **HDMI Capture Card** (misal `USB Video` / `FHD Capture` / `Cam Link`) dibanding webcam bawaan laptop.

---

## 4. Pengaturan Kamera HDMI & Jumlah Cetak (Panel Admin)

1. Buka **Panel Admin** dengan salah satu cara berikut:
   - Klik tombol **Pengaturan Admin** di kanan atas layar.
   - Tekan kombinasi keyboard **`Ctrl + Shift + A`**.
   - Klik **5 kali berturut-turut** pada logo **PB** di pojok kiri atas.
2. Masukkan PIN Admin (Default: **`1234`**).
3. Pada tab **HDMI Kamera & Waktu Sesi (6 Menit)**:
   - **Pilih Perangkat HDMI Capture Card:** Pilih *Otomatis* atau kunci langsung ke nama *HDMI Capture Card* Anda.
   - **Resolusi & FPS Input HDMI:** Pilih **Full HD 1080p (1920×1080)** pada **60 FPS** untuk hasil paling tajam dan bebas *motion blur*.
   - **Otomatis Potong Bar Hitam Tepi HDMI:** Memotong otomatis garis hitam kiri-kanan apabila kamera berada pada mode foto 3:2.
   - **Zoom / Crop Tepi HDMI Tambahan (%):** Isi `5%–10%` jika Anda masih menggunakan AF dan ingin merapikan area tepi frame.
   - Klik **⚡ Tes Tangkap HDMI (0ms)** untuk mengetes kecepatan tangkap *frame* (rata-rata hanya **1–5 ms** tanpa *delay*).
4. Pada tab **Pengaturan Cetak 4R & Printer**:
   - Atur jumlah lembar cetak kertas 4R per sesi, kunci/izinkan pelanggan mengubah jumlah cetak, pilih printer Windows, dan aktifkan *Silent Print*.
