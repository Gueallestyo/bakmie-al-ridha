import { requireAdminApi } from '@/lib/auth/rbac'
import { createAdminClient } from '@/lib/supabase/admin'

const ALLOWED_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
])

const MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024 // 2 MB

function sanitizeBaseName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50) || 'menu-image'
}

function getExtension(mimeType: string, originalName: string): string {
  if (mimeType === 'image/png') return 'png'
  if (mimeType === 'image/webp') return 'webp'
  if (mimeType === 'image/jpeg' || mimeType === 'image/jpg') return 'jpg'
  const parts = originalName.split('.')
  const ext = parts.length > 1 ? parts.pop()?.toLowerCase() : 'jpg'
  return ext && ['jpg', 'jpeg', 'png', 'webp'].includes(ext) ? ext : 'jpg'
}

export async function POST(request: Request) {
  const { errorResponse } = await requireAdminApi()
  if (errorResponse) {
    return errorResponse
  }

  try {
    const formData = await request.formData()
    const file = formData.get('file')

    if (!(file instanceof File)) {
      return Response.json(
        { error: 'File gambar wajib dipilih.' },
        { status: 400 },
      )
    }

    if (!ALLOWED_TYPES.has(file.type)) {
      return Response.json(
        { error: 'Format gambar harus JPG, PNG, atau WEBP.' },
        { status: 400 },
      )
    }

    if (file.size <= 0 || file.size > MAX_FILE_SIZE_BYTES) {
      return Response.json(
        { error: 'Ukuran gambar maksimal 2 MB.' },
        { status: 400 },
      )
    }

    const ext = getExtension(file.type, file.name)
    const base = sanitizeBaseName(file.name.replace(/\.[^/.]+$/, ''))
    const filePath = `menus/${Date.now()}-${base}.${ext}`

    const arrayBuffer = await file.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)

    const admin = createAdminClient()
    const { error: uploadError } = await admin.storage
      .from('menu-images')
      .upload(filePath, buffer, {
        contentType: file.type,
        upsert: false,
      })

    if (uploadError) {
      return Response.json(
        { error: `Gagal mengunggah gambar: ${uploadError.message}` },
        { status: 500 },
      )
    }

    const { data: publicData } = admin.storage
      .from('menu-images')
      .getPublicUrl(filePath)

    return Response.json(
      {
        publicUrl: publicData.publicUrl,
        path: filePath,
      },
      { status: 201 },
    )
  } catch {
    return Response.json(
      { error: 'Terjadi kesalahan saat mengunggah gambar.' },
      { status: 500 },
    )
  }
}