'use server'

import { createAdminClient } from '@/lib/supabase/admin'
import { requireAdminApi } from '@/lib/auth/rbac'

export interface StaffUser {
  id_pengguna: string
  username: string
  nama_lengkap: string
  role: 'Admin' | 'Kasir'
  status_aktif: boolean
  dibuat_pada: string
}

/** Ambil daftar seluruh pengguna staf (hanya Admin). */
export async function listUsers(): Promise<{
  users: StaffUser[]
  error: string | null
}> {
  const { errorResponse } = await requireAdminApi()

  if (errorResponse) {
    return { users: [], error: 'Tidak berwenang mengakses daftar pengguna.' }
  }

  const admin = createAdminClient()

  const { data, error } = await admin
    .from('pengguna')
    .select(
      'id_pengguna, username, nama_lengkap, role, status_aktif, dibuat_pada',
    )
    .order('nama_lengkap', { ascending: true })

  if (error) {
    return { users: [], error: error.message }
  }

  return { users: (data ?? []) as StaffUser[], error: null }
}

/** Nonaktifkan atau aktifkan kembali pengguna (hanya Admin, tidak bisa sendiri). */
export async function toggleUserStatus(
  id_pengguna: string,
  status_aktif: boolean,
): Promise<{ success: boolean; error: string | null }> {
  const { profile, errorResponse } = await requireAdminApi()

  if (errorResponse) {
    return { success: false, error: 'Tidak berwenang mengubah status pengguna.' }
  }

  if (id_pengguna === profile.id_pengguna) {
    return {
      success: false,
      error: 'Anda tidak dapat mengubah status akun Anda sendiri.',
    }
  }

  const admin = createAdminClient()

  const { error } = await admin
    .from('pengguna')
    .update({ status_aktif })
    .eq('id_pengguna', id_pengguna)

  if (error) {
    return { success: false, error: error.message }
  }

  return { success: true, error: null }
}

/** Ubah role pengguna (hanya Admin, tidak bisa menurunkan role sendiri). */
export async function updateUserRole(
  id_pengguna: string,
  role: 'Admin' | 'Kasir',
): Promise<{ success: boolean; error: string | null }> {
  const { profile, errorResponse } = await requireAdminApi()

  if (errorResponse) {
    return { success: false, error: 'Tidak berwenang mengubah role pengguna.' }
  }

  if (id_pengguna === profile.id_pengguna && role !== profile.role) {
    return {
      success: false,
      error: 'Anda tidak dapat mengubah role akun Anda sendiri.',
    }
  }

  const admin = createAdminClient()

  const { error } = await admin
    .from('pengguna')
    .update({ role })
    .eq('id_pengguna', id_pengguna)

  if (error) {
    return { success: false, error: error.message }
  }

  return { success: true, error: null }
}

/** Reset password pengguna lain (hanya Admin). Membuat password sementara acak. */
export async function resetUserPassword(
  id_pengguna: string,
): Promise<{ success: boolean; error: string | null; passwordSementara?: string }> {
  const { profile, errorResponse } = await requireAdminApi()

  if (errorResponse) {
    return { success: false, error: 'Tidak berwenang mereset password.' }
  }

  // Admin tidak boleh reset password akunnya sendiri melalui fitur ini
  if (id_pengguna === profile.id_pengguna) {
    return {
      success: false,
      error: 'Anda tidak dapat mereset password akun Anda sendiri.',
    }
  }

  const admin = createAdminClient()

  // Cek apakah pengguna target ada dan aktif
  const { data: target, error: targetError } = await admin
    .from('pengguna')
    .select('id_pengguna, nama_lengkap, status_aktif')
    .eq('id_pengguna', id_pengguna)
    .single()

  if (targetError || !target) {
    return { success: false, error: 'Pengguna target tidak ditemukan.' }
  }

  if (!target.status_aktif) {
    return {
      success: false,
      error: 'Tidak dapat mereset password akun yang nonaktif.',
    }
  }

  // Generate password sementara acak (12 karakter, alfanumerik + simbol)
  const charset =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*'
  let passwordSementara = ''
  for (let i = 0; i < 12; i++) {
    passwordSementara += charset.charAt(
      Math.floor(Math.random() * charset.length),
    )
  }

  // Set password di Supabase Auth (tersimpan sebagai hash, bukan plaintext)
  const { error: authError } = await admin.auth.admin.updateUserById(
    id_pengguna,
    { password: passwordSementara },
  )

  if (authError) {
    return { success: false, error: 'Gagal mereset password di sistem auth.' }
  }

  // Tandai wajib_ganti_password = TRUE di public.pengguna
  const { error: flagError } = await admin
    .from('pengguna')
    .update({ wajib_ganti_password: true })
    .eq('id_pengguna', id_pengguna)

  if (flagError) {
    return { success: false, error: 'Gagal menandai wajib ganti password.' }
  }

  return {
    success: true,
    error: null,
    passwordSementara,
  }
}
