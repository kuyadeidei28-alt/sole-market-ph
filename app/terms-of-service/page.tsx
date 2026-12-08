import Link from "next/link";

export const metadata = {
  title: "Terms of Service | SOLE MARKET PH",
  description: "Terms for using the SOLE MARKET PH marketplace."
};

const blocks: [string, string][] = [
  ["1. Acceptance and eligibility", "By accessing SOLE MARKET PH, you agree to these Terms and our Privacy Policy. If you do not agree, do not use the Platform. You must have legal capacity to enter into these Terms and provide accurate information."],
  ["2. Marketplace role", "SOLE MARKET PH provides an online marketplace and discovery service that allows independent sellers to publish shoe listings and allows buyers to contact sellers directly, including through Messenger. Unless expressly stated otherwise, the Platform is not the seller, buyer, manufacturer, importer, delivery provider, escrow agent, payment processor, or party to a separate sale between users."],
  ["3. Seller responsibilities", "Sellers are responsible for the accuracy and legality of listings; ownership or authority to sell items; truthful descriptions, photographs, prices, sizes, condition and availability; responding to buyers; complying with consumer, tax, intellectual-property and other applicable laws; and fulfilling any agreement they make with a buyer. Sellers must not list counterfeit, stolen, prohibited, misleading, or unlawful goods."],
  ["4. Fair and transparent pricing", "Sellers may independently set their own prices. The Platform does not impose a general minimum or maximum listing price, and a lower price by itself is not a policy violation. Sellers must display accurate prices and must not use fake reference prices, misleading discounts, bait pricing, hidden mandatory charges, or false claims about competitors. Users must not harass, threaten, pressure, or publicly shame another seller solely because of that seller’s pricing. Buyers should confirm the final price and any delivery or other charges directly with the seller before paying."],
  ["5. Buyer responsibilities", "Buyers should independently verify the seller, item, authenticity, condition, price, shipping, payment instructions, and return/refund arrangements before paying. Buyers should use caution, keep transaction records, and report suspicious listings. A buyer and seller are responsible for agreeing directly on payment, delivery, returns, refunds, and other sale terms."],
  ["6. Seller verification and moderation", "The Platform may request identity or business documents to review seller eligibility and may approve, reject, suspend, or request additional information. Verification is not a guarantee of a seller’s conduct, product authenticity, or future performance. We may review, restrict, remove, or decline listings and accounts where reasonably necessary for safety, policy enforcement, legal compliance, or platform integrity."],
  ["7. Listings, intellectual property and content", "You must have the rights or permissions needed to upload listing text, photographs, logos, and other content. You grant the Platform a limited, non-exclusive permission to host, display, reproduce, and format your content as needed to operate and promote the relevant marketplace features. You remain responsible for your content. Trademarks and brand names belong to their respective owners."],
  ["8. Subscriptions and fees", "Seller subscription features, prices, billing periods, payment methods, and activation conditions are shown in the Platform when offered. A subscription fee is a fee for access to seller posting or platform features; it is not payment for a buyer’s purchase from a seller. Subscription approval may require review of payment evidence. Any cancellation, renewal, refund, or expiry terms displayed at checkout also apply. Do not send payment to an account unless the payment instructions are displayed in the official Platform."],
  ["9. Referrals", "If a referral program is available, eligibility, commission calculation, verification, payout timing, and restrictions are governed by the rules shown in the referral feature. Referral rewards may be withheld, adjusted, or cancelled for fraud, duplicate accounts, reversed payments, or violations of the program rules."],
  ["10. Prohibited conduct", "You may not use the Platform to scam, impersonate, harass, threaten, discriminate, upload malware, manipulate reviews or referrals, evade moderation, misuse another person’s information, infringe intellectual property, or offer counterfeit, stolen, illegal, or otherwise prohibited goods."],
  ["11. Reports and enforcement", "Users may report suspicious listings or conduct. We may investigate reports and take action, including warning users, removing listings, restricting features, suspending accounts, or cooperating with lawful requests. We do not guarantee that every report will result in removal or that every listing will be detected before publication."],
  ["12. Third-party services", "The Platform may link to Facebook, Messenger, payment providers, or other third-party services. Those services are governed by their own terms and privacy policies. We are not responsible for their availability, content, or independent acts."],
  ["13. Disputes and limitation", "Users are responsible for resolving agreements and disputes arising from their direct transactions, subject to rights that cannot be excluded under applicable law. To the extent permitted by law, the Platform is not responsible for a seller’s or buyer’s acts, product authenticity or condition, payment, delivery, loss, or breach of a separate sale agreement. Nothing in these Terms excludes liability that cannot lawfully be excluded."],
  ["14. Suspension and termination", "We may suspend or terminate access where reasonably necessary to enforce these Terms, protect users, address security or legal risks, or discontinue a feature. You may stop using the Platform and request account deletion under the published deletion process."],
  ["15. Changes and governing law", "We may update these Terms by publishing a revised version. These Terms are governed by the laws of the Republic of the Philippines, without limiting mandatory consumer rights or other protections that apply to you."],
  ["16. Contact", "For questions about these Terms, use the official SOLE MARKET PH support channel published by the Platform."]
];

export default function TermsPage() {
  return (
    <main className="terms-page">
      <div className="terms-shell">
        <nav className="terms-nav" aria-label="Page navigation">
          <Link href="/" className="terms-back">← <span>SOLE MARKET PH</span></Link>
          <span className="terms-nav-label">LEGAL</span>
        </nav>

        <header className="terms-hero">
          <div className="terms-eyebrow"><span /> LEGAL</div>
          <h1>Terms of Service</h1>
          <p className="terms-date">Effective date: November 28, 2026</p>
          <p className="terms-intro">Rules for buyers, sellers, and other users of the SOLE MARKET PH marketplace.</p>
          <div className="terms-hero-art" aria-hidden="true">
            <svg viewBox="0 0 160 180"><path d="M80 8 142 31v48c0 42-25 73-62 94C43 152 18 121 18 79V31L80 8Z" fill="url(#termsShield)" stroke="#8bbcff" strokeWidth="3"/><path d="m49 89 21 21 43-48" fill="none" stroke="#fff" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round"/><defs><linearGradient id="termsShield" x1="20" y1="10" x2="140" y2="170"><stop stopColor="#69adff"/><stop offset="1" stopColor="#075ce5"/></linearGradient></defs></svg>
          </div>
          <div className="terms-hero-decoration" aria-hidden="true" />
        </header>

        <article className="terms-content">
          {blocks.map(([heading, body], index) => (
            <section className="terms-section" key={heading}>
              <div className="terms-section-number">{String(index + 1).padStart(2, "0")}</div>
              <div className="terms-section-copy">
                <h2>{heading}</h2>
                <p>{body}</p>
              </div>
            </section>
          ))}
          <div className="terms-related">
            Read together with our <Link href="/privacy-policy">Privacy Policy</Link> and <Link href="/community-guidelines">Community Guidelines</Link>.
          </div>
        </article>

        <aside className="terms-review-note">
          <span className="terms-info">i</span>
          <p>Have these Terms reviewed by qualified Philippine counsel before launch, especially subscription renewal, refund, consumer-protection, intermediary-liability, and dispute provisions.</p>
        </aside>

        <footer className="terms-footer"><span>SOLE MARKET PH</span><span>Clear terms. Safer marketplace connections.</span></footer>
      </div>
    </main>
  );
}
