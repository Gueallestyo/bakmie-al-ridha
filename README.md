# Bakmie Al-Ridha

Aplikasi Kasir Digital dengan Validasi Porsi Harian dan Laporan Penjualan (berbasis PWA _mobile-first_ untuk **Admin/Owner** dan **Kasir** pada jam operasional kedai pukul 10.00–21.00 WIB).

## Ruang Lingkup & Ringkasan Fitur

Aplikasi dirancang untuk dua peran pengguna (**Admin/Owner** dan **Kasir**) dengan cakupan utama:

- **Autentikasi & Hak Akses (`FR-01` / `UC-01`)**: Login staf (`username` & `password`), verifikasi kata sandi menggunakan `bcrypt`, sesi autentikasi/cookie serta RBAC pada lapisan antarmuka dan API *route handlers*.
- **Data Master & Gambar Menu (`FR-02` / `UC-02`)**: Pengelolaan `kategori`, `menu`, `topping`, dan akun staf (`pengguna`) oleh **Admin/Owner** (tambah, ubah, aktif/nonaktif, serta hapus data master), termasuk unggah gambar menu (`JPG`, `PNG`, `WEBP`, maks. `2 MB`) ke *bucket* publik `menu-images` di Supabase Storage dengan *fallback* ilustrasi bawaan.
- **Kuota Porsi Harian & Bulk Update (`FR-03` / `UC-03`)**: Pengaturan kuota awal dan ambang batas peringatan (`Aman`, `Hampir habis`, `Sold Out`) pada `kuota_harian` dan `menu`, termasuk aksi **+ Tambah** dan **- Kurangi** massal (**Semua Menu** atau **Per Kategori**) yang langsung tersimpan ke database, serta tampilan abu-abu/non-interaktif pada halaman Kuota untuk menu berstatus **Nonaktif**.
- **Pesanan (`FR-03`, `FR-04` / `UC-04`)**: Pembuatan pesanan `dine_in` (wajib menyertakan nomor meja) atau `takeaway`, pemilihan menu, jumlah porsi (melalui tombol `-`/`+` maupun **input angka langsung** yang tervalidasi batas `sisa_porsi`), pilihan topping (`detail_topping`), catatan khusus (`detail_pesanan`), dan penyimpanan awal berstatus `dibuat` (Belum Dibayar) tanpa langsung memotong kuota.
- **Pembayaran (`FR-05` / `UC-05`)**: Pencatatan dan validasi pembayaran metode `tunai` (dengan perhitungan kembalian bila uang diterima ≥ total pesanan) atau `qris` manual, pembaruan status pesanan menjadi `dibayar`, pengurangan `sisa_porsi`, dan pencatatan `riwayat_status_pesanan` dalam satu rangkaian transaksi basis data.
- **Pembatalan & Refund (`FR-06` / `UC-06`)**: Pembatalan pesanan berstatus `dibuat` menjadi `batal` (kuota tetap), atau pencatatan `refund` untuk pesanan `dibayar` setelah pengembalian dana diproses (kuota dikembalikan hanya jika persiapan makanan belum dimulai). Transaksi `batal` dan `refund` dikecualikan dari perhitungan omzet dan tercatat pada `riwayat_status_pesanan`.
- **Dashboard & Laporan Penjualan (`FR-07` / `UC-07`)**: Rekap omzet periode terpilih (hanya transaksi berstatus `dibayar`), rincian metode pembayaran (`tunai` dan `qris`), porsi terjual, menu terlaris, dan grafik omzet 7 hari.

> Catatan ruang lingkup: Aplikasi tidak mencakup pemesanan mandiri pelanggan, integrasi *payment gateway* otomatis, *role* khusus dapur, manajemen stok bahan baku, *membership*, integrasi pihak ketiga, multi-cabang, maupun cetak struk *thermal*.

## Aturan Perhitungan Bisnis

