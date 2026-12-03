'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { signOut } from '@/features/auth/auth-actions'
import {
  daftarKategori,
  daftarMenu,
  daftarTopping,
  daftarKuotaHarian,
  buatKategori,
  ubahKategori,
  hapusKategori,
  buatMenu,
  ubahMenu,
  hapusMenu,
  buatTopping,
  ubahTopping,
  hapusTopping,
  tambahPorsiMenu,
  kurangiPorsiMenu,
  uploadGambarMenu,
} from '@/lib/api/admin'
import MobileAdminDrawer from '@/components/layout/mobile-admin-drawer'
import ProfileInfoModal from '@/components/auth/profile-info-modal'

export type MasterCategoryTab = 'menu' | 'kategori' | 'topping'

export interface MasterDataRow {
  id: string
  tab: MasterCategoryTab
  nama: string
  subjudul: string
  aktif: boolean
  iconKind: 'noodle' | 'drink' | 'category' | 'topping'
  harga?: number
  kategori?: string
  gambarUrl?: string | null
}

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
])
const MAX_IMAGE_BYTES = 2 * 1024 * 1024 // 2 MB

function getJakartaToday(): string {
  return new Date().toLocaleDateString('en-CA', {
    timeZone: 'Asia/Jakarta',
  })
}

function formatRupiah(nominal: number): string {
  return `Rp${nominal.toLocaleString('id-ID')}`
}

function MasterRowIcon({
  kind,
  gambarUrl,
  nama,
}: {
  kind: MasterDataRow['iconKind']
  gambarUrl?: string | null
  nama: string
}) {
  const [imgFailed, setImgFailed] = useState(false)

  useEffect(() => {
    setImgFailed(false)
  }, [gambarUrl])

  if (gambarUrl && gambarUrl.trim() !== '' && !imgFailed) {
    return (
      <div className="w-12 h-12 rounded-2xl overflow-hidden bg-[#F9F7F6] flex items-center justify-center shrink-0 border border-[#F3E2DF]">
        <img
          src={gambarUrl}
          alt={nama}
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      </div>
    )
  }

  if (kind === 'noodle') {
    return (
      <div className="w-12 h-12 rounded-2xl bg-[#FDECE4] flex items-center justify-center shrink-0">
        <svg width="32" height="32" viewBox="0 0 36 36" fill="none">
          <circle
            cx="18"
            cy="18"
            r="12"
            fill="#FFF8E7"
            stroke="#B71C1C"
            strokeWidth="2.2"
          />
          <path
            d="M10 17C13 15 16 19 19 17C22 15 24 18 26 17"
            stroke="#E6A100"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M11 21C14 20 17 23 21 21C23 20 24.5 21.5 25.5 21"
            stroke="#E6A100"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <circle cx="14.5" cy="16.5" r="2.6" fill="#795548" />
          <circle cx="21.5" cy="18.5" r="2.4" fill="#6D4C41" />
          <circle cx="18.5" cy="14" r="1.4" fill="#2E7D32" />
          <circle cx="16" cy="21" r="1.2" fill="#2E7D32" />
        </svg>
      </div>
    )
  }

  if (kind === 'drink') {
    return (
      <div className="w-12 h-12 rounded-2xl bg-[#E6F1F8] flex items-center justify-center shrink-0">
        <svg width="32" height="32" viewBox="0 0 36 36" fill="none">
          <rect x="11" y="10" width="13" height="18" rx="3" fill="#F5A623" />
          <rect x="11" y="10" width="13" height="4" rx="1.5" fill="#F8C471" />
          <rect x="14" y="15" width="3.5" height="3.5" rx="0.8" fill="#FFF3D6" />
          <rect x="18.5" y="20" width="3.5" height="3.5" rx="0.8" fill="#FFF3D6" />
          <path
            d="M21 6L23.5 21"
            stroke="#C62828"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </svg>
      </div>
    )
  }

  return (
    <div className="w-12 h-12 rounded-2xl bg-[#FBE9E7] text-[#C62828] flex items-center justify-center shrink-0">
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect x="3" y="4" width="18" height="16" rx="3" />
        <line x1="8" y1="10" x2="16" y2="10" />
        <line x1="8" y1="14" x2="13" y2="14" />
      </svg>
    </div>
  )
}

const MASTER_TAB_META: Record<
  MasterCategoryTab,
  { label: string; searchPlaceholder: string; ctaText: string }
> = {
  menu: {
    label: 'Menu',
    searchPlaceholder: 'Cari menu...',
    ctaText: '+  Tambah Menu',
  },
  kategori: {
    label: 'Kategori',
    searchPlaceholder: 'Cari kategori...',
    ctaText: '+  Tambah Kategori',
  },
  topping: {
    label: 'Topping',
    searchPlaceholder: 'Cari topping...',
    ctaText: '+  Tambah Topping',
  },
}

