import { ConcernForm } from '@/components/ConcernForm'
import { Notice, PageBand } from '@/components/ui'
export const metadata = { title: 'Report a concern' }
export default function Report() {
  return (<><PageBand eyebrow="Services" title="Report a concern" /><div className="container section layout-side"><div>
    <Notice tone="warning" title="Emergencies: call 911">This form is for non-emergency issues. Your report is emailed to the responsible City department and copied to your ward council member and the at-large council members. It is never published.</Notice>
    <ConcernForm />
  </div><aside className="panel"><h2 style={{ fontSize: 'var(--fs-h3)' }}>What happens next</h2><p>You receive a reference number immediately. Your report is emailed to the department responsible for that kind of problem, using the addresses in the City&apos;s public directory.</p><p>Your ward council member and the three at-large council members are copied, so your elected representatives can follow up.</p><p className="meta">Contact details you give are included so staff can reach you.</p></aside></div></>)
}
