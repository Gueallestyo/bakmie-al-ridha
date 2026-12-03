'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { signOut } from '@/features/auth/auth-actions'
import {
  daftarPesanan,
  batalkanAtauRefundPesanan,
  hapusRiwayatPesanan,
} from '@/lib/api/kasir'
import MobileAdminDrawer from '@/components/layout/mobile-admin-drawer'
import type { OrderType } from '@/features/kasir/input-pesanan-view'
import ProfileInfoModal from '@/components/auth/profile-info-modal'

export type DaftarOrderStatus = 'Belum Dibayar' | 'Dibayar' | 'Batal' | 'Refund'

export interface DaftarOrderItem {
  idPesanan?: string
  nomorPesanan: string
  jenisPesanan: OrderType
  nomorMeja?: string | null
  dibuatPada?: string
  metodePembayaran?: 'Tunai' | 'QRIS'
  totalHarga: number
  status: DaftarOrderStatus
  alasan?: string
  persiapanDimulai?: boolean
  detailItems?: Array<{
    id_menu: string
    nama_menu: string | null
    jumlah: number
    harga_satuan: number
    subtotal: number
    catatan_khusus: string | null
    detail_topping?: Array<{
      nama_topping: string | null
      harga: number
    }>
  }>
  pembayaran?: {
    metode_pembayaran: string
    jumlah_dibayar: number
    uang_diterima: number | null
    kembalian: number
    divalidasi_pada: string
  } | null
}

type DeleteHistoryScope =
  | { kind: 'single'; order: DaftarOrderItem }
  | { kind: 'bulk'; ids: string[]; label: string }

const REQUEST_TIMEOUT_MS = 15000

function formatRupiah(amount: number): string {
  return `Rp${Math.max(0, Math.round(amount)).toLocaleString('id-ID')}`
}

function formatDateTime(isoString: string | undefined): string {
  if (!isoString) return '-'
  const d = new Date(isoString)
  if (Number.isNaN(d.getTime())) return '-'
  return d.toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function getStatusBadgeClass(status: DaftarOrderStatus): string {
  switch (status) {
    case 'Dibayar':
      return 'bg-[#E3F5E8] text-[#1D7A36]'
    case 'Refund':
      return 'bg-[#FEF3C7] text-[#B45309]'
    case 'Batal':
      return 'bg-[#EFECEB] text-[#7A7170]'
    default:
      return 'bg-[#FBE9E7] text-[#C62828]'
  }
}

function getOrderSubtitle(order: DaftarOrderItem): string {
  const base =
    order.jenisPesanan === 'dine_in'
      ? `Dine-in · Meja ${order.nomorMeja || '-'}`
      : 'Takeaway'

  if (order.status === 'Dibayar' && order.metodePembayaran) {
    return `${base} · ${order.metodePembayaran}`
  }

  return base
}

async function runWithTimeout<T>(
  promise: Promise<T>,
  timeoutMs = REQUEST_TIMEOUT_MS,
): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined

  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => {
      reject(
        new Error(
          'Permintaan terlalu lama (timeout). Periksa koneksi atau respons server.',
        ),
      )
    }, timeoutMs)
  })

  try {
    return await Promise.race([promise, timeoutPromise])
  } finally {
    if (timeoutId) clearTimeout(timeoutId)
  }
}

