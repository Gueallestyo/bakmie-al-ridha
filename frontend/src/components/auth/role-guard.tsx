'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { createBrowserClient } from '@supabase/ssr'
import { canAccessAdmin, canAccessKasir } from '@/lib/auth/role-permissions'
import AuthLoading from '@/components/auth/auth-loading'
import AksesDitolakView from '@/features/auth/akses-ditolak-view'

interface RoleGuardProps {
  role: 'admin' | 'kasir'
  children: ReactNode
}

export default function RoleGuard({ role, children }: RoleGuardProps) {
  const router = useRouter()
  const [authorized, setAuthorized] = useState(false)
  const [checking, setChecking] = useState(true)
  const [userRole, setUserRole] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    async function verify() {
      const supabase = createBrowserClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      )

      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!active) return

      if (!user) {
        router.replace('/auth/login')
        return
      }

      const { data: profile } = await supabase
        .from('pengguna')
        .select('role, status_aktif')
        .eq('id_pengguna', user.id)
        .single()

      if (!active) return

      if (!profile || profile.status_aktif === false) {
        router.replace('/auth/login')
        return
      }

      const allowed =
        role === 'admin'
          ? canAccessAdmin(profile.role)
          : canAccessKasir(profile.role)

      if (!allowed) {
        setUserRole(profile.role ?? null)
        setAuthorized(false)
        setChecking(false)
        return
      }

      setUserRole(profile.role ?? null)
      setAuthorized(true)
      setChecking(false)
    }

    verify()

    return () => {
      active = false
    }
  }, [role, router])

  if (checking) {
    return <AuthLoading />
  }

  if (!authorized) {
    const isKasir = userRole?.toLowerCase() === 'kasir'
    const isAdmin = userRole?.toLowerCase() === 'admin'

    return (
      <AksesDitolakView
        title="Akses Ditolak"
        roleLabel={userRole ?? undefined}
        description={
          role === 'admin'
            ? 'Halaman Dashboard Admin hanya dapat diakses oleh akun dengan role Admin.'
            : 'Halaman ini tidak dapat diakses dengan role akun Anda saat ini.'
        }
        backHref={isKasir ? '/kasir' : isAdmin ? '/admin' : '/auth/login'}
        backLabel={
          isKasir
            ? 'Kembali ke Halaman Kasir'
            : isAdmin
              ? 'Kembali ke Dashboard Admin'
              : 'Ke Halaman Login'
        }
      />
    )
  }

  return <>{children}</>
}