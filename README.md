# Live Quack Race

## Setup Firebase
1. Buka console.firebase.google.com, lalu **Add project**.
2. **Build > Authentication > Sign-in method**: aktifkan **Anonymous**.
3. **Build > Realtime Database > Create database** (pilih Singapore, locked mode).
4. Tab **Rules**: tempel isi `database.rules.json`, lalu **Publish**.
5. **Project settings > Your apps > Web (</>)**: salin config ke `firebaseConfig` di `app.js` (pastikan `databaseURL` terisi).

## Upload ke GitHub Pages
1. Buat repository publik, lalu **Add file > Upload files** (semua file ada di root).
2. **Settings > Pages > Deploy from a branch > main / (root) > Save**.
3. Buka `https://USERNAME.github.io/NAMA-REPO/`.
4. Di Firebase **Authentication > Settings > Authorized domains**, tambahkan `USERNAME.github.io`.

## Uji coba lokal
`python -m http.server 8000` lalu buka http://localhost:8000 (ES Modules tidak jalan lewat file://).
Buka Host di satu tab, dan setiap Player di tab baru.

## Catatan
- Poin dihitung di browser Host, jadi kunci jawaban tidak dikirim ke HP sebelum dibuka. Tab Host harus tetap terbuka dan terlihat.
- Bonus streak: 2x +10, 3x +20, 4x +30, 5x+ +50 m. Bonus ikut dibagi jumlah anggota tim.
- Garis finis = jumlah soal x 140 m. Pemenang = jarak terjauh setelah soal terakhir.
