# Panduan Penggunaan Photobox — Canon EOS 750D

Aplikasi Photobox ini dirancang khusus untuk kamera **Canon EOS 750D** di Windows dengan fitur kontrol jepretan otomatis, editor foto (kecerahan, kontras, kehangatan, filter), 14+ template bingkai bawaan + unggah PNG kustom, serta Panel Admin pengaturan jumlah cetak.

---

## 1. Cara Menjalankan Aplikasi

1. Klik 2x file **[Start-Photobox.bat](file:///e:/Project/photobox-canon/Start-Photobox.bat)** untuk langsung menjalankan server sekaligus membuka layar Photobox secara *Fullscreen Kiosk*.
2. Atau jalankan lewat terminal di folder proyek:
   ```powershell
   node server.js
   ```
   Lalu buka `http://localhost:3030` di browser Chrome atau Edge.

---

## 2. Cara Menghubungkan Kamera Canon EOS 750D ke PC

1. **Matikan Wi-Fi / NFC di menu kamera Canon 750D** (*Penting: Pada seri Canon 750D, jika fitur Wi-Fi internal kamera masih Enable, port USB tidak mau terhubung ke komputer*).
2. Hubungkan kamera Canon 750D ke port USB komputer menggunakan kabel **USB Mini-B**.
3. Putar mode kamera ke **M (Manual)** atau **Av / P**, dan pastikan *Auto Power Off* di menu kamera diatur ke **Disable / Nonaktif**.
4. **Pilih Mode Integrasi di Panel Admin:**
   - **Mode Hybrid / digiCamControl (Rekomendasi Utama untuk Resolusi Penuh & Flash Eksternal):**
     - Instal aplikasi gratis **digiCamControl** di Windows.
     - Buka *digiCamControl* -> menu **File > Settings > Webserver** -> centang **Enable Webserver** (port `5513`).
     - Aplikasi Photobox akan otomatis mendeteksi Canon 750D dan memicu *shutter* asli kamera saat hitung mundur habis.
   - **Mode EOS Webcam Utility / USB Capture:**
     - Jika Anda menginstal *Canon EOS Webcam Utility* atau menggunakan *HDMI Capture Card*, pilih perangkat kamera tersebut di **Panel Admin > Kamera Canon 750D & Timer**.
   - **Mode Simulasi Studio:**
     - Jika kamera belum dicolokkan, aplikasi otomatis menyediakan simulator kamera interaktif sehingga Anda dapat mengetes seluruh fitur kapan saja.

---

## 3. Cara Mengatur Jumlah Foto yang Di-print (Panel Admin)

1. Buka **Panel Admin** dengan salah satu cara berikut:
   - Klik tombol **⚙️ Admin** di kanan atas layar.
   - Tekan kombinasi keyboard **`Ctrl + Shift + A`**.
   - Klik **5 kali berturut-turut** pada logo **📸** di pojok kiri atas.
2. Masukkan PIN Admin (Default: **`1234`**).
3. Pada tab **🖨️ Pengaturan Jumlah Print & Printer**:
   - **Jumlah Foto yang Di-print per Sesi (Default):** Isi angka (misal `2`) untuk mencetak 2 lembar setiap sesi.
   - **Kunci atau Izinkan Pelanggan Mengubah:** Jika opsi *"Izinkan pelanggan menambah/mengurangi jumlah print"* dimatikan, maka pelanggan tidak bisa mengubah jumlah print dan sistem selalu mencetak sesuai angka yang diset Admin.
   - **Pilih Printer Windows & Silent Print:** Pilih printer foto Anda dari daftar printer Windows yang terdeteksi dan aktifkan *Silent Print* agar langsung mencetak tanpa kotak dialog.
   - **Gandakan Photostrip 2x6 pada Kertas 4R:** Otomatis menggandakan 2 strip berdampingan dalam 1 lembar kertas 4R.

