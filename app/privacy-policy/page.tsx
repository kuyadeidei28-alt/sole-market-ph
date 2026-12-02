import Link from "next/link";

export const metadata = {
  title: "Privacy Policy | SOLE MARKET PH",
  description: "How SOLE MARKET PH collects, uses, stores, and protects personal information."
};

const sections = [
  ["1. About this policy", <>This Privacy Policy explains how SOLE MARKET PH (the “Platform”) handles information when you browse the marketplace, create an account, publish a listing, contact a seller, join community features, submit a report, or apply for seller verification or a paid seller subscription.</>],
  ["2. Information we may collect", <><ul><li><b>Account information:</b> email address and account identifiers used to create and secure your account.</li><li><b>Seller profile information:</b> display name, location, bio, and Messenger or other contact link that you choose to publish.</li><li><b>Marketplace information:</b> listing title, brand, category, size, price, description, product photographs, seller details, and listing status.</li><li><b>Seller verification information:</b> seller type, legal name, phone number, email, address, Facebook URL, business name and registration type, plus government ID and, where applicable, business registration documents and verification results.</li><li><b>Subscription and payment evidence:</b> subscription selection, payment method, amount, reference number, receipt or proof-of-payment file, and review status.</li><li><b>Safety and support information:</b> listing reports, reasons, descriptions, administrative notes, and communications you send to us.</li><li><b>Referral information:</b> referral codes, invitation relationships, and commission or payout records where the referral program is used.</li><li><b>Technical information:</b> information generated when the website or app is accessed, such as device, browser, diagnostic, security, and log information, to the extent made available by our hosting and service providers.</li><li><b>Anonymous usage analytics:</b> a random session identifier stored for the current browser session, page paths, marketplace search terms, product interactions, and event timestamps. These analytics are not linked to your name, email address, IP address, or account ID.</li></ul></>],
  ["3. How we use information", <>We use information to operate accounts; display listings and seller profiles; connect buyers and sellers; review seller verification requests; manage subscriptions and payment evidence; administer referrals; respond to reports and suspicious activity; prevent fraud and abuse; maintain security; troubleshoot and improve the Platform; measure aggregate visits, searches, and product interactions through anonymous session-based analytics; and comply with applicable legal obligations.</>],
  ["4. What is public and what is private", <>Approved product listings and the seller profile/contact details you choose to publish may be visible to visitors. A Messenger link is intended to let buyers contact the seller directly and may take you to a third-party service. Government IDs, business documents, payment evidence, private account details, and internal review notes are not intended for public display and should be accessible only to authorized personnel and service providers who need them to operate the Platform.</>],
  ["5. Sharing and service providers", <>We do not sell personal information. We may process or disclose information to service providers that host the website, database, authentication, file storage, and deployment infrastructure (including Supabase and Vercel as used by the Platform); to third-party services you choose to use, such as Facebook or Messenger; to authorized administrators for verification, payment review, safety, and support; and where required to comply with law, protect users, or address fraud and security incidents. Service providers may process information in locations outside the Philippines.</>],
  ["6. Storage, security, and retention", <>We use access controls and technical safeguards intended to protect information. Private verification documents and payment evidence should be stored in restricted storage and accessed only for legitimate review purposes. No online service can guarantee absolute security. We retain information for as long as needed to provide the Platform, maintain account and transaction records, resolve disputes, enforce our terms, meet legal obligations, and protect the Platform. Retention periods depend on the type of information and applicable requirements. When information is no longer needed, we will take reasonable steps to delete or de-identify it, subject to lawful retention requirements and technical backups.</>],
  ["7. Your choices and rights", <>Depending on applicable law, you may request access to, correction of, or deletion of personal information, object to or restrict certain processing, or withdraw consent where processing is based on consent. Some information may need to be retained for legal, security, fraud-prevention, accounting, or dispute-resolution purposes. You may also update profile details through available account settings and remove or edit listings where those controls are provided.</>],
  ["8. Account deletion", <>You may request deletion of your account and associated personal information. Some records may be retained where required or permitted by law, including records needed for payment reconciliation, fraud prevention, security, or disputes. See our <Link href="/account-deletion">Account Deletion page</Link> for the current request process. Account deletion does not automatically delete information held by Facebook, Messenger, banks, or other third parties.</>],
  ["9. Children", <>The Platform is not designed to knowingly collect personal information from children without appropriate authorization. If you believe a child has provided personal information improperly, contact the Platform so the matter can be reviewed.</>],
  ["10. Third-party services and links", <>Links to Messenger, Facebook, payment services, or other third-party websites are governed by those providers’ own privacy policies and terms. We do not control their independent data practices.</>],
  ["11. Changes to this policy", <>We may update this policy as the Platform changes or legal requirements develop. The revised version will be published on this page with an updated effective date. Continued use after an update means the revised policy applies to future use, subject to applicable law.</>],
  ["12. Contact and privacy requests", <>For privacy questions or requests, use the official SOLE MARKET PH support channel published by the Platform. Before app-store submission, the Platform must publish and maintain a dedicated support contact that users can access without signing in.</>]
];

export default function PrivacyPolicyPage() {
  return (
    <main className="privacy-page">
      <div className="privacy-shell">
        <nav className="privacy-nav" aria-label="Page navigation">
          <Link href="/" className="privacy-back">← <span>SOLE MARKET PH</span></Link>
          <span className="privacy-nav-label">POLICIES &amp; LEGAL</span>
        </nav>
        <header className="privacy-hero">
          <div className="privacy-eyebrow"><span className="privacy-eyebrow-mark" /> LEGAL &amp; PRIVACY</div>
          <h1>Privacy Policy</h1>
          <p className="privacy-intro">Your privacy matters. Learn what information SOLE MARKET PH handles, why it is used, and the choices available to you.</p>
          <div className="privacy-effective">
            <span className="privacy-effective-icon">▦</span>
            <span><small>EFFECTIVE DATE</small><strong>November 28, 2026</strong></span>
          </div>
          <div className="privacy-hero-glow" aria-hidden="true" />
        </header>
        <div className="privacy-content-layout">
          <aside className="privacy-aside">
            <div className="privacy-aside-card">
              <span className="privacy-aside-kicker">IN THIS POLICY</span>
              <strong>12 sections</strong>
              <p>Information about how the platform handles your data.</p>
              <div className="privacy-aside-rule" />
              <span className="privacy-aside-foot">SOLE MARKET PH</span>
            </div>
          </aside>
          <article className="privacy-article">
            {sections.map(([heading,body], index) => (
              <section key={heading as string} className="privacy-section">
                <div className="privacy-section-number">{String(index + 1).padStart(2,"0")}</div>
                <div className="privacy-section-body">
                  <h2>{heading as string}</h2>
                  <div className="privacy-prose">{body}</div>
                </div>
              </section>
            ))}
          </article>
        </div>
        <footer className="privacy-footer">
          <span>SOLE MARKET PH</span>
          <span>Privacy &amp; platform information</span>
        </footer>
      </div>

    </main>
  );
}
