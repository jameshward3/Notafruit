import Link from 'next/link'
import { ConcernForm } from '@/components/ConcernForm'
import { Notice, PageBand } from '@/components/ui'
import { CONCERN_CATEGORIES } from '@/lib/concernCategories'
export const metadata = { title: 'Report a concern' }
export default async function Report({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const { category } = await searchParams
  const preset = CONCERN_CATEGORIES.some((c) => c.value === category) ? category : undefined
  return (<><PageBand eyebrow="Orange 311" title="Report a concern" /><div className="container section layout-side"><div>
    <Notice tone="warning" title="Emergencies: call 911">This form is for non-emergency issues. Your report is emailed to the responsible City department and copied to your ward council member and the at-large council members.</Notice>
    <ConcernForm defaultCategory={preset} />
  </div><aside className="panel"><h2 style={{ fontSize: 'var(--fs-h3)' }}>What happens next</h2><p>You receive a reference number immediately. Your report is emailed to the department responsible for that kind of problem, using the addresses in the City&apos;s public directory.</p><p>Your ward council member and the three at-large council members are copied, so your elected representatives can follow up.</p>
    <h2 style={{ fontSize: 'var(--fs-h3)' }}>What is public</h2><p>The <Link href="/311/requests">311 request map</Link> shows the category, the block (never the house number), the ward, the status and the dates. Your name, contact details, description and photos are never published.</p>
    <p><Link href="/311#lookup">Check the status of a request</Link></p></aside></div></>)
}
