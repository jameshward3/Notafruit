/** One concern photo. Signed-in staff only; residents' photos are never public. */
import { headers } from 'next/headers'
import { photoById } from '@/lib/concernPhotos'
import { getClient, staffUser } from '@/lib/payload'

export const dynamic = 'force-dynamic'
const priv = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' }

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await staffUser(await headers()))) return new Response('Sign in as staff to view photos.', { status: 401, headers: priv })
  const { id } = await params
  const photo = /^\d+$/.test(id) ? await photoById(await getClient(), Number(id)) : null
  if (!photo) return new Response('Not found', { status: 404, headers: priv })
  return new Response(new Uint8Array(photo.bytes), { headers: { ...priv, 'Content-Type': photo.mime } })
}
