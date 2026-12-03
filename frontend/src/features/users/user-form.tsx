'use client'

import { useState } from 'react'

export interface UserFormData {
  nama_lengkap: string
  username: string
  email: string
  password: string
  role: 'Admin' | 'Kasir'
}

type Mode = 'create' | 'edit'

interface Props {
  mode?: Mode
  initialData?: {
    nama_lengkap: string
    username: string
    email: string
    role: 'Admin' | 'Kasir'
    status_aktif: boolean
  }
  onSuccess?: () => void
  onError?: (message: string) => void
}

export default function UserForm({
  mode = 'create',
  initialData,
  onSuccess,
  onError,
}: Props) {
  const [form, setForm] = useState<UserFormData>({
    nama_lengkap: initialData?.nama_lengkap ?? '',
    username: initialData?.username ?? '',
    email: initialData?.email ?? '',
    password: mode === 'create' ? '' : '',
    role: initialData?.role ?? 'Kasir',
  })
  const [loading, setLoading] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)

  function validate(): string | null {
    if (!form.nama_lengkap.trim()) {
      return 'Nama lengkap wajib diisi.'
    }
    if (form.nama_lengkap.trim().length > 100) {
      return 'Nama lengkap maksimal 100 karakter.'
    }
    if (!form.username.trim()) {
      return 'Username wajib diisi.'
    }
    if (form.username.trim().length > 50) {
      return 'Username maksimal 50 karakter.'
    }
    if (!form.email.trim()) {
      return 'Email wajib diisi.'
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(form.email)) {
      return 'Format email tidak valid.'
    }
    if (mode === 'create' && (!form.password || form.password.length < 6)) {
      return 'Password minimal 6 karakter.'
    }
    if (form.role !== 'Admin' && form.role !== 'Kasir') {
      return "Role harus 'Admin' atau 'Kasir'."
    }
    return null
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setServerError(null)

    const validationError = validate()
    if (validationError) {
      setServerError(validationError)
      onError?.(validationError)
      return
    }

    setLoading(true)

    try {
      const res = await fetch('/api/admin/users', {
        method: mode === 'create' ? 'POST' : 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nama_lengkap: form.nama_lengkap.trim(),
          username: form.username.trim(),
          email: form.email.trim(),
          ...(mode === 'create' ? { password: form.password } : {}),
          role: form.role,
        }),
      })

      const result = await res.json()

      if (!res.ok) {
        const errMsg = result.error || 'Gagal menyimpan data pengguna.'
        setServerError(errMsg)
        onError?.(errMsg)
        setLoading(false)
        return
      }

      onSuccess?.()
    } catch {
      const errMsg = 'Terjadi kesalahan jaringan. Silakan coba lagi.'
      setServerError(errMsg)
      onError?.(errMsg)
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex items-center justify-between border-b border-[#F2E3E0] pb-3">
        <div>
          <p className="text-[11px] uppercase tracking-wider text-[#C62828] font-bold">
            Formulir Akun
          </p>
          <h3 className="text-base font-extrabold text-zinc-900">
            {mode === 'create' ? 'Tambah Akun Staf' : 'Ubah Akun Staf'}
          </h3>
        </div>
      </div>

      {serverError && (
        <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs font-medium">
          {serverError}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-xs">
        <div>
          <label className="block font-bold text-zinc-800 mb-1">
            Nama Lengkap
          </label>
          <input
            value={form.nama_lengkap}
            onChange={(e) =>
              setForm({ ...form, nama_lengkap: e.target.value })
            }
            className="w-full h-10 px-3 border border-[#E5D5D2] rounded-xl bg-[#FFFCFC] text-zinc-900 focus:ring-2 focus:ring-red-200 focus:border-[#C62828] outline-none"
            placeholder="Contoh: Budi Santoso"
          />
        </div>

        <div>
          <label className="block font-bold text-zinc-800 mb-1">
            Username
          </label>
          <input
            value={form.username}
            onChange={(e) => setForm({ ...form, username: e.target.value })}
            className="w-full h-10 px-3 border border-[#E5D5D2] rounded-xl bg-[#FFFCFC] text-zinc-900 focus:ring-2 focus:ring-red-200 focus:border-[#C62828] outline-none"
            placeholder="budi.santoso"
          />
        </div>

        <div className="md:col-span-2">
          <label className="block font-bold text-zinc-800 mb-1">
            Email
          </label>
          <input
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            type="email"
            className="w-full h-10 px-3 border border-[#E5D5D2] rounded-xl bg-[#FFFCFC] text-zinc-900 focus:ring-2 focus:ring-red-200 focus:border-[#C62828] outline-none"
            placeholder="budi@bakmiealridha.com"
          />
        </div>

        {mode === 'create' && (
          <div>
            <label className="block font-bold text-zinc-800 mb-1">
              Password Awal
            </label>
            <input
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              type="password"
              className="w-full h-10 px-3 border border-[#E5D5D2] rounded-xl bg-[#FFFCFC] text-zinc-900 focus:ring-2 focus:ring-red-200 focus:border-[#C62828] outline-none"
              placeholder="••••••"
            />
            <p className="text-[11px] text-[#7A6A68] mt-1">
              Minimal 6 karakter
            </p>
          </div>
        )}

        <div>
          <label className="block font-bold text-zinc-800 mb-1">
            Role
          </label>
          <select
            value={form.role}
            onChange={(e) =>
              setForm({
                ...form,
                role: e.target.value as 'Admin' | 'Kasir',
              })
            }
            className="w-full h-10 px-3 border border-[#E5D5D2] rounded-xl bg-white text-zinc-900 focus:ring-2 focus:ring-red-200 focus:border-[#C62828] outline-none"
          >
            <option value="Kasir">Kasir</option>
            <option value="Admin">Admin</option>
          </select>
        </div>
      </div>

      <div className="flex gap-2 pt-2">
        <button
          type="submit"
          disabled={loading}
          className="flex-1 h-10 px-4 rounded-full shadow-sm text-xs font-bold text-white bg-gradient-to-r from-[#D32F2F] to-[#8E1418] hover:opacity-95 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
        >
          {loading ? 'Menyimpan…' : 'Simpan'}
        </button>
        <button
          type="button"
          onClick={() => onSuccess?.()}
          className="h-10 px-4 rounded-full border border-[#EAD7D5] bg-white text-xs font-bold text-zinc-700 hover:bg-zinc-50 transition-colors"
        >
          Batal
        </button>
      </div>
    </form>
  )
}