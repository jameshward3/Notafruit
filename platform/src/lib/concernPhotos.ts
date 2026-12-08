/**
 * Resident concern photos: validated, re-encoded as JPEG (max 1600 px, EXIF orientation applied,
 * all metadata including GPS removed) and stored privately in civic.concern_photos.
 */
import { createHmac, timingSafeEqual } from 'node:crypto'
import type { Payload } from 'payload'
import sharp from 'sharp'
import { q } from './db'

export const MAX_PHOTOS = 3
export const MAX_PHOTO_BYTES = 10_000_000
export type Photo = { bytes: Buffer; width: number; height: number }

export async function processPhotos(files: File[]): Promise<{ ok: true; photos: Photo[] } | { ok: false; message: string; code: 'photosTooMany' | 'photoTooBig' | 'photoUnreadable'; name?: string }> {
  if (files.length > MAX_PHOTOS) return { ok: false, code: 'photosTooMany', message: `Attach at most ${MAX_PHOTOS} photos.` }
  const photos: Photo[] = []
  for (const f of files) {
    if (f.size > MAX_PHOTO_BYTES) return { ok: false, code: 'photoTooBig', name: f.name, message: `"${f.name}" is larger than 10 MB.` }
    try {
      // sharp drops all metadata unless asked to keep it; .rotate() applies EXIF orientation first.
      const { data, info } = await sharp(Buffer.from(await f.arrayBuffer()), { limitInputPixels: 50_000_000 })
        .rotate().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 80 })
        .toBuffer({ resolveWithObject: true })
      photos.push({ bytes: data, width: info.width, height: info.height })
    } catch {
      return { ok: false, code: 'photoUnreadable', name: f.name, message: `"${f.name}" is not a photo we can read. Use a JPEG, PNG or WebP image.` }
    }
  }
  return { ok: true, photos }
}

export async function savePhotos(payload: Payload, reference: string, photos: Photo[]) {
  const ids: number[] = []
  for (const p of photos) {
    const [row] = await q<{ id: number }>(payload,
      'INSERT INTO civic.concern_photos (reference, mime, bytes, size, width, height) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id',
      [reference, 'image/jpeg', p.bytes, p.bytes.length, p.width, p.height])
    ids.push(row.id)
  }
  return ids
}

export const photoIds = async (payload: Payload, reference: string) =>
  (await q<{ id: number }>(payload, 'SELECT id FROM civic.concern_photos WHERE reference=$1 ORDER BY id', [reference])).map((r) => r.id)

export const photoById = async (payload: Payload, id: number) =>
  (await q<{ mime: string; bytes: Buffer }>(payload, 'SELECT mime, bytes FROM civic.concern_photos WHERE id=$1', [id]))[0] ?? null

export const photosForEmail = async (payload: Payload, ids: number[]) =>
  (await q<{ id: number; bytes: Buffer }>(payload, 'SELECT id, bytes FROM civic.concern_photos WHERE id = ANY($1::int[]) ORDER BY id', [ids]))
    .map((r, i) => ({ filename: `photo-${i + 1}.jpg`, content: r.bytes, contentType: 'image/jpeg' }))

/** Signed photo link, put in the email the resident sends so its recipients can see the photos. */
export const photoToken = (id: number) => createHmac('sha256', process.env.PAYLOAD_SECRET ?? '').update(`concern-photo:${id}`).digest('base64url')
export const verifyPhotoToken = (id: number, token: string) => {
  const a = Buffer.from(photoToken(id)), b = Buffer.from(token ?? '')
  return a.length === b.length && timingSafeEqual(a, b)
}
export const photoUrl = (id: number) => `${process.env.PUBLIC_SITE_URL ?? 'http://localhost:3000'}/311/photos/${id}?t=${photoToken(id)}`
