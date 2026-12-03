'use client'

import { useEffect, useState } from 'react'
import { listUsers, toggleUserStatus, updateUserRole, resetUserPassword } from './user-actions'

export interface StaffUser {
  id_pengguna: string
  username: string
  nama_lengkap: string
  role: 'Admin' | 'Kasir'
  status_aktif: boolean
  dibuat_pada: string
}

interface Props {
  currentUserId: string
  onRefresh?: () => void
}

export default function UserTable({ currentUserId, onRefresh }: Props) {
  const [users, setUsers] = useState<StaffUser[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState<Set<string>>(new Set())

  // Pop-up aksi akun (untuk mobile list maupun klik akun)
  const [actionTarget, setActionTarget] = useState<StaffUser | null>(null)

  // Dialog Reset Password
  const [resetOpen, setResetOpen] = useState(false)
  const [resetTarget, setResetTarget] = useState<StaffUser | null>(null)
  const [resetPassword, setResetPassword] = useState<string | null>(null)
  const [resetError, setResetError] = useState<string | null>(null)
  const [resetInfo, setResetInfo] = useState<string | null>(null)

  useEffect(() => {
    loadUsers()
  }, [onRefresh])

  async function loadUsers() {
    setLoading(true)
    setError(null)
    const { users: data, error: err } = await listUsers()
    if (err) {
      setError(err)
    } else {
      setUsers(data)
    }
    setLoading(false)
  }

  async function handleToggleStatus(user: StaffUser) {
    if (saving.has(user.id_pengguna)) return
    setSaving((prev) => new Set([...prev, user.id_pengguna]))

    const { success, error: err } = await toggleUserStatus(
      user.id_pengguna,
      !user.status_aktif,
    )

    setSaving((prev) => {
      const next = new Set(prev)
      next.delete(user.id_pengguna)
      return next
    })

    if (!success) {
      setError(err ?? 'Gagal mengubah status pengguna.')
      return
    }

    setActionTarget(null)
    onRefresh?.()
    loadUsers()
  }

  async function handleChangeRole(user: StaffUser, newRole: 'Admin' | 'Kasir') {
    if (saving.has(user.id_pengguna)) return
    setSaving((prev) => new Set([...prev, user.id_pengguna]))

    const { success, error: err } = await updateUserRole(
      user.id_pengguna,
      newRole,
    )

    setSaving((prev) => {
      const next = new Set(prev)
      next.delete(user.id_pengguna)
      return next
    })

    if (!success) {
      setError(err ?? 'Gagal mengubah role pengguna.')
      return
    }

    setActionTarget(null)
    onRefresh?.()
    loadUsers()
  }

  async function handleResetPassword(user: StaffUser) {
    setResetError(null)
    setResetInfo(null)
    setActionTarget(null)

    const { success, error, passwordSementara } = await resetUserPassword(
      user.id_pengguna,
    )

    if (!success) {
      setResetError(error ?? 'Gagal mereset password.')
      return
    }

    setResetTarget(user)
    setResetPassword(passwordSementara ?? null)
    setResetInfo(
      `Password sementara untuk ${user.nama_lengkap} telah dibuat. Berikan langsung kepada pengguna.`,
    )
    setResetOpen(true)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <p className="text-xs font-bold text-[#8E1418]">Memuat daftar pengguna…</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs font-medium">
        {error}
      </div>
    )
  }

  const activeTarget =
    actionTarget ? users.find((u) => u.id_pengguna === actionTarget.id_pengguna) ?? actionTarget : null

  return (
    <>
      {/* TAMPILAN MOBILE: List Nama Lengkap -> Klik memunculkan Pop-up Pilihan Aksi */}
      <div className="md:hidden space-y-2.5">
        {users.map((user) => {
          const isSaving = saving.has(user.id_pengguna)
          return (
            <button
              key={user.id_pengguna}
              type="button"
              onClick={() => setActionTarget(user)}
              className="w-full text-left rounded-2xl border border-[#F2E3E0] bg-[#FFFCFC] hover:bg-[#FDF5F4] active:scale-[0.99] p-3.5 transition-all flex items-center justify-between gap-3"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-bold text-zinc-900 truncate">
                    {user.nama_lengkap}
                  </span>
                  {user.id_pengguna === currentUserId && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-zinc-100 text-zinc-600">
                      Anda
                    </span>
                  )}
                </div>

                <p className="text-xs text-[#7A6A68] truncate">
                  @{user.username}
                </p>

                <div className="flex items-center gap-1.5 pt-0.5">
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                      user.role === 'Admin'
                        ? 'bg-[#FDECEC] text-[#C62828]'
                        : 'bg-[#EEF2F6] text-[#334155]'
                    }`}
                  >
                    {user.role}
                  </span>

                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                      user.status_aktif
                        ? 'bg-[#E3F5E8] text-[#1D7A36]'
                        : 'bg-[#EFECEB] text-[#6E6564]'
                    }`}
                  >
                    {isSaving ? 'Menyimpan…' : user.status_aktif ? 'Aktif' : 'Nonaktif'}
                  </span>
                </div>
              </div>

              <span className="w-8 h-8 rounded-full bg-[#FDF0EE] text-[#8E1418] flex items-center justify-center text-sm font-bold shrink-0">
                ›
              </span>
            </button>
          )
        })}

        {users.length === 0 && (
          <div className="py-6 text-center text-[#7A6A68] text-xs font-medium">
            Tidak ada data pengguna.
          </div>
        )}
      </div>

      {/* TAMPILAN DESKTOP: Tabel Penuh */}
      <div className="hidden md:block bg-white rounded-2xl border border-[#F2E3E0] overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#FDF6F5] border-b border-[#F2E3E0]">
              <th className="px-4 py-3 text-xs font-bold text-[#7A6A68] uppercase tracking-wider">
                Nama Lengkap
              </th>
              <th className="px-4 py-3 text-xs font-bold text-[#7A6A68] uppercase tracking-wider">
                Username
              </th>
              <th className="px-4 py-3 text-xs font-bold text-[#7A6A68] uppercase tracking-wider">
                Role
              </th>
              <th className="px-4 py-3 text-xs font-bold text-[#7A6A68] uppercase tracking-wider">
                Status
              </th>
              <th className="px-4 py-3 text-xs font-bold text-[#7A6A68] uppercase tracking-wider">
                Aksi
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F6ECEA]">
            {users.map((user) => (
              <tr key={user.id_pengguna} className="hover:bg-[#FFFDFC]">
                <td className="px-4 py-3 text-sm font-semibold text-zinc-900">
                  {user.nama_lengkap}
                </td>
                <td className="px-4 py-3 text-sm text-[#7A6A68]">
                  @{user.username}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-full text-xs font-bold ${
                      user.role === 'Admin'
                        ? 'bg-[#FDECEC] text-[#C62828]'
                        : 'bg-[#EEF2F6] text-[#334155]'
                    }`}
                  >
                    {user.role}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-full text-xs font-bold ${
                      user.status_aktif
                        ? 'bg-[#E3F5E8] text-[#1D7A36]'
                        : 'bg-[#EFECEB] text-[#6E6564]'
                    }`}
                  >
                    {user.status_aktif ? 'Aktif' : 'Nonaktif'}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleStatus(user)}
                      disabled={saving.has(user.id_pengguna)}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${
                        user.status_aktif
                          ? 'bg-[#FFF0F0] text-[#C62828] hover:bg-[#FFE3E3]'
                          : 'bg-[#E3F5E8] text-[#1D7A36] hover:bg-[#D2F0DA]'
                      }`}
                    >
                      {saving.has(user.id_pengguna)
                        ? '…'
                        : user.status_aktif
                          ? 'Nonaktifkan'
                          : 'Aktifkan'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleChangeRole(
                          user,
                          user.role === 'Admin' ? 'Kasir' : 'Admin',
                        )
                      }
                      disabled={saving.has(user.id_pengguna)}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${
                        user.role === 'Admin'
                          ? 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                          : 'bg-[#FDECEC] text-[#C62828] hover:bg-[#FBDADA]'
                      }`}
                    >
                      {saving.has(user.id_pengguna)
                        ? '…'
                        : user.role === 'Admin'
                          ? 'Turunkan ke Kasir'
                          : 'Naikkan ke Admin'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResetPassword(user)}
                      disabled={saving.has(user.id_pengguna)}
                      className="px-3 py-1.5 rounded-full text-xs font-bold transition-colors bg-orange-50 text-orange-700 hover:bg-orange-100"
                    >
                      Reset Password
                    </button>
                    {user.id_pengguna === currentUserId && (
                      <span className="ml-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-zinc-100 text-zinc-500">
                        Anda
                      </span>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {users.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-[#7A6A68] text-sm">
                  Tidak ada data pengguna.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pop-up Pilihan Aksi Akun Saat Nama/Item Diklik */}
      {activeTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="akun-aksi-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[1px] p-4"
          onClick={() => {
            if (!saving.has(activeTarget.id_pengguna)) {
              setActionTarget(null)
            }
          }}
        >
          <div
            className="w-full max-w-[380px] rounded-3xl bg-white shadow-2xl border border-[#F2E3E0] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-r from-[#D32F2F] via-[#B71C1C] to-[#8E1418] px-5 pt-5 pb-5 text-white relative">
              <button
                type="button"
                onClick={() => setActionTarget(null)}
                disabled={saving.has(activeTarget.id_pengguna)}
                aria-label="Tutup pilihan akun"
                className="absolute right-4 top-4 w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center text-xs font-bold disabled:opacity-50"
              >
                ✕
              </button>

              <p className="text-[11px] uppercase tracking-wider text-red-100/85 font-semibold">
                Opsi Kelola Akun
              </p>
              <h2
                id="akun-aksi-modal-title"
                className="text-lg font-extrabold leading-snug mt-0.5 pr-8 break-words"
              >
                {activeTarget.nama_lengkap}
              </h2>
              <p className="text-xs text-red-100/90 mt-0.5">
                @{activeTarget.username}
              </p>

              <div className="flex items-center gap-2 mt-2.5">
                <span className="px-2.5 py-0.5 rounded-full bg-white/15 text-[11px] font-bold text-white">
                  {activeTarget.role}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-white/15 text-[11px] font-bold text-white">
                  {activeTarget.status_aktif ? 'Aktif' : 'Nonaktif'}
                </span>
              </div>
            </div>

            <div className="p-5 space-y-2.5">
              <button
                type="button"
                disabled={saving.has(activeTarget.id_pengguna)}
                onClick={() => void handleToggleStatus(activeTarget)}
                className={`w-full h-10 rounded-full text-xs font-bold transition-colors disabled:opacity-50 ${
                  activeTarget.status_aktif
                    ? 'bg-[#FFF0F0] text-[#C62828] border border-[#F7D4D4] hover:bg-[#FFE3E3]'
                    : 'bg-[#E3F5E8] text-[#1D7A36] border border-[#C3E9CD] hover:bg-[#D2F0DA]'
                }`}
              >
                {saving.has(activeTarget.id_pengguna)
                  ? 'Memproses…'
                  : activeTarget.status_aktif
                    ? 'Nonaktifkan Akun'
                    : 'Aktifkan Akun'}
              </button>

              <button
                type="button"
                disabled={saving.has(activeTarget.id_pengguna)}
                onClick={() =>
                  void handleChangeRole(
                    activeTarget,
                    activeTarget.role === 'Admin' ? 'Kasir' : 'Admin',
                  )
                }
                className="w-full h-10 rounded-full border border-[#EAD7D5] bg-white hover:bg-[#FDF6F5] text-zinc-900 text-xs font-bold transition-colors disabled:opacity-50"
              >
                {saving.has(activeTarget.id_pengguna)
                  ? 'Memproses…'
                  : activeTarget.role === 'Admin'
                    ? 'Turunkan ke Kasir'
                    : 'Naikkan ke Admin'}
              </button>

              <button
                type="button"
                disabled={saving.has(activeTarget.id_pengguna)}
                onClick={() => void handleResetPassword(activeTarget)}
                className="w-full h-10 rounded-full bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-200 text-xs font-bold transition-colors disabled:opacity-50"
              >
                Reset Password
              </button>

              <button
                type="button"
                disabled={saving.has(activeTarget.id_pengguna)}
                onClick={() => setActionTarget(null)}
                className="w-full h-10 rounded-full bg-gradient-to-r from-[#D32F2F] to-[#8E1418] text-white text-xs font-bold hover:opacity-95 transition-opacity disabled:opacity-50"
              >
                Batal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dialog Reset Password */}
      {resetOpen && resetTarget && resetPassword && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center"
          onClick={() => setResetOpen(false)}
        >
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={(e) => e.stopPropagation()}
          />
          <div
            className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl border border-[#F2E3E0] p-6 mx-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-extrabold text-zinc-900 mb-3">
              Reset Password Berhasil
            </h2>

            {resetError && (
              <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs font-medium mb-3">
                {resetError}
              </div>
            )}

            {resetInfo && (
              <p className="text-xs text-[#7A6A68] mb-3">{resetInfo}</p>
            )}

            <div className="bg-orange-50 border border-orange-200 rounded-2xl p-4 mb-4">
              <p className="text-xs font-bold text-orange-800 mb-1">
                Password Sementara
              </p>
              <div className="flex items-center justify-between gap-2">
                <span className="text-base font-mono font-bold text-zinc-900 truncate">
                  {resetPassword}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(resetPassword ?? '')
                    setResetInfo('Password disalin ke papan klip.')
                  }}
                  className="px-3 py-1 rounded-full bg-white border border-orange-200 text-xs font-bold text-orange-700 hover:bg-orange-100 shrink-0"
                  title="Salin password"
                >
                  Salin
                </button>
              </div>
              <p className="text-xs text-orange-700 mt-1.5">
                Berikan password ini langsung kepada pengguna. Pengguna wajib
                mengganti password setelah login.
              </p>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setResetOpen(false)
                  setResetTarget(null)
                  setResetPassword(null)
                  setResetError(null)
                  setResetInfo(null)
                }}
                className="w-full h-10 rounded-full text-xs font-bold text-white bg-gradient-to-r from-[#D32F2F] to-[#8E1418] hover:opacity-95 transition-opacity"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}