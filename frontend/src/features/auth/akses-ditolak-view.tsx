'use client'

import Link from 'next/link'

interface AksesDitolakViewProps {
  title?: string
  description?: string
  roleLabel?: string
  backHref?: string
  backLabel?: string
}

export default function AksesDitolakView({
  title = 'Akses Ditolak',
  description = 'Akun Anda tidak memiliki izin untuk mengakses halaman Dashboard Admin.',
  roleLabel,
  backHref = '/kasir',
  backLabel = 'Kembali ke Halaman Kasir',
}: AksesDitolakViewProps) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-zinc-100 px-4 py-8">
      <div className="w-full max-w-[430px] rounded-[28px] overflow-hidden shadow-lg border border-zinc-200 bg-white">
        <div className="relative overflow-hidden bg-gradient-to-b from-[#8F1D18] via-[#B91C1C] to-[#DC2626] rounded-b-[28px]">
          <div className="relative flex flex-col items-center justify-center pt-10 pb-8 px-6 text-center">
            <div
              aria-hidden="true"
              className="w-14 h-14 mb-3 rounded-2xl bg-black/20 flex items-center justify-center text-2xl select-none"
            >
              🔒
            </div>
            <h1 className="text-2xl font-bold text-white tracking-tight">
              {title}
            </h1>
            <p className="text-[#FECACA] text-sm mt-1">
              Bakmie Al-Ridha
            </p>
          </div>
        </div>

        <div className="bg-white px-6 pt-7 pb-8 text-center">
          {roleLabel && (
            <div className="mb-4 inline-flex items-center rounded-full bg-red-50 border border-red-200 px-3.5 py-1 text-xs font-semibold text-red-700">
              Role aktif: {roleLabel}
            </div>
          )}

          <p className="text-sm text-zinc-700 leading-relaxed">
            {description}
          </p>
          <p className="mt-2 text-xs text-zinc-500">
            Jika Anda merasa seharusnya memiliki akses, silakan hubungi Admin atau Owner.
          </p>

          <div className="mt-6 flex flex-col gap-2.5">
            <Link
              href={backHref}
              className="w-full h-11 flex items-center justify-center rounded-full text-sm font-bold text-white bg-gradient-to-r from-[#B91C1C] to-[#DC2626] hover:from-[#8F1D18] hover:to-[#B91C1C] shadow-sm transition-all"
            >
              {backLabel}
            </Link>

            <Link
              href="/auth/login"
              className="w-full h-11 flex items-center justify-center rounded-full border border-zinc-300 bg-white text-sm font-semibold text-zinc-700 hover:bg-zinc-50 transition-colors"
            >
              Kembali ke Halaman Login
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}