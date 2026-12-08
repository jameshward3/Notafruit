import { PageBand } from '@/components/ui'
export const metadata = { title: 'Privacy' }
export default function Privacy() {
  return (<><PageBand eyebrow="Privacy" title="Privacy information" /><div className="container section prose">
    <p>This page describes how this prototype handles information. The City&rsquo;s official privacy policy must be reviewed and adopted before public launch.</p>
    <h2>What we collect</h2>
    <ul>
      <li><strong>Address lookups:</strong> sent to the configured address service to find coordinates, used once, and not stored. Raw addresses are not logged or sent to analytics.</li>
      <li><strong>Concern reports:</strong> saved here for review, with any contact details, photos and map pin you give. We prepare an email to the responsible City department, copying your ward and at-large council members, and you send it from your own email account; this site does not send it for you. The email contains private links to your photos and the exact spot you marked. The public 311 map shows only the category, block (never the house number), ward, status and dates. Your name, contact details, description and photos are never published. Photos are re-encoded with location data removed. Anyone who knows your phone number can see that requests exist under it (category, status, date and a partly hidden reference); the full details need the complete reference number.</li>
      <li><strong>Email updates:</strong> only after you confirm. Every email includes an unsubscribe link. We never import or buy mailing lists.</li>
      <li><strong>Abuse prevention:</strong> forms are rate-limited using a one-way hash of your network address, kept for a short window.</li>
    </ul>
    <h2>Cookies</h2><p>A language preference cookie remembers whether you chose English or Spanish. Staff sign-in cookies apply only to the staff site.</p>
    <h2>Other sites</h2><p>Payments, permits and some records are handled by separate City systems with their own terms. We tell you before you leave.</p>
  </div></>)
}
