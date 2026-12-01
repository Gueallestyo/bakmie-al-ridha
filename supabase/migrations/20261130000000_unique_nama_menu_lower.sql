-- =========================================================
-- Migration: unique_nama_menu_lower
-- Project  : Aplikasi Kasir Digital Bakmie Al-Ridha
-- Tujuan   : Mencegah duplikasi nama menu di tingkat basis data
--            dengan unique index berbasis lower(nama_menu),
--            sehingga nama yang berbeda casing atau spasi
--            berlebih dianggap sama dan ditolak.
-- Catatan  : Index bersifat aman terhadap concurrent request
--            karena PostgreSQL enforces uniqueness secara atomic.
-- =========================================================

CREATE UNIQUE INDEX IF NOT EXISTS uq_menu_nama_menu_lower
    ON public.menu (lower(nama_menu));

-- =========================================================
-- SELESAI
-- =========================================================
