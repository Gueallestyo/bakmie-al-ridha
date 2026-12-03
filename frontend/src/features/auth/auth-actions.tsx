'use server'

import { createServerClient } from '@/lib/supabase/server'
import { createClient } from '@supabase/supabase-js'
import { redirect } from 'next/navigation'

function getServiceSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!url || !serviceKey) {
    throw new Error('Konfigurasi Supabase URL atau Service Role Key belum lengkap.')
  }

  return createClient(url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  })
}

export async function signIn(formData: FormData) {
  const email = String(formData.get('email') ?? '').trim().toLowerCase()
  const password = String(formData.get('password') ?? '')

  if (email.length > 255) {
    return { error: 'Email terlalu panjang.' }
  }
  if (!email || !password) {
    return { error: 'Email dan password wajib diisi.' }
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  if (!emailRegex.test(email)) {
    return { error: 'Format email tidak valid.' }
  }

  const supabase = await createServerClient()

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  })

  if (error) {
    return { error: mapAuthError(error) }
  }

  if (!data.user) {
    return { error: 'Gagal masuk. Silakan coba lagi.' }
  }

  const { data: profile, error: profileError } = await supabase
    .from('pengguna')
    .select('role, status_aktif, wajib_ganti_password')
    .eq('id_pengguna', data.user.id)
    .single()

  if (profileError || !profile) {
    await supabase.auth.signOut()
    return {
      error:
        'Akun tidak memiliki profil staf yang valid. Silakan hubungi Admin atau Owner.',
    }
  }

  if (!profile.status_aktif) {
    await supabase.auth.signOut()
    return {
      error:
        'Akun tidak aktif. Silakan hubungi Admin atau Owner untuk mengaktifkan akun Anda.',
    }
  }

  if (profile.wajib_ganti_password === true) {
    redirect('/auth/ganti-password')
  }

  if (profile.role === 'Admin') {
    redirect('/admin')
  }
  redirect('/kasir')
}

export async function gantiPassword({
  passwordBaru,
  konfirmasiPassword,
}: {
  passwordBaru: string
  konfirmasiPassword: string
}): Promise<{ success: boolean; error: string | null }> {
  if (!passwordBaru || !konfirmasiPassword) {
    return { success: false, error: 'Password baru dan konfirmasi wajib diisi.' }
  }
  if (passwordBaru !== konfirmasiPassword) {
    return { success: false, error: 'Konfirmasi password tidak cocok.' }
  }
  if (passwordBaru.length < 6) {
    return { success: false, error: 'Password baru minimal 6 karakter.' }
  }

  const supabase = await createServerClient()

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return {
      success: false,
      error: 'Sesi tidak valid atau sudah berakhir. Silakan login ulang.',
    }
  }

  const { error: updateError } = await supabase.auth.updateUser({
    password: passwordBaru,
  })

  if (updateError) {
    const rawMsg = updateError.message?.toLowerCase() ?? ''
    if (rawMsg.includes('same password') || rawMsg.includes('different from')) {
      return {
        success: false,
        error: 'Password baru harus berbeda dari password sebelumnya.',
      }
    }
    if (rawMsg.includes('weak') || rawMsg.includes('at least')) {
      return {
        success: false,
        error:
          'Password baru tidak memenuhi ketentuan keamanan. Gunakan minimal 6 karakter.',
      }
    }
    return {
      success: false,
      error: updateError.message || 'Gagal memperbarui password. Silakan coba lagi.',
    }
  }

  try {
    const adminSupabase = getServiceSupabase()

    const { data: updatedProfile, error: flagError } = await adminSupabase
      .from('pengguna')
      .update({ wajib_ganti_password: false })
      .eq('id_pengguna', user.id)
      .select('wajib_ganti_password')
      .single()

    if (flagError || updatedProfile?.wajib_ganti_password !== false) {
      console.error('Gagal update wajib_ganti_password:', flagError)
      return {
        success: false,
        error:
          'Password berhasil diubah, tetapi gagal memperbarui status akun. Periksa izin akses profil lalu coba lagi.',
      }
    }
  } catch (err) {
    console.error('Error service client saat update profil:', err)
    return {
      success: false,
      error:
        'Password berhasil diubah, tetapi konfigurasi server untuk memperbarui status akun belum siap.',
    }
  }

  try {
    await supabase.auth.signOut()
  } catch (signOutErr) {
    console.error('Sign out setelah ganti password gagal:', signOutErr)
  }

  return { success: true, error: null }
}

export async function signOut() {
  const supabase = await createServerClient()
  await supabase.auth.signOut()
  redirect('/auth/login')
}

export async function getSession() {
  const supabase = await createServerClient()
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()

  if (error || !user) {
    return null
  }

  return { user }
}

export async function getProfile(userId: string) {
  const supabase = await createServerClient()
  const { data } = await supabase
    .from('pengguna')
    .select('role, status_aktif, nama_lengkap, username, wajib_ganti_password')
    .eq('id_pengguna', userId)
    .single()
  return data
}

function mapAuthError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error)
  const lower = message.toLowerCase()
  if (
    lower.includes('invalid login') ||
    lower.includes('user not found') ||
    lower.includes('email not confirmed')
  ) {
    return 'Email atau password salah. Silakan coba lagi.'
  }
  if (
    lower.includes('network') ||
    lower.includes('fetch') ||
    lower.includes('connection')
  ) {
    return 'Gagal terhubung ke server. Silakan periksa koneksi internet Anda.'
  }
  return 'Terjadi kesalahan saat masuk. Silakan coba lagi.'
}