export default function DaftarPesananView({
  highlightedOrderNumber,
  userRole = 'admin',
}: {
  highlightedOrderNumber?: string
  userRole?: 'admin' | 'kasir'
}) {
  const router = useRouter()
  const reasonInputRef = useRef<HTMLInputElement | null>(null)
  const isMountedRef = useRef(true)

  const [orders, setOrders] = useState<DaftarOrderItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activeFilter, setActiveFilter] = useState<
    'Semua' | 'Belum' | 'Dibayar' | 'Batal' | 'Refund'
  >('Semua')

  const [reasonText, setReasonText] = useState('')
  const [persiapanDimulai, setPersiapanDimulai] = useState(false)
  const [processingOrderNumber, setProcessingOrderNumber] = useState<
    string | null
  >(null)
  const [deletingHistory, setDeletingHistory] = useState(false)
  const [confirmDeleteHistory, setConfirmDeleteHistory] =
    useState<DeleteHistoryScope | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [infoMessage, setInfoMessage] = useState<string | null>(null)

  const [detailOpen, setDetailOpen] = useState(false)
  const [detailOrder, setDetailOrder] = useState<DaftarOrderItem | null>(null)

  const [drawerOpen, setDrawerOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])

  const loadOrders = useCallback(async () => {
    if (isMountedRef.current) {
      setLoading(true)
      setError(null)
    }

    try {
      const data = await runWithTimeout(daftarPesanan())
      if (!isMountedRef.current) return

      const mapped: DaftarOrderItem[] = (data ?? []).map((p: any) => ({
        idPesanan: p.id_pesanan ?? undefined,
        nomorPesanan: p.nomor_pesanan,
        jenisPesanan: p.jenis_pesanan === 'takeaway' ? 'takeaway' : 'dine_in',
        nomorMeja: p.nomor_meja ?? null,
        dibuatPada: p.dibuat_pada ?? undefined,
        totalHarga: Number(p.total_harga ?? 0),
        status:
          p.status_pesanan === 'dibayar'
            ? 'Dibayar'
            : p.status_pesanan === 'batal'
              ? 'Batal'
              : p.status_pesanan === 'refund'
                ? 'Refund'
                : 'Belum Dibayar',
        alasan: p.catatan_khusus ?? undefined,
        persiapanDimulai: false,
        metodePembayaran:
          p.pembayaran?.[0]?.metode_pembayaran === 'qris'
            ? 'QRIS'
            : p.pembayaran?.[0]?.metode_pembayaran === 'tunai'
              ? 'Tunai'
              : undefined,
        detailItems: (p.detail_pesanan ?? []).map((d: any) => ({
          id_menu: d.id_menu,
          nama_menu: d.menu?.nama_menu ?? d.nama_menu ?? null,
          jumlah: Number(d.jumlah ?? 0),
          harga_satuan: Number(d.harga_satuan ?? 0),
          subtotal: Number(d.subtotal ?? 0),
          catatan_khusus: d.catatan_khusus ?? null,
          detail_topping: (d.detail_topping ?? []).map((t: any) => ({
            nama_topping: t.topping?.nama_topping ?? t.nama_topping ?? null,
            harga: Number(t.harga ?? 0),
          })),
        })),
        pembayaran: p.pembayaran?.[0]
          ? {
              metode_pembayaran: p.pembayaran[0].metode_pembayaran,
              jumlah_dibayar: Number(p.pembayaran[0].jumlah_dibayar ?? 0),
              uang_diterima: p.pembayaran[0].uang_diterima ?? null,
              kembalian: Number(p.pembayaran[0].kembalian ?? 0),
              divalidasi_pada: p.pembayaran[0].divalidasi_pada ?? '',
            }
          : null,
      }))
      setOrders(mapped)
    } catch (err: any) {
      if (!isMountedRef.current) return
      setError(err?.message || 'Gagal memuat daftar pesanan.')
    } finally {
      if (isMountedRef.current) {
        setLoading(false)
      }
    }
  }, [])

  useEffect(() => {
    loadOrders()
  }, [loadOrders])

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      if (activeFilter === 'Semua') return true
      if (activeFilter === 'Belum') return order.status === 'Belum Dibayar'
      if (activeFilter === 'Dibayar') return order.status === 'Dibayar'
      if (activeFilter === 'Batal') return order.status === 'Batal'
      if (activeFilter === 'Refund') return order.status === 'Refund'
      return true
    })
  }, [orders, activeFilter])

  const finishedOrderIds = useMemo(() => {
    return orders
      .filter(
        (order) =>
          Boolean(order.idPesanan) &&
          (order.status === 'Dibayar' ||
            order.status === 'Batal' ||
            order.status === 'Refund'),
      )
      .map((order) => order.idPesanan as string)
  }, [orders])

  function handlePayOrder(order: DaftarOrderItem) {
    const params = new URLSearchParams({
      ...(order.idPesanan ? { id: order.idPesanan } : {}),
      nomor: order.nomorPesanan,
      total: String(order.totalHarga),
      jenis: order.jenisPesanan,
      ...(order.jenisPesanan === 'dine_in' && order.nomorMeja
        ? { meja: order.nomorMeja }
        : {}),
    })
    router.push(`/kasir/pembayaran?${params.toString()}`)
  }

  function handleViewDetail(order: DaftarOrderItem) {
    setDetailOrder(order)
    setDetailOpen(true)
  }

  function handleCloseDetail() {
    setDetailOpen(false)
    setDetailOrder(null)
  }

  function promptReasonInput() {
    setErrorMessage('Alasan pembatalan / refund wajib diisi terlebih dahulu.')
    setInfoMessage(null)
    reasonInputRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    })
    reasonInputRef.current?.focus()
  }

  const handleCancelOrder = useCallback(
    async (order: DaftarOrderItem) => {
      if (processingOrderNumber) return

      const trimmedReason = reasonText.trim()
      if (!trimmedReason) {
        promptReasonInput()
        return
      }

      if (!order.idPesanan) {
        setErrorMessage(
          `ID pesanan untuk ${order.nomorPesanan} tidak ditemukan. Muat ulang halaman lalu coba lagi.`,
        )
        return
      }

      setErrorMessage(null)
      setInfoMessage(null)
      setProcessingOrderNumber(order.nomorPesanan)

      try {
        await runWithTimeout(
          batalkanAtauRefundPesanan({
            id_pesanan: order.idPesanan,
            aksi: 'batal',
            alasan: trimmedReason,
          }),
        )

        setOrders((prev) =>
          prev.map((item) =>
            item.nomorPesanan === order.nomorPesanan
              ? { ...item, status: 'Batal', alasan: trimmedReason }
              : item,
          ),
        )
        setReasonText('')
        setInfoMessage(
          `Pesanan ${order.nomorPesanan} dibatalkan (kuota tidak berubah).`,
        )
      } catch (err: any) {
        setErrorMessage(err?.message || 'Gagal membatalkan pesanan.')
      } finally {
        setProcessingOrderNumber(null)
      }
    },
    [reasonText, processingOrderNumber],
  )

  const handleRefundOrder = useCallback(
    async (order: DaftarOrderItem) => {
      if (processingOrderNumber) return

      const trimmedReason = reasonText.trim()
      if (!trimmedReason) {
        promptReasonInput()
        return
      }

      if (!order.idPesanan) {
        setErrorMessage(
          `ID pesanan untuk ${order.nomorPesanan} tidak ditemukan. Muat ulang halaman lalu coba lagi.`,
        )
        return
      }

      setErrorMessage(null)
      setInfoMessage(null)
      setProcessingOrderNumber(order.nomorPesanan)

      try {
        await runWithTimeout(
          batalkanAtauRefundPesanan({
            id_pesanan: order.idPesanan,
            aksi: 'refund',
            alasan: trimmedReason,
            persiapan_dimulai: persiapanDimulai,
          }),
        )

        if (!isMountedRef.current) return

        const kuotaDikembalikan = !persiapanDimulai

        setOrders((prev) =>
          prev.map((item) =>
            item.nomorPesanan === order.nomorPesanan
              ? {
                  ...item,
                  status: 'Refund',
                  alasan: trimmedReason,
                  persiapanDimulai,
                }
              : item,
          ),
        )
        setReasonText('')
        setInfoMessage(
          kuotaDikembalikan
            ? `Refund pesanan ${order.nomorPesanan} dicatat dan kuota porsi dikembalikan.`
            : `Refund pesanan ${order.nomorPesanan} dicatat (kuota tidak dikembalikan karena persiapan sudah dimulai).`,
        )
      } catch (err: any) {
        if (!isMountedRef.current) return
        setErrorMessage(err?.message || 'Gagal memproses refund.')
      } finally {
        if (isMountedRef.current) {
          setProcessingOrderNumber(null)
        }
      }
    },
    [reasonText, persiapanDimulai, processingOrderNumber],
  )

  async function handleConfirmDeleteHistory() {
    if (!confirmDeleteHistory || deletingHistory) return
    setDeletingHistory(true)
    setErrorMessage(null)
    setInfoMessage(null)

    try {
      if (confirmDeleteHistory.kind === 'single') {
        const order = confirmDeleteHistory.order
        if (!order.idPesanan) {
          throw new Error(
            `ID pesanan untuk ${order.nomorPesanan} tidak ditemukan.`,
          )
        }
        await runWithTimeout(
          hapusRiwayatPesanan({ id_pesanan: order.idPesanan }),
        )
        if (!isMountedRef.current) return
        setOrders((prev) =>
          prev.filter((item) => item.idPesanan !== order.idPesanan),
        )
        setInfoMessage(
          `Riwayat pesanan ${order.nomorPesanan} berhasil dihapus.`,
        )
      } else {
        const ids = confirmDeleteHistory.ids
        await runWithTimeout(hapusRiwayatPesanan({ ids }))
        if (!isMountedRef.current) return
        const idSet = new Set(ids)
        setOrders((prev) =>
          prev.filter((item) => !item.idPesanan || !idSet.has(item.idPesanan)),
        )
        setInfoMessage(
          `${ids.length} riwayat pesanan selesai berhasil dihapus.`,
        )
      }
      setConfirmDeleteHistory(null)
    } catch (err: any) {
      if (!isMountedRef.current) return
      setConfirmDeleteHistory(null)
      setErrorMessage(err?.message || 'Gagal menghapus riwayat pesanan.')
    } finally {
      if (isMountedRef.current) {
        setDeletingHistory(false)
      }
    }
  }

  async function handleLogout() {
    setSigningOut(true)
    try {
      await signOut()
      router.replace('/auth/login')
    } finally {
      setSigningOut(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F9F7F6] p-4 flex items-center justify-center">
        <p className="text-zinc-600">Memuat daftar pesanan…</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#F9F7F6] flex justify-center">
      <div className="w-full max-w-[430px] min-h-screen bg-white shadow-sm flex flex-col relative pb-28">
        {/* Top App Bar */}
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
            aria-label="Profil Kasir"
            className="w-9 h-9 rounded-full bg-[#2C3E4C] flex items-center justify-center overflow-hidden ring-2 ring-red-100"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="8.5" r="3.5" fill="#F3C6A5" />
              <path
                d="M5.5 19.5C5.5 16.2 8.4 14 12 14C15.6 14 18.5 16.2 18.5 19.5"
                fill="#1E293B"
              />
            </svg>
          </button>
        </header>

        {/* Hero Merah Gradasi */}
        <section className="bg-gradient-to-r from-[#D32F2F] via-[#B71C1C] to-[#8E1418] px-5 pt-5 pb-6 rounded-b-[28px] text-white shadow-sm">
          <h1 className="text-[24px] font-bold leading-tight tracking-tight">
            Daftar Pesanan
          </h1>
          <p className="text-[12.5px] text-red-100/90 mt-0.5 font-normal">
            Kasir{highlightedOrderNumber ? ` · #${highlightedOrderNumber}` : ""}
          </p>
        </section>

        {error && (
          <div className="mx-4 mt-3 p-4 rounded-lg bg-red-50 border border-red-200 flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-red-800">{error}</p>
            <button
              type="button"
              onClick={loadOrders}
              className="px-3 py-1 rounded-md bg-red-700 text-white text-xs font-bold shrink-0"
            >
              Muat Ulang
            </button>
          </div>
        )}

        {/* Konten Utama Daftar Pesanan */}
        <main className="px-4 pt-4 space-y-3 flex-1">
          {/* Filter Pills */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {(["Semua", "Belum", "Dibayar", "Batal", "Refund"] as const).map(
              (chip) => {
                const isSelected = activeFilter === chip;
                return (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setActiveFilter(chip)}
                    className={`px-3.5 py-1.5 rounded-full text-[12px] transition-colors shrink-0 ${
                      isSelected
                        ? "bg-[#C62828] text-white font-bold shadow-xs"
                        : "bg-white text-[#6E6564] font-medium border border-[#EAD7D5] hover:border-red-300"
                    }`}
                  >
                    {chip}
                  </button>
                );
              },
            )}
          </div>

          {/* Bar Aksi Hapus Riwayat Selesai */}
          {finishedOrderIds.length > 0 && (
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#F2E2DF] bg-[#FFF9F8] px-3.5 py-2.5">
              <div className="min-w-0">
                <p className="text-[11.5px] font-semibold text-[#5E5352] truncate">
                  Riwayat selesai ({finishedOrderIds.length})
                </p>
                <p className="text-[10.5px] text-[#8A7B79] truncate">
                  Dibayar, Batal, dan Refund
                </p>
              </div>

              <button
                type="button"
                disabled={deletingHistory}
                onClick={() =>
                  setConfirmDeleteHistory({
                    kind: "bulk",
                    ids: finishedOrderIds,
                    label: `${finishedOrderIds.length} riwayat pesanan selesai (Dibayar / Batal / Refund)`,
                  })
                }
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-[#E5C6C3] bg-white text-[11.5px] font-bold text-[#C62828] hover:bg-[#FBE9E7] hover:border-[#C62828] disabled:opacity-50 shrink-0 transition-colors shadow-[0_1px_1px_rgba(0,0,0,0.02)]"
              >
                <svg
                  width="12.5"
                  height="12.5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                </svg>
                <span>Hapus Riwayat ({finishedOrderIds.length})</span>
              </button>
            </div>
          )}

          {/* Daftar Kartu Pesanan */}
          {filteredOrders.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#EAD7D5] p-6 text-center text-xs text-zinc-500">
              Tidak ada pesanan pada filter status ini.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredOrders.map((order) => {
                const isBusy = processingOrderNumber === order.nomorPesanan;

                const accentClass =
                  order.status === "Belum Dibayar"
                    ? "bg-[#C62828]"
                    : order.status === "Dibayar"
                      ? "bg-[#1D7A36]"
                      : order.status === "Refund"
                        ? "bg-[#D97706]"
                        : "bg-[#A89F9E]";

                const badgeClass = getStatusBadgeClass(order.status);

                const isHighlighted =
                  highlightedOrderNumber &&
                  order.nomorPesanan === highlightedOrderNumber;

                const canDeleteSingleHistory =
                  Boolean(order.idPesanan) && order.status !== "Belum Dibayar";

                return (
                  <div
                    key={order.idPesanan || order.nomorPesanan}
                    className={`relative overflow-hidden rounded-2xl border bg-white pl-5 pr-4 py-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.02)] ${
                      isHighlighted ? "border-[#C62828]" : "border-[#F2E2DF]"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`absolute left-0 top-0 bottom-0 w-1.5 ${accentClass}`}
                    />

                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[15.5px] font-extrabold text-zinc-900 leading-snug">
                          {order.nomorPesanan}
                        </p>
                        <p className="text-[12px] text-[#7A6A68] mt-0.5">
                          {getOrderSubtitle(order)}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`px-3 py-1 rounded-full text-[11px] font-bold ${badgeClass}`}
                        >
                          {order.status}
                        </span>
                        {canDeleteSingleHistory && (
                          <button
                            type="button"
                            disabled={deletingHistory}
                            onClick={() =>
                              setConfirmDeleteHistory({
                                kind: "single",
                                order,
                              })
                            }
                            aria-label={`Hapus riwayat ${order.nomorPesanan}`}
                            title="Hapus riwayat pesanan"
                            className="w-7 h-7 rounded-full bg-[#FBE9E7] text-[#C62828] flex items-center justify-center hover:bg-red-100 disabled:opacity-40 transition-colors"
                          >
                            <svg
                              width="13"
                              height="13"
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
                        )}
                      </div>
                    </div>

                    <p className="text-[18px] font-extrabold text-[#C62828] mt-2 tracking-tight tabular-nums">
                      {formatRupiah(order.totalHarga)}
                    </p>

                    {order.alasan && (
                      <p className="text-[11px] text-[#7A6A68] mt-1.5">
                        Alasan: {order.alasan}
                      </p>
                    )}

                    {order.status === "Belum Dibayar" && (
                      <div className="grid grid-cols-2 gap-2.5 mt-3">
                        <button
                          type="button"
                          disabled={Boolean(processingOrderNumber)}
                          onClick={() => handlePayOrder(order)}
                          className="h-9 rounded-full bg-gradient-to-r from-[#D32F2F] to-[#9A171B] text-white text-[12.5px] font-bold hover:opacity-95 disabled:opacity-50 transition-opacity"
                        >
                          Bayar
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(processingOrderNumber)}
                          onClick={() => handleCancelOrder(order)}
                          className="h-9 rounded-full border border-[#C62828] bg-white text-[#C62828] text-[12.5px] font-bold hover:bg-red-50 disabled:opacity-50 transition-colors"
                        >
                          {isBusy ? "Membatalkan..." : "Batalkan"}
                        </button>
                      </div>
                    )}

                    {order.status === "Dibayar" && (
                      <div className="mt-3">
                        <button
                          type="button"
                          disabled={Boolean(processingOrderNumber)}
                          onClick={() => handleRefundOrder(order)}
                          className="w-full h-9 rounded-full border border-[#C62828] bg-white text-[#C62828] text-[12.5px] font-bold hover:bg-red-50 disabled:opacity-50 transition-colors"
                        >
                          {isBusy ? "Memproses..." : "Catat Refund"}
                        </button>
                      </div>
                    )}

                    <div className="mt-3">
                      <button
                        type="button"
                        onClick={() => handleViewDetail(order)}
                        className="w-full h-9 rounded-full border border-[#C62828] bg-white text-[#C62828] text-[12px] font-bold hover:bg-red-50 transition-colors"
                      >
                        Lihat Detail
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Input Alasan Pembatalan / Refund */}
          <div className="pt-1 space-y-2">
            <label
              htmlFor="alasan-batal-refund"
              className="block text-[12px] font-medium text-[#7A6A68]"
            >
              Alasan pembatalan / refund
            </label>
            <input
              ref={reasonInputRef}
              id="alasan-batal-refund"
              type="text"
              value={reasonText}
              onChange={(e) => {
                setReasonText(e.target.value);
                if (errorMessage) setErrorMessage(null);
              }}
              placeholder="Wajib diisi"
              style={{ color: "#000000", WebkitTextFillColor: "#000000" }}
              className="w-full h-12 px-4 rounded-2xl border border-[#EAD7D5] bg-white text-[13.5px] font-semibold text-black placeholder:text-[#7A6A68] focus:outline-none focus:border-[#C62828] focus:ring-2 focus:ring-red-100 transition-all"
            />

            <label className="flex items-center gap-2 text-[11.5px] text-[#6E6564] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={persiapanDimulai}
                onChange={(e) => setPersiapanDimulai(e.target.checked)}
                className="rounded border-[#EAD7D5] text-[#C62828] focus:ring-[#C62828]"
              />
              <span>Persiapan pesanan sudah dimulai di dapur</span>
            </label>

            <p className="text-[11.5px] text-[#7A6A68] leading-relaxed">
              Refund: kuota kembali hanya bila persiapan belum dimulai.
            </p>

            {errorMessage && (
              <p className="text-[12px] font-semibold text-[#C62828]">
                {errorMessage}
              </p>
            )}

            {infoMessage && (
              <p className="text-[12px] font-semibold text-[#1D7A36]">
                {infoMessage}
              </p>
            )}
          </div>
        </main>

        {/* Pop-up Konfirmasi Hapus Riwayat Pesanan */}
        {confirmDeleteHistory && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-history-delete-title"
            className="fixed inset-0 z-[60] flex items-center justify-center bg-black/45 p-4"
          >
            <div className="w-full max-w-[360px] rounded-2xl bg-white p-5 shadow-xl border border-[#F3E2DF] space-y-4">
              <div className="space-y-1.5">
                <h2
                  id="confirm-history-delete-title"
                  className="text-[16px] font-bold text-zinc-900"
                >
                  Yakin hapus riwayat pesanan?
                </h2>
                <p className="text-xs text-zinc-600 leading-relaxed">
                  {confirmDeleteHistory.kind === "single"
                    ? `Riwayat pesanan "${confirmDeleteHistory.order.nomorPesanan}" akan dihapus dari daftar riwayat.`
                    : `Sebanyak ${confirmDeleteHistory.label} akan dihapus karena sudah menumpuk.`}
                </p>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={deletingHistory}
                  onClick={() => setConfirmDeleteHistory(null)}
                  className="h-10 px-4 rounded-xl border border-[#EAD7D5] bg-white text-xs font-bold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50 transition-colors"
                >
                  Tidak
                </button>
                <button
                  type="button"
                  disabled={deletingHistory}
                  onClick={() => void handleConfirmDeleteHistory()}
                  className="h-10 px-4 rounded-xl bg-gradient-to-r from-[#D32F2F] to-[#8E1418] text-xs font-bold text-white hover:opacity-95 disabled:opacity-60 transition-opacity"
                >
                  {deletingHistory ? "Menghapus..." : "Hapus"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal Detail Pesanan */}
        {detailOpen && detailOrder && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center"
            onClick={handleCloseDetail}
            aria-hidden={!detailOpen}
          >
            <div
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
              onClick={(e) => e.stopPropagation()}
            />
            <div
              className="relative w-full max-w-md max-h-[85vh] overflow-y-auto bg-white rounded-3xl shadow-2xl p-5 mx-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-zinc-900">
                  Detail Pesanan
                </h2>
                <button
                  type="button"
                  onClick={handleCloseDetail}
                  className="p-2 text-zinc-500 hover:text-zinc-700"
                  aria-label="Tutup detail"
                >
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  >
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>

              <div className="space-y-4">
                <div className="border-b border-[#F2E2DF] pb-3">
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <p className="text-xl font-extrabold text-zinc-900">
                      {detailOrder.nomorPesanan}
                    </p>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${getStatusBadgeClass(
                        detailOrder.status,
                      )}`}
                    >
                      {detailOrder.status}
                    </span>
                  </div>
                  <p className="text-[12px] text-[#7A6A68]">
                    {formatDateTime(detailOrder.dibuatPada)}
                  </p>
                  <p className="text-[12px] text-[#7A6A68] mt-0.5">
                    {detailOrder.jenisPesanan === "dine_in"
                      ? `Dine-in · Meja ${detailOrder.nomorMeja || "-"}`
                      : "Takeaway"}
                  </p>
                </div>

                <div>
                  <h3 className="text-[12px] font-semibold text-[#7A6A68] mb-2">
                    Daftar Menu
                  </h3>
                  {(detailOrder.detailItems ?? []).length === 0 ? (
                    <p className="text-[12px] text-[#7A6A68]">-</p>
                  ) : (
                    <div className="space-y-2">
                      {(detailOrder.detailItems ?? []).map((item, idx) => (
                        <div
                          key={`${item.id_menu}-${idx}`}
                          className="flex items-center justify-between gap-3 p-2 rounded-xl border border-[#F2E2DF] bg-[#FFFCFC]"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-[13px] font-bold text-zinc-900 truncate">
                              {item.nama_menu || "-"}
                            </p>
                            <p className="text-[11px] text-[#7A6A68] mt-0.5">
                              {item.jumlah} porsi ·{" "}
                              {formatRupiah(item.harga_satuan)}/porsi
                            </p>
                            {item.catatan_khusus && (
                              <p className="text-[10.5px] text-[#C62828] mt-0.5 italic">
                                Catatan: {item.catatan_khusus}
                              </p>
                            )}
                            {(item.detail_topping ?? []).length > 0 && (
                              <p className="text-[10.5px] text-[#1D7A36] mt-0.5">
                                Topping:{" "}
                                {(item.detail_topping ?? [])
                                  .map((t) => `${t.nama_topping || "-"}`)
                                  .join(", ")}
                              </p>
                            )}
                          </div>
                          <p className="text-[13px] font-extrabold text-[#C62828] tabular-nums shrink-0">
                            {formatRupiah(item.subtotal)}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="border-t border-[#F2E2DF] pt-3">
                  <h3 className="text-[12px] font-semibold text-[#7A6A68] mb-2">
                    Pembayaran
                  </h3>
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-[12px]">
                      <span className="text-[#7A6A68]">Metode</span>
                      <span className="text-zinc-900 font-medium">
                        {detailOrder.pembayaran
                          ? detailOrder.pembayaran.metode_pembayaran === "qris"
                            ? "QRIS"
                            : "Tunai"
                          : "-"}
                      </span>
                    </div>
                    <div className="flex justify-between text-[12px]">
                      <span className="text-[#7A6A68]">Total dibayar</span>
                      <span className="text-zinc-900 font-medium tabular-nums">
                        {detailOrder.pembayaran
                          ? formatRupiah(detailOrder.pembayaran.jumlah_dibayar)
                          : "-"}
                      </span>
                    </div>
                    <div className="flex justify-between text-[12px]">
                      <span className="text-[#7A6A68]">Total pesanan</span>
                      <span className="text-zinc-900 font-bold tabular-nums">
                        {formatRupiah(detailOrder.totalHarga)}
                      </span>
                    </div>
                    {detailOrder.pembayaran?.uang_diterima != null && (
                      <div className="flex justify-between text-[12px]">
                        <span className="text-[#7A6A68]">Uang diterima</span>
                        <span className="text-zinc-900 font-medium tabular-nums">
                          {formatRupiah(detailOrder.pembayaran.uang_diterima)}
                        </span>
                      </div>
                    )}
                    {detailOrder.pembayaran?.kembalian != null &&
                      detailOrder.pembayaran.kembalian > 0 && (
                        <div className="flex justify-between text-[12px]">
                          <span className="text-[#7A6A68]">Kembalian</span>
                          <span className="text-zinc-900 font-medium tabular-nums">
                            {formatRupiah(detailOrder.pembayaran.kembalian)}
                          </span>
                        </div>
                      )}
                  </div>
                </div>

                {detailOrder.alasan && (
                  <div className="border border-[#FBE9E7] bg-[#FBE9E7]/50 rounded-xl p-3">
                    <p className="text-[11px] font-semibold text-[#C62828] mb-1">
                      Alasan
                    </p>
                    <p className="text-[12px] text-[#7A6A68]">
                      {detailOrder.alasan}
                    </p>
                  </div>
                )}
              </div>

              <div className="mt-5">
                <button
                  type="button"
                  onClick={handleCloseDetail}
                  className="w-full h-10 rounded-full bg-[#C62828] text-white text-[12px] font-bold hover:opacity-95 transition-opacity"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Bottom Navigation Kasir */}
        <nav
          aria-label="Navigasi Kasir"
          className="fixed bottom-0 w-full max-w-[430px] bg-white border-t border-zinc-100 px-10 py-2 flex items-center justify-around z-20"
        >
          <Link
            href="/kasir"
            className="flex flex-col items-center gap-1 text-zinc-600 hover:text-[#C62828] transition-colors"
          >
            <span className="px-4 py-1 rounded-full flex items-center justify-center">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
              >
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
            </span>
            <span className="text-[11px] font-medium">Pesanan</span>
          </Link>

          <Link
            href="/kasir/daftar"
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
              >
                <line x1="8" y1="6" x2="21" y2="6" />
                <line x1="8" y1="12" x2="21" y2="12" />
                <line x1="8" y1="18" x2="21" y2="18" />
                <circle cx="4" cy="6" r="1.2" fill="currentColor" />
                <circle cx="4" cy="12" r="1.2" fill="currentColor" />
                <circle cx="4" cy="18" r="1.2" fill="currentColor" />
              </svg>
            </span>
            <span className="text-[11px] font-bold">Daftar</span>
          </Link>
        </nav>

        <MobileAdminDrawer
          open={drawerOpen}
          activeKey="daftar-pesanan"
          userRole={userRole}
          signingOut={signingOut}
          onClose={() => setDrawerOpen(false)}
          onLogout={handleLogout}
        />

        <ProfileInfoModal
          open={profileOpen}
          fallbackRole={userRole}
          signingOut={signingOut}
          onClose={() => setProfileOpen(false)}
          onLogout={handleLogout}
        />
      </div>
    </div>
  );
}