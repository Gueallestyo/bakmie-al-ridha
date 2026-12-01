-- =========================================================
-- Seed Menu Aktual Bakmie Al-Ridha Karawaci
-- =========================================================

INSERT INTO public.kategori (nama_kategori, status_aktif)
VALUES
  ('Mie', TRUE),
  ('Kwetiau', TRUE),
  ('Pangsit', TRUE),
  ('Bakso', TRUE),
  ('Minuman', TRUE)
ON CONFLICT (nama_kategori) DO NOTHING;

WITH desired_menus (nama_kategori, nama_menu, harga, kuota_default, ambang_default) AS (
  VALUES
    -- Kategori Mie
    ('Mie', 'Mie Ayam Biasa', 16000::numeric(12,2), 20, 5),
    ('Mie', 'Mie Ayam Bakso', 19000::numeric(12,2), 20, 5),
    ('Mie', 'Mie Ayam Pangsit', 19000::numeric(12,2), 20, 5),
    ('Mie', 'Mie Ayam Komplit', 22000::numeric(12,2), 20, 5),
    ('Mie', 'Mie Ayam ½ Bakso', 16000::numeric(12,2), 20, 5),
    ('Mie', 'Mie Ayam ½ Pangsit', 16000::numeric(12,2), 20, 5),
    ('Mie', 'Mie Ayam ½ Komplit', 19000::numeric(12,2), 20, 5),

    -- Kategori Kwetiau
    ('Kwetiau', 'Kwetiau Biasa', 16000::numeric(12,2), 20, 5),
    ('Kwetiau', 'Kwetiau Bakso', 19000::numeric(12,2), 20, 5),
    ('Kwetiau', 'Kwetiau Pangsit', 19000::numeric(12,2), 20, 5),
    ('Kwetiau', 'Kwetiau Komplit', 22000::numeric(12,2), 20, 5),
    ('Kwetiau', 'Kwetiau ½ Bakso', 16000::numeric(12,2), 20, 5),
    ('Kwetiau', 'Kwetiau ½ Pangsit', 16000::numeric(12,2), 20, 5),
    ('Kwetiau', 'Kwetiau ½ Komplit', 19000::numeric(12,2), 20, 5),

    -- Menu Tambahan (Pangsit & Bakso)
    ('Pangsit', 'Pangsit Rebus', 16000::numeric(12,2), 20, 5),
    ('Bakso', 'Bakso Rebus', 16000::numeric(12,2), 20, 5),
    ('Pangsit', 'Pangsit Mix Bakso', 19000::numeric(12,2), 20, 5),

    -- Kategori Minuman
    ('Minuman', 'Teh Tawar Hangat', 1000::numeric(12,2), 30, 5),
    ('Minuman', 'Teh Manis Hangat', 3000::numeric(12,2), 30, 5),
    ('Minuman', 'Es Teh Tawar', 2000::numeric(12,2), 30, 5),
    ('Minuman', 'Es Teh Manis', 4000::numeric(12,2), 30, 5),
    ('Minuman', 'Es Teh Botol', 5000::numeric(12,2), 30, 5),
    ('Minuman', 'Es Tee Botol', 5000::numeric(12,2), 30, 5),
    ('Minuman', 'Air Mineral Botol', 5000::numeric(12,2), 30, 5),
    ('Minuman', 'Es Jeruk', 9000::numeric(12,2), 30, 5)
)
INSERT INTO public.menu (id_kategori, nama_menu, harga, kuota_default, ambang_default, status_aktif)
SELECT
  k.id_kategori,
  d.nama_menu,
  d.harga,
  d.kuota_default,
  d.ambang_default,
  TRUE
FROM desired_menus d
JOIN public.kategori k ON k.nama_kategori = d.nama_kategori
WHERE NOT EXISTS (
  SELECT 1
  FROM public.menu m
  WHERE m.id_kategori = k.id_kategori
    AND LOWER(m.nama_menu) = LOWER(d.nama_menu)
);

-- Pastikan seluruh menu memiliki kuota_harian untuk tanggal hari ini (WIB)
INSERT INTO public.kuota_harian (
  id_menu,
  tanggal,
  kuota_awal,
  sisa_porsi,
  ambang_peringatan,
  diatur_oleh
)
SELECT
  m.id_menu,
  (NOW() AT TIME ZONE 'Asia/Jakarta')::date,
  m.kuota_default,
  m.kuota_default,
  LEAST(m.ambang_default, m.kuota_default),
  NULL
FROM public.menu m
ON CONFLICT (id_menu, tanggal) DO NOTHING;