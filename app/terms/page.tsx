import Link from "next/link";

export const metadata = {
  title: "Terms of Use | SOLE MARKET PH",
  description: "Terms for using the SOLE MARKET PH marketplace."
};

const sections: [string, string][] = [
  ["Marketplace role", "SOLE MARKET PH is an online marketplace and connection platform. It helps buyers discover listings and contact independent sellers directly, including through external Messenger links. Unless expressly stated otherwise, SOLE MARKET PH is not the seller, buyer, payment processor, shipper or delivery provider for transactions between users."],
  ["Independent transactions", "Buyers and sellers are responsible for checking product details, authenticity, condition, availability, price, payment arrangements, shipping, delivery, returns and other transaction terms before proceeding. Users should independently verify the other party and keep appropriate transaction records. Product approval or a seller profile does not guarantee authenticity, quality, ownership, availability or performance. To the extent permitted by applicable law, SOLE MARKET PH is not responsible for separate agreements, payments, delivery arrangements, product condition or disputes between buyers and sellers. Nothing in these Terms excludes liability that cannot lawfully be excluded."],
  ["Seller responsibilities", "Sellers must provide accurate listing information, use photos they are authorized to share, keep contact details current, respond honestly to buyers, and comply with applicable laws. Sellers are responsible for their subscriptions and any separate agreements they make with buyers."],
  ["Prohibited conduct", "Users may not post counterfeit or stolen goods, fraudulent or misleading listings, illegal products, deceptive photos, abusive content, threats, harassment, spam, or content that infringes another person's rights. Users may not impersonate another person or misuse identity and business documents."],
  ["Listing review and enforcement", "New listings may be held for management review before appearing publicly. We may reject, hide or remove content, restrict an account, or investigate reports where we reasonably believe these Terms, the Community Guidelines or applicable law have been violated. Users can report listings and block sellers through available marketplace controls."],
  ["Accounts and subscriptions", "You are responsible for protecting your login credentials and for activity under your account. Buyer browsing is free. Seller posting and subscription features are subject to the plan and payment terms displayed in the website. Subscription approval is subject to payment review and the current subscription settings."],
  ["External services", "Links to Messenger and other third-party services are provided for convenience. Those services operate independently and are subject to their own terms, policies and availability."],
  ["Account suspension and deletion", "We may restrict accounts for safety, fraud prevention, policy violations or legal compliance. You may request deletion from Account Settings. Some records may be retained where required for legal, accounting, security or dispute-resolution purposes."],
  ["Changes and contact", "We may update these Terms as the marketplace changes. For questions or complaints, contact us through the Support page."]
];

export default function TermsPage() {
  return (
    <main className="terms-use-page">
      <div className="terms-use-shell">
        <nav className="terms-use-nav" aria-label="Page navigation">
          <Link href="/" className="terms-use-back">← <span>SOLE MARKET PH</span></Link>
          <span className="terms-use-label">LEGAL</span>
        </nav>
        <header className="terms-use-hero">
          <div className="terms-use-eyebrow"><span /> LEGAL</div>
          <h1>Terms of Use</h1>
          <p className="terms-use-date">Last updated: November 28, 2026</p>
          <p className="terms-use-intro">These Terms apply to your use of SOLE MARKET PH. By using the marketplace, you agree to follow these Terms and the <Link href="/community-guidelines">Community Guidelines</Link>.</p>
          <div className="terms-use-art" aria-hidden="true">
            <svg viewBox="0 0 160 180"><path d="M80 8 142 31v48c0 42-25 73-62 94C43 152 18 121 18 79V31L80 8Z" fill="url(#termsUseShield)" stroke="#8bbcff" strokeWidth="3"/><path d="m49 89 21 21 43-48" fill="none" stroke="#fff" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round"/><defs><linearGradient id="termsUseShield" x1="20" y1="10" x2="140" y2="170"><stop stopColor="#69adff"/><stop offset="1" stopColor="#075ce5"/></linearGradient></defs></svg>
          </div>
          <div className="terms-use-decoration" aria-hidden="true" />
        </header>
        <article className="terms-use-content">
          {sections.map(([heading, body], index) => (
            <section className="terms-use-section" key={heading}>
              <div className="terms-use-number">{String(index + 1).padStart(2, "0")}</div>
              <div><h2>{index + 1}. {heading}</h2><p>{body}</p></div>
            </section>
          ))}
          <div className="terms-use-related">For more information, read our <Link href="/privacy-policy">Privacy Policy</Link>, <Link href="/community-guidelines">Community Guidelines</Link>, or contact <Link href="/support">Support</Link>.</div>
        </article>
        <footer className="terms-use-footer"><span>SOLE MARKET PH</span><span>Clear terms. Safer marketplace connections.</span></footer>
      </div>
    </main>
  );
}
