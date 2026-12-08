import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Notice, PageBand } from '@/components/ui'
import { getLocale } from '@/lib/i18n'
import { getClient } from '@/lib/payload'
import { stopUpdates, verifyStopToken } from '@/lib/residentNotify'
import { fmt } from '@/lib/strings'
import { t311 } from '@/lib/strings311'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Orange 311', robots: { index: false } }

/** Signed link from a resident update. Stopping takes a button press, so link scanners in mail clients cannot do it. */
async function stop(form: FormData) {
  'use server'
  const ref = String(form.get('ref') ?? ''), tok = String(form.get('t') ?? '')
  if (!verifyStopToken(ref, tok)) redirect('/311/stop-updates')
  await stopUpdates(await getClient(), ref)
  redirect(`/311/stop-updates?ref=${encodeURIComponent(ref)}&done=1`)
}

export default async function StopUpdates({ searchParams }: { searchParams: Promise<{ ref?: string; t?: string; done?: string }> }) {
  const { ref = '', t = '', done } = await searchParams
  const s = t311(await getLocale())
  return (<><PageBand eyebrow="Orange 311" title={s.updates} /><div className="container section">
    {done ? <Notice title={s.stopTitle}>{fmt(s.stopBody, { ref })}</Notice>
      : !verifyStopToken(ref, t) ? <Notice tone="warning" title={s.stopBad}>{s.checkStatusLink}: <Link href="/311#lookup">/311</Link></Notice>
      : <form action={stop}><input type="hidden" name="ref" value={ref} /><input type="hidden" name="t" value={t} />
          <button className="btn" type="submit">{fmt(s.stopButton, { ref })}</button></form>}
  </div></>)
}