- **Subtotal item**: `(harga_menu + total_harga_topping_terpilih) × jumlah_porsi`
- **Total pesanan**: `∑ subtotal_item`
- **Kembalian (tunai)**: `uang_diterima - total_pesanan` (syarat `uang_diterima ≥ total_pesanan`)
- **Sisa porsi harian**: `kuota_awal - P_bayar + P_kembali` (`P_bayar` = porsi pesanan yang telah divalidasi/dibayar; `P_kembali` = porsi pesanan `refund` yang dikembalikan karena persiapan makanan belum dimulai; pesanan `dibuat` dan `batal` tidak mengurangi kuota; pesanan baru mensyaratkan `jumlah_diminta ≤ sisa_porsi`)
- **Status porsi**: `Sold Out` jika `sisa_porsi = 0`; `Hampir habis` jika `0 < sisa_porsi ≤ ambang_peringatan`; `Aman` jika `sisa_porsi > ambang_peringatan`
- **Omzet & porsi terjual**: Dihitung khusus dari transaksi berstatus `dibayar` pada periode terpilih (`Omzet tunai + Omzet QRIS = Omzet periode`); transaksi `batal` dan `refund` tidak dihitung.

## Pembaruan Terkini (branch `dev` — Pasca-Checkpoint branc `main`)

- **Kuota Harian**: Baris status di bawah *Hari ini* diganti dengan panel **Ubah kuota awal & ambang** (**Semua Menu** / **Per Kategori** + **+ Tambah** / **- Kurangi** yang langsung tersimpan) dan tombol *Simpan Kuota* terpisah dihapus.
- **Status Menu Nonaktif**: Menu yang dinonaktifkan pada **Kelola Data** tampil redup/non-interaktif pada halaman **Kuota**.
- **Input Jumlah Pesanan Kasir**: Kasir dapat memasukkan angka pesanan langsung pada kotak input di antara tombol `-` dan `+`.
- **Gambar Menu via Supabase Storage**: Penambahan *endpoint* `/api/admin/menu/upload`, dukungan kolom `gambar_url` pada `/api/admin/menu`, dan *file picker* + pratinjau pada form **Tambah / Edit Menu**.

## Teknologi Utama

- **Frontend & API Route Handlers**: Next.js 16.4.6 (App Router), React 19.3, TypeScript 5.1+, Node.js 24 LTS, PWA (`manifest.ts`, *service worker*)
- **Basis Data, Storage & Auth**: PostgreSQL & Storage melalui Supabase (`@supabase/supabase-js` / `@supabase/ssr`) & `bcrypt` (`6.0.0`)

## Struktur Proyek

