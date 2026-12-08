/** Photo ids for one request (admin thumbnails). Signed-in staff only. */
import { headers } from 'next/headers'
import { photoIds } from '@/lib/concernPhotos'
import { getClient, staffUser } from '@/lib/payload'

export const dynamic = 'force-dynamic'
const priv = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' }

export async function GET(req: Request) {
  if (!(await staffUser(await headers()))) return Response.json({ error: 'Sign in as staff.' }, { status: 401, headers: priv })
  const ref = new URL(req.url).searchParams.get('ref') ?? ''
  return Response.json({ ids: await photoIds(await getClient(), ref.slice(0, 40)) }, { headers: priv })
}
