# XAVENTAHRA APK BUILDER PRO

Telegram bot untuk mengirim project ZIP dan menjalankan build Android melalui GitHub Actions.

## 1. Pisahkan konfigurasi
- `config.js`: hanya konfigurasi Telegram.
- `github.config.js`: hanya konfigurasi GitHub.
- `.env`: tempat token/secret. Jangan pernah upload `.env` ke GitHub publik.

## 2. Siapkan GitHub
1. Buat repository GitHub **private**.
2. Upload semua isi folder ini, termasuk `.github/workflows/build.yml`.
3. Buat Fine-grained Personal Access Token untuk repository tersebut:
   - Contents: Read and write
   - Actions: Read and write
   - Metadata: Read
4. Aktifkan Actions pada repository.

## 3. Siapkan Pterodactyl
- Runtime: Node.js 20 atau lebih baru.
- Upload file bot ke server.
- Buat `.env` dari `.env.example`, lalu isi token asli.
- Jalankan `npm install`, lalu `npm start`.

## 4. Cara pakai
1. Buka bot dan kirim `/start`.
2. Tekan BUILD APK.
3. Pilih Flutter atau Android/Gradle.
4. Kirim ZIP project.
5. Gunakan `/status` untuk cek hasil.

## Catatan penting
- Bot API Telegram standar membatasi unduhan file bot sampai 20 MB; base ini memakai batas 18 MB.
- ZIP harus berisi source project, bukan APK jadi.
- Project Android perlu Gradle Wrapper (`gradlew`); Flutter perlu `pubspec.yaml`.
- Hasil build tersedia sebagai artifact GitHub Actions selama 3 hari.
- Implementasi ini adalah starter base. Belum memiliki database permanen, antrean multi-user, pembatasan build per pengguna, atau penghapusan otomatis file ZIP dari repository.
- Jangan bagikan BOT_TOKEN atau GITHUB_TOKEN kepada siapa pun.
