'use client'

import { useState } from 'react'
import ProfileInfoModal from '@/components/auth/profile-info-modal'

export interface AkunPenggunaItem {
  id_pengguna: string
  nama_lengkap: string
  username: string
  role: 'admin' | 'kasir' | string
  status_aktif: boolean
}

interface KelolaAkunViewProps {
  accounts: AkunPenggunaItem[]
  currentUserId?: string
  signingOut?: boolean
  onOpenDrawer: () => void
  onLogout: () => void | Promise<void>
  onCreateAccount?: (payload: {
    nama_lengkap: string
    username: string
    password: string
    role: 'admin' | 'kasir'
  }) => Promise<void> | void
  onToggleRole?: (idPengguna: string, nextRole: 'admin' | 'kasir') => Promise<void> | void
  onToggleStatus?: (idPengguna: string, nextStatus: boolean) => Promise<void> | void
}

function normalizeRole(role: string): 'admin' | 'kasir' {
  const lower = role.trim().toLowerCase()
  return lower === 'kasir' ? 'kasir' : 'admin'
}

function formatRoleBadge(role: string): string {
  return normalizeRole(role) === 'kasir' ? 'Kasir' : 'Admin/Owner'
}

export default function KelolaAkunView({
  accounts,
  currentUserId,
  signingOut = false,
  onOpenDrawer,
  onLogout,
  onCreateAccount,
  onToggleRole,
  onToggleStatus,
}: KelolaAkunViewProps) {
  const [profileOpen, setProfileOpen] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [submittingCreate, setSubmittingCreate] = useState(false)

  const [namaLengkap, setNamaLengkap] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [roleBaru, setRoleBaru] = useState<'admin' | 'kasir'>('kasir')
  const [formError, setFormError] = useState<string | null>(null)

  const totalAkun = accounts.length
  const totalAktif = accounts.filter((a) => a.status_aktif).length

  async function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault()
    setFormError(null)

    if (!namaLengkap.trim() || !username.trim() || password.length < 6) {
      setFormError('Lengkapi nama lengkap, username, dan password minimal 6 karakter.')
      return
    }

    if (!onCreateAccount) {
      setCreateOpen(false)
      return
    }

    try {
      setSubmittingCreate(true)
      await onCreateAccount({
        nama_lengkap: namaLengkap.trim(),
        username: username.trim().replace(/^@+/, ''),
        password,
        role: roleBaru,
      })
      setNamaLengkap('')
      setUsername('')
      setPassword('')
      setRoleBaru('kasir')
      setCreateOpen(false)
    } catch {
      setFormError('Gagal menambahkan akun baru. Silakan coba lagi.')
    } finally {
      setSubmittingCreate(false)
    }
  }

  async function handleRoleChange(item: AkunPenggunaItem) {
    const nextRole: 'admin' | 'kasir' = normalizeRole(item.role) === 'admin' ? 'kasir' : 'admin'
    if (!onToggleRole) return
    try {
      setBusyId(item.id_pengguna)
      await onToggleRole(item.id_pengguna, nextRole)
    } finally {
      setBusyId(null)
    }
  }

  async function handleStatusChange(item: AkunPenggunaItem) {
    if (!onToggleStatus) return
    try {
      setBusyId(item.id_pengguna)
      await onToggleStatus(item.id_pengguna, !item.status_aktif)
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF6F5] text-zinc-900 pb-10">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#F2E3E0]">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onOpenDrawer}
              aria-label="Buka menu navigasi"
              className="w-9 h-9 rounded-xl border border-[#EFE0DD] bg-[#FFFDFC] hover:bg-[#FDF2F0] flex flex-col items-center justify-center gap-1 transition-colors"
            >
              <span className="w-4 h-0.5 bg-zinc-800 rounded-full" />
              <span className="w-4 h-0.5 bg-zinc-800 rounded-full" />
              <span className="w-4 h-0.5 bg-zinc-800 rounded-full" />
            </button>
            <span className="text-[17px] font-extrabold tracking-tight text-[#8E1418] truncate">
              Bakmie Al Ridha
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="h-9 px-3.5 rounded-full bg-gradient-to-r from-[#D32F2F] to-[#8E1418] text-white text-xs font-bold hover:opacity-95 transition-opacity shadow-sm"
            >
              + Tambah Akun
            </button>

            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              aria-label="Profil Admin"
              className="w-9 h-9 rounded-full bg-[#2C3E4C] flex items-center justify-center overflow-hidden ring-2 ring-red-100 shrink-0"
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="8.5" r="3.5" fill="#F3C6A5" />
                <path
                  d="M5.5 19.5C5.5 16.2 8.4 14 12 14C15.6 14 18.5 16.2 18.5 19.5"
                  fill="#1E293B"
                />
              </svg>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-4 space-y-4">
        {/* Hero Banner */}
        <section className="rounded-3xl bg-gradient-to-r from-[#D32F2F] via-[#B71C1C] to-[#8E1418] p-5 text-white shadow-md">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-red-100/90 font-semibold">
                Manajemen Staf & Akses
              </p>
              <h1 className="text-xl font-extrabold mt-0.5">Kelola Akun Pengguna</h1>
              <p className="text-xs text-red-100/90 mt-1">
                Daftar, atur role akses, dan kelola status aktif akun staf Bakmie Al Ridha.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="rounded-2xl bg-white/15 px-3 py-1.5 text-center">
                <div className="text-xs font-extrabold">{totalAktif}</div>
                <div className="text-[10px] text-red-100">Aktif</div>
              </div>
              <div className="rounded-2xl bg-white/15 px-3 py-1.5 text-center">
                <div className="text-xs font-extrabold">{totalAkun}</div>
                <div className="text-[10px] text-red-100">Total Akun</div>
              </div>
            </div>
          </div>
        </section>

        {/* Daftar Akun */}
        <section className="space-y-3">
          {accounts.length === 0 ? (
            <div className="rounded-3xl bg-white border border-[#F2E3E0] p-6 text-center text-xs text-[#7A6A68]">
              Belum ada akun pengguna terdaftar. Klik <strong>+ Tambah Akun</strong> untuk membuat akun baru.
            </div>
          ) : (
            accounts.map((item) => {
              const roleNorm = normalizeRole(item.role)
              const isSelf = currentUserId && item.id_pengguna === currentUserId
              const isBusy = busyId === item.id_pengguna

              return (
                <div
                  key={item.id_pengguna}
                  className="rounded-3xl bg-white border border-[#F2E3E0] p-4 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3.5"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-bold text-zinc-900 break-words">
                        {item.nama_lengkap}
                      </h2>

                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold ${
                          roleNorm === 'admin'
                            ? 'bg-[#FDECEC] text-[#C62828]'
                            : 'bg-[#EEF2F6] text-[#334155]'
                        }`}
                      >
                        {formatRoleBadge(item.role)}
                      </span>

                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold ${
                          item.status_aktif
                            ? 'bg-[#E3F5E8] text-[#1D7A36]'
                            : 'bg-[#EFECEB] text-[#6E6564]'
                        }`}
                      >
                        {item.status_aktif ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </div>

                    <p className="text-xs text-[#7A6A68] font-medium break-all">
                      @{item.username}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={Boolean(isBusy) || Boolean(isSelf)}
                      onClick={() => void handleRoleChange(item)}
                      className="h-9 px-3 rounded-full border border-[#EAD7D5] bg-[#FFFDFC] hover:bg-[#FDF3F2] disabled:opacity-45 text-zinc-800 text-xs font-bold transition-colors"
                    >
                      {roleNorm === 'admin' ? 'Jadikan Kasir' : 'Jadikan Admin'}
                    </button>

                    <button
                      type="button"
                      disabled={Boolean(isBusy) || Boolean(isSelf)}
                      onClick={() => void handleStatusChange(item)}
                      className={`h-9 px-3.5 rounded-full text-xs font-bold disabled:opacity-45 transition-colors ${
                        item.status_aktif
                          ? 'bg-[#FFF0F0] text-[#C62828] border border-[#F7D4D4] hover:bg-[#FFE3E3]'
                          : 'bg-[#E3F5E8] text-[#1D7A36] border border-[#C3E9CD] hover:bg-[#D2F0DA]'
                      }`}
                    >
                      {isBusy ? 'Menyimpan...' : item.status_aktif ? 'Nonaktifkan' : 'Aktifkan'}
                    </button>
                  </div>
                </div>
              )
            })
          )}
        </section>
      </main>

      {/* Modal Tambah Akun */}
      {createOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="tambah-akun-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          onClick={() => {
            if (!submittingCreate) setCreateOpen(false)
          }}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-white border border-[#F2E3E0] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-r from-[#D32F2F] to-[#8E1418] px-5 py-4 text-white flex items-center justify-between">
              <h2 id="tambah-akun-title" className="text-base font-bold">
                Tambah Akun Pengguna
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                disabled={submittingCreate}
                aria-label="Tutup form tambah akun"
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-xs font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={(e) => void handleCreateSubmit(e)} className="p-5 space-y-3.5 text-xs">
              {formError && (
                <p className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-[#C62828] font-medium">
                  {formError}
                </p>
              )}

              <div>
                <label className="block font-bold text-zinc-800 mb-1">Nama Lengkap</label>
                <input
                  type="text"
                  value={namaLengkap}
                  onChange={(e) => setNamaLengkap(e.target.value)}
                  placeholder="Contoh: Budi Santoso"
                  className="w-full h-10 rounded-xl border border-[#E5D5D2] px-3 text-zinc-900 focus:outline-none focus:border-[#C62828]"
                />
              </div>

              <div>
                <label className="block font-bold text-zinc-800 mb-1">Username</label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Contoh: kasir_bakmie2"
                  className="w-full h-10 rounded-xl border border-[#E5D5D2] px-3 text-zinc-900 focus:outline-none focus:border-[#C62828]"
                />
              </div>

              <div>
                <label className="block font-bold text-zinc-800 mb-1">Password Awal</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full h-10 rounded-xl border border-[#E5D5D2] px-3 text-zinc-900 focus:outline-none focus:border-[#C62828]"
                />
              </div>

              <div>
                <label className="block font-bold text-zinc-800 mb-1">Role Akses</label>
                <select
                  value={roleBaru}
                  onChange={(e) => setRoleBaru(e.target.value as 'admin' | 'kasir')}
                  className="w-full h-10 rounded-xl border border-[#E5D5D2] px-3 text-zinc-900 bg-white focus:outline-none focus:border-[#C62828]"
                >
                  <option value="kasir">Kasir</option>
                  <option value="admin">Admin/Owner</option>
                </select>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  disabled={submittingCreate}
                  className="h-10 px-4 rounded-full border border-[#EAD7D5] text-zinc-700 font-bold hover:bg-zinc-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submittingCreate}
                  className="h-10 px-5 rounded-full bg-gradient-to-r from-[#D32F2F] to-[#8E1418] text-white font-bold hover:opacity-95 disabled:opacity-60"
                >
                  {submittingCreate ? 'Menyimpan...' : 'Simpan Akun'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Informasi Akun Login */}
      <ProfileInfoModal
        open={profileOpen}
        fallbackRole="admin"
        signingOut={signingOut}
        onClose={() => setProfileOpen(false)}
        onLogout={onLogout}
      />
    </div>
  )
}