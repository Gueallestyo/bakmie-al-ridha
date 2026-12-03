export interface KategoriRow {
  id_kategori: string
  nama_kategori: string
  status_aktif: boolean
}

export interface MenuRow {
  id_menu: string
  id_kategori: string
  nama_menu: string
  harga: number
  kuota_default: number
  ambang_default: number
  status_aktif: boolean
  kategori?: { nama_kategori: string }
}

export interface ToppingRow {
  id_topping: string
  nama_topping: string
  harga_topping: number
  status_aktif: boolean
}

export interface KuotaHarianRow {
  id_kuota: string
  id_menu: string
  tanggal: string
  kuota_awal: number
  sisa_porsi: number
  ambang_peringatan: number
  diatur_oleh: string | null
  menu?: {
    nama_kategori?: string
    nama_menu?: string
    status_aktif?: boolean
    kategori?: { nama_kategori?: string }
  }
}

export interface DashboardRingkasan {
  omzet: number
  transaksi: number
  porsi_terjual: number
  menu_terlaris: { nama: string; porsi: number }
  rekap_metode_pembayaran: { tunai: number; qris: number }
}

export interface Grafik7Hari {
  hari: string
  tanggal: string
  omzet: number
}

export interface DashboardData {
  ringkasan: DashboardRingkasan
  grafik_7_hari: Grafik7Hari[]
}

function getJakartaDateString(): string {
  return new Date().toLocaleDateString('en-CA', {
    timeZone: 'Asia/Jakarta',
  })
}

async function fetchApi(path: string, options?: RequestInit) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  })
  const json = await res.json()
  if (!res.ok) {
    throw new Error(json.error || 'Gagal memuat data.')
  }
  return json
}

export async function daftarKategori(): Promise<KategoriRow[]> {
  const json = await fetchApi('/api/admin/kategori')
  return json.kategori ?? []
}

