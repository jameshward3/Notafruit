/**
 * One concern photo: for signed-in staff, or with the signed link from the email the resident sent.
 * Never listed or published anywhere.
 */
import { headers } from 'next/headers'
import { photoById, verifyPhotoToken } from '@/lib/concernPhotos'
import { getClient, staffUser } from '@/lib/payload'

export const dynamic = 'force-dynamic'
const priv = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' }

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const token = new URL(req.url).searchParams.get('t')
  const signed = !!token && /^\d+$/.test(id) && verifyPhotoToken(Number(id), token)
  if (!signed && !(await staffUser(await headers()))) return new Response('Sign in as staff to view photos.', { status: 401, headers: priv })
  const photo = /^\d+$/.test(id) ? await photoById(await getClient(), Number(id)) : null
  if (!photo) return new Response('Not found', { status: 404, headers: priv })
  return new Response(new Uint8Array(photo.bytes), { headers: { ...priv, 'Content-Type': photo.mime } })
}
