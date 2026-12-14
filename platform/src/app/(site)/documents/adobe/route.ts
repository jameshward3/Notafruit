import { adobeDownloadUrl, adobeShareUrl, streamDoc } from '@/lib/docs'

/**
 * GET /documents/adobe?u=<acrobat.adobe.com share link> — streams a Council document the Clerk
 * shared on Adobe from this origin, so it can be shown in the page. Other URLs are refused.
 */
export async function GET(req: Request) {
  const share = adobeShareUrl(new URL(req.url).searchParams.get('u') ?? '')
  if (!share) return new Response('Not found', { status: 404 })
  const file = await adobeDownloadUrl(share)
  if (!file) return new Response('This document could not be retrieved from the Clerk’s file share. Please try again later.', { status: 502, headers: { 'Cache-Control': 'no-store' } })
  return streamDoc(file, 'council-document.pdf')
}
