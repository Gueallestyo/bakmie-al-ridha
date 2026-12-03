'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

export interface ActiveAccountInfo {
  idPengguna?: string
  namaLengkap: string
  username: string
  roleLabel: string
  statusAktif: boolean
}

interface ProfileInfoModalProps {
  open: boolean
  fallbackRole?: 'admin' | 'kasir'
  signingOut?: boolean
  onClose: () => void
  onLogout: () => void | Promise<void>
}

function formatRoleLabel(
  rawRole: string | null | undefined,
  fallbackRole?: 'admin' | 'kasir',
): string {
  const normalized = (rawRole ?? '').trim().toLowerCase()
  if (normalized === 'admin' || normalized === 'admin/owner' || normalized === 'owner') {
    return 'Admin/Owner'
  }
  if (normalized === 'kasir') {
    return 'Kasir'
  }
  return fallbackRole === 'kasir' ? 'Kasir' : 'Admin/Owner'
}

export default function ProfileInfoModal({
  open,
  fallbackRole = 'admin',
  signingOut = false,
  onClose,
  onLogout,
}: ProfileInfoModalProps) {
  const [loading, setLoading] = useState(false)
  const [account, setAccount] = useState<ActiveAccountInfo | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return

    let active = true
    setLoading(true)
    setError(null)

    const defaultRoleLabel = formatRoleLabel(undefined, fallbackRole)

    async function loadAccountInfo() {
      try {
        const supabase = createClient()
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser()

        if (!active) return

        if (authError || !user) {
          setAccount({
            namaLengkap:
              fallbackRole === 'kasir' ? 'Pengguna Kasir' : 'Pengguna Admin',
            username: fallbackRole === 'kasir' ? 'kasir' : 'admin',
            roleLabel: defaultRoleLabel,
            statusAktif: true,
          })
          setLoading(false)
          return
        }

        const { data: profile } = await supabase
          .from('pengguna')
          .select('id_pengguna, username, nama_lengkap, role, status_aktif')
          .eq('id_pengguna', user.id)
          .maybeSingle()

        if (!active) return

        const metaUsername =
          typeof user.user_metadata?.username === 'string'
            ? user.user_metadata.username
            : user.email
              ? user.email.split('@')[0]
              : 'pengguna'

        const metaFullName =
          typeof user.user_metadata?.nama_lengkap === 'string'
            ? user.user_metadata.nama_lengkap
            : typeof user.user_metadata?.full_name === 'string'
              ? user.user_metadata.full_name
              : metaUsername

        setAccount({
          idPengguna: profile?.id_pengguna ?? user.id,
          namaLengkap: profile?.nama_lengkap || metaFullName,
          username: profile?.username || metaUsername,
          roleLabel: formatRoleLabel(profile?.role, fallbackRole),
          statusAktif: profile?.status_aktif ?? true,
        })
      } catch {
        if (!active) return
        setAccount({
          namaLengkap:
            fallbackRole === 'kasir' ? 'Pengguna Kasir' : 'Pengguna Admin',
          username: fallbackRole === 'kasir' ? 'kasir' : 'admin',
          roleLabel: defaultRoleLabel,
          statusAktif: true,
        })
        setError('Sebagian detail profil dimuat menggunakan data sesi dasar.')
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    void loadAccountInfo()

    return () => {
      active = false
    }
  }, [open, fallbackRole])

  useEffect(() => {
    if (!open) return
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !signingOut) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, signingOut, onClose])

  if (!open) return null

  const displayedAccount: ActiveAccountInfo = account ?? {
    namaLengkap: fallbackRole === 'kasir' ? 'Pengguna Kasir' : 'Pengguna Admin',
    username: fallbackRole === 'kasir' ? 'kasir' : 'admin',
    roleLabel: formatRoleLabel(undefined, fallbackRole),
    statusAktif: true,
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[1px] p-4"
      onClick={() => {
        if (!signingOut) onClose()
      }}
    >
      <div
        className="w-full max-w-[380px] rounded-3xl bg-white shadow-2xl border border-[#F3E2DF] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-gradient-to-r from-[#D32F2F] via-[#B71C1C] to-[#8E1418] px-5 pt-5 pb-6 text-white relative">
          <button
            type="button"
            onClick={onClose}
            disabled={signingOut}
            aria-label="Tutup informasi akun"
            className="absolute right-4 top-4 w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center text-sm font-bold disabled:opacity-50 transition-colors"
          >
            ✕
          </button>

          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-full bg-[#2C3E4C] flex items-center justify-center ring-2 ring-white/40 shrink-0">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="8.5" r="3.5" fill="#F3C6A5" />
                <path
                  d="M5.5 19.5C5.5 16.2 8.4 14 12 14C15.6 14 18.5 16.2 18.5 19.5"
                  fill="#1E293B"
                />
              </svg>
            </div>

            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-wider text-red-100/85 font-semibold">
                Informasi Akun
              </p>
              <h2
                id="profile-modal-title"
                className="text-[18px] font-bold leading-snug truncate"
              >
                {loading ? 'Memuat akun...' : displayedAccount.namaLengkap}
              </h2>
              <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full bg-white/15 text-[11px] font-bold text-white">
                {displayedAccount.roleLabel}
              </span>
            </div>
          </div>
        </div>

        <div className="p-5 space-y-4">
          {error && (
            <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          <div className="rounded-2xl border border-[#F3E2DF] bg-[#FFFCFC] divide-y divide-[#F6ECEA] text-xs">
            <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
              <span className="text-[#7A6A68] font-medium">Nama Lengkap</span>
              <span className="font-bold text-zinc-900 text-right truncate">
                {loading ? '…' : displayedAccount.namaLengkap}
              </span>
            </div>

            <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
              <span className="text-[#7A6A68] font-medium">Username</span>
              <span className="font-bold text-zinc-900 text-right truncate">
                {loading ? '…' : `@${displayedAccount.username}`}
              </span>
            </div>

            <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
              <span className="text-[#7A6A68] font-medium">Role Akses</span>
              <span className="font-bold text-[#C62828] text-right">
                {displayedAccount.roleLabel}
              </span>
            </div>

            <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
              <span className="text-[#7A6A68] font-medium">Status Akun</span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold ${
                  displayedAccount.statusAktif
                    ? 'bg-[#E3F5E8] text-[#1D7A36]'
                    : 'bg-[#EFECEB] text-[#6E6564]'
                }`}
              >
                {displayedAccount.statusAktif ? 'Aktif' : 'Nonaktif'}
              </span>
            </div>
          </div>

          <div className="space-y-2 pt-0.5">
            <Link
              href="/auth/ganti-password"
              onClick={onClose}
              className="w-full h-10 rounded-full border border-[#EAD7D5] bg-white text-zinc-800 text-xs font-bold hover:bg-zinc-50 transition-colors flex items-center justify-center"
            >
              Ganti Password
            </Link>

            <button
              type="button"
              onClick={() => void onLogout()}
              disabled={signingOut}
              className="w-full h-10 rounded-full bg-gradient-to-r from-[#D32F2F] to-[#8E1418] text-white text-xs font-bold hover:opacity-95 disabled:opacity-60 transition-opacity flex items-center justify-center"
            >
              {signingOut ? 'Keluar...' : 'Keluar Akun'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}