export async function buatKategori(payload: {
  nama_kategori: string
  status_aktif?: boolean
}) {
  return fetchApi('/api/admin/kategori', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function ubahKategori(payload: {
  id_kategori: string
  nama_kategori?: string
  status_aktif?: boolean
}) {
  return fetchApi('/api/admin/kategori', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

export async function hapusKategori(id_kategori: string) {
  return fetchApi(
    `/api/admin/kategori?id_kategori=${encodeURIComponent(id_kategori)}`,
    {
      method: 'DELETE',
    },
  )
}

export async function daftarMenu(): Promise<MenuRow[]> {
  const json = await fetchApi('/api/admin/menu')
  return json.menu ?? []
}

export async function buatMenu(payload: {
  id_kategori: string
  nama_menu: string
  harga: number
  kuota_default: number
  ambang_default: number
  status_aktif?: boolean
}) {
  return fetchApi('/api/admin/menu', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function ubahMenu(payload: {
  id_menu: string
  id_kategori?: string
  nama_menu?: string
  harga?: number
  kuota_default?: number
  ambang_default?: number
  status_aktif?: boolean
}) {
  return fetchApi('/api/admin/menu', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

export async function hapusMenu(id_menu: string) {
  return fetchApi(`/api/admin/menu?id_menu=${encodeURIComponent(id_menu)}`, {
    method: 'DELETE',
  })
}

export async function daftarTopping(): Promise<ToppingRow[]> {
  const json = await fetchApi('/api/admin/topping')
  return json.topping ?? []
}

export async function buatTopping(payload: {
  nama_topping: string
  harga_topping: number
  status_aktif?: boolean
}) {
  return fetchApi('/api/admin/topping', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function ubahTopping(payload: {
  id_topping: string
  nama_topping?: string
  harga_topping?: number
  status_aktif?: boolean
}) {
  return fetchApi('/api/admin/topping', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

export async function hapusTopping(id_topping: string) {
  return fetchApi(
    `/api/admin/topping?id_topping=${encodeURIComponent(id_topping)}`,
    {
      method: 'DELETE',
    },
  )
}

export async function daftarKuotaHarian(): Promise<KuotaHarianRow[]> {
  const json = await fetchApi('/api/admin/kuota')
  return json.kuota ?? []
}

export async function tambahPorsiMenu(payload: {
  id_kuota?: string
  id_menu?: string
  tambahan_porsi?: number
  jumlahPorsi?: number
  diatur_oleh?: string
}) {
  const delta = Number(payload.tambahan_porsi ?? payload.jumlahPorsi ?? 0)
  if (!Number.isSafeInteger(delta) || delta <= 0) {
    throw new Error('Jumlah porsi tambahan harus lebih dari 0.')
  }

  const existing = await daftarKuotaHarian()
  const found = payload.id_kuota
    ? existing.find((k) => k.id_kuota === payload.id_kuota)
    : existing.find(
        (k) => k.id_menu === payload.id_menu && k.tanggal === getJakartaDateString(),
      )

  if (found) {
    const nextKuotaAwal = found.kuota_awal + delta
    const nextSisaPorsi = found.sisa_porsi + delta
    return ubahKuotaHarian({
      id_kuota: found.id_kuota,
      kuota_awal: Math.max(nextKuotaAwal, nextSisaPorsi),
      sisa_porsi: nextSisaPorsi,
      ambang_peringatan: found.ambang_peringatan,
      diatur_oleh: payload.diatur_oleh,
    })
  }

  if (!payload.id_menu) {
    throw new Error('Data kuota atau menu tidak ditemukan.')
  }

  return buatKuotaHarian({
    id_menu: payload.id_menu,
    tanggal: getJakartaDateString(),
    kuota_awal: delta,
    sisa_porsi: delta,
    ambang_peringatan: Math.min(delta, Math.max(1, Math.ceil(delta / 4))),
    diatur_oleh: payload.diatur_oleh,
  })
}

export async function kurangiPorsiMenu(payload: {
  id_kuota?: string
  id_menu?: string
  pengurangan_porsi?: number
  jumlahPorsi?: number
  diatur_oleh?: string
}) {
  const delta = Number(payload.pengurangan_porsi ?? payload.jumlahPorsi ?? 0)
  if (!Number.isSafeInteger(delta) || delta <= 0) {
    throw new Error('Jumlah pengurangan kuota harus lebih dari 0.')
  }

  const existing = await daftarKuotaHarian()
  const found = payload.id_kuota
    ? existing.find((k) => k.id_kuota === payload.id_kuota)
    : existing.find(
        (k) => k.id_menu === payload.id_menu && k.tanggal === getJakartaDateString(),
      )

  if (!found) {
    throw new Error('Kuota harian untuk menu ini belum tersedia hari ini.')
  }

  if (delta > found.sisa_porsi) {
    throw new Error(
      `Jumlah pengurangan melebihi sisa kuota saat ini (${found.sisa_porsi} porsi).`,
    )
  }

  const nextSisaPorsi = Math.max(0, found.sisa_porsi - delta)
  const nextKuotaAwal = Math.max(nextSisaPorsi, found.kuota_awal - delta)

  return ubahKuotaHarian({
    id_kuota: found.id_kuota,
    kuota_awal: nextKuotaAwal,
    sisa_porsi: nextSisaPorsi,
    ambang_peringatan: Math.min(found.ambang_peringatan, nextKuotaAwal),
    diatur_oleh: payload.diatur_oleh,
  })
}

export async function buatKuotaHarian(payload: {
  id_menu: string
  tanggal: string
  kuota_awal: number
  sisa_porsi?: number
  ambang_peringatan: number
  diatur_oleh?: string
}) {
  return fetchApi('/api/admin/kuota', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function ubahKuotaHarian(payload: {
  id_kuota: string
  kuota_awal?: number
  ambang_peringatan?: number
  sisa_porsi?: number
  diatur_oleh?: string
}) {
  return fetchApi('/api/admin/kuota', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

export async function hapusKuotaHarian(id_kuota: string) {
  return fetchApi(`/api/admin/kuota?id_kuota=${encodeURIComponent(id_kuota)}`, {
    method: 'DELETE',
  })
}

export async function getDashboard(
  periode: 'hari_ini' | 'bulan_ini' = 'hari_ini',
): Promise<DashboardData> {
  return fetchApi(`/api/admin/dashboard?periode=${periode}`)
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

export async function uploadGambarMenu(file: File): Promise<{
  publicUrl: string
  path: string
}> {
  const formData = new FormData()
  formData.append('file', file)

  const res = await fetch('/api/admin/menu/upload', {
    method: 'POST',
    body: formData,
  })
  const json = await res.json()
  if (!res.ok) {
    throw new Error(json.error || 'Gagal mengunggah gambar menu.')
  }
  return json
}