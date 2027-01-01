import Link from "next/link";

export const metadata = {
  title: "Community Guidelines | SOLE MARKET PH",
  description: "Community safety rules for sneaker buyers, sellers, and collectors."
};

const rules = [
  {
    title: "Be Honest",
    text: "Use accurate listing titles, photographs, descriptions, sizes, condition, prices, and availability. Do not misrepresent an item or seller identity. Marketplace listings must be on-hand; never present pre-orders or unavailable stock as on-hand.",
    icon: "handshake"
  },
  {
    title: "No Counterfeit or Illegal Listings",
    text: "Do not offer counterfeit, stolen, prohibited, or unlawful goods through Marketplace, Essentials, or Supplier Hub. Do not misuse brand names, logos, or another person’s photos.",
    icon: "ban"
  },
  {
    title: "No Scams or Suspicious Payment Requests",
    text: "Do not impersonate staff, request passwords or one-time codes, send fake receipts, manipulate payment evidence, or pressure users into unsafe transactions.",
    icon: "shield"
  },
  {
    title: "Fair and Transparent Pricing",
    text: "Set prices freely and make sure the displayed price is accurate and clear. Do not use fake original prices, misleading discounts, hidden charges, bait pricing, or false claims about another seller’s prices. Sellers may price the same or similar products differently; lower prices alone are not a violation. Keep price discussions respectful and do not harass, pressure, or publicly shame other members over pricing.",
    icon: "scale"
  },
  {
    title: "Respect Privacy",
    text: "Do not publish another person’s government ID, phone number, address, private messages, or other personal information without a lawful basis and permission. If you share an external contact link, remember that the linked service operates independently under its own terms and privacy practices. SOLE MARKET PH does not imply sponsorship, endorsement, affiliation, or partnership with any third-party service.",
    icon: "lock"
  },
  {
    title: "Respect Other Members",
    text: "No harassment, threats, hate, bullying, sexual exploitation, spam, or abusive behavior.",
    icon: "users"
  },
  {
    title: "Use Reports Responsibly",
    text: "Report suspected counterfeit goods, scams, misleading listings, fake photos, wrong details, suspicious activity, or harassment. Provide truthful details and do not submit knowingly false or malicious reports.",
    icon: "flag"
  },
  {
    title: "Buyer & Seller Transaction Rules",
    text: "Before confirming a deal, buyers should carefully review the actual product photos or videos, size, condition, price, delivery terms, and all disclosed flaws. Sellers must accurately show and disclose the product condition and any known defects. Once both parties confirm the deal, a change of mind, buyer's incorrect size choice, or dissatisfaction with a condition clearly disclosed before purchase is generally not a reason for return or refund. This does not excuse counterfeit items, undisclosed defects, materially misleading photos or descriptions, incorrect items sent, non-delivery, or any remedy required by applicable law. Keep screenshots, product photos or videos, messages, and payment or delivery records as evidence.",
    icon: "handshake"
  },
  {
    title: "Seller Verification Is Not a Guarantee",
    text: "Verification helps the Platform review seller information. It does not certify every item or guarantee a seller’s future behavior. Buyers should still do their own checks.",
    icon: "badge"
  },
  {
    title: "Authorized Store Listings",
    text: "Discovery entries require explicit authorization from the store owner or an authorized representative and approval before public display. Do not impersonate a store, forge a signature or submit unauthorized photos or information. Owners and authorized representatives may request corrections or removal through Support.",
    icon: "badge"
  },
  {
    title: "Accurate Supplier Hub Offers",
    text: "Only eligible verified sellers may apply to become suppliers. Disclose stock or availability, bulk quantities, prices, terms, and relevant conditions honestly. Do not misrepresent supplier verification, submit false documents, or use misleading or fraudulent offers.",
    icon: "handshake"
  },
  {
    title: "Honest Legit Checks and Vouches",
    text: "Keep Sole Room discussions truthful and respectful. Share genuine experiences and relevant evidence; do not create fake vouches, manipulate reactions, impersonate sellers or knowingly make false accusations. A legit check or vouch is a community opinion, not official authentication or a guarantee.",
    icon: "users"
  },
  {
    title: "Responsible Messaging and Video Calls",
    text: "Use Sole Talk respectfully. No spam, harassment, fraudulent requests, unwanted calls or threats. Do not record, capture, publish or share private messages or video calls without the necessary permissions and lawful authorization. Report misuse through available reporting or Support channels.",
    icon: "shield"
  },
  {
    title: "Protect Privacy When Posting or Searching",
    text: "Do not upload IDs, payment proofs, credentials, or someone else's private material in public posts, discussion shares, search images, or other inappropriate locations. Use image search only with authorized images, and independently verify suggested results. Location, camera and microphone permissions are optional.",
    icon: "lock"
  },
  {
    title: "Responsible Referrals",
    text: "Use genuine referrals and accurate promotions. Do not create fake accounts, manipulate subscription payments, spam users, or misrepresent program benefits. Follow the applicable referral agreement and partner activity requirements.",
    icon: "flag"
  },
  {
    title: "Moderation",
    text: "SOLE MARKET PH may review reports and listings and may remove content, limit features, or suspend accounts when necessary to protect the community or comply with law.",
    icon: "scale"
  }
];

