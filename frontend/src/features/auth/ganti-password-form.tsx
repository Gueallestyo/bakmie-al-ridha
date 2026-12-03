'use client'

import { useState } from 'react'
import { gantiPassword, signOut } from '@/features/auth/auth-actions'

export default function GantiPasswordForm() {
  const [passwordBaru, setPasswordBaru] = useState('')
  const [konfirmasiPassword, setKonfirmasiPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [leavingToLogin, setLeavingToLogin] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (loading || leavingToLogin) return

    setError(null)
    setInfo(null)

    if (!passwordBaru || !konfirmasiPassword) {
      setError('Password baru dan konfirmasi wajib diisi.')
      return
    }
    if (passwordBaru !== konfirmasiPassword) {
      setError('Konfirmasi password tidak cocok.')
      return
    }
    if (passwordBaru.length < 6) {
      setError('Password baru minimal 6 karakter.')
      return
    }

    setLoading(true)
    try {
      const result = await gantiPassword({
        passwordBaru,
        konfirmasiPassword,
      })

      if (!result.success) {
        const msg = result.error ?? 'Gagal mengganti password.'
        const isRateLimited =
          msg.toLowerCase().includes('rate limit') || msg.includes('429')
        setError(
          isRateLimited
            ? 'Terlalu banyak permintaan ke server autentikasi. Tunggu sekitar 30–60 detik lalu coba lagi.'
            : msg,
        )
        setLoading(false)
        return
      }

      setLeavingToLogin(true)
      setLoading(false)
      setInfo('Password berhasil diganti. Mengarahkan ke halaman login...')

      window.location.assign('/auth/login')
    } catch {
      setError('Terjadi kesalahan saat mengganti password.')
      setLoading(false)
      setLeavingToLogin(false)
    }
  }

  async function handleBackToLogin() {
    if (loading || leavingToLogin) return
    setLeavingToLogin(true)
    setError(null)
    await signOut()
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-zinc-100 px-4 py-8">
      <div className="w-full max-w-[430px] rounded-[28px] overflow-hidden shadow-lg border border-zinc-200 bg-white">
        <div className="relative overflow-hidden bg-gradient-to-b from-[#8F1D18] via-[#B91C1C] to-[#DC2626] rounded-b-[28px]">
          <div className="relative flex flex-col items-center justify-center pt-10 pb-8 px-6 text-center">
            <div
              aria-hidden="true"
              className="w-12 h-12 mb-2.5 rounded-2xl bg-black/20 flex items-center justify-center text-2xl select-none"
            >
              🔑
            </div>
            <h1 className="text-2xl font-bold text-white tracking-tight">
              Ganti Password
            </h1>
            <p className="text-[#FECACA] text-sm mt-1">
              Buat password baru untuk akun Anda
            </p>
          </div>
        </div>

        <div className="bg-white px-6 pt-8 pb-8">
          {error && (
            <div
              role="alert"
              className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm font-medium"
            >
              {error}
            </div>
          )}

          {info && (
            <div
              role="status"
              className="mb-4 p-3 rounded-xl bg-green-50 border border-green-200 text-green-800 text-sm font-medium"
            >
              {info}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="password-baru"
                className="block text-sm font-semibold text-zinc-800 mb-2"
              >
                Password Baru
              </label>
              <input
                id="password-baru"
                name="passwordBaru"
                type="password"
                value={passwordBaru}
                onChange={(e) => setPasswordBaru(e.target.value)}
                autoComplete="new-password"
                spellCheck={false}
                required
                disabled={loading || leavingToLogin}
                style={{
                  color: '#000000',
                  WebkitTextFillColor: '#000000',
                  backgroundColor: '#ffffff',
                }}
                className="w-full h-12 pl-4 border border-zinc-300 rounded-full bg-white text-black placeholder:text-zinc-400 focus:ring-2 focus:ring-red-600 focus:border-red-500 outline-none transition-all disabled:opacity-60"
                placeholder="••••••••"
              />
              <p className="text-[11px] text-zinc-500 mt-1.5 px-1">
                Minimal 6 karakter
              </p>
            </div>

            <div>
              <label
                htmlFor="konfirmasi-password"
                className="block text-sm font-semibold text-zinc-800 mb-2"
              >
                Konfirmasi Password Baru
              </label>
              <input
                id="konfirmasi-password"
                name="konfirmasiPassword"
                type="password"
                value={konfirmasiPassword}
                onChange={(e) => setKonfirmasiPassword(e.target.value)}
                autoComplete="new-password"
                spellCheck={false}
                required
                disabled={loading || leavingToLogin}
                style={{
                  color: '#000000',
                  WebkitTextFillColor: '#000000',
                  backgroundColor: '#ffffff',
                }}
                className="w-full h-12 pl-4 border border-zinc-300 rounded-full bg-white text-black placeholder:text-zinc-400 focus:ring-2 focus:ring-red-600 focus:border-red-500 outline-none transition-all disabled:opacity-60"
                placeholder="••••••••"
              />
            </div>

            <button
              type="submit"
              disabled={loading || leavingToLogin}
              className="w-full h-12 flex items-center justify-center border border-transparent rounded-full shadow-sm text-sm font-bold text-white bg-gradient-to-r from-[#B91C1C] to-[#DC2626] hover:from-[#8F1D18] hover:to-[#B91C1C] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-600 disabled:opacity-60 disabled:cursor-not-allowed transition-all"
            >
              {loading || leavingToLogin ? (
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>{leavingToLogin ? 'Mengalihkan…' : 'Mengubah…'}</span>
                </div>
              ) : (
                'Simpan Password Baru'
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-zinc-500">
            Kembali ke{' '}
            <button
              type="button"
              onClick={() => void handleBackToLogin()}
              disabled={loading || leavingToLogin}
              className="text-red-600 hover:text-red-700 font-medium underline underline-offset-2 disabled:opacity-50"
            >
              {leavingToLogin ? 'Mengalihkan…' : 'halaman login'}
            </button>
          </p>
        </div>
      </div>
    </div>
  )
}