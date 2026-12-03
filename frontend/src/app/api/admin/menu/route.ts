import { requireAdminApi } from '@/lib/auth/rbac'
import { createServerClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

function getJakartaToday(): string {
  return new Date().toLocaleDateString('en-CA', {
    timeZone: 'Asia/Jakarta',
  })
}

function normalizeMenuName(value: unknown): string {
  return String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ')
}

function normalizeImageUrl(value: unknown): string | null {
  if (value === undefined || value === null) return null
  const trimmed = String(value).trim()
  if (!trimmed) return null
  return trimmed
}

function isValidImageUrl(value: string): boolean {
  if (value.startsWith('/')) return true
  try {
    const parsed = new URL(value)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
  } catch {
    return false
  }
}

function NextResponseError(message: string, status: number) {
  return Response.json({ error: message }, { status })
}

export interface MenuRow {
  id_menu: string
  id_kategori: string
  nama_menu: string
  harga: number
  kuota_default: number
  ambang_default: number
  status_aktif: boolean
  gambar_url?: string | null
  kategori?: { nama_kategori: string }
}

export async function GET() {
  const supabase = await createServerClient()
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return NextResponseError('Sesi tidak valid. Silakan login kembali.', 401)
  }

  const admin = createAdminClient()

  const { data: profile, error: profileError } = await admin
    .from('pengguna')
    .select('role, status_aktif')
    .eq('id_pengguna', user.id)
    .single()

  if (profileError || !profile) {
    return NextResponseError('Profil pengguna tidak ditemukan.', 403)
  }

  if (!profile.status_aktif) {
    return NextResponseError('Akun tidak aktif.', 403)
  }

  if (profile.role !== 'Admin' && profile.role !== 'Kasir') {
    return NextResponseError(
      'Akses ditolak. Anda tidak memiliki izin untuk melihat menu.',
      403,
    )
  }

  let query = admin
    .from('menu')
    .select(`
      id_menu,
      id_kategori,
      nama_menu,
      harga,
      kuota_default,
      ambang_default,
      status_aktif,
      gambar_url,
      kategori:kategori(nama_kategori)
    `)
    .order('nama_menu', { ascending: true })

  if (profile.role !== 'Admin') {
    query = query.eq('status_aktif', true)
  }

  const { data: menu, error } = await query

  if (error) {
    return NextResponseError(error.message, 500)
  }

  return Response.json({
    menu: menu ?? [],
  })
}

