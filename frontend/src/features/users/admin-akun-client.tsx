'use client'

import { useState } from 'react'
import { signOut } from '@/features/auth/auth-actions'
import UserForm from '@/features/users/user-form'
import UserTable from '@/features/users/user-table'
import ProfileInfoModal from '@/components/auth/profile-info-modal'

interface AdminAkunClientProps {
  onOpenDrawer?: () => void
}

export default function AdminAkunClient({ onOpenDrawer }: AdminAkunClientProps) {
  const [showForm, setShowForm] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)
  const [profileOpen, setProfileOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const [feedbackError, setFeedbackError] = useState<string | null>(null)

  async function handleLogout() {
    try {
      setSigningOut(true)
      await signOut()
    } finally {
      setSigningOut(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF6F5] text-zinc-900 pb-10">
      {/* Top Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#F2E3E0]">
        <div className="max-w-4xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {onOpenDrawer && (
              <button
                type="button"
                onClick={onOpenDrawer}
                aria-label="Buka menu navigasi"
                className="w-9 h-9 rounded-xl border border-[#EFE0DD] bg-[#FFFDFC] hover:bg-[#FDF2F0] flex flex-col items-center justify-center gap-1 transition-colors shrink-0"
              >
                <span className="w-4 h-0.5 bg-zinc-800 rounded-full" />
                <span className="w-4 h-0.5 bg-zinc-800 rounded-full" />
                <span className="w-4 h-0.5 bg-zinc-800 rounded-full" />
              </button>
            )}
            <span className="text-[17px] font-extrabold tracking-tight text-[#8E1418] truncate">
              Bakmie Al Ridha
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setFeedbackError(null)
                setShowForm((prev) => !prev)
              }}
              className="h-9 px-3.5 rounded-full bg-gradient-to-r from-[#D32F2F] to-[#8E1418] text-white text-xs font-bold hover:opacity-95 transition-opacity shadow-sm"
            >
              {showForm ? 'Tutup Form' : '+ Tambah Akun'}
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

      <main className="max-w-4xl mx-auto px-4 pt-4 space-y-4">
        {/* Banner Gradasi Merah */}
        <section className="rounded-3xl bg-gradient-to-r from-[#D32F2F] via-[#B71C1C] to-[#8E1418] p-5 text-white shadow-md">
          <p className="text-[11px] uppercase tracking-wider text-red-100/90 font-semibold">
            Manajemen Staf & Akses
          </p>
          <h1 className="text-xl font-extrabold mt-0.5">Kelola Akun Pengguna</h1>
          <p className="text-xs text-red-100/90 mt-1">
            Daftar, ubah role, dan nonaktifkan akun staf Bakmie Al-Ridha.
          </p>
        </section>

        {feedbackError && (
          <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs font-semibold text-[#C62828] flex items-center justify-between gap-2">
            <span>{feedbackError}</span>
            <button
              type="button"
              onClick={() => setFeedbackError(null)}
              className="text-[11px] underline font-bold"
            >
              Tutup
            </button>
          </div>
        )}

        {/* Form Tambah Akun (logika asli UserForm tetap utuh) */}
        {showForm && (
          <section className="rounded-3xl bg-white border border-[#F2E3E0] p-4 shadow-xs">
            <UserForm
              mode="create"
              onSuccess={() => {
                setShowForm(false)
                setRefreshKey((prev) => prev + 1)
              }}
              onError={(message) => {
                setFeedbackError(message)
              }}
            />
          </section>
        )}

        {/* Daftar Akun (logika asli UserTable tetap utuh, dengan scroll horizontal aman di layar kecil) */}
        <section className="rounded-3xl bg-white border border-[#F2E3E0] p-3 sm:p-4 shadow-xs overflow-x-auto">
          <UserTable key={refreshKey} currentUserId="" />
        </section>
      </main>

      {/* Modal Informasi Akun & Keluar */}
      <ProfileInfoModal
        open={profileOpen}
        fallbackRole="admin"
        signingOut={signingOut}
        onClose={() => setProfileOpen(false)}
        onLogout={handleLogout}
      />
    </div>
  )
}