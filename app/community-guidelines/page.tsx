import Link from "next/link";

export const metadata = {
  title: "Community Guidelines | SOLE MARKET PH",
  description: "Community safety rules for sneaker buyers, sellers, and collectors."
};

const rules = [
  {
    title: "Be Honest",
    text: "Use accurate listing titles, photographs, descriptions, sizes, condition, prices, and availability. Do not misrepresent an item or seller identity.",
    icon: "handshake"
  },
  {
    title: "No Counterfeit or Illegal Listings",
    text: "Do not list counterfeit or replica goods as authentic, stolen property, prohibited items, or anything unlawful. Do not misuse brand names, logos, or another person’s photos.",
    icon: "ban"
  },
  {
    title: "No Scams or Suspicious Payment Requests",
    text: "Do not impersonate staff, request passwords or one-time codes, send fake receipts, manipulate payment evidence, or pressure users into unsafe transactions.",
    icon: "shield"
  },
  {
    title: "Respect Privacy",
    text: "Do not publish another person’s government ID, phone number, address, private messages, or other personal information without a lawful basis and permission.",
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
    title: "Seller Verification Is Not a Guarantee",
    text: "Verification helps the Platform review seller information. It does not certify every item or guarantee a seller’s future behavior. Buyers should still do their own checks.",
    icon: "badge"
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

      <style jsx>{`
        .guidelines-page { min-height:100vh; padding:0 0 54px; background:#f7f9fd; color:#111827; }
        .guidelines-shell { width:min(1120px,calc(100% - 48px)); margin:0 auto; }
        .guidelines-nav { min-height:88px; display:flex; align-items:center; justify-content:space-between; gap:16px; }
        .guidelines-back { color:#075ce5; font-family:Manrope,sans-serif; font-size:20px; font-weight:850; letter-spacing:-.4px; }
        .guidelines-nav-label { color:#8a95a6; font-size:10px; font-weight:900; letter-spacing:1.7px; }
        .guidelines-hero { position:relative; isolation:isolate; display:flex; align-items:center; justify-content:space-between; min-height:280px; margin:4px 0 28px; padding:36px 40px; overflow:hidden; border:1px solid #d7e6ff; border-radius:25px; background:linear-gradient(115deg,#fff 0%,#f1f7ff 56%,#e4efff 100%); box-shadow:0 12px 34px rgba(20,65,130,.045); }
        .guidelines-hero-copy { position:relative; z-index:1; max-width:700px; }
        .guidelines-eyebrow { display:inline-flex; align-items:center; gap:9px; margin-bottom:16px; color:#075ce5; font-size:12px; font-weight:900; letter-spacing:2px; }
        .guidelines-eyebrow span { width:10px; height:10px; border-radius:50%; background:#087cff; box-shadow:0 0 0 6px #dcecff; }
        .guidelines-hero h1 { margin:0 0 14px; color:#101828; font-family:Manrope,sans-serif; font-size:clamp(38px,5vw,54px); line-height:1.08; letter-spacing:-1.8px; font-weight:850; }
        .guidelines-hero p { max-width:650px; margin:0; color:#647184; font-size:18px; line-height:1.6; }
        .guidelines-hero-art { position:relative; z-index:1; flex:0 0 155px; width:155px; margin:0 25px 0 18px; filter:drop-shadow(0 12px 18px rgba(7,92,229,.2)); }
        .guidelines-hero-art svg { display:block; width:100%; }
        .guidelines-hero-decoration { position:absolute; z-index:-1; top:-170px; right:-55px; width:390px; height:570px; transform:rotate(35deg); border:1px solid rgba(7,92,229,.12); border-radius:100%; background:linear-gradient(135deg,transparent,rgba(116,174,255,.12)); }
        .guidelines-list { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:15px; }
        .guideline-card { display:flex; align-items:flex-start; gap:18px; min-width:0; padding:23px 22px; border:1px solid #e0e8f5; border-radius:20px; background:#fff; box-shadow:0 7px 22px rgba(17,37,70,.035); }
        .guideline-icon { display:grid; flex:0 0 62px; place-items:center; width:62px; height:62px; border-radius:17px; background:#edf5ff; color:#0868ed; }
        .guideline-icon svg { width:39px; height:39px; }
        .guideline-divider { align-self:stretch; flex:0 0 1px; min-height:70px; background:#e1eaf8; }
        .guideline-copy { min-width:0; }
        .guideline-number { display:none; }
        .guideline-copy h2 { margin:0 0 8px; color:#111827; font-family:Manrope,sans-serif; font-size:18px; line-height:1.35; font-weight:850; }
        .guideline-copy p { margin:0; color:#536174; font-size:14px; line-height:1.65; overflow-wrap:anywhere; }
        .guidelines-note { display:flex; align-items:center; justify-content:center; gap:17px; margin:24px 0 0; padding:22px 26px; border-radius:20px; background:#eaf3ff; }
        .guidelines-info { display:grid; flex:0 0 42px; place-items:center; width:42px; height:42px; border:3px solid #087cff; border-radius:50%; color:#087cff; font-family:Georgia,serif; font-size:25px; font-weight:800; }
        .guidelines-note p { margin:0; color:#26364c; font-size:16px; line-height:1.55; text-align:center; }
        .guidelines-legal { margin:20px 0 0; color:#7b8798; font-size:12px; text-align:center; line-height:1.7; }
        .guidelines-legal a { color:#075ce5; font-weight:800; }
        .guidelines-footer { display:flex; justify-content:space-between; gap:14px; margin-top:32px; padding-top:18px; border-top:1px solid #e4eaf3; color:#8994a4; font-size:11px; }
        .guidelines-footer span:first-child { color:#536174; font-weight:900; letter-spacing:1px; }
        .mobile-break { display:none; }
        @media(max-width:760px) {
          .guidelines-shell { width:calc(100% - 32px); }
          .guidelines-nav { min-height:76px; }
          .guidelines-back { font-size:18px; }
          .guidelines-hero { min-height:245px; margin:0 0 18px; padding:28px 24px; border-radius:21px; }
          .guidelines-hero-copy { max-width:100%; }
          .guidelines-hero h1 { font-size:clamp(36px,8vw,46px); }
          .guidelines-hero p { max-width:500px; font-size:16px; }
          .guidelines-hero-art { flex-basis:110px; width:110px; margin-right:0; }
          .guidelines-list { grid-template-columns:1fr; gap:12px; }
          .guideline-card { padding:20px; border-radius:18px; }
          .guideline-copy h2 { font-size:17px; }
          .guideline-copy p { font-size:14px; }
        }
        @media(max-width:480px) {
          .guidelines-shell { width:calc(100% - 28px); }
          .guidelines-nav { min-height:72px; }
          .guidelines-back { font-size:17px; }
          .guidelines-nav-label { font-size:8px; letter-spacing:1px; }
          .guidelines-hero { display:block; min-height:0; padding:25px 20px 27px; }
          .guidelines-eyebrow { margin-bottom:13px; font-size:11px; }
          .guidelines-hero h1 { max-width:300px; margin-bottom:12px; font-size:39px; letter-spacing:-1.3px; }
          .guidelines-hero p { max-width:100%; font-size:15px; line-height:1.55; }
          .guidelines-hero-art { position:absolute; right:12px; top:18px; width:76px; opacity:.16; }
          .guidelines-hero-decoration { right:-170px; opacity:.6; }
          .guideline-card { gap:13px; padding:17px 15px; border-radius:17px; }
          .guideline-icon { flex-basis:48px; width:48px; height:48px; border-radius:13px; }
          .guideline-icon svg { width:31px; height:31px; }
          .guideline-divider { min-height:60px; }
          .guideline-copy h2 { margin-bottom:6px; font-size:15px; line-height:1.35; }
          .guideline-copy p { font-size:13px; line-height:1.6; }
          .guidelines-note { align-items:flex-start; gap:12px; margin-top:17px; padding:17px 15px; border-radius:17px; }
          .guidelines-info { flex-basis:34px; width:34px; height:34px; font-size:21px; }
          .guidelines-note p { text-align:left; font-size:13px; }
          .guidelines-footer { flex-direction:column; margin-top:24px; }
          .mobile-break { display:initial; }
        }
      `}</style>
    </main>
  );
}
