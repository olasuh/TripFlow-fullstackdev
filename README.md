<div align="center">

# TripFlow

**Rencanakan perjalanan. Kelola pengeluaran. Nikmati perjalanan bersama.**

Aplikasi web perencanaan perjalanan pribadi dan kelompok dengan pengelolaan itinerary, anggaran, pembagian tagihan, dan konfirmasi pembayaran dalam satu platform.

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white) ![Laravel](https://img.shields.io/badge/Laravel-13-FF2D20?logo=laravel&logoColor=white) ![MySQL](https://img.shields.io/badge/MySQL-Database-4479A1?logo=mysql&logoColor=white) ![Railway](https://img.shields.io/badge/Railway-Hosting-0B0D0E?logo=railway&logoColor=white) ![Status](https://img.shields.io/badge/Release-Academic%20Preview-426B87)

[**Buka aplikasi**](https://tripflow-production-aeedcf24.up.railway.app) · [Fitur](#fitur-utama) · [Arsitektur](#arsitektur-sistem) · [Status pengujian](#status-pengujian)

</div>

![Landing page TripFlow pada deployment Railway](docs/screenshots/landing.webp)

## Tentang TripFlow

TripFlow membantu pengguna merencanakan perjalanan sekaligus mengelola biaya tanpa harus berpindah-pindah antara kalender, catatan pengeluaran, dan percakapan kelompok. Pengguna dapat membuat perjalanan pribadi atau kelompok, menyusun jadwal kegiatan, mengatur anggaran, dan memantau kewajiban pembayaran antaranggota.

Project ini dikembangkan sebagai aplikasi web untuk kebutuhan akademik. Antarmuka responsif menggunakan konsep Pearl & Mist dengan pilihan bahasa Indonesia dan Inggris.

## Fitur utama

| Modul | Kemampuan |
| --- | --- |
| Akun | Registrasi, login, logout, pengelolaan profil, penghapusan akun sendiri |
| Perjalanan | Membuat perjalanan pribadi/kelompok, memperbarui informasi, bergabung dengan kode undangan, riwayat perjalanan |
| Itinerary | Menjadwalkan kegiatan dan memantau penyelesaiannya |
| Keuangan pribadi | Menentukan anggaran, mencatat pengeluaran, melihat sisa anggaran |
| Keuangan kelompok | Mencatat pengeluaran bersama, menentukan peserta dan pembayar, membagi tagihan |
| Pembayaran | Mencatat pembayaran eksternal, mengunggah bukti, mengonfirmasi pembayaran, melihat status |
| Grup chat | Percakapan anggota perjalanan |
| Admin | Pengelolaan akun pengguna dengan pembatasan akses |
| Smart Receipt Scanner | Ekstraksi item struk berbasis PaddleOCR pada lingkungan lokal; worker cloud belum tersedia |

TripFlow mencatat dan membantu mengonfirmasi pembayaran antarpengguna; aplikasi ini **bukan payment gateway** dan tidak memindahkan uang secara langsung.

## Arsitektur sistem

```mermaid
flowchart TD
    U[Browser desktop dan mobile] -->|HTTPS| A
    subgraph R[Railway Web Service]
        A[Apache] --> F[React SPA / Vite build]
        A --> B[Laravel REST API + Sanctum]
    end
    B -->|Private network| D[(MySQL Railway)]
    B --> S[(Persistent storage: sesi dan bukti pembayaran)]
    B -. Rencana integrasi cloud .-> O[PaddleOCR worker]
    G[GitHub private repository] -->|Docker build| A
```

Frontend dan backend disajikan dari satu origin melalui Apache. React menangani antarmuka, sedangkan Laravel menyediakan REST API, autentikasi sesi Sanctum, validasi, otorisasi, dan logika bisnis. MySQL menyimpan data aplikasi; volume Railway menyediakan penyimpanan persisten untuk sesi dan bukti pembayaran. Vercel tidak digunakan pada deployment ini.

## Teknologi

| Lapisan | Teknologi |
| --- | --- |
| Frontend | React, Vite, JavaScript, Tailwind CSS, React Router, Axios, Lucide |
| Backend | PHP 8.3, Laravel 13, Laravel Sanctum |
| Database | MySQL |
| Infrastruktur | Docker, Apache, Railway, GitHub |
| OCR lokal | Python, PaddleOCR, PaddlePaddle |

## Struktur repository

```text
tripflow-deployment/
├── backend/
│   ├── app/                  # Controller, model, policy, service
│   ├── bootstrap/            # Bootstrap Laravel
│   ├── config/               # Konfigurasi aplikasi
│   ├── database/migrations/  # Skema database
│   ├── public/               # HTTP entry point
│   └── routes/               # Web dan API routes
├── frontend/
│   └── src/
│       ├── app/              # Routing dan aplikasi
│       ├── entities/         # Entitas domain
│       ├── features/         # Fitur pengguna
│       ├── pages/            # Halaman
│       ├── shared/           # Komponen dan utilitas bersama
│       └── widgets/          # Komponen komposit
├── deployment/               # Apache, PHP dan startup script
├── docs/screenshots/          # Dokumentasi visual
├── Dockerfile
├── railway.toml
└── README.md
```

Repository ini adalah paket deployment terpisah dari repository development utama. Dependency terkunci dalam `composer.lock` dan `package-lock.json`. File lingkungan privat, database lokal, histori Git development, test fixtures, dan source worker OCR tidak disertakan dalam paket ini.

## Deployment

Aplikasi dipublikasikan di [Railway](https://tripflow-production-aeedcf24.up.railway.app) melalui Docker build dari GitHub. Konfigurasi di `railway.toml` menggunakan endpoint `/api/v1/health` sebagai health check.

Untuk menyiapkan deployment serupa, gunakan database MySQL terpisah, konfigurasi production dengan debug nonaktif, APP_KEY baru yang disimpan sebagai secret, port `8080`, domain HTTPS Railway, dan volume pada `/var/www/html/storage`. Isi variabel koneksi database menggunakan referensi service MySQL Railway, bukan kredensial di source. Startup script memvalidasi target database dan menjalankan migrasi. Jangan gunakan database development untuk deployment.

## Status pengujian

| Pemeriksaan | Hasil |
| --- | --- |
| Landing page dan dashboard cloud | Berhasil |
| Registrasi, login, dan sesi | Berhasil pada smoke test pengguna |
| Membuat perjalanan dan data persisten setelah refresh | Berhasil |
| Itinerary dan keuangan pribadi | Berhasil pada smoke test pengguna |
| Perjalanan kelompok, pembagian tagihan, dan konfirmasi pembayaran | Berhasil pada smoke test pengguna |
| Akses melalui HP | Berhasil; masih ada temuan layout pada layar kecil |
| Smart Receipt Scanner di cloud | Belum tersedia; gunakan pencatatan manual |

Pada 4 Desember 2026, smoke test cloud dilakukan untuk alur utama. Audit dependency production pada saat persiapan deployment tidak lagi melaporkan advisory npm/Composer setelah remediation. Ini bukan jaminan bebas kerentanan. Pengujian Black Box seluruh use case, audit keamanan menyeluruh, load testing, serta pengujian seluruh fungsi admin dan chat di cloud belum dinyatakan selesai.

## Pengembangan selanjutnya

- Menyempurnakan header, riwayat pengeluaran, dan kepadatan deskripsi pada layar kecil.
- Men-deploy PaddleOCR sebagai worker privat dan menguji integrasi serta kebutuhan resource.
- Menyelesaikan acceptance testing dan rekonsiliasi dokumentasi API/ERD.
- Menjalankan pengujian performa dan keamanan lanjutan.

---

<div align="center">

**TripFlow · Academic Preview**

Dikembangkan untuk mendukung perencanaan perjalanan dan pengelolaan keuangan yang lebih terorganisasi.

</div>