export async function POST(request: Request) {
  const { errorResponse } = await requireAdminApi()

  if (errorResponse) {
    return errorResponse
  }

  try {
    const body = await request.json()
    const {
      id_kategori,
      nama_menu,
      harga,
      kuota_default,
      ambang_default,
      status_aktif,
      gambar_url,
    } = body

    if (!id_kategori) {
      return NextResponseError('Kategori wajib dipilih.', 400)
    }
    if (!nama_menu || !String(nama_menu).trim()) {
      return NextResponseError('Nama menu wajib diisi.', 400)
    }
    if (String(nama_menu).trim().length > 100) {
      return NextResponseError('Nama menu maksimal 100 karakter.', 400)
    }

    const normalizedGambarUrl = normalizeImageUrl(gambar_url)
    if (normalizedGambarUrl && !isValidImageUrl(normalizedGambarUrl)) {
      return NextResponseError(
        'URL / path gambar menu tidak valid. Gunakan URL http(s) atau path diawali /.',
        400,
      )
    }

    const namaMenuNorm = normalizeMenuName(nama_menu)

    const admin = createAdminClient()

    const { data: existingMenu } = await admin
      .from('menu')
      .select('id_menu, nama_menu')
      .ilike('nama_menu', namaMenuNorm)
      .maybeSingle()

    if (existingMenu) {
      return NextResponseError(
        `Menu dengan nama "${namaMenuNorm}" sudah terdaftar.`,
        409,
      )
    }

    if (harga === undefined || harga === null || Number(harga) < 0) {
      return NextResponseError(
        'Harga wajib diisi dan tidak boleh negatif.',
        400,
      )
    }
    if (
      kuota_default === undefined ||
      kuota_default === null ||
      Number(kuota_default) < 0
    ) {
      return NextResponseError(
        'Kuota default wajib diisi dan tidak boleh negatif.',
        400,
      )
    }
    if (
      ambang_default === undefined ||
      ambang_default === null ||
      Number(ambang_default) < 0
    ) {
      return NextResponseError(
        'Ambang default wajib diisi dan tidak boleh negatif.',
        400,
      )
    }
    if (Number(ambang_default) > Number(kuota_default)) {
      return NextResponseError(
        'Ambang default tidak boleh melebihi kuota default.',
        400,
      )
    }

    const isActive = status_aktif !== false
    const parsedKuota = Number(kuota_default)
    const parsedAmbang = Number(ambang_default)

    const { data: createdMenu, error } = await admin
      .from('menu')
      .insert({
        id_kategori,
        nama_menu: namaMenuNorm,
        harga: Number(harga),
        kuota_default: parsedKuota,
        ambang_default: parsedAmbang,
        status_aktif: isActive,
        gambar_url: normalizedGambarUrl,
      })
      .select()
      .single()

    if (error || !createdMenu) {
      if (error && (error as { code?: string }).code === '23505') {
        return NextResponseError(
          `Menu dengan nama "${namaMenuNorm}" sudah terdaftar.`,
          409,
        )
      }
      return NextResponseError('Gagal menyimpan menu.', 500)
    }

    if (isActive) {
      const today = getJakartaToday()
      const { data: existingKuota } = await admin
        .from('kuota_harian')
        .select('id_kuota')
        .eq('id_menu', createdMenu.id_menu)
        .eq('tanggal', today)
        .maybeSingle()

      if (!existingKuota) {
        await admin.from('kuota_harian').insert({
          id_menu: createdMenu.id_menu,
          tanggal: today,
          kuota_awal: parsedKuota,
          sisa_porsi: parsedKuota,
          ambang_peringatan: parsedAmbang,
        })
      }
    }

    return Response.json(
      { message: 'Menu berhasil ditambahkan.', menu: createdMenu },
      { status: 201 },
    )
  } catch {
    return NextResponseError('Terjadi kesalahan saat menambahkan menu.', 500)
  }
}

