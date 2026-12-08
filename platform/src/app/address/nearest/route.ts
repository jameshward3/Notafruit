import { nearestAddress } from '@/lib/address'
import { getClient } from '@/lib/payload'
import { clientKey, rateLimit } from '@/lib/ratelimit'

/** GET /address/nearest?lng=…&lat=… → the closest ZIP 07050 street address to a map pin, or null. Not logged. */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams
  const lng = Number(sp.get('lng')), lat = Number(sp.get('lat'))
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return Response.json({ address: null }, { status: 400 })
  const payload = await getClient()
  if (!(await rateLimit(payload, 'address-nearest', clientKey(req.headers), 120, 60)).allowed) {
    return Response.json({ address: null }, { status: 429, headers: { 'Retry-After': '60' } })
  }
  return Response.json({ address: await nearestAddress(payload, lng, lat) }, { headers: { 'Cache-Control': 'no-store' } })
}