```text
BAKMIE-AL-RIDHA/
├── .vscode/
├── frontend/
│   ├── .next/
│   ├── node_modules/
│   ├── public/
│   │   ├── icons/
│   │   ├── images/
│   │   ├── file.svg
│   │   ├── globe.svg
│   │   ├── next.svg
│   │   ├── vercel.svg
│   │   └── window.svg
│   ├── src/
│   │   ├── app/
│   │   │   ├── admin/
│   │   │   │   ├── akun/
│   │   │   │   │   └── page.tsx
│   │   │   │   ├── kategori/
│   │   │   │   │   └── page.tsx
│   │   │   │   ├── kelola-data/
│   │   │   │   │   └── page.tsx
│   │   │   │   ├── menu/
│   │   │   │   │   └── page.tsx
│   │   │   │   └── page.tsx
│   │   │   ├── api/
│   │   │   │   ├── admin/
│   │   │   │   │   ├── dashboard/
│   │   │   │   │   │   └── route.ts
│   │   │   │   │   ├── kategori/
│   │   │   │   │   │   └── route.ts
│   │   │   │   │   ├── kuota/
│   │   │   │   │   │   └── route.ts
│   │   │   │   │   ├── menu/
│   │   │   │   │   │   ├── upload/
│   │   │   │   │   │   │   └── route.ts
│   │   │   │   │   │   └── route.ts
│   │   │   │   │   ├── topping/
│   │   │   │   │   │   └── route.ts
│   │   │   │   │   └── users/
│   │   │   │   │       └── route.ts
│   │   │   │   └── kasir/
│   │   │   │       ├── pembatalan/
│   │   │   │       │   └── route.ts
│   │   │   │       ├── pembayaran/
│   │   │   │       │   └── route.ts
│   │   │   │       └── pesanan/
│   │   │   │           └── route.ts
│   │   │   ├── auth/
│   │   │   │   ├── ganti-password/
│   │   │   │   │   └── page.tsx
│   │   │   │   └── login/
│   │   │   │       └── page.tsx
│   │   │   ├── kasir/
│   │   │   │   ├── daftar/
│   │   │   │   │   └── page.tsx
│   │   │   │   ├── pembayaran/
│   │   │   │   │   └── page.tsx
│   │   │   │   ├── ringkasan/
│   │   │   │   │   └── page.tsx
│   │   │   │   └── page.tsx
│   │   │   ├── favicon.ico
│   │   │   ├── globals.css
│   │   │   ├── layout.tsx
│   │   │   ├── manifest.ts
│   │   │   └── page.tsx
│   │   ├── components/
│   │   │   ├── auth/
│   │   │   │   ├── auth-loading.tsx
│   │   │   │   ├── profile-info-modal.tsx
│   │   │   │   ├── role-guard.tsx
│   │   │   │   └── session-guard.tsx
│   │   │   └── layout/
│   │   │       └── mobile-admin-drawer.tsx
│   │   ├── features/
│   │   │   ├── admin/
│   │   │   │   ├── admin-dashboard-client.tsx
│   │   │   │   ├── kelola-akun-view.tsx
│   │   │   │   ├── kelola-data-client.tsx
│   │   │   │   ├── kelola-data-master-view.tsx
│   │   │   │   └── kuota-harian-view.tsx
│   │   │   ├── auth/
│   │   │   │   ├── akses-ditolak-view.tsx
│   │   │   │   ├── auth-actions.tsx
│   │   │   │   ├── ganti-password-form.tsx
│   │   │   │   └── login-form.tsx
│   │   │   ├── kasir/
│   │   │   │   ├── daftar-pesanan-view.tsx
│   │   │   │   ├── input-pesanan-view.tsx
│   │   │   │   ├── kasir-storage.ts
│   │   │   │   ├── pembayaran-view.tsx
│   │   │   │   └── ringkasan-pesanan-view.tsx
│   │   │   ├── kategori/
│   │   │   │   └── kategori-actions.tsx
│   │   │   ├── menu/
│   │   │   │   └── menu-actions.tsx
│   │   │   └── users/
│   │   │       ├── admin-akun-client.tsx
│   │   │       ├── akun-page-client.tsx
│   │   │       ├── user-actions.tsx
│   │   │       ├── user-form.tsx
│   │   │       └── user-table.tsx
│   │   └── lib/
│   │       ├── api/
│   │       │   ├── admin.ts
│   │       │   └── kasir.ts
│   │       ├── auth/
│   │       │   ├── rbac.ts
│   │       │   └── role-permissions.ts
│   │       └── supabase/
│   │           ├── admin.ts
│   │           ├── client.ts
│   │           └── server.ts
│   ├── .env.local
│   ├── .gitignore
│   ├── AGENTS.md
│   ├── eslint.config.mjs
│   ├── next-env.d.ts
│   ├── next.config.ts
│   ├── package.json
│   │   └── package-lock.json
│   ├── proxy.ts
│   ├── README.md
│   ├── tsconfig.json
│   └── tsconfig.tsbuildinfo
├── supabase/
│   ├── .temp/
│   ├── migrations/
│   │   ├── 20261124090742_create_initial_schema.sql
│   │   ├── 20261124090811_create_pengguna_auth_profile.sql
│   │   ├── 20261130000000_unique_nama_menu_lower.sql
│   │   ├── 20261130000001_add_wajib_ganti_password.sql
│   │   └── 20261201000100_seed_menu_aktual_bakmie_al_ridha.sql
│   ├── .gitignore
│   └── config.toml
├── .gitignore
├── package.json
│   └── package-lock.json
└── README.md