function RuleIcon({ type }: { type: string }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 2.1, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (type === "handshake") return <svg viewBox="0 0 48 48" {...common}><path d="m5 19 8-8 8 2 4 4 4-3 7 1 7 7-7 9-5-2-5 5-5-3-4 1-8-8Z"/><path d="m17 15 7 6c2 2 5-1 3-3l-3-3M12 22l7 8M20 26l6 6M27 25l5 5"/></svg>;
  if (type === "ban") return <svg viewBox="0 0 48 48" {...common}><circle cx="24" cy="24" r="17"/><path d="m12 12 24 24"/></svg>;
  if (type === "shield") return <svg viewBox="0 0 48 48" {...common}><path d="M24 4 40 10v12c0 10-6.8 17.5-16 22C14.8 39.5 8 32 8 22V10l16-6Z"/><path d="M24 15v10M24 32h.01"/></svg>;
  if (type === "lock") return <svg viewBox="0 0 48 48" {...common}><rect x="9" y="21" width="30" height="22" rx="4"/><path d="M15 21v-7a9 9 0 0 1 18 0v7M24 29v6"/></svg>;
  if (type === "users") return <svg viewBox="0 0 48 48" {...common}><circle cx="18" cy="15" r="7"/><circle cx="34" cy="18" r="5"/><path d="M4 40c0-8 5-13 14-13s14 5 14 13M31 29c7 0 12 4 13 10"/></svg>;
  if (type === "flag") return <svg viewBox="0 0 48 48" {...common}><path d="M10 43V6M11 8c12-7 16 7 28 0v21c-12 7-16-7-28 0"/></svg>;
  if (type === "badge") return <svg viewBox="0 0 48 48" {...common}><path d="M24 4 39 10v12c0 10-6 17-15 22C15 39 9 32 9 22V10l15-6Z"/><path d="m17 24 5 5 10-11"/></svg>;
  return <svg viewBox="0 0 48 48" {...common}><path d="M24 5 40 12v11c0 10-7 17-16 21C15 40 8 33 8 23V12l16-7Z"/><path d="m17 24 5 5 10-11"/></svg>;
}

export default function CommunityGuidelinesPage() {
  return (
    <main className="guidelines-page">
      <div className="guidelines-shell">
        <nav className="guidelines-nav" aria-label="Page navigation">
          <Link href="/" className="guidelines-back">← <span>SOLE MARKET PH</span></Link>
          <span className="guidelines-nav-label">COMMUNITY &amp; SAFETY</span>
        </nav>

        <header className="guidelines-hero">
          <div className="guidelines-hero-copy">
            <div className="guidelines-eyebrow"><span /> SAFETY FIRST</div>
            <h1>Community<br className="mobile-break" /> Guidelines</h1>
            <p>Help keep SOLE MARKET PH a safer place for sneaker buyers, sellers, and collectors.</p>
            <p><small>Last updated: January 1, 2027</small></p>
          </div>
          <div className="guidelines-hero-art" aria-hidden="true">
            <svg viewBox="0 0 160 180"><path d="M80 8 142 31v48c0 42-25 73-62 94C43 152 18 121 18 79V31L80 8Z" fill="url(#shieldGradient)" stroke="#8bbcff" strokeWidth="3"/><path d="m49 89 21 21 43-48" fill="none" stroke="#fff" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round"/><defs><linearGradient id="shieldGradient" x1="20" y1="10" x2="140" y2="170"><stop stopColor="#69adff"/><stop offset="1" stopColor="#075ce5"/></linearGradient></defs></svg>
          </div>
          <div className="guidelines-hero-decoration" aria-hidden="true" />
        </header>

        <section className="guidelines-list" aria-label="Community rules">
          {rules.map((rule, index) => (
            <article className="guideline-card" key={rule.title}>
              <div className="guideline-icon"><RuleIcon type={rule.icon} /></div>
              <div className="guideline-divider" />
              <div className="guideline-copy">
                <div className="guideline-number">{String(index + 1).padStart(2, "0")}</div>
                <h2>{index + 1}. {rule.title}</h2>
                <p>{rule.text}</p>
              </div>
            </article>
          ))}
        </section>

        <aside className="guidelines-note">
          <span className="guidelines-info">i</span>
          <p>Let’s keep SOLE MARKET PH a trusted, respectful, and safe community for everyone.</p>
        </aside>

        <p className="guidelines-legal">For marketplace use, also read our <Link href="/terms-of-service">Terms of Service</Link> and <Link href="/privacy-policy">Privacy Policy</Link>.</p>
        <footer className="guidelines-footer"><span>SOLE MARKET PH</span><span>Community safety starts with all of us.</span></footer>
      </div>

    </main>
  );
}
