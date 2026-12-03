'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { signOut } from '@/features/auth/auth-actions'
import {
  daftarKuotaHarian,
  daftarMenu,
  tambahPorsiMenu,
  kurangiPorsiMenu,
  ubahKuotaHarian,
  buatKuotaHarian,
} from '@/lib/api/admin'
import MobileAdminDrawer from '@/components/layout/mobile-admin-drawer'
import ProfileInfoModal from '@/components/auth/profile-info-modal'

export interface DailyQuotaItem {
  id: string
  id_menu: string
  nama: string
  kategori: string
  menuAktif: boolean
  sisa: number
  kuota: number
  ambang: number
  hasDailyRow: boolean
}

interface QuotaColorIndicator {
  label: string
  badgeClass: string
  barClass: string
  percent: number
}

function getJakartaDateString(): string {
  return new Date().toLocaleDateString('en-CA', {
    timeZone: 'Asia/Jakarta',
  })
}

function formatJakartaLongDate(): string {
  return new Date().toLocaleDateString('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

function getQuotaIndicator(
  sisa: number,
  kuotaAwal: number,
  menuAktif: boolean,
): QuotaColorIndicator {
  const safeSisa = Math.max(0, Number.isFinite(sisa) ? sisa : 0)
  const safeKuota = Math.max(0, Number.isFinite(kuotaAwal) ? kuotaAwal : 0)

  if (!menuAktif) {
    return {
      label: 'Nonaktif',
      badgeClass: 'bg-zinc-200 text-zinc-700 border border-zinc-300',
      barClass: 'bg-zinc-400',
      percent: 0,
    }
  }

  if (safeSisa <= 0) {
    return {
      label: 'Sold Out',
      badgeClass: 'bg-[#ECE9E8] text-[#6E6564] border border-[#DDD6D4]',
      barClass: 'bg-[#9E9594]',
      percent: 0,
    }
  }

  if (safeKuota <= 0) {
    return {
      label: 'Normal',
      badgeClass: 'bg-[#E3F5E8] text-[#1D7A36] border border-[#BDE5C8]',
      barClass: 'bg-[#1B7A2B]',
      percent: 100,
    }
  }

  const ratio = safeSisa / safeKuota
  const percent = Math.max(0, Math.min(100, Math.round(ratio * 100)))

  if (ratio <= 0.25) {
    return {
      label: 'Kritis',
      badgeClass: 'bg-[#FDECEC] text-[#B91C1C] border border-[#F8CACA]',
      barClass: 'bg-[#DC2626]',
      percent,
    }
  }

  if (ratio <= 0.5) {
    return {
      label: 'Menipis',
      badgeClass: 'bg-[#FDF1CE] text-[#A87212] border border-[#F5DC93]',
      barClass: 'bg-[#EAB308]',
      percent,
    }
  }

  return {
    label: 'Normal',
    badgeClass: 'bg-[#E3F5E8] text-[#1D7A36] border border-[#BDE5C8]',
    barClass: 'bg-[#1B7A2B]',
    percent,
  }
}

export default function KuotaHarianView() {
  const router = useRouter()
  const [items, setItems] = useState<DailyQuotaItem[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [bulkSaving, setBulkSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [scope, setScope] = useState<'all' | 'category'>('all')
  const [selectedCategory, setSelectedCategory] = useState<string>('')
  const [deltaKuotaInput, setDeltaKuotaInput] = useState<string>('5')
  const [deltaAmbangInput, setDeltaAmbangInput] = useState<string>('0')
  const [savedNotice, setSavedNotice] = useState<string | null>(null)

  const [drawerOpen, setDrawerOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)

  const [modalOpen, setModalOpen] = useState(false)
  const [modalItem, setModalItem] = useState<DailyQuotaItem | null>(null)
  const [modalMode, setModalMode] = useState<'tambah' | 'kurangi'>('tambah')
  const [modalJumlah, setModalJumlah] = useState('')
  const [modalError, setModalError] = useState<string | null>(null)
  const [modalSaving, setModalSaving] = useState(false)

  const loadKuota = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [menuRows, quotaRows] = await Promise.all([
        daftarMenu(),
        daftarKuotaHarian(),
      ])
      const today = getJakartaDateString()
      const todayQuotaByMenu = new Map(
        quotaRows
          .filter((q) => q.tanggal === today)
          .map((q) => [String(q.id_menu), q]),
      )

      const safeMenuRows = Array.isArray(menuRows) ? menuRows : []
      const mapped: DailyQuotaItem[] = safeMenuRows.map((m) => {
        const q = todayQuotaByMenu.get(String(m.id_menu))
        const kuotaAwal = q ? Number(q.kuota_awal) : Number(m.kuota_default)
        const sisaPorsi = q ? Number(q.sisa_porsi) : Number(m.kuota_default)
        const ambang = q ? Number(q.ambang_peringatan) : Number(m.ambang_default)

        return {
          id: q ? String(q.id_kuota) : `menu-${m.id_menu}`,
          id_menu: String(m.id_menu),
          nama: m.nama_menu,
          kategori: m.kategori?.nama_kategori ?? 'Lainnya',
          menuAktif: Boolean(m.status_aktif),
          sisa: Math.max(0, sisaPorsi),
          kuota: Math.max(0, kuotaAwal),
          ambang: Math.max(0, ambang),
          hasDailyRow: Boolean(q),
        }
      })

      setItems(mapped)
      if (mapped.length > 0) {
        setSelectedId((prev) =>
          prev && mapped.some((row) => row.id === prev) ? prev : mapped[0].id,
        )
      } else {
        setSelectedId(null)
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data kuota.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadKuota()
  }, [loadKuota])

  const categories = useMemo(() => {
    const unique = new Set(items.map((item) => item.kategori).filter(Boolean))
    return Array.from(unique)
  }, [items])

  useEffect(() => {
    if (categories.length === 0) {
      setSelectedCategory('')
      return
    }
    if (!categories.includes(selectedCategory)) {
      setSelectedCategory(categories[0])
    }
  }, [categories, selectedCategory])

  function openQuotaModal(item: DailyQuotaItem) {
    if (!item.menuAktif) {
      setSavedNotice(
        `Menu "${item.nama}" sedang Nonaktif. Aktifkan di Kelola Data untuk mengubah porsi.`,
      )
      return
    }
    setSelectedId(item.id)
    setModalItem(item)
    setModalMode('tambah')
    setModalJumlah('')
    setModalError(null)
    setModalOpen(true)
  }

  function closeQuotaModal() {
    if (modalSaving) return
    setModalOpen(false)
    setModalItem(null)
    setModalJumlah('')
    setModalError(null)
  }

  const parsedModalDelta = useMemo(() => {
    const trimmed = modalJumlah.trim()
    if (!trimmed) return null
    if (!/^\d+$/.test(trimmed)) return { invalid: true as const }
    const val = Number(trimmed)
    if (!Number.isSafeInteger(val) || val <= 0) {
      return { invalid: true as const }
    }
    return { invalid: false as const, value: val }
  }, [modalJumlah])

  const modalPreview = useMemo(() => {
    if (!modalItem) return null
    if (!parsedModalDelta || parsedModalDelta.invalid) {
      return {
        kuota: modalItem.kuota,
        sisa: modalItem.sisa,
      }
    }

    const delta = parsedModalDelta.value
    if (modalMode === 'tambah') {
      const nextSisa = modalItem.sisa + delta
      return {
        kuota: Math.max(modalItem.kuota + delta, nextSisa),
        sisa: nextSisa,
      }
    }

    const nextSisa = Math.max(0, modalItem.sisa - delta)
    const nextKuota = Math.max(nextSisa, modalItem.kuota - delta)
    return {
      kuota: nextKuota,
      sisa: nextSisa,
    }
  }, [modalItem, modalMode, parsedModalDelta])

  async function handleModalSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!modalItem || modalSaving) return

    const trimmed = modalJumlah.trim()
    if (!trimmed || !/^\d+$/.test(trimmed)) {
      setModalError('Masukkan jumlah porsi berupa bilangan bulat positif.')
      return
    }

    const jumlah = Number(trimmed)
    if (!Number.isSafeInteger(jumlah) || jumlah <= 0) {
      setModalError('Jumlah perubahan kuota harus lebih dari 0.')
      return
    }

    if (modalMode === 'kurangi' && jumlah > modalItem.sisa) {
      setModalError(
        `Jumlah pengurangan melebihi sisa kuota saat ini (${modalItem.sisa} porsi).`,
      )
      return
    }

    setModalSaving(true)
    setModalError(null)
    setError(null)

    try {
      if (modalMode === 'tambah') {
        await tambahPorsiMenu({
          id_kuota: modalItem.hasDailyRow ? modalItem.id : undefined,
          id_menu: modalItem.id_menu,
          tambahan_porsi: jumlah,
        })
        await loadKuota()
        setSavedNotice(
          `Berhasil menambah ${jumlah} porsi untuk ${modalItem.nama} (langsung tersimpan).`,
        )
      } else {
        await kurangiPorsiMenu({
          id_kuota: modalItem.hasDailyRow ? modalItem.id : undefined,
          id_menu: modalItem.id_menu,
          pengurangan_porsi: jumlah,
        })
        await loadKuota()
        const nextSisa = Math.max(0, modalItem.sisa - jumlah)
        setSavedNotice(
          nextSisa === 0
            ? `Kuota ${modalItem.nama} kini 0 (Sold Out) dan langsung tersimpan.`
            : `Berhasil mengurangi ${jumlah} porsi dari ${modalItem.nama} (langsung tersimpan).`,
        )
      }

      setModalOpen(false)
      setModalItem(null)
      setModalJumlah('')
    } catch (err: unknown) {
      setModalError(
        err instanceof Error ? err.message : 'Gagal memperbarui kuota menu.',
      )
    } finally {
      setModalSaving(false)
    }
  }

  async function handleBulkAdjust(direction: 'tambah' | 'kurangi') {
    if (bulkSaving) return

    const rawKuota = deltaKuotaInput.trim()
    const rawAmbang = deltaAmbangInput.trim()

    if (rawKuota !== '' && (!/^\d+$/.test(rawKuota) || !Number.isSafeInteger(Number(rawKuota)))) {
      setError('Perubahan kuota awal harus berupa bilangan bulat non-negatif.')
      return
    }
    if (rawAmbang !== '' && (!/^\d+$/.test(rawAmbang) || !Number.isSafeInteger(Number(rawAmbang)))) {
      setError('Perubahan ambang harus berupa bilangan bulat non-negatif.')
      return
    }

    const stepKuota = rawKuota === '' ? 0 : Number(rawKuota)
    const stepAmbang = rawAmbang === '' ? 0 : Number(rawAmbang)

    if (stepKuota <= 0 && stepAmbang <= 0) {
      setError('Isi angka perubahan kuota awal atau ambang lebih dari 0.')
      return
    }

    const targetItems = items.filter((item) => {
      if (!item.menuAktif) return false
      if (scope === 'category') {
        return item.kategori === selectedCategory
      }
      return true
    })

    if (targetItems.length === 0) {
      setError(
        scope === 'category'
          ? `Tidak ada menu aktif pada kategori "${selectedCategory}".`
          : 'Tidak ada menu aktif untuk diperbarui.',
      )
      return
    }

    setBulkSaving(true)
    setError(null)
    setSavedNotice(null)

    try {
      const today = getJakartaDateString()
      const signedKuota = direction === 'tambah' ? stepKuota : -stepKuota
      const signedAmbang = direction === 'tambah' ? stepAmbang : -stepAmbang

      for (const item of targetItems) {
        const nextKuota = Math.max(0, item.kuota + signedKuota)
        const nextSisa = Math.max(0, Math.min(nextKuota, item.sisa + signedKuota))
        const nextAmbang = Math.max(0, Math.min(nextKuota, item.ambang + signedAmbang))

        if (item.hasDailyRow) {
          await ubahKuotaHarian({
            id_kuota: item.id,
            kuota_awal: nextKuota,
            sisa_porsi: nextSisa,
            ambang_peringatan: nextAmbang,
          })
        } else {
          await buatKuotaHarian({
            id_menu: item.id_menu,
            tanggal: today,
            kuota_awal: nextKuota,
            sisa_porsi: nextSisa,
            ambang_peringatan: nextAmbang,
          })
        }
      }

      await loadKuota()
      const targetLabel =
        scope === 'category' ? `kategori ${selectedCategory}` : 'semua menu'
      const actionLabel = direction === 'tambah' ? 'Menambah' : 'Mengurangi'
      setSavedNotice(
        `${actionLabel} kuota awal ${targetLabel} langsung tersimpan (${targetItems.length} menu).`,
      )
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Gagal memperbarui kuota secara massal.',
      )
    } finally {
      setBulkSaving(false)
    }
  }

  async function handleLogout() {
    setSigningOut(true)
    await signOut()
    router.replace('/auth/login')
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F9F7F6] p-4 flex items-center justify-center">
        <p className="text-zinc-600">Memuat data kuota…</p>
      </div>
    )
  }

  if (error && items.length === 0) {
    return (
      <div className="min-h-screen bg-zinc-50 p-4 flex items-center justify-center">
        <div className="max-w-md w-full bg-white p-6 rounded-xl shadow-sm border border-zinc-200 text-center">
          <h1 className="text-xl font-bold text-zinc-900">Gagal Memuat</h1>
          <p className="text-zinc-600 mt-2">{error}</p>
          <button
            type="button"
            onClick={() => void loadKuota()}
            className="mt-4 px-4 py-2 border border-red-200 rounded-lg text-red-700 hover:bg-red-50 transition-colors"
          >
            Coba Lagi
          </button>
        </div>
      </div>
    )
  }

  const previewIndicator =
    modalPreview && modalItem
      ? getQuotaIndicator(modalPreview.sisa, modalPreview.kuota, modalItem.menuAktif)
      : null

  return (
    <div className="min-h-screen bg-[#EFECEB] flex justify-center">
      {/* Container Mobile-First yang proporsional di HP maupun Desktop */}
      <div className="w-full max-w-[430px] min-h-screen bg-white shadow-sm flex flex-col relative pb-24 mx-auto">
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

          <Link
            href="/admin/kelola-data"
            className="px-3 py-1.5 rounded-full bg-[#FBE9E7] text-[#B82025] text-[11.5px] font-bold hover:bg-red-100 transition-colors"
          >
            Kelola Menu
          </Link>

          <button
            type="button"
            onClick={() => setProfileOpen(true)}
            aria-label="Profil Admin"
            className="w-9 h-9 rounded-full bg-[#2C3E4C] flex items-center justify-center overflow-hidden ring-2 ring-red-100"
          >
            <svg width="26" height="26" viewBox="0 0 32 32" fill="none">
              <circle cx="16" cy="11" r="5" fill="#F3C6A5" />
              <path
                d="M11 10.5C11 7.8 13.2 6 16 6C18.8 6 21 7.8 21 10.5C20.2 9.2 18.5 8.6 16 8.6C13.5 8.6 11.8 9.2 11 10.5Z"
                fill="#1F2933"
              />
              <path
                d="M7 27C7 22.4 10.8 19.5 16 19.5C21.2 19.5 25 22.4 25 27"
                fill="#1E293B"
              />
              <path d="M14.5 19.5L16 24L17.5 19.5H14.5Z" fill="#FFFFFF" />
            </svg>
          </button>
        </header>

        <section className="bg-gradient-to-r from-[#D32F2F] via-[#B71C1C] to-[#8E1418] px-5 pt-5 pb-7 rounded-b-[28px] text-white shadow-sm">
          <h1 className="text-[24px] font-bold leading-tight tracking-tight">
            Kuota Harian
          </h1>
          <p className="text-[13px] text-red-100/90 mt-0.5 font-normal">
            Admin/Owner · Pilih menu untuk tambah/kurangi porsi
          </p>
        </section>

        <div className="px-4 pt-4 space-y-3 flex-1">
          {/* Kartu Hari Ini */}
          <div className="rounded-2xl border border-[#F3E2DF] bg-white px-4 py-3 flex items-center justify-between gap-3 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
            <div>
              <p className="text-[14px] font-bold text-zinc-900">Hari ini</p>
              <p className="text-[11.5px] text-[#7A6A68] mt-0.5">
                {formatJakartaLongDate()}
              </p>
            </div>

            <span className="px-3 py-1 rounded-full bg-[#EFECEB] text-[#6E6564] text-[11px] font-bold shrink-0">
              {items.length} Menu
            </span>
          </div>

          {/* Bagian Ubah Kuota Awal & Ambang (Menggantikan Bagian Status di Bawah Hari Ini) */}
          <section className="rounded-2xl border border-[#F3E2DF] bg-white p-3.5 space-y-3 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-[13.5px] font-bold text-zinc-900">
                  Ubah kuota awal & ambang
                </h2>
                <p className="text-[10.5px] text-[#7A6A68]">
                  Perubahan langsung diterapkan tanpa tombol simpan terpisah
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setScope('all')
                  setError(null)
                }}
                className={`h-8 rounded-full text-[11.5px] font-bold transition-colors ${
                  scope === 'all'
                    ? 'bg-[#C62828] text-white'
                    : 'bg-[#FAF6F5] text-zinc-700 border border-[#EAD7D5]'
                }`}
              >
                Semua Menu
              </button>
              <button
                type="button"
                onClick={() => {
                  setScope('category')
                  setError(null)
                }}
                className={`h-8 rounded-full text-[11.5px] font-bold transition-colors ${
                  scope === 'category'
                    ? 'bg-[#C62828] text-white'
                    : 'bg-[#FAF6F5] text-zinc-700 border border-[#EAD7D5]'
                }`}
              >
                Per Kategori
              </button>
            </div>

            {scope === 'category' && (
              <div>
                <label
                  htmlFor="select-kategori-kuota"
                  className="block text-[10.5px] font-semibold text-[#7A6A68] mb-1"
                >
                  Kategori Menu
                </label>
                <select
                  id="select-kategori-kuota"
                  value={selectedCategory}
                  onChange={(e) => {
                    setSelectedCategory(e.target.value)
                    setError(null)
                  }}
                  className="w-full h-9 px-3 rounded-xl border border-[#EAD7D5] bg-white text-[12px] font-semibold text-zinc-900 focus:outline-none focus:border-[#C62828]"
                >
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="input-delta-kuota"
                  className="block text-[10.5px] font-medium text-[#7A6A68] mb-1"
                >
                  Ubah kuota awal
                </label>
                <input
                  id="input-delta-kuota"
                  type="number"
                  min={0}
                  step={1}
                  inputMode="numeric"
                  value={deltaKuotaInput}
                  onChange={(e) => {
                    setDeltaKuotaInput(e.target.value)
                    setError(null)
                  }}
                  className="w-full h-9 px-3 rounded-xl border border-[#EAD7D5] bg-white text-[12.5px] font-semibold text-zinc-900 focus:outline-none focus:border-[#C62828] focus:ring-2 focus:ring-red-100"
                />
              </div>

              <div>
                <label
                  htmlFor="input-delta-ambang"
                  className="block text-[10.5px] font-medium text-[#7A6A68] mb-1"
                >
                  Ubah ambang
                </label>
                <input
                  id="input-delta-ambang"
                  type="number"
                  min={0}
                  step={1}
                  inputMode="numeric"
                  value={deltaAmbangInput}
                  onChange={(e) => {
                    setDeltaAmbangInput(e.target.value)
                    setError(null)
                  }}
                  className="w-full h-9 px-3 rounded-xl border border-[#EAD7D5] bg-white text-[12.5px] font-semibold text-zinc-900 focus:outline-none focus:border-[#C62828] focus:ring-2 focus:ring-red-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-0.5">
              <button
                type="button"
                disabled={bulkSaving}
                onClick={() => void handleBulkAdjust('tambah')}
                className="h-9 rounded-full bg-[#E3F5E8] hover:bg-[#D2F0DA] text-[#1D7A36] text-[12px] font-bold transition-colors disabled:opacity-50"
              >
                {bulkSaving ? 'Menyimpan…' : '+ Tambah'}
              </button>
              <button
                type="button"
                disabled={bulkSaving}
                onClick={() => void handleBulkAdjust('kurangi')}
                className="h-9 rounded-full bg-[#FFF0F0] hover:bg-[#FFE3E3] text-[#C62828] text-[12px] font-bold transition-colors disabled:opacity-50"
              >
                {bulkSaving ? 'Menyimpan…' : '- Kurangi'}
              </button>
            </div>
          </section>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-[#F8CACA] bg-[#FDECEC] px-3.5 py-2.5 text-[12px] font-semibold text-[#B91C1C]"
            >
              {error}
            </div>
          )}

          {savedNotice && (
            <div
              role="status"
              className="rounded-xl border border-[#BDE5C8] bg-[#E3F5E8] px-3.5 py-2.5 text-[12px] font-semibold text-[#1D7A36]"
            >
              {savedNotice}
            </div>
          )}

          {/* Daftar Kartu Kuota Menu */}
          <div className="grid grid-cols-1 gap-2.5">
            {items.map((item) => {
              const indicator = getQuotaIndicator(
                item.sisa,
                item.kuota,
                item.menuAktif,
              )
              const isSelected = item.id === selectedId && item.menuAktif

              if (!item.menuAktif) {
                return (
                  <div
                    key={item.id}
                    aria-disabled="true"
                    className="w-full text-left rounded-xl bg-zinc-100/95 px-3.5 py-3 border border-zinc-200 opacity-75 select-none"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[13.5px] font-bold text-zinc-600 truncate">
                          {item.nama}
                        </p>
                        <p className="text-[10.5px] text-zinc-500">
                          {item.kategori} · Nonaktif
                        </p>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 bg-zinc-200 text-zinc-700 border border-zinc-300">
                        Nonaktif
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 mt-1.5 text-[11px] text-zinc-500">
                      <span className="font-semibold">
                        Sisa: {item.sisa} / {item.kuota}
                      </span>
                      <span>Ambang: {item.ambang}</span>
                    </div>

                    <div className="w-full h-1.5 rounded-full bg-zinc-300 overflow-hidden mt-1.5" />
                  </div>
                )
              }

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => openQuotaModal(item)}
                  className={`w-full text-left rounded-xl bg-white px-3.5 py-3 transition-all cursor-pointer shadow-[0_1px_2px_rgba(0,0,0,0.02)] border ${
                    isSelected
                      ? 'border-[#C62828] ring-1 ring-[#F9E6E4]'
                      : 'border-[#F3E2DF] hover:border-[#E7C6C2]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-bold text-zinc-900 truncate">
                        {item.nama}
                      </p>
                      <p className="text-[10.5px] text-[#7A6A68]">
                        {item.kategori} · Menu Aktif
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${indicator.badgeClass}`}
                    >
                      {indicator.label}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 mt-1.5 text-[11px]">
                    <span className="font-semibold text-zinc-800">
                      Sisa: {item.sisa} / {item.kuota}
                    </span>
                    <span className="text-[#7A6A68]">Ambang: {item.ambang}</span>
                  </div>

                  <div className="w-full h-1.5 rounded-full bg-[#F1ECEB] overflow-hidden mt-1.5">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${indicator.barClass}`}
                      style={{ width: `${indicator.percent}%` }}
                    />
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        {/* Modal Tambah / Kurangi Porsi (Langsung Tersimpan) */}
        {modalOpen && modalItem && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-kuota-title"
          >
            <div
              className="fixed inset-0 bg-black/45 backdrop-blur-[1px]"
              onClick={closeQuotaModal}
            />

            <div className="relative z-10 w-full max-w-[400px] rounded-2xl bg-white p-5 shadow-xl border border-[#F3E2DF] space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2
                    id="modal-kuota-title"
                    className="text-[16px] font-bold text-zinc-900"
                  >
                    Atur Kuota · {modalItem.nama}
                  </h2>
                  <p className="text-[11.5px] text-[#7A6A68] mt-0.5">
                    Perubahan langsung tersimpan · Kurangi hingga 0 (Sold Out)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closeQuotaModal}
                  disabled={modalSaving}
                  aria-label="Tutup modal"
                  className="p-1 rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800 disabled:opacity-50"
                >
                  ✕
                </button>
              </div>

              <div className="rounded-xl bg-[#FDF8F7] border border-[#F3E2DF] p-3 grid grid-cols-3 gap-2 text-center">
                <div>
                  <p className="text-[10.5px] text-[#7A6A68]">Kuota Awal</p>
                  <p className="text-[14px] font-bold text-zinc-900 mt-0.5">
                    {modalItem.kuota}
                  </p>
                </div>
                <div>
                  <p className="text-[10.5px] text-[#7A6A68]">Sisa Saat Ini</p>
                  <p className="text-[14px] font-bold text-[#C62828] mt-0.5">
                    {modalItem.sisa}
                  </p>
                </div>
                <div>
                  <p className="text-[10.5px] text-[#7A6A68]">Ambang</p>
                  <p className="text-[14px] font-bold text-zinc-900 mt-0.5">
                    {modalItem.ambang}
                  </p>
                </div>
              </div>

              <form
                onSubmit={(e) => void handleModalSubmit(e)}
                className="space-y-3.5"
              >
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setModalMode('tambah')
                      setModalError(null)
                    }}
                    className={`h-9 rounded-xl text-[12px] font-bold border transition-colors ${
                      modalMode === 'tambah'
                        ? 'bg-[#C62828] text-white border-[#C62828]'
                        : 'bg-white text-zinc-700 border-[#EAD7D5] hover:bg-zinc-50'
                    }`}
                  >
                    + Tambah Porsi
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setModalMode('kurangi')
                      setModalError(null)
                    }}
                    className={`h-9 rounded-xl text-[12px] font-bold border transition-colors ${
                      modalMode === 'kurangi'
                        ? 'bg-[#C62828] text-white border-[#C62828]'
                        : 'bg-white text-zinc-700 border-[#EAD7D5] hover:bg-zinc-50'
                    }`}
                  >
                    − Kurangi Kuota
                  </button>
                </div>

                <div>
                  <label
                    htmlFor="modal-jumlah-porsi"
                    className="block text-[11.5px] font-medium text-zinc-700 mb-1"
                  >
                    {modalMode === 'tambah'
                      ? 'Jumlah porsi tambahan'
                      : 'Jumlah porsi yang dikurangi'}
                  </label>
                  <input
                    id="modal-jumlah-porsi"
                    type="number"
                    min={1}
                    step={1}
                    inputMode="numeric"
                    value={modalJumlah}
                    onChange={(e) => {
                      setModalJumlah(e.target.value)
                      setModalError(null)
                    }}
                    placeholder="Contoh: 5"
                    className="w-full h-10 px-3 rounded-xl border border-[#EAD7D5] bg-white text-[13px] font-medium text-zinc-900 focus:outline-none focus:border-[#C62828] focus:ring-2 focus:ring-red-100"
                  />
                </div>

                {modalPreview && previewIndicator && (
                  <div className="rounded-xl border border-[#EFE7E6] bg-zinc-50 px-3 py-2 flex items-center justify-between gap-2 text-[11.5px]">
                    <div>
                      <span className="text-[#7A6A68]">Setelah tersimpan: </span>
                      <span className="font-bold text-zinc-900">
                        Sisa {modalPreview.sisa} / {modalPreview.kuota}
                      </span>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${previewIndicator.badgeClass}`}
                    >
                      {previewIndicator.label}
                    </span>
                  </div>
                )}

                {modalError && (
                  <p
                    role="alert"
                    className="text-[11.5px] font-medium text-[#B91C1C] bg-[#FDECEC] border border-[#F8CACA] rounded-xl px-3 py-2"
                  >
                    {modalError}
                  </p>
                )}

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={closeQuotaModal}
                    disabled={modalSaving}
                    className="h-10 px-4 rounded-xl border border-[#EAD7D5] bg-white text-[12.5px] font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={modalSaving}
                    className="h-10 px-5 rounded-xl bg-gradient-to-r from-[#D32F2F] to-[#8E1418] text-[12.5px] font-bold text-white hover:opacity-95 disabled:opacity-60"
                  >
                    {modalSaving ? 'Menyimpan...' : 'Terapkan'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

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
            className="flex flex-col items-center gap-1 text-zinc-600 hover:text-[#C62828] transition-colors"
          >
            <span className="px-4 py-1 rounded-full flex items-center justify-center">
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
            <span className="text-[11px] font-medium">Kelola Data</span>
          </Link>

          <Link
            href="/admin/menu"
            className="flex flex-col items-center gap-1 text-[#C62828]"
          >
            <span className="px-4 py-1 rounded-full bg-[#FBE9E7] flex items-center justify-center">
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
            <span className="text-[11px] font-bold">Kuota</span>
          </Link>
        </nav>

        <MobileAdminDrawer
          open={drawerOpen}
          activeKey="kuota-harian"
          signingOut={signingOut}
          onClose={() => setDrawerOpen(false)}
          onLogout={handleLogout}
        />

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