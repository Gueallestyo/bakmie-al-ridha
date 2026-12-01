'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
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
      badgeClass: 'bg-zinc-100 text-zinc-600 border border-zinc-200',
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
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [kuotaInput, setKuotaInput] = useState<string>('')
  const [ambangInput, setAmbangInput] = useState<string>('')
  const [savedNotice, setSavedNotice] = useState<string | null>(null)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)

  const [modalOpen, setModalOpen] = useState(false)
  const [modalItem, setModalItem] = useState<DailyQuotaItem | null>(null)
  const [modalMode, setModalMode] = useState<'tambah' | 'kurangi'>('tambah')
  const [modalJumlah, setModalJumlah] = useState('')
  const [modalError, setModalError] = useState<string | null>(null)
  const [modalSaving, setModalSaving] = useState(false)

  const lastSelectedIdRef = useRef<string | null>(null)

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
          .map((q) => [q.id_menu, q]),
      )

      const mapped: DailyQuotaItem[] = menuRows.map((m) => {
        const q = todayQuotaByMenu.get(m.id_menu)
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

  const activeItem = items.find((item) => item.id === selectedId) ?? null

  useEffect(() => {
    if (!activeItem) {
      lastSelectedIdRef.current = null
      setKuotaInput('')
      setAmbangInput('')
      return
    }

    if (lastSelectedIdRef.current !== activeItem.id) {
      lastSelectedIdRef.current = activeItem.id
      setKuotaInput(String(activeItem.kuota))
      setAmbangInput(String(activeItem.ambang))
      setSavedNotice(null)
    }
  }, [activeItem])

  function openQuotaModal(item: DailyQuotaItem) {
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
          modalItem.menuAktif
            ? `Berhasil menambah ${jumlah} porsi untuk ${modalItem.nama}.`
            : `Berhasil menambah ${jumlah} porsi untuk ${modalItem.nama} (status menu masih Nonaktif; centang "Menu Aktif" di Kelola Data untuk mengaktifkannya).`,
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
            ? `Kuota ${modalItem.nama} kini 0 (Sold Out) dan tidak tersedia bagi Kasir.`
            : `Berhasil mengurangi ${jumlah} porsi dari ${modalItem.nama}.`,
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

  async function handleSaveQuota(e: React.FormEvent) {
    e.preventDefault()
    if (!activeItem || saving) return

    const nextKuota = Math.max(0, Number(kuotaInput) || 0)
    const nextAmbang = Math.max(0, Number(ambangInput) || 0)

    if (nextAmbang > nextKuota) {
      setError('Ambang peringatan tidak boleh melebihi kuota awal.')
      return
    }

    setSaving(true)
    setError(null)
    try {
      const delta = nextKuota - activeItem.kuota
      const nextSisa = Math.max(0, Math.min(nextKuota, activeItem.sisa + delta))

      if (activeItem.hasDailyRow) {
        await ubahKuotaHarian({
          id_kuota: activeItem.id,
          kuota_awal: nextKuota,
          sisa_porsi: nextSisa,
          ambang_peringatan: nextAmbang,
        })
      } else {
        await buatKuotaHarian({
          id_menu: activeItem.id_menu,
          tanggal: getJakartaDateString(),
          kuota_awal: nextKuota,
          sisa_porsi: nextSisa,
          ambang_peringatan: nextAmbang,
        })
      }

      await loadKuota()
      setSavedNotice(`Kuota ${activeItem.nama} diperbarui.`)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan kuota.')
    } finally {
      setSaving(false)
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

  if (error) {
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

  const previewIndicator = modalPreview && modalItem
    ? getQuotaIndicator(modalPreview.sisa, modalPreview.kuota, modalItem.menuAktif)
    : null

  return (
    <div className="min-h-screen bg-[#F9F7F6] flex justify-center">
      <div className="w-full max-w-[430px] md:max-w-[768px] min-h-screen bg-white shadow-sm flex flex-col relative pb-36 mx-auto">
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
            + Kelola / Tambah Menu
          </Link>
        </header>

        <section className="bg-gradient-to-r from-[#D32F2F] via-[#B71C1C] to-[#8E1418] px-5 pt-5 pb-7 rounded-b-[28px] text-white shadow-sm">
          <h1 className="text-[24px] font-bold leading-tight tracking-tight">
            Kuota Harian
          </h1>
          <p className="text-[13px] text-red-100/90 mt-0.5 font-normal">
            Admin/Owner · Pilih menu untuk tambah/kurangi porsi
          </p>
        </section>

        <form
          id="form-kuota-harian"
          onSubmit={(e) => void handleSaveQuota(e)}
          className="px-4 pt-4 space-y-3 flex-1"
        >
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

          {savedNotice && (
            <div
              role="status"
              className="rounded-xl border border-[#BDE5C8] bg-[#E3F5E8] px-3.5 py-2.5 text-[12px] font-semibold text-[#1D7A36]"
            >
              {savedNotice}
            </div>
          )}

          <div className="rounded-xl border border-[#F3E2DF] bg-[#FFFCFC] px-3 py-2 flex flex-wrap items-center gap-2 text-[10.5px] text-[#6E6564]">
            <span className="font-semibold text-zinc-700 mr-1">Status:</span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#1B7A2B]" />
              Normal
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#EAB308]" />
              Menipis (≤50%)
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#DC2626]" />
              Kritis (≤25%)
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#9E9594]" />
              Sold Out (0)
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {items.map((item) => {
              const indicator = getQuotaIndicator(
                item.sisa,
                item.kuota,
                item.menuAktif,
              )
              const isSelected = item.id === selectedId

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => openQuotaModal(item)}
                  className={`w-full text-left rounded-xl bg-white px-3 py-2.5 transition-all cursor-pointer shadow-[0_1px_2px_rgba(0,0,0,0.02)] border ${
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
                        {item.kategori} · {item.menuAktif ? 'Menu Aktif' : 'Menu Nonaktif'}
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
                    <span className="text-[#7A6A68]">
                      Ambang: {item.ambang}
                    </span>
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

          {activeItem && (
            <div className="rounded-xl border border-[#F3E2DF] bg-white p-3 space-y-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[13px] font-bold text-zinc-900">
                  Ubah kuota awal & ambang · {activeItem.nama}
                </p>
                <button
                  type="button"
                  onClick={() => openQuotaModal(activeItem)}
                  className="text-[11px] font-semibold text-[#C62828] hover:underline shrink-0"
                >
                  Tambah / Kurangi Porsi
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label
                    htmlFor="input-kuota"
                    className="block text-[10.5px] font-medium text-[#7A6A68] mb-1"
                  >
                    Kuota awal
                  </label>
                  <input
                    id="input-kuota"
                    type="number"
                    min={0}
                    value={kuotaInput}
                    onChange={(e) => {
                      setKuotaInput(e.target.value)
                      setSavedNotice(null)
                    }}
                    className="w-full h-10 px-3 rounded-xl border border-[#EAD7D5] bg-white text-[13px] font-medium text-zinc-900 focus:outline-none focus:border-[#C62828] focus:ring-2 focus:ring-red-100 transition-all"
                  />
                </div>

                <div>
                  <label
                    htmlFor="input-ambang"
                    className="block text-[10.5px] font-medium text-[#7A6A68] mb-1"
                  >
                    Ambang peringatan
                  </label>
                  <input
                    id="input-ambang"
                    type="number"
                    min={0}
                    value={ambangInput}
                    onChange={(e) => {
                      setAmbangInput(e.target.value)
                      setSavedNotice(null)
                    }}
                    className="w-full h-10 px-3 rounded-xl border border-[#EAD7D5] bg-white text-[13px] font-medium text-zinc-900 focus:outline-none focus:border-[#C62828] focus:ring-2 focus:ring-red-100 transition-all"
                  />
                </div>
              </div>
            </div>
          )}
        </form>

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
                    Status menu: {modalItem.menuAktif ? 'Aktif' : 'Nonaktif'} · Kurangi bisa hingga 0 (Sold Out)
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
                      <span className="text-[#7A6A68]">Setelah simpan: </span>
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
                    {modalSaving ? 'Menyimpan...' : 'Simpan'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        <div className="fixed bottom-16 w-full max-w-[430px] md:max-w-[768px] px-4 md:px-6 pb-3 pt-2 bg-gradient-to-t from-white via-white to-white/80 z-20">
          <button
            type="submit"
            form="form-kuota-harian"
            disabled={saving}
            className="w-full h-12 rounded-full bg-gradient-to-r from-[#D32F2F] via-[#B71C1C] to-[#8E1418] text-white text-[14.5px] font-bold shadow-md hover:opacity-95 disabled:opacity-60 transition-opacity flex items-center justify-center"
          >
            {saving ? 'Menyimpan...' : 'Simpan Kuota'}
          </button>
        </div>

        <nav
          aria-label="Navigasi Utama Admin"
          className="fixed bottom-0 w-full max-w-[430px] md:max-w-[768px] bg-white border-t border-zinc-100 px-6 md:px-8 py-2 flex items-center justify-between z-20"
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
            href="/admin/kuota"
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
      </div>
    </div>
  )
}