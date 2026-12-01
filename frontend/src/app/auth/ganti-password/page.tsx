import { Suspense } from 'react'
import { connection } from 'next/server'
import SessionGuard from '@/components/auth/session-guard'
import AuthLoading from '@/components/auth/auth-loading'
import GantiPasswordForm from '@/features/auth/ganti-password-form'

async function GantiPasswordContent() {
  await connection()

  return (
    <SessionGuard
      redirectIfAuthenticated={false}
      allowWhenMustChangePassword
    >
      <GantiPasswordForm />
    </SessionGuard>
  )
}

export default function GantiPasswordPage() {
  return (
    <Suspense fallback={<AuthLoading />}>
      <GantiPasswordContent />
    </Suspense>
  )
}