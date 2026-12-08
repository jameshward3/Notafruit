import Link from 'next/link'
import { ConcernForm } from '@/components/ConcernForm'
import { Notice, PageBand } from '@/components/ui'
import { CONCERN_CATEGORIES, WARDS } from '@/lib/concernCategories'
import { getLocale, t, wardName } from '@/lib/i18n'
import { QUESTION_LABELS, type CodeReference } from '@/lib/concernQuestions'
import { getClient } from '@/lib/payload'
import { t311 } from '@/lib/strings311'
export async function generateMetadata() { return { title: t311(await getLocale()).reportTitle } }
export default async function Report({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const { category } = await searchParams
  const preset = CONCERN_CATEGORIES.some((c) => c.value === category) ? category : undefined
  const locale = await getLocale()
  const s = t311(locale), ws = t(locale)
  const wardLabels = Object.fromEntries(WARDS.map((w) => [w, wardName(ws, w)]))
  const services = (await (await getClient()).findGlobal({ slug: 'city-services', depth: 0 })) as { codeReferences?: CodeReference[] | null }
  const codeRefs = (services.codeReferences ?? []).map(({ match, citation, url }) => ({ match, citation, url }))
  return (<><PageBand eyebrow="Orange 311" title={s.reportTitle} /><div className="container section layout-side"><div>
    <Notice tone="warning" title={s.emergencyTitle}>{s.reportNotice}</Notice>
    <ConcernForm defaultCategory={preset} s={s} locale={locale} wardLabels={wardLabels} qLabels={QUESTION_LABELS[locale]} codeRefs={codeRefs} />
  </div><aside className="panel"><h2 style={{ fontSize: 'var(--fs-h3)' }}>{s.whatNext}</h2><p>{s.whatNext1}</p><p>{s.whatNext2}</p>
    <h2 style={{ fontSize: 'var(--fs-h3)' }}>{s.whatPublic}</h2><p>{s.whatPublicPre}<Link href="/311/requests">{s.whatPublicLink}</Link>{s.whatPublicPost}</p>
    <p><Link href="/311#lookup">{s.checkStatusLink}</Link></p></aside></div></>)
}
