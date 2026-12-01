-- =========================================================
-- Migration: add_wajib_ganti_password
-- Project  : Aplikasi Kasir Digital Bakmie Al-Ridha
-- Tujuan   : Menambahkan kolom flag wajib_ganti_password pada
--            tabel public.pengguna untuk menandai akun yang
--            harus mengganti password setelah login dengan
--            password sementara dari Admin.
-- =========================================================

ALTER TABLE public.pengguna
    ADD COLUMN IF NOT EXISTS wajib_ganti_password BOOLEAN NOT NULL DEFAULT FALSE;

COMMENT ON COLUMN public.pengguna.wajib_ganti_password IS
    'Jika TRUE, pengguna wajib mengganti password setelah login menggunakan password sementara yang diberikan Admin.';

-- =========================================================
-- SELESAI
-- =========================================================
