import { getSession, getProfile } from '@/features/auth/auth-actions'
import { redirect } from 'next/navigation'

export default async function SessionGuard({
  children,
  redirectIfAuthenticated = false,
  redirectToIfNotAuthenticated,
  allowWhenMustChangePassword = false,
}: {
  children: React.ReactNode
  redirectIfAuthenticated?: boolean
  redirectToIfNotAuthenticated?: string
  allowWhenMustChangePassword?: boolean
}) {
  const session = await getSession()

  if (session) {
    const profile = await getProfile(session.user.id)

    if (profile && profile.status_aktif) {
      if (profile.wajib_ganti_password === true) {
        if (!allowWhenMustChangePassword) {
          redirect('/auth/ganti-password')
        }
        return <>{children}</>
      }

      if (redirectIfAuthenticated) {
        if (profile.role === 'Admin') {
          redirect('/admin')
        }
        redirect('/kasir')
      }
    }

    return <>{children}</>
  }

  if (redirectToIfNotAuthenticated) {
    redirect(redirectToIfNotAuthenticated)
  }

  return <>{children}</>
}