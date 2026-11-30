import Link from "next/link";

export const metadata = {
  title: "Privacy Policy | SOLE MARKET PH",
  description: "How SOLE MARKET PH collects, uses, stores, and protects personal information."
};

const sections = [
  ["1. About this policy", <>This Privacy Policy explains how SOLE MARKET PH (the “Platform”) handles information when you browse the marketplace, create an account, publish a listing, contact a seller, join community features, submit a report, or apply for seller verification or a paid seller subscription.</>],
  ["2. Information we may collect", <><ul><li><b>Account information:</b> email address and account identifiers used to create and secure your account.</li><li><b>Seller profile information:</b> display name, location, bio, and Messenger or other contact link that you choose to publish.</li><li><b>Marketplace information:</b> listing title, brand, category, size, price, description, product photographs, seller details, and listing status.</li><li><b>Seller verification information:</b> seller type, legal name, phone number, email, address, Facebook URL, business name and registration type, plus government ID and, where applicable, business registration documents and verification results.</li><li><b>Subscription and payment evidence:</b> subscription selection, payment method, amount, reference number, receipt or proof-of-payment file, and review status.</li><li><b>Safety and support information:</b> listing reports, reasons, descriptions, administrative notes, and communications you send to us.</li><li><b>Referral information:</b> referral codes, invitation relationships, and commission or payout records where the referral program is used.</li><li><b>Technical information:</b> information generated when the website or app is accessed, such as device, browser, diagnostic, security, and log information, to the extent made available by our hosting and service providers.</li></ul></>],
  ["3. How we use information", <>We use information to operate accounts; display listings and seller profiles; connect buyers and sellers; review seller verification requests; manage subscriptions and payment evidence; administer referrals; respond to reports and suspicious activity; prevent fraud and abuse; maintain security; troubleshoot and improve the Platform; and comply with applicable legal obligations.</>],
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
      <style jsx>{`
        .privacy-page{min-height:100vh;background:linear-gradient(180deg,#f3f7fd 0%,#f8faff 48%,#f3f7fd 100%);color:#17243a;padding:30px 18px 64px;box-sizing:border-box}
        .privacy-shell{max-width:1120px;margin:0 auto}
        .privacy-nav{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:30px}
        .privacy-back{display:inline-flex;align-items:center;gap:8px;text-decoration:none;color:#075ce5;font-size:15px;font-weight:800}
        .privacy-nav-label{font-size:10px;letter-spacing:1.6px;font-weight:900;color:#8091a8}
        .privacy-hero{position:relative;overflow:hidden;padding:40px 42px 34px;border:1px solid #d5e4f7;border-radius:24px;background:linear-gradient(120deg,#fff 0%,#f0f6ff 65%,#e3efff 100%);box-shadow:0 12px 34px rgba(24,65,120,.07);margin-bottom:24px}
        .privacy-eyebrow{display:flex;align-items:center;gap:9px;font-size:10px;font-weight:900;letter-spacing:2px;color:#1269c7}
        .privacy-eyebrow-mark{width:7px;height:7px;border-radius:50%;background:#0875ec;box-shadow:0 0 0 4px rgba(8,117,236,.12)}
        .privacy-hero h1{position:relative;z-index:1;font-size:clamp(34px,5vw,52px);line-height:1.06;letter-spacing:-1.8px;margin:17px 0 12px;color:#14233b}
        .privacy-intro{position:relative;z-index:1;max-width:700px;margin:0;color:#5b6c83;font-size:16px;line-height:1.75}
        .privacy-effective{position:relative;z-index:1;display:inline-flex;align-items:center;gap:12px;margin-top:24px;padding:11px 16px;border:1px solid #d6e5f8;border-radius:13px;background:rgba(255,255,255,.8)}
        .privacy-effective-icon{display:grid;place-items:center;width:34px;height:34px;border-radius:10px;background:#e6f1ff;color:#1269c7;font-size:18px}
        .privacy-effective small{display:block;color:#8191a7;font-size:9px;letter-spacing:1.2px;font-weight:900;margin-bottom:2px}
        .privacy-effective strong{display:block;color:#263a56;font-size:13px}
        .privacy-hero-glow{position:absolute;right:-70px;top:-130px;width:390px;height:390px;border:1px solid rgba(8,117,236,.1);border-radius:50%;box-shadow:0 0 0 35px rgba(8,117,236,.025),0 0 0 75px rgba(8,117,236,.02);pointer-events:none}
        .privacy-content-layout{display:grid;grid-template-columns:210px minmax(0,1fr);gap:20px;align-items:start}
        .privacy-aside-card{position:sticky;top:20px;padding:22px;border:1px solid #dce6f2;border-radius:18px;background:#fff;box-shadow:0 6px 20px rgba(24,65,120,.045)}
        .privacy-aside-kicker{display:block;color:#8292a8;font-size:9px;letter-spacing:1.5px;font-weight:900;margin-bottom:12px}
        .privacy-aside-card strong{display:block;color:#14233b;font-size:21px;letter-spacing:-.5px}
        .privacy-aside-card p{color:#718198;font-size:12px;line-height:1.6;margin:8px 0 18px}
        .privacy-aside-rule{height:3px;border-radius:5px;background:linear-gradient(90deg,#0875ec,#9bcaff)}
        .privacy-aside-foot{display:block;margin-top:15px;color:#1768c0;font-size:9px;font-weight:900;letter-spacing:1.3px}
        .privacy-article{padding:8px 34px;border:1px solid #dce5f0;border-radius:20px;background:#fff;box-shadow:0 8px 26px rgba(24,65,120,.045)}
        .privacy-section{display:grid;grid-template-columns:42px minmax(0,1fr);gap:16px;padding:25px 0;border-bottom:1px solid #edf1f6}
        .privacy-section:last-child{border-bottom:0}
        .privacy-section-number{display:grid;place-items:center;width:34px;height:34px;border:1px solid #d8e8fb;border-radius:11px;background:#f0f6ff;color:#1769c3;font-size:11px;font-weight:900}
        .privacy-section-body h2{margin:3px 0 10px;color:#17243a;font-size:18px;line-height:1.35;letter-spacing:-.3px}
        .privacy-prose{color:#526176;font-size:14px;line-height:1.85}
        .privacy-prose :global(p){margin:0}
        .privacy-prose :global(ul){margin:8px 0 0;padding-left:22px}
        .privacy-prose :global(li){padding-left:4px;margin:0 0 9px}
        .privacy-prose :global(b){color:#293b54;font-weight:750}
        .privacy-prose :global(a){color:#0869d4;font-weight:750;text-decoration:none}
        .privacy-prose :global(a:hover){text-decoration:underline}
        .privacy-footer{display:flex;justify-content:space-between;gap:12px;padding:20px 4px 0;color:#8a98aa;font-size:10px;letter-spacing:.4px}
        .privacy-footer span:first-child{font-weight:900;color:#1768c0;letter-spacing:1.2px}
        :global(html[data-theme="dark"]) .privacy-page{background:radial-gradient(ellipse at 90% 0%,rgba(0,100,220,.12),transparent 35%),linear-gradient(180deg,#070d17 0%,#0a1220 100%);color:#f3f7ff}
        :global(html[data-theme="dark"]) .privacy-nav-label{color:#8094b0}
        :global(html[data-theme="dark"]) .privacy-hero{background:linear-gradient(120deg,#0e1b2c 0%,#10243d 70%,#0b192b 100%);border-color:#214a73;box-shadow:0 12px 34px rgba(0,0,0,.2)}
        :global(html[data-theme="dark"]) .privacy-hero h1{color:#f4f7ff}
        :global(html[data-theme="dark"]) .privacy-intro{color:#a9bad0}
        :global(html[data-theme="dark"]) .privacy-effective{background:#101e30;border-color:#294766}
        :global(html[data-theme="dark"]) .privacy-effective-icon{background:#15365a;color:#70b9ff}
        :global(html[data-theme="dark"]) .privacy-effective strong{color:#e5efff}
        :global(html[data-theme="dark"]) .privacy-aside-card,:global(html[data-theme="dark"]) .privacy-article{background:#0e1928;border-color:#203852;box-shadow:0 8px 26px rgba(0,0,0,.18)}
        :global(html[data-theme="dark"]) .privacy-aside-card strong,:global(html[data-theme="dark"]) .privacy-section-body h2{color:#f1f6ff}
        :global(html[data-theme="dark"]) .privacy-aside-card p,:global(html[data-theme="dark"]) .privacy-prose{color:#a9b8cb}
        :global(html[data-theme="dark"]) .privacy-section{border-color:#1c3047}
        :global(html[data-theme="dark"]) .privacy-section-number{background:#102b48;border-color:#24527d;color:#77bcff}
        :global(html[data-theme="dark"]) .privacy-prose :global(b){color:#dce9fa}
        :global(html[data-theme="dark"]) .privacy-prose :global(a){color:#69b4ff}
        :global(html[data-theme="dark"]) .privacy-footer{color:#7489a4}
        @media(max-width:760px){
          .privacy-page{padding:20px 14px 42px}
          .privacy-nav{margin-bottom:20px}
          .privacy-nav-label{font-size:8px;letter-spacing:1px}
          .privacy-hero{padding:27px 22px 23px;border-radius:19px;margin-bottom:16px}
          .privacy-hero h1{font-size:36px;letter-spacing:-1.2px;margin:14px 0 10px}
          .privacy-intro{font-size:14px;line-height:1.7}
          .privacy-effective{margin-top:18px;padding:9px 12px}
          .privacy-hero-glow{right:-230px;top:-90px}
          .privacy-content-layout{display:block}
          .privacy-aside{display:none}
          .privacy-article{padding:4px 18px;border-radius:17px}
          .privacy-section{grid-template-columns:30px minmax(0,1fr);gap:11px;padding:21px 0}
          .privacy-section-number{width:28px;height:28px;border-radius:9px;font-size:10px}
          .privacy-section-body h2{font-size:16px;margin:2px 0 8px}
          .privacy-prose{font-size:13px;line-height:1.8}
          .privacy-footer{font-size:9px}
        }
      `}</style>
    </main>
  );
}