export async function PATCH(request: Request) {
  const { errorResponse } = await requireAdminApi()

  if (errorResponse) {
    return errorResponse
  }

  try {
    const body = await request.json()
    const {
      id_menu,
      id_kategori,
      nama_menu,
      harga,
      kuota_default,
      ambang_default,
      status_aktif,
      gambar_url,
    } = body

    if (!id_menu) {
      return NextResponseError('ID menu wajib diisi.', 400)
    }

    const admin = createAdminClient()

    const updateData: Record<string, unknown> = {}
    if (id_kategori !== undefined) updateData.id_kategori = id_kategori
    if (nama_menu !== undefined) {
      const namaMenuNorm = normalizeMenuName(nama_menu)
      if (!namaMenuNorm) {
        return NextResponseError('Nama menu wajib diisi.', 400)
      }
      if (namaMenuNorm.length > 100) {
        return NextResponseError('Nama menu maksimal 100 karakter.', 400)
      }
      updateData.nama_menu = namaMenuNorm
    }
    if (harga !== undefined) {
      if (Number(harga) < 0) {
        return NextResponseError('Harga tidak boleh negatif.', 400)
      }
      updateData.harga = Number(harga)
    }
    if (kuota_default !== undefined) {
      if (Number(kuota_default) < 0) {
        return NextResponseError('Kuota default tidak boleh negatif.', 400)
      }
      updateData.kuota_default = Number(kuota_default)
    }
    if (ambang_default !== undefined) {
      if (Number(ambang_default) < 0) {
        return NextResponseError('Ambang default tidak boleh negatif.', 400)
      }
      updateData.ambang_default = Number(ambang_default)
    }
    if (status_aktif !== undefined) updateData.status_aktif = Boolean(status_aktif)
    if (gambar_url !== undefined) {
      const normalizedGambarUrl = normalizeImageUrl(gambar_url)
      if (normalizedGambarUrl && !isValidImageUrl(normalizedGambarUrl)) {
        return NextResponseError(
          'URL / path gambar menu tidak valid. Gunakan URL http(s) atau path diawali /.',
          400,
        )
      }
      updateData.gambar_url = normalizedGambarUrl
    }

    if (ambang_default !== undefined || kuota_default !== undefined) {
      const { data: existing } = await admin
        .from('menu')
        .select('kuota_default, ambang_default')
        .eq('id_menu', id_menu)
        .single()

      const finalKuota =
        kuota_default !== undefined
          ? Number(kuota_default)
          : existing?.kuota_default
      const finalAmbang =
        ambang_default !== undefined
          ? Number(ambang_default)
          : existing?.ambang_default

      if (
        finalAmbang !== undefined &&
        finalKuota !== undefined &&
        finalAmbang > finalKuota
      ) {
        return NextResponseError(
          'Ambang default tidak boleh melebihi kuota default.',
          400,
        )
      }
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponseError('Tidak ada data yang diubah.', 400)
    }

    const { error } = await admin
      .from('menu')
      .update(updateData)
      .eq('id_menu', id_menu)

    if (error) {
      if ((error as { code?: string }).code === '23505') {
        return NextResponseError(
          `Menu dengan nama "${String(updateData.nama_menu ?? '')}" sudah terdaftar.`,
          409,
        )
      }
      return NextResponseError('Gagal memperbarui menu.', 500)
    }

    return Response.json({ message: 'Menu berhasil diperbarui.' })
  } catch {
    return NextResponseError('Terjadi kesalahan saat memperbarui menu.', 500)
  }
}

export async function DELETE(request: Request) {
  const { errorResponse } = await requireAdminApi()

  if (errorResponse) {
    return errorResponse
  }

  try {
    const { searchParams } = new URL(request.url)
    const id_menu = searchParams.get('id_menu')?.trim()

    if (!id_menu) {
      return NextResponseError('ID menu wajib diisi.', 400)
    }

    const admin = createAdminClient()

    const { data: existingMenu, error: cekMenuError } = await admin
      .from('menu')
      .select('id_menu, nama_menu')
      .eq('id_menu', id_menu)
      .maybeSingle()

    if (cekMenuError) {
      return NextResponseError(
        `Gagal memeriksa data menu: ${cekMenuError.message}`,
        500,
      )
    }

    if (!existingMenu) {
      return NextResponseError('Menu tidak ditemukan.', 404)
    }

    // Hapus data kuota_harian yang mereferensikan id_menu ini terlebih dahulu
    const { error: hapusKuotaError } = await admin
      .from('kuota_harian')
      .delete()
      .eq('id_menu', id_menu)

    if (hapusKuotaError) {
      return NextResponseError(
        `Gagal menghapus kuota terkait menu: ${hapusKuotaError.message}`,
        500,
      )
    }

    const { error: deleteError } = await admin
      .from('menu')
      .delete()
      .eq('id_menu', id_menu)

    if (deleteError) {
      const pgCode = (deleteError as { code?: string }).code
      if (pgCode === '23503') {
        return NextResponseError(
          `Menu "${existingMenu.nama_menu}" masih direferensikan oleh tabel lain di database (misalnya detail_pesanan). Jalankan migrasi FK ON DELETE SET NULL pada detail_pesanan agar menu dapat dihapus permanen tanpa menghapus riwayat pesanan.`,
          409,
        )
      }
      return NextResponseError(
        deleteError.message || 'Gagal menghapus menu dari database.',
        500,
      )
    }

    return Response.json({
      message: `Menu "${existingMenu.nama_menu}" berhasil dihapus permanen dari database.`,
      deletedId: id_menu,
    })
  } catch {
    return NextResponseError(
      'Terjadi kesalahan saat menghapus menu.',
      500,
    )
  }
}