const MENU_PRESETS: Array<{
  nama_menu: string
  kategori_nama: string
  harga: number
  kuota_default: number
  ambang_default: number
  iconKind: 'noodle' | 'drink'
}> = [
  { nama_menu: 'Bakmie Biasa', kategori_nama: 'Mie', harga: 12000, kuota_default: 50, ambang_default: 10, iconKind: 'noodle' },
  { nama_menu: 'Bakmie Bakso', kategori_nama: 'Mie', harga: 15000, kuota_default: 50, ambang_default: 10, iconKind: 'noodle' },
  { nama_menu: 'Bakmie Pangsit', kategori_nama: 'Mie', harga: 15000, kuota_default: 50, ambang_default: 10, iconKind: 'noodle' },
  { nama_menu: 'Bakmie Komplit', kategori_nama: 'Mie', harga: 18000, kuota_default: 40, ambang_default: 8, iconKind: 'noodle' },
  { nama_menu: 'Bakmi 1/2 + Bakso', kategori_nama: 'Mie', harga: 14000, kuota_default: 30, ambang_default: 6, iconKind: 'noodle' },
  { nama_menu: 'Bakmi 1/2 + Pangsit', kategori_nama: 'Mie', harga: 14000, kuota_default: 30, ambang_default: 6, iconKind: 'noodle' },
  { nama_menu: 'Bakmi 1/2 + Komplit', kategori_nama: 'Mie', harga: 16000, kuota_default: 30, ambang_default: 6, iconKind: 'noodle' },
  { nama_menu: 'Kwetiau Biasa', kategori_nama: 'Kwetiau', harga: 12000, kuota_default: 30, ambang_default: 6, iconKind: 'noodle' },
  { nama_menu: 'Kwetiau Bakso', kategori_nama: 'Kwetiau', harga: 15000, kuota_default: 30, ambang_default: 6, iconKind: 'noodle' },
  { nama_menu: 'Kwetiau Pangsit', kategori_nama: 'Kwetiau', harga: 15000, kuota_default: 30, ambang_default: 6, iconKind: 'noodle' },
  { nama_menu: 'Kwetiau Komplit', kategori_nama: 'Kwetiau', harga: 18000, kuota_default: 30, ambang_default: 6, iconKind: 'noodle' },
  { nama_menu: 'Kwetiau 1/2', kategori_nama: 'Kwetiau', harga: 10000, kuota_default: 20, ambang_default: 4, iconKind: 'noodle' },
  { nama_menu: 'Es Jeruk', kategori_nama: 'Minuman', harga: 5000, kuota_default: 40, ambang_default: 8, iconKind: 'drink' },
  { nama_menu: 'Es Teh Manis', kategori_nama: 'Minuman', harga: 4000, kuota_default: 50, ambang_default: 10, iconKind: 'drink' },
  { nama_menu: 'Es Teh Tawar', kategori_nama: 'Minuman', harga: 3000, kuota_default: 40, ambang_default: 8, iconKind: 'drink' },
  { nama_menu: 'Es Tawar', kategori_nama: 'Minuman', harga: 2000, kuota_default: 40, ambang_default: 8, iconKind: 'drink' },
  { nama_menu: 'Es Batu', kategori_nama: 'Minuman', harga: 1000, kuota_default: 50, ambang_default: 10, iconKind: 'drink' },
  { nama_menu: 'Teh Manis Hangat', kategori_nama: 'Minuman', harga: 3000, kuota_default: 30, ambang_default: 6, iconKind: 'drink' },
  { nama_menu: 'Teh Tawar Hangat', kategori_nama: 'Minuman', harga: 2000, kuota_default: 30, ambang_default: 6, iconKind: 'drink' },
]

export default function KelolaDataMasterView() {
  const router = useRouter()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const objectUrlRef = useRef<string | null>(null)

  const [activeTab, setActiveTab] = useState<MasterCategoryTab>('menu')
  const [searchText, setSearchText] = useState('')
  const [rows, setRows] = useState<MasterDataRow[]>([])
  const [kategoriOptions, setKategoriOptions] = useState<
    { id_kategori: string; nama_kategori: string }[]
  >([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [confirmTarget, setConfirmTarget] = useState<MasterDataRow | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [infoMessage, setInfoMessage] = useState<string | null>(null)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const [formOpen, setFormOpen] = useState(false)
  const [editingRow, setEditingRow] = useState<MasterDataRow | null>(null)

  const [namaInput, setNamaInput] = useState('')
  const [kategoriInput, setKategoriInput] = useState('')
  const [hargaInput, setHargaInput] = useState('')
  const [aktifInput, setAktifInput] = useState(true)

  // State unggah gambar menu (file & pratinjau)
  const [selectedImageFile, setSelectedImageFile] = useState<File | null>(null)
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null)
  const [removeExistingImage, setRemoveExistingImage] = useState(false)

  const [selectedPreset, setSelectedPreset] = useState<string | null>(null)
  const [customNamaMenu, setCustomNamaMenu] = useState('')
  const [tambahPorsiInput, setTambahPorsiInput] = useState('')

  const [editTambahPorsi, setEditTambahPorsi] = useState('')
  const [editKurangiPorsi, setEditKurangiPorsi] = useState('')
  const [editKuotaData, setEditKuotaData] = useState<{
    sisa_porsi: number
    kuota_awal: number
    ambang_peringatan: number
  } | null>(null)

  const tabMeta = MASTER_TAB_META[activeTab]
  const isMenuTab = activeTab === 'menu'

  const revokeObjectPreview = useCallback(() => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current)
      objectUrlRef.current = null
    }
  }, [])

  useEffect(() => {
    return () => {
      revokeObjectPreview()
    }
  }, [revokeObjectPreview])

  const resetImageState = useCallback(
    (initialUrl: string | null = null) => {
      revokeObjectPreview()
      setSelectedImageFile(null)
      setImagePreviewUrl(initialUrl)
      setRemoveExistingImage(false)
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    },
    [revokeObjectPreview],
  )

  function handleSelectImageFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null
    if (!file) return

    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      setError('Format gambar harus JPG, PNG, atau WEBP.')
      e.target.value = ''
      return
    }

    if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
      setError('Ukuran gambar maksimal 2 MB.')
      e.target.value = ''
      return
    }

    setError(null)
    revokeObjectPreview()
    const nextObjectUrl = URL.createObjectURL(file)
    objectUrlRef.current = nextObjectUrl

    setSelectedImageFile(file)
    setImagePreviewUrl(nextObjectUrl)
    setRemoveExistingImage(false)
  }

  function handleClearImage() {
    revokeObjectPreview()
    setSelectedImageFile(null)
    setImagePreviewUrl(null)
    setRemoveExistingImage(true)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const loadData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      if (activeTab === 'kategori') {
        const data = await daftarKategori()
        setRows(
          data.map((k) => ({
            id: k.id_kategori,
            tab: 'kategori' as MasterCategoryTab,
            nama: k.nama_kategori,
            subjudul: k.status_aktif ? 'Kategori aktif' : 'Kategori nonaktif',
            aktif: k.status_aktif,
            iconKind: 'category',
          })),
        )
      } else if (activeTab === 'menu') {
        const [menuData, kategoriData] = await Promise.all([
          daftarMenu(),
          daftarKategori(),
        ])
        setKategoriOptions(
          kategoriData.map((k) => ({
            id_kategori: k.id_kategori,
            nama_kategori: k.nama_kategori,
          })),
        )
        setRows(
          menuData.map((m) => ({
            id: m.id_menu,
            tab: 'menu' as MasterCategoryTab,
            nama: m.nama_menu,
            subjudul: `${m.kategori?.nama_kategori ?? '-'} - ${formatRupiah(m.harga)}`,
            aktif: m.status_aktif,
            iconKind:
              m.kategori?.nama_kategori?.toLowerCase() === 'minuman'
                ? 'drink'
                : 'noodle',
            harga: m.harga,
            kategori: m.kategori?.nama_kategori,
            gambarUrl: m.gambar_url ?? null,
          })),
        )
      } else {
        const data = await daftarTopping()
        setRows(
          data.map((t) => ({
            id: t.id_topping,
            tab: 'topping' as MasterCategoryTab,
            nama: t.nama_topping,
            subjudul: `Topping - ${formatRupiah(t.harga_topping)}`,
            aktif: t.status_aktif,
            iconKind: 'topping',
            harga: t.harga_topping,
          })),
        )
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data.')
    } finally {
      setLoading(false)
    }
  }, [activeTab])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const visibleRows = useMemo(() => {
    const query = searchText.trim().toLowerCase()
    return rows.filter((row) => {
      if (row.tab !== activeTab) return false
      if (!query) return true
      return (
        row.nama.toLowerCase().includes(query) ||
        row.subjudul.toLowerCase().includes(query)
      )
    })
  }, [rows, activeTab, searchText])

  async function ensureKategoriIdByName(kategoriNama: string): Promise<string> {
    const existing = kategoriOptions.find(
      (k) =>
        k.nama_kategori.toLowerCase().trim() ===
        kategoriNama.toLowerCase().trim(),
    )
    if (existing) return existing.id_kategori

    await buatKategori({ nama_kategori: kategoriNama, status_aktif: true })
    const freshKategori = await daftarKategori()
    setKategoriOptions(
      freshKategori.map((k) => ({
        id_kategori: k.id_kategori,
        nama_kategori: k.nama_kategori,
      })),
    )
    const created = freshKategori.find(
      (k) =>
        k.nama_kategori.toLowerCase().trim() ===
        kategoriNama.toLowerCase().trim(),
    )
    return created?.id_kategori || (freshKategori[0]?.id_kategori ?? '')
  }

  function handleCloseForm() {
    if (saving) return
    setFormOpen(false)
    setEditingRow(null)
    resetImageState(null)
  }

  async function handleSubmitForm(e: React.FormEvent) {
    e.preventDefault()
    if (saving) return
    setError(null)
    setInfoMessage(null)

    if (activeTab === 'menu' && !editingRow) {
      let namaMenu = customNamaMenu.trim() || namaInput.trim()
      let kategoriId = kategoriInput
      const nominal = Number(hargaInput) || 0
      const kuotaDefault = Number(tambahPorsiInput) || 0
      const preset = selectedPreset
        ? MENU_PRESETS.find((p) => p.nama_menu === selectedPreset)
        : undefined
      const ambangDefault = preset
        ? Math.min(preset.ambang_default, kuotaDefault)
        : Math.ceil(kuotaDefault / 2)

      setSaving(true)
      try {
        if (preset) {
          namaMenu = customNamaMenu.trim() || preset.nama_menu
          if (!kategoriId) {
            kategoriId = await ensureKategoriIdByName(preset.kategori_nama)
          }
        } else if (!namaMenu) {
          setError('Nama menu wajib diisi.')
          return
        }

        if (!kategoriId) {
          setError('Kategori wajib dipilih.')
          return
        }
        if (nominal <= 0) {
          setError('Harga wajib diisi dan harus lebih dari 0.')
          return
        }
        if (kuotaDefault < 0) {
          setError('Jumlah porsi tidak boleh negatif.')
          return
        }
        if (ambangDefault > kuotaDefault) {
          setError('Ambang peringatan tidak boleh melebihi kuota default.')
          return
        }

        let uploadedGambarUrl: string | null = null
        if (selectedImageFile) {
          const uploaded = await uploadGambarMenu(selectedImageFile)
          uploadedGambarUrl = uploaded.publicUrl
        }

        const namaMenuNorm = namaMenu.trim().replace(/\s+/g, ' ')

        await buatMenu({
          id_kategori: kategoriId,
          nama_menu: namaMenuNorm,
          harga: nominal,
          kuota_default: kuotaDefault,
          ambang_default: ambangDefault,
          status_aktif: aktifInput,
          gambar_url: uploadedGambarUrl,
        })

        setFormOpen(false)
        setEditingRow(null)
        setNamaInput('')
        setKategoriInput('')
        setHargaInput('')
        setAktifInput(true)
        resetImageState(null)
        setSelectedPreset(null)
        setCustomNamaMenu('')
        setTambahPorsiInput('')
        setInfoMessage(`Menu "${namaMenuNorm}" berhasil ditambahkan.`)
        await loadData()
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Gagal menyimpan menu.')
      } finally {
        setSaving(false)
      }
      return
    }

    if (editingRow && activeTab === 'menu') {
      const tambahPorsi = Number(editTambahPorsi) || 0
      const kurangiPorsi = Number(editKurangiPorsi) || 0

      if (editKuotaData && kurangiPorsi > editKuotaData.sisa_porsi) {
        setError(
          `Pengurangan porsi tidak boleh melebihi sisa porsi (${editKuotaData.sisa_porsi}).`,
        )
        return
      }

      setSaving(true)
      try {
        let nextGambarUrl: string | null | undefined = undefined

        if (selectedImageFile) {
          const uploaded = await uploadGambarMenu(selectedImageFile)
          nextGambarUrl = uploaded.publicUrl
        } else if (removeExistingImage) {
          nextGambarUrl = null
        }

        await ubahMenu({
          id_menu: editingRow.id,
          status_aktif: aktifInput,
          ...(nextGambarUrl !== undefined ? { gambar_url: nextGambarUrl } : {}),
        })

        if (tambahPorsi > 0) {
          await tambahPorsiMenu({
            id_menu: editingRow.id,
            jumlahPorsi: tambahPorsi,
          })
        }

        if (kurangiPorsi > 0) {
          await kurangiPorsiMenu({
            id_menu: editingRow.id,
            jumlahPorsi: kurangiPorsi,
          })
        }

        setFormOpen(false)
        setEditingRow(null)
        setAktifInput(true)
        resetImageState(null)
        setEditTambahPorsi('')
        setEditKurangiPorsi('')
        setEditKuotaData(null)
        setInfoMessage(`Perubahan menu "${editingRow.nama}" berhasil disimpan.`)
        await loadData()
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Gagal memperbarui menu.')
      } finally {
        setSaving(false)
      }
      return
    }

    if (!namaInput.trim()) {
      setError('Nama wajib diisi.')
      return
    }

    const nominal = Number(hargaInput) || 0

    setSaving(true)
    try {
      if (activeTab === 'kategori') {
        if (editingRow) {
          await ubahKategori({
            id_kategori: editingRow.id,
            nama_kategori: namaInput.trim(),
            status_aktif: aktifInput,
          })
        } else {
          await buatKategori({
            nama_kategori: namaInput.trim(),
            status_aktif: aktifInput,
          })
        }
      } else if (activeTab === 'topping') {
        if (editingRow) {
          await ubahTopping({
            id_topping: editingRow.id,
            nama_topping: namaInput.trim(),
            harga_topping: nominal,
            status_aktif: aktifInput,
          })
        } else {
          await buatTopping({
            nama_topping: namaInput.trim(),
            harga_topping: nominal,
            status_aktif: aktifInput,
          })
        }
      }

      setFormOpen(false)
      setEditingRow(null)
      setNamaInput('')
      setKategoriInput('')
      setHargaInput('15000')
      setAktifInput(true)
      await loadData()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan data.')
    } finally {
      setSaving(false)
    }
  }

  function handleRequestDelete(row: MasterDataRow) {
    if (deletingId) return
    setError(null)
    setInfoMessage(null)
    setConfirmTarget(row)
  }

  async function handleConfirmDelete() {
    if (!confirmTarget || deletingId) return
    const target = confirmTarget

    setDeletingId(target.id)
    setError(null)
    setInfoMessage(null)

    try {
      if (target.tab === 'kategori') {
        await hapusKategori(target.id)
        setInfoMessage(`Kategori "${target.nama}" berhasil dihapus.`)
      } else if (target.tab === 'menu') {
        await hapusMenu(target.id)
        setInfoMessage(`Menu "${target.nama}" berhasil dihapus.`)
      } else if (target.tab === 'topping') {
        await hapusTopping(target.id)
        setInfoMessage(`Topping "${target.nama}" berhasil dihapus.`)
      }
      setConfirmTarget(null)
      await loadData()
    } catch (err: unknown) {
      setConfirmTarget(null)
      setError(
        err instanceof Error
          ? err.message
          : 'Gagal menghapus data dari database.',
      )
    } finally {
      setDeletingId(null)
    }
  }

  async function handleLogout() {
    setSigningOut(true)
    await signOut()
    router.replace('/auth/login')
  }

  function handleOpenCreate() {
    setError(null)
    setInfoMessage(null)
    setEditingRow(null)
    setNamaInput('')
    setKategoriInput(
      kategoriOptions.length > 0 ? kategoriOptions[0].id_kategori : '',
    )
    setHargaInput(activeTab === 'topping' ? '4000' : '15000')
    setAktifInput(true)
    resetImageState(null)
    setSelectedPreset(null)
    setCustomNamaMenu('')
    setTambahPorsiInput('')
    setEditTambahPorsi('')
    setEditKurangiPorsi('')
    setEditKuotaData(null)
    setFormOpen(true)
  }

  async function handleOpenEdit(row: MasterDataRow) {
    setError(null)
    setInfoMessage(null)
    if (activeTab === 'menu') {
      setEditingRow(row)
      setAktifInput(row.aktif)
      resetImageState(row.gambarUrl ?? null)
      setEditTambahPorsi('')
      setEditKurangiPorsi('')
      setEditKuotaData(null)
      try {
        const today = getJakartaToday()
        const kuotaData = await daftarKuotaHarian()
        const found = kuotaData.find(
          (k) => k.id_menu === row.id && k.tanggal === today,
        )
        if (found) {
          setEditKuotaData({
            sisa_porsi: found.sisa_porsi,
            kuota_awal: found.kuota_awal,
            ambang_peringatan: found.ambang_peringatan,
          })
        }
      } catch {
        setEditKuotaData(null)
      }
    } else {
      setEditingRow(row)
      setNamaInput(row.nama)
      setKategoriInput(row.kategori ?? 'Mie')
      setHargaInput(row.harga ? String(row.harga) : '15000')
      setAktifInput(row.aktif)
    }
    setFormOpen(true)
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-50 p-4 flex items-center justify-center">
        <p className="text-zinc-600">Memuat data...</p>
      </div>
    )
  }

  const sisaPorsi = editKuotaData?.sisa_porsi
  const kuotaAwal = editKuotaData?.kuota_awal
  const ambangPeringatan = editKuotaData?.ambang_peringatan ?? 0
  const statusKuotaText =
    sisaPorsi === undefined
      ? ''
      : sisaPorsi === 0
        ? 'Sold Out'
        : sisaPorsi <= ambangPeringatan
          ? 'Hampir habis'
          : 'Aman'

  return (
    <div className="min-h-screen bg-[#F9F7F6] flex justify-center">
      <div className="w-full max-w-[430px] min-h-screen bg-white shadow-sm flex flex-col relative pb-36">
        <MobileAdminDrawer
          open={drawerOpen}
          activeKey="kelola-data"
          onClose={() => setDrawerOpen(false)}
          onLogout={handleLogout}
          signingOut={signingOut}
        />

        <header className="sticky top-0 z-20 bg-white px-4 h-14 flex items-center justify-between border-b border-zinc-100">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Buka menu navigasi"
              className="p-1.5 -ml-1.5 rounded-lg text-[#B82025] hover:bg-red-50 transition-colors"
            >
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
              >
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </button>
            <span className="font-bold text-[17px] tracking-tight text-[#B82025]">
              Bakmie Al Ridha
            </span>
          </div>
          <button
            type="button"
            onClick={() => setProfileOpen(true)}
            aria-label="Profil Admin"
            className="w-9 h-9 rounded-full bg-[#2C3E4C] flex items-center justify-center overflow-hidden ring-2 ring-red-100"
          >
            <svg width="26" height="26" viewBox="0 0 32 32" fill="none">
              <circle cx="16" cy="11" r="5" fill="#F3C6A5" />
              <path
                d="M11 10.5C11 7.8 13.2 6 16 6C18.8 6 21 10.5C20.2 9.2 18.5 8.6 16 8.6C13.5 8.6 11.8 9.2 11 10.5Z"
                fill="#1F2933"
              />
              <path
                d="M7 27C7 22.4 10.8 19.5 16 19.5C21.2 19.5 25 27"
                fill="#1E293B"
              />
              <path d="M14.5 19.5L16 24L17.5 19.5H14.5Z" fill="#FFFFFF" />
            </svg>
          </button>
        </header>

        <section className="bg-gradient-to-r from-[#D32F2F] via-[#B71C1C] to-[#8E1418] px-5 pt-5 pb-7 rounded-b-[28px] text-white shadow-sm">
          <h1 className="text-[24px] font-bold leading-tight tracking-tight">
            Kelola Data
          </h1>
          <p className="text-[13px] text-red-100/90 mt-0.5 font-normal">
            Admin/Owner
          </p>
        </section>

        <main className="px-4 pt-5 space-y-3.5 flex-1">
          {infoMessage && (
            <div
              role="status"
              className="rounded-2xl border border-[#BDE5C8] bg-[#E3F5E8] px-3.5 py-2.5 text-xs font-semibold text-[#1D7A36]"
            >
              {infoMessage}
            </div>
          )}

          {error && !formOpen && (
            <div
              role="alert"
              className="rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-800"
            >
              {error}
            </div>
          )}

          <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
            {(Object.keys(MASTER_TAB_META) as MasterCategoryTab[]).map(
              (tabKey) => {
                const isSelected = activeTab === tabKey;
                return (
                  <button
                    key={tabKey}
                    type="button"
                    onClick={() => {
                      setActiveTab(tabKey);
                      setSearchText("");
                      setError(null);
                      setInfoMessage(null);
                    }}
                    className={`px-4 py-2 rounded-full text-[13px] transition-colors shrink-0 ${
                      isSelected
                        ? "bg-[#C62828] text-white font-bold shadow-xs"
                        : "bg-white text-[#7A6A68] font-medium border border-[#EAD7D5] hover:border-red-300"
                    }`}
                  >
                    {MASTER_TAB_META[tabKey].label}
                  </button>
                );
              },
            )}
          </div>

          <div>
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder={tabMeta.searchPlaceholder}
              className="w-full h-11 px-4 rounded-2xl border border-[#EAD7D5] bg-white text-[13.5px] text-zinc-900 placeholder:text-[#A39290] focus:outline-none focus:border-[#C62828] focus:ring-2 focus:ring-red-100 transition-all"
            />
          </div>

          <div className="space-y-3 pt-0.5">
            {visibleRows.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#EAD7D5] p-6 text-center text-xs text-zinc-500">
                Tidak ada data yang cocok dengan "{searchText}".
              </div>
            ) : (
              visibleRows.map((row) => {
                const isDeletingThis = deletingId === row.id;

                return (
                  <div
                    key={row.id}
                    className={`rounded-2xl border px-3.5 py-3 flex items-center justify-between gap-3 shadow-[0_1px_2px_rgba(0,0,0,0.02)] ${
                      row.aktif
                        ? "border-[#F3E2DF] bg-white"
                        : "border-zinc-200 bg-zinc-100/90 opacity-80"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <MasterRowIcon
                        kind={row.iconKind}
                        gambarUrl={row.gambarUrl}
                        nama={row.nama}
                      />
                      <div className="min-w-0">
                        <p className="text-[14.5px] font-bold text-zinc-900 truncate">
                          {row.nama}
                        </p>
                        <p className="text-[12px] text-[#7A6A68] mt-0.5 truncate">
                          {row.subjudul}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span
                        className={`px-3 py-1 rounded-full text-[11px] font-bold ${
                          row.aktif
                            ? "bg-[#E6F4EA] text-[#1E7E34]"
                            : "bg-[#EFECEB] text-[#6E6564]"
                        }`}
                      >
                        {row.aktif ? "Aktif" : "Nonaktif"}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleOpenEdit(row)}
                        aria-label={`Edit ${row.nama}`}
                        className="w-8 h-8 rounded-full bg-[#FBE9E7] text-[#C62828] flex items-center justify-center hover:bg-red-100 transition-colors"
                      >
                        <svg
                          width="14"
                          height="14"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        disabled={isDeletingThis}
                        onClick={() => handleRequestDelete(row)}
                        aria-label={`Hapus ${row.nama}`}
                        title={`Hapus ${row.nama}`}
                        className="w-8 h-8 rounded-full bg-[#FBE9E7] text-[#C62828] flex items-center justify-center hover:bg-red-100 disabled:opacity-40 transition-colors"
                      >
                        <svg
                          width="14"
                          height="14"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <polyline points="3 6 5 6 21 6" />
                          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                        </svg>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </main>

        <div className="fixed bottom-16 w-full max-w-[430px] px-4 pb-3 pt-2 bg-gradient-to-t from-white via-white to-white/80 z-20">
          <button
            type="button"
            onClick={handleOpenCreate}
            className="w-full h-12 rounded-full bg-gradient-to-r from-[#D32F2F] via-[#B71C1C] to-[#8E1418] text-white text-[14.5px] font-bold shadow-md hover:opacity-95 transition-opacity flex items-center justify-center gap-2"
          >
            {tabMeta.ctaText}
          </button>
        </div>

        <nav
          aria-label="Navigasi Utama Admin"
          className="fixed bottom-0 w-full max-w-[430px] bg-white border-t border-zinc-100 px-6 py-2 flex items-center justify-between z-20"
        >
          <Link
            href="/admin"
            className="flex flex-col items-center gap-1 text-zinc-600 hover:text-[#C62828] transition-colors"
          >
            <span className="px-4 py-1 rounded-full flex items-center justify-center">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <rect x="3" y="3" width="8" height="8" rx="1.5" />
                <rect x="13" y="3" width="8" height="5" rx="1.5" />
                <rect x="13" y="10" width="8" height="11" rx="1.5" />
                <rect x="3" y="13" width="8" height="8" rx="1.5" />
              </svg>
            </span>
            <span className="text-[11px] font-medium">Dashboard</span>
          </Link>
          <Link
            href="/admin/kelola-data"
            className="flex flex-col items-center gap-1 text-[#C62828]"
          >
            <span className="px-4 py-1 rounded-full bg-[#FBE9E7] flex items-center justify-center">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
              </svg>
            </span>
            <span className="text-[11px] font-bold">Kelola Data</span>
          </Link>
          <Link
            href="/admin/menu"
            className="flex flex-col items-center gap-1 text-zinc-600 hover:text-[#C62828] transition-colors"
          >
            <span className="px-4 py-1 rounded-full flex items-center justify-center">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="8" y1="6" x2="21" y2="6" />
                <line x1="8" y1="12" x2="21" y2="12" />
                <line x1="8" y1="18" x2="21" y2="18" />
                <circle cx="4" cy="6" r="1" fill="currentColor" />
                <circle cx="4" cy="12" r="1" fill="currentColor" />
                <circle cx="4" cy="18" r="1" fill="currentColor" />
              </svg>
            </span>
            <span className="text-[11px] font-medium">Kuota</span>
          </Link>
        </nav>

        {/* Pop-up Konfirmasi Hapus di Dalam Aplikasi */}
        {confirmTarget && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-delete-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          >
            <div className="w-full max-w-[360px] rounded-2xl bg-white p-5 shadow-xl border border-[#F3E2DF] space-y-4">
              <div className="space-y-1.5">
                <h2
                  id="confirm-delete-title"
                  className="text-[16px] font-bold text-zinc-900"
                >
                  Yakin hapus menu ini?
                </h2>
                <p className="text-xs text-zinc-600 leading-relaxed">
                  Menu{" "}
                  <span className="font-bold text-zinc-900">
                    "{confirmTarget.nama}"
                  </span>{" "}
                  akan dihapus dari daftar menu aktif aplikasi dan database
                  Supabase. Riwayat pesanan yang sudah ada tetap dipertahankan.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={Boolean(deletingId)}
                  onClick={() => setConfirmTarget(null)}
                  className="h-10 px-4 rounded-xl border border-[#EAD7D5] bg-white text-xs font-bold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50 transition-colors"
                >
                  Tidak
                </button>
                <button
                  type="button"
                  disabled={Boolean(deletingId)}
                  onClick={() => void handleConfirmDelete()}
                  className="h-10 px-4 rounded-xl bg-gradient-to-r from-[#D32F2F] to-[#8E1418] text-xs font-bold text-white hover:opacity-95 disabled:opacity-60 transition-opacity"
                >
                  {deletingId === confirmTarget.id ? "Menghapus..." : "Hapus"}
                </button>
              </div>
            </div>
          </div>
        )}

        {formOpen && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40">
            <form
              onSubmit={(e) => void handleSubmitForm(e)}
              className="w-full max-w-[430px] bg-white rounded-t-3xl sm:rounded-3xl shadow-xl flex flex-col max-h-[85vh]"
            >
              <div className="flex items-center justify-between px-4 py-3 bg-white rounded-t-3xl sm:rounded-3xl z-10 border-b border-zinc-100">
                <h2 className="text-base font-bold text-zinc-900">
                  {editingRow && isMenuTab
                    ? `Edit ${editingRow.nama}`
                    : editingRow
                      ? `Edit ${tabMeta.label}`
                      : `Tambah ${tabMeta.label}`}
                </h2>
                <button
                  type="button"
                  onClick={handleCloseForm}
                  disabled={saving}
                  className="text-xs font-semibold text-zinc-500 hover:text-zinc-900 px-2.5 py-1 rounded-lg bg-zinc-100 disabled:opacity-50"
                >
                  Batal
                </button>
              </div>

              {error && (
                <div className="mx-4 mt-3 p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm z-10">
                  {error}
                </div>
              )}

              <div className="p-4 space-y-4 flex-1 overflow-y-auto bg-white">
                {activeTab === "menu" && editingRow ? (
                  <div className="space-y-3">
                    <div className="border border-zinc-200 rounded-lg p-3 bg-zinc-50 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-zinc-700">
                          Nama Menu
                        </span>
                        <span className="text-xs text-zinc-500">
                          {editingRow.nama}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-zinc-700">
                          Kategori
                        </span>
                        <span className="text-xs text-zinc-500">
                          {editingRow.kategori ?? "-"}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-zinc-700">
                          Harga
                        </span>
                        <span className="text-xs text-zinc-500">
                          {editingRow.harga
                            ? formatRupiah(editingRow.harga)
                            : "-"}
                        </span>
                      </div>
                      <div className="space-y-1 pt-2 border-t border-zinc-200">
                        <label className="block text-xs font-semibold text-zinc-700">
                          Sisa Porsi Hari Ini
                        </label>
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-[14px] font-bold ${
                              sisaPorsi === 0 ? "text-red-600" : "text-zinc-900"
                            }`}
                          >
                            {sisaPorsi ?? "-"} / {kuotaAwal ?? "-"}
                          </span>
                          {statusKuotaText && (
                            <span
                              className={`text-[10px] font-semibold ${
                                sisaPorsi === 0
                                  ? "text-red-500"
                                  : sisaPorsi !== undefined &&
                                      sisaPorsi <= ambangPeringatan
                                    ? "text-amber-600"
                                    : "text-emerald-600"
                              }`}
                            >
                              {statusKuotaText}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Unggah / Ubah Foto Menu */}
                    <div className="space-y-1.5">
                      <label
                        htmlFor="edit-upload-gambar-menu"
                        className="block text-xs font-semibold text-zinc-700"
                      >
                        Gambar Menu (JPG, PNG, WEBP · Maks 2 MB)
                      </label>

                      <input
                        ref={fileInputRef}
                        id="edit-upload-gambar-menu"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleSelectImageFile}
                        className="block w-full text-xs text-zinc-700 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-[#FBE9E7] file:text-[#C62828] hover:file:bg-red-100 cursor-pointer"
                      />

                      {imagePreviewUrl && (
                        <div className="mt-2 flex items-center justify-between gap-3 rounded-xl border border-[#EAD7D5] bg-[#FDF8F7] p-2.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <img
                              src={imagePreviewUrl}
                              alt={`Preview ${editingRow.nama}`}
                              className="w-14 h-14 rounded-xl object-cover border border-[#EAD7D5] shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="text-[11.5px] font-bold text-zinc-900 truncate">
                                {selectedImageFile
                                  ? selectedImageFile.name
                                  : "Gambar saat ini"}
                              </p>
                              <p className="text-[10.5px] text-zinc-500">
                                {selectedImageFile
                                  ? `${(selectedImageFile.size / 1024).toFixed(0)} KB · Siap diunggah`
                                  : "Tersimpan di Supabase"}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={handleClearImage}
                            className="px-2.5 py-1 rounded-lg bg-white border border-[#EAD7D5] text-[11px] font-bold text-[#C62828] hover:bg-red-50 shrink-0"
                          >
                            Hapus
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-xs font-semibold text-zinc-700 mb-1">
                          Tambah Porsi
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={editTambahPorsi}
                          onChange={(e) => setEditTambahPorsi(e.target.value)}
                          placeholder="0"
                          className="w-full h-10 px-3 rounded-xl border border-[#EAD7D5] text-xs text-zinc-900"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-zinc-700 mb-1">
                          Kurangi Porsi
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={editKurangiPorsi}
                          onChange={(e) => setEditKurangiPorsi(e.target.value)}
                          placeholder="0"
                          className="w-full h-10 px-3 rounded-xl border border-[#EAD7D5] text-xs text-zinc-900"
                        />
                      </div>
                    </div>

                    <label className="flex items-center gap-2 text-xs font-semibold text-zinc-700 pt-1">
                      <input
                        type="checkbox"
                        checked={aktifInput}
                        onChange={(e) => setAktifInput(e.target.checked)}
                        className="rounded border-zinc-300 text-[#C62828] focus:ring-[#C62828]"
                      />
                      <span>Status Aktif</span>
                    </label>
                  </div>
                ) : activeTab === "menu" && !editingRow ? (
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                        Preset Menu (Opsional)
                      </label>
                      <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-1">
                        {MENU_PRESETS.map((preset) => {
                          const isChosen = selectedPreset === preset.nama_menu;
                          return (
                            <button
                              key={preset.nama_menu}
                              type="button"
                              onClick={() => {
                                setSelectedPreset(preset.nama_menu);
                                setCustomNamaMenu(preset.nama_menu);
                                setHargaInput(String(preset.harga));
                                setTambahPorsiInput(
                                  String(preset.kuota_default),
                                );
                              }}
                              className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${
                                isChosen
                                  ? "bg-[#C62828] text-white border-[#C62828]"
                                  : "bg-zinc-50 text-zinc-700 border-zinc-200 hover:border-red-300"
                              }`}
                            >
                              {preset.nama_menu}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-zinc-700 mb-1">
                        Nama Menu
                      </label>
                      <input
                        type="text"
                        value={customNamaMenu || namaInput}
                        onChange={(e) => {
                          setCustomNamaMenu(e.target.value);
                          setNamaInput(e.target.value);
                        }}
                        placeholder="Contoh: Bakmie Spesial"
                        className="w-full h-10 px-3 rounded-xl border border-[#EAD7D5] text-xs text-zinc-900"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-zinc-700 mb-1">
                        Kategori
                      </label>
                      <select
                        value={kategoriInput}
                        onChange={(e) => setKategoriInput(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl border border-[#EAD7D5] text-xs text-zinc-900 bg-white"
                      >
                        <option value="">Pilih kategori</option>
                        {kategoriOptions.map((k) => (
                          <option key={k.id_kategori} value={k.id_kategori}>
                            {k.nama_kategori}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-xs font-semibold text-zinc-700 mb-1">
                          Harga (Rp)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={hargaInput}
                          onChange={(e) => setHargaInput(e.target.value)}
                          className="w-full h-10 px-3 rounded-xl border border-[#EAD7D5] text-xs text-zinc-900"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-zinc-700 mb-1">
                          Kuota Awal
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={tambahPorsiInput}
                          onChange={(e) => setTambahPorsiInput(e.target.value)}
                          className="w-full h-10 px-3 rounded-xl border border-[#EAD7D5] text-xs text-zinc-900"
                        />
                      </div>
                    </div>

                    {/* Unggah File Gambar Menu */}
                    <div className="space-y-1.5">
                      <label
                        htmlFor="create-upload-gambar-menu"
                        className="block text-xs font-semibold text-zinc-700"
                      >
                        Unggah Gambar Menu (Opsional · JPG, PNG, WEBP · Maks 2 MB)
                      </label>

                      <input
                        ref={fileInputRef}
                        id="create-upload-gambar-menu"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleSelectImageFile}
                        className="block w-full text-xs text-zinc-700 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-[#FBE9E7] file:text-[#C62828] hover:file:bg-red-100 cursor-pointer"
                      />

                      {imagePreviewUrl && (
                        <div className="mt-2 flex items-center justify-between gap-3 rounded-xl border border-[#EAD7D5] bg-[#FDF8F7] p-2.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <img
                              src={imagePreviewUrl}
                              alt="Preview gambar menu baru"
                              className="w-14 h-14 rounded-xl object-cover border border-[#EAD7D5] shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="text-[11.5px] font-bold text-zinc-900 truncate">
                                {selectedImageFile?.name ?? "Gambar terpilih"}
                              </p>
                              {selectedImageFile && (
                                <p className="text-[10.5px] text-zinc-500">
                                  {(selectedImageFile.size / 1024).toFixed(0)} KB · Siap diunggah
                                </p>
                              )}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={handleClearImage}
                            className="px-2.5 py-1 rounded-lg bg-white border border-[#EAD7D5] text-[11px] font-bold text-[#C62828] hover:bg-red-50 shrink-0"
                          >
                            Hapus
                          </button>
                        </div>
                      )}
                    </div>

                    <label className="flex items-center gap-2 text-xs font-semibold text-zinc-700 pt-1">
                      <input
                        type="checkbox"
                        checked={aktifInput}
                        onChange={(e) => setAktifInput(e.target.checked)}
                        className="rounded border-zinc-300 text-[#C62828] focus:ring-[#C62828]"
                      />
                      <span>Status Aktif</span>
                    </label>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-zinc-700 mb-1">
                        Nama {tabMeta.label}
                      </label>
                      <input
                        type="text"
                        value={namaInput}
                        onChange={(e) => setNamaInput(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl border border-[#EAD7D5] text-xs text-zinc-900"
                      />
                    </div>

                    {activeTab === "topping" && (
                      <div>
                        <label className="block text-xs font-semibold text-zinc-700 mb-1">
                          Harga Topping (Rp)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={hargaInput}
                          onChange={(e) => setHargaInput(e.target.value)}
                          className="w-full h-10 px-3 rounded-xl border border-[#EAD7D5] text-xs text-zinc-900"
                        />
                      </div>
                    )}

                    <label className="flex items-center gap-2 text-xs font-semibold text-zinc-700 pt-1">
                      <input
                        type="checkbox"
                        checked={aktifInput}
                        onChange={(e) => setAktifInput(e.target.checked)}
                        className="rounded border-zinc-300 text-[#C62828] focus:ring-[#C62828]"
                      />
                      <span>Status Aktif</span>
                    </label>
                  </div>
                )}
              </div>

              <div className="p-4 border-t border-zinc-100 flex items-center justify-end gap-2 bg-white rounded-b-3xl">
                <button
                  type="button"
                  onClick={handleCloseForm}
                  disabled={saving}
                  className="h-10 px-4 rounded-xl border border-[#EAD7D5] text-xs font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-10 px-5 rounded-xl bg-gradient-to-r from-[#D32F2F] to-[#8E1418] text-xs font-bold text-white hover:opacity-95 disabled:opacity-60"
                >
                  {saving ? "Menyimpan..." : "Simpan"}
                </button>
              </div>
            </form>
          </div>
        )}

        <ProfileInfoModal
          open={profileOpen}
          fallbackRole="admin"
          signingOut={signingOut}
          onClose={() => setProfileOpen(false)}
          onLogout={handleLogout}
        />
      </div>
    </div>
  )
}