# PENGEMBANGAN APLIKASI KASIR DIGITAL DENGAN VALIDASI PORSI HARIAN DAN LAPORAN PENJUALAN PADA BAKMIE AL-RIDHA

Sistem Point of Sale (POS) dan manajemen operasional harian berbasis web untuk **Bakmie Al-Ridha**. Aplikasi ini dirancang untuk mempercepat pencatatan transaksi kasir, memantau kuota porsi harian secara *real-time*, serta mempermudah pengelolaan data menu, kategori, topping, dan akun staf.

**URL Produksi:** [https://bakmie-al-ridha.netlify.app](https://bakmie-al-ridha.netlify.app)

---

## Fitur Utama

### 1. Autentikasi & Hak Akses (RBAC)
* Login staf berbasis email dan kata sandi menggunakan **Supabase Auth**.
* Perlindungan rute dan peran pengguna (*Role-Based Access Control*) antara peran **Admin** dan **Kasir**.
* Fitur wajib ganti kata sandi (`wajib_ganti_password`) untuk keamanan akun staf baru.

### 2. Modul Kasir (`/kasir`)
* **Input Pesanan (`/kasir`):** Pemilihan menu, kategori, dan *topping* dengan validasi ketersediaan kuota harian.
* **Daftar Pesanan (`/kasir/daftar`):** Pemantauan antrean pesanan aktif beserta fitur pembatalan pesanan.
* **Pembayaran (`/kasir/pembayaran`):** Pemrosesan pembayaran transaksi dan pembaruan status pesanan.
* **Ringkasan Pesanan (`/kasir/ringkasan`):** Rekapitulasi transaksi harian untuk kebutuhan tutup kasir.

### 3. Modul Admin (`/admin`)
* **Dashboard (`/admin`):** Ringkasan performa penjualan, jumlah transaksi, dan status operasional harian.
* **Kelola Menu (`/admin/menu`):** Manajemen daftar menu lengkap dengan fitur unggah gambar menu.
* **Kelola Kategori (`/admin/kategori`):** Pengaturan kategori produk.
* **Kelola Data & Kuota Harian (`/admin/kelola-data`):** Pengaturan *topping* dan manajemen kuota porsi harian.
* **Kelola Akun (`/admin/akun`):** Pembuatan dan pengelolaan akun staf beserta peran aksesnya.

---

## Teknologi yang Digunakan

* **Frontend & Fullstack Framework:** Next.js 16 (App Router, Turbopack), React, TypeScript
* **Styling & UI:** Tailwind CSS
* **Backend & Database:** Supabase (PostgreSQL, Authentication, Storage)
* **Deployment:** Netlify (`@netlify/plugin-nextjs`)

---

## Struktur Proyek

```text
BAKMIE-AL-RIDHA/
├── frontend/
│   ├── public/
│   │   └── icons/                  # Aset ikon & PWA
│   ├── src/
│   │   ├── app/
│   │   │   ├── admin/              # Halaman modul Admin (dashboard, akun, kategori, kelola-data, menu)
│   │   │   ├── api/                # Route Handlers API (admin & kasir)
│   │   │   ├── auth/               # Halaman autentikasi (login & ganti-password)
│   │   │   ├── kasir/              # Halaman modul Kasir (input, daftar, pembayaran, ringkasan)
│   │   │   ├── globals.css
│   │   │   ├── layout.tsx
│   │   │   ├── manifest.ts
│   │   │   └── page.tsx
│   │   ├── components/
│   │   │   ├── auth/               # Guard autentikasi, role, sesi & modal profil
│   │   │   └── layout/             # Komponen navigasi/drawer responsif
│   │   ├── features/
│   │   │   ├── admin/              # Komponen tampilan & logika dashboard, kuota, dan master data
│   │   │   ├── auth/               # Form login, ganti password & aksi autentikasi
│   │   │   ├── kasir/              # Tampilan input, daftar, pembayaran, ringkasan & penyimpanan lokal
│   │   │   ├── kategori/           # Aksi CRUD kategori
│   │   │   ├── menu/               # Aksi CRUD menu
│   │   │   └── users/              # Tabel, form & manajemen akun pengguna
│   │   └── lib/
│   │       ├── api/                # Client helper API admin & kasir
│   │       ├── auth/               # Konfigurasi RBAC & izin peran
│   │       └── supabase/           # Konfigurasi Supabase client, server & admin
│   ├── next.config.ts
│   ├── package.json
│   └── tsconfig.json
├── supabase/
│   ├── migrations/
│   │   ├── 20261124090742_create_initial_schema.sql
│   │   ├── 20261124090811_create_pengguna_auth_profile.sql
│   │   ├── 20261130000000_unique_nama_menu_lower.sql
│   │   ├── 20261130000001_add_wajib_ganti_password.sql
│   │   └── 20261201000100_seed_menu_aktual_bakmie_al_ridha.sql
│   └── config.toml
├── netlify.toml                    # Konfigurasi build & runtime Next.js di Netlify
├── package.json
└── README.md