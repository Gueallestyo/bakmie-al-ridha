import { Suspense } from 'react'
import { connection } from 'next/server'
import SessionGuard from '@/components/auth/session-guard'
import AuthLoading from '@/components/auth/auth-loading'

async function HomeContent() {
  await connection()

  return (
    <SessionGuard
      redirectIfAuthenticated
      redirectToIfNotAuthenticated="/auth/login"
    >
      <p className="min-h-screen flex items-center justify-center bg-zinc-50 p-4">
        Mengalihkan ke halaman masuk…
      </p>
    </SessionGuard>
  )
}

export default function Home() {
  return (
    <Suspense fallback={<AuthLoading />}>
      <HomeContent />
    </Suspense>
  )
}