import { Suspense, type ComponentProps, type ReactNode } from 'react'
import { cookies } from 'next/headers'
import { connection } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import RoleGuard from '@/components/auth/role-guard'
import AuthLoading from '@/components/auth/auth-loading'
import InputPesananView from '@/features/kasir/input-pesanan-view'

type BaseRole = ComponentProps<typeof RoleGuard>['role']

function KasirAccessGuard({
  role,
  children,
}: {
  role: BaseRole | 'kasir-or-admin'
  children: ReactNode
}) {
  const mappedRole: BaseRole = role === 'kasir-or-admin' ? 'kasir' : role
  return <RoleGuard role={mappedRole}>{children}</RoleGuard>
}

async function resolveCurrentUserRole(): Promise<'admin' | 'kasir'> {
  try {
    const cookieStore = await cookies()
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll()
          },
          setAll(cookiesToSet) {
            try {
              cookiesToSet.forEach(({ name, value, options }) => {
                cookieStore.set(name, value, options)
              })
            } catch {
              // Diabaikan di Server Component saat cookie bersifat read-only
            }
          },
        },
      },
    )

    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) return 'kasir'

    const { data: profile } = await supabase
      .from('pengguna')
      .select('role')
      .eq('id_pengguna', user.id)
      .single()

    return profile?.role?.toLowerCase() === 'admin' ? 'admin' : 'kasir'
  } catch {
    return 'kasir'
  }
}

async function KasirPageContent() {
  await connection()
  const resolvedRole = await resolveCurrentUserRole()

  return (
    <KasirAccessGuard role="kasir-or-admin">
      <InputPesananView userRole={resolvedRole} />
    </KasirAccessGuard>
  )
}

export default function KasirPage() {
  return (
    <Suspense fallback={<AuthLoading />}>
      <KasirPageContent />
    </Suspense>
  )
}