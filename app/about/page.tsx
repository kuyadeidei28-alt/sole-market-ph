"use client";

import Link from "next/link";

export default function AboutPage() {
  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <Link className="brand" href="/" aria-label="Sole Market PH home">
            <img className="brand-mark-image" src="/sole-market-logo.svg" alt="Sole Market PH logo" />
            <span>SOLE MARKET <b>PH</b></span>
          </Link>
          <nav className="main-nav" aria-label="Main navigation">
            <Link href="/">Marketplace</Link>
<Link href="/stores"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/><path d="m16 8-2.5 6.5L8 16l2.5-6.5L16 8Z"/></svg><span>Discovery</span></Link>
                        <Link href="/community">Community</Link>
            <Link className="nav-active" href="/about">About Us</Link>
          </nav>
          <div className="header-actions">
            <Link className="login-link" href="/login">Seller Login</Link>
            <Link className="btn" href="/seller">+ Post a Product</Link>
          </div>
        </div>
      </header>

      <main className="about-premium">
        <section className="about-hero">
          <div className="hero-photo" aria-hidden="true" />
          <div className="hero-overlay" aria-hidden="true" />
          <div className="hero-content">
            <span className="hero-kicker">WHO WE ARE</span>
            <h1>Built on Trust.<br />Driven by <em>Authenticity.</em></h1>
            <p>Making it easier for the Filipino sneaker community to connect.</p>
            <div className="hero-pills">
              <span><b className="pill-icon">✓</b> Trusted Sellers</span>
              <span><b className="pill-people">♧</b> For the Community</span>
            </div>
          </div>
        </section>

        <section className="mission-card">
          <div className="mission-copy">
            <span className="section-label">OUR MISSION</span>
            <h2>Making Every Connection Easier</h2>
            <p>To make buying and selling authentic shoes easier, safer, and more convenient by connecting buyers with trusted sellers across the Philippines. Buyers can contact sellers directly through available messaging links to ask questions and discuss their purchases. We aim to promote transparency, build trust, and create a reliable marketplace for the sneaker community.</p>
          </div>
          <div className="mission-mark" aria-hidden="true">
            <img src="/sole-market-logo.svg" alt="" />
          </div>
        </section>

        <section className="vision-card">
          <div className="vision-copy">
            <span className="section-label">OUR VISION</span>
            <h2>A Trusted Marketplace Nationwide</h2>
            <p>To become one of the Philippines&apos; trusted online marketplaces for authentic shoes, where buyers and sellers nationwide can connect with confidence and be part of a community built on trust, authenticity, and convenience.</p>
          </div>
          <div className="vision-symbol" aria-hidden="true">✦</div>
        </section>

        <section className="values-grid" aria-label="What makes Sole Market PH different">
          <article className="value-item">
            <div className="value-icon"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 4 40 10v12c0 10-6.8 17.5-16 22C14.8 39.5 8 32 8 22V10l16-6Z" /><path d="m16 24 5 5 11-12" /></svg></div>
            <h3>Authentic Deals</h3>
            <p>Shop with confidence from verified sellers.</p>
          </article>
          <article className="value-item">
            <div className="value-icon"><svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="18" cy="15" r="7"/><circle cx="33" cy="17" r="5"/><path d="M5 39c0-8 5-13 13-13s13 5 13 13M29 28c7-1 13 3 14 10" /></svg></div>
            <h3>Community Driven</h3>
            <p>Built for the Filipino sneaker community.</p>
          </article>
          <article className="value-item">
            <div className="value-icon"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M27 3 10 26h12l-2 19 18-26H26l1-16Z"/></svg></div>
            <h3>Simple &amp; Direct</h3>
            <p>Connect directly with sellers through multiple contact options.</p>
          </article>
        </section>

        <aside className="platform-note">
          <span className="info-icon">i</span>
          <p>SOLE MARKET PH is a marketplace that connects buyers and sellers.<br className="desktop-break" /> We do not own, sell, or ship any products.</p>
        </aside>
      </main>

      <footer className="site-footer">
        <div className="footer-inner">
          <Link className="brand footer-brand" href="/">
            <img className="brand-mark-image" src="/sole-market-logo.svg" alt="Sole Market PH logo" />
            <span>SOLE MARKET <b>PH</b></span>
          </Link>
          <span>Connecting shoe buyers and sellers across the Philippines.</span>
          <nav aria-label="Legal links" className="about-footer-links">
            <Link href="/privacy">Privacy Policy</Link><Link href="/terms">Terms</Link><Link href="/community-guidelines">Community Guidelines</Link><Link href="/support">Support</Link><Link href="/account-deletion">Account Deletion</Link>
          </nav>
          <span>© {new Date().getFullYear()} SOLE MARKET PH</span>
        </div>
      </footer>

      <style jsx>{`
        .about-premium { min-height:60vh; padding:0 0 48px; background:#030914; color:#f8fafc; }
        .about-hero { position:relative; isolation:isolate; display:flex; align-items:center; min-height:480px; overflow:hidden; border-bottom:3px solid #087cff; background:#030914; }
        .hero-photo { position:absolute; z-index:-2; inset:0; background-image:url("https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=1800&q=90"); background-position:center 48%; background-size:cover; opacity:.74; }
        .hero-overlay { position:absolute; z-index:-1; inset:0; background:linear-gradient(90deg,rgba(1,7,17,.98) 0%,rgba(1,7,17,.91) 40%,rgba(1,7,17,.32) 78%,rgba(1,7,17,.18) 100%),linear-gradient(0deg,rgba(0,10,25,.55),transparent 45%); }
        .hero-content { width:min(1120px,calc(100% - 48px)); margin:0 auto; padding:62px 0 54px; }
        .hero-kicker { display:inline-flex; align-items:center; padding:9px 18px; border:1px solid #078cff; border-radius:30px; color:#24a5ff; font-size:13px; font-weight:900; letter-spacing:2px; }
        .hero-content h1 { max-width:700px; margin:20px 0 16px; color:#fff; font-size:clamp(36px,5.4vw,66px); line-height:1.04; letter-spacing:-1.8px; font-weight:900; }
        .hero-content h1 em { color:#087cff; font-style:normal; }
        .hero-content > p { max-width:530px; margin:0; color:#d4dfec; font-size:clamp(17px,2vw,23px); line-height:1.5; }
        .hero-pills { display:flex; flex-wrap:wrap; gap:14px; margin-top:27px; }
        .hero-pills span { display:inline-flex; align-items:center; gap:10px; padding:11px 16px; border:1px solid rgba(0,132,255,.65); border-radius:14px; background:rgba(2,18,40,.72); color:#fff; font-size:14px; font-weight:750; }
        .pill-icon,.pill-people { display:inline-grid; place-items:center; width:25px; height:25px; border-radius:8px; background:#075ce5; color:#fff; font-size:17px; }
        .pill-people { background:transparent; color:#18a3ff; font-size:25px; }
        .mission-card { position:relative; display:flex; align-items:center; gap:30px; width:min(1120px,calc(100% - 48px)); min-height:300px; margin:30px auto 0; padding:34px 38px; overflow:hidden; border:1px solid #075ce5; border-radius:24px; background:linear-gradient(115deg,#062653 0%,#03152e 66%,#061d3d 100%); box-shadow:0 18px 45px rgba(0,0,0,.22); }
        .mission-card:after { content:""; position:absolute; right:-80px; top:-160px; width:420px; height:520px; transform:rotate(38deg); border:1px solid rgba(20,132,255,.17); background:linear-gradient(135deg,transparent,rgba(8,124,255,.09)); pointer-events:none; }
        .mission-copy { position:relative; z-index:1; max-width:720px; }
        .section-label { color:#159aff; font-size:14px; font-weight:900; letter-spacing:2px; }
        .mission-copy h2 { margin:12px 0 13px; color:#fff; font-size:clamp(25px,3vw,39px); line-height:1.16; letter-spacing:-.6px; }
        .mission-copy p { max-width:710px; margin:0; color:#e3edf9; font-size:16px; line-height:1.68; }
        .mission-mark { position:relative; z-index:1; display:grid; flex:0 0 210px; place-items:center; width:210px; height:210px; margin-left:auto; border-radius:32px; background:linear-gradient(145deg,rgba(0,10,25,.2),rgba(0,0,0,.16)); }
        .mission-mark img { width:150px; height:150px; object-fit:contain; filter:drop-shadow(0 10px 20px rgba(0,120,255,.35)); }
        .vision-card { position:relative; display:flex; align-items:center; gap:24px; width:min(1120px,calc(100% - 48px)); min-height:190px; margin:16px auto 0; padding:30px 38px; overflow:hidden; border:1px solid rgba(7,92,229,.75); border-radius:24px; background:linear-gradient(115deg,#041a36 0%,#062653 58%,#03152e 100%); box-shadow:0 14px 36px rgba(0,0,0,.18); }
        .vision-copy { position:relative; z-index:1; max-width:850px; }
        .vision-copy h2 { margin:10px 0 11px; color:#fff; font-size:clamp(24px,3vw,34px); line-height:1.18; letter-spacing:-.5px; }
        .vision-copy p { max-width:820px; margin:0; color:#dce8f7; font-size:16px; line-height:1.68; }
        .vision-symbol { display:grid; flex:0 0 100px; place-items:center; width:100px; height:100px; margin-left:auto; border:1px solid rgba(31,153,255,.4); border-radius:28px; background:rgba(0,105,230,.12); color:#159aff; font-size:64px; text-shadow:0 0 24px rgba(0,132,255,.45); }
        .values-grid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); width:min(1120px,calc(100% - 48px)); margin:28px auto 0; }
        .value-item { position:relative; padding:10px 24px 16px; text-align:center; }
        .value-item + .value-item:before { content:""; position:absolute; left:0; top:28px; bottom:22px; width:1px; background:rgba(31,123,220,.45); }
        .value-icon { display:grid; place-items:center; width:64px; height:64px; margin:0 auto 10px; color:#159aff; }
        .value-icon svg { width:58px; height:58px; fill:none; stroke:currentColor; stroke-width:2.7; stroke-linecap:round; stroke-linejoin:round; filter:drop-shadow(0 0 10px rgba(0,126,255,.22)); }
        .value-item h3 { margin:0 0 7px; color:#fff; font-size:19px; font-weight:850; }
        .value-item p { max-width:260px; margin:0 auto; color:#d2deed; font-size:15px; line-height:1.5; }
        .platform-note { display:flex; align-items:center; justify-content:center; gap:18px; width:min(1120px,calc(100% - 48px)); margin:30px auto 0; padding:22px 28px; border:1px solid #075ce5; border-radius:22px; background:linear-gradient(110deg,#06234a,#03142c); }
        .info-icon { display:grid; flex:0 0 42px; place-items:center; width:42px; height:42px; border:3px solid #36aaff; border-radius:50%; color:#36aaff; font-size:26px; font-weight:800; font-family:Georgia,serif; }
        .platform-note p { margin:0; color:#eef6ff; text-align:center; font-size:16px; line-height:1.55; }
        .about-footer-links { display:flex; flex-wrap:wrap; gap:12px; font-size:11px; font-weight:700; }
        .brand-mark-image { display:block; flex:0 0 auto; width:34px; height:34px; object-fit:contain; border-radius:8px; }
        .footer-brand .brand-mark-image { width:27px; height:27px; }
        @media(max-width:760px) {
          .about-hero { min-height:450px; }
          .hero-photo { background-position:62% center; opacity:.55; }
          .hero-overlay { background:linear-gradient(90deg,rgba(1,7,17,.97),rgba(1,7,17,.75) 72%,rgba(1,7,17,.48)),linear-gradient(0deg,rgba(0,10,25,.62),transparent 60%); }
          .hero-content { width:calc(100% - 36px); padding:48px 0 40px; }
          .hero-content h1 { font-size:clamp(36px,8vw,54px); letter-spacing:-1.2px; }
          .hero-content > p { max-width:430px; font-size:17px; }
          .mission-card { width:calc(100% - 36px); min-height:0; margin-top:20px; padding:24px 22px; }
          .mission-copy p { font-size:14px; line-height:1.65; }
          .mission-mark { flex-basis:100px; width:100px; height:100px; }
          .mission-mark img { width:82px; height:82px; }
          .vision-card { width:calc(100% - 36px); min-height:0; margin-top:14px; padding:23px 22px; }
          .vision-copy p { font-size:14px; line-height:1.65; }
          .vision-symbol { flex-basis:68px; width:68px; height:68px; font-size:44px; }
          .values-grid { width:calc(100% - 28px); margin-top:24px; }
          .value-item { padding:8px 10px 12px; }
          .value-icon { width:48px; height:48px; }
          .value-icon svg { width:44px; height:44px; }
          .value-item h3 { font-size:14px; }
          .value-item p { font-size:12px; }
          .platform-note { width:calc(100% - 36px); gap:12px; margin-top:22px; padding:18px 15px; }
          .platform-note p { font-size:13px; }
          .info-icon { flex-basis:34px; width:34px; height:34px; font-size:21px; }
        }
        @media(max-width:480px) {
          .about-hero { min-height:425px; }
          .hero-content { width:calc(100% - 30px); }
          .hero-content h1 { font-size:38px; }
          .hero-pills { gap:8px; }
          .hero-pills span { gap:7px; padding:9px 10px; font-size:12px; }
          .mission-card { width:calc(100% - 28px); display:block; padding:22px 19px; border-radius:19px; }
          .mission-copy h2 { font-size:26px; }
          .mission-mark { position:absolute; right:12px; bottom:12px; width:66px; height:66px; opacity:.23; }
          .mission-mark img { width:60px; height:60px; }
          .vision-card { width:calc(100% - 28px); display:block; padding:21px 19px; border-radius:19px; }
          .vision-copy h2 { font-size:25px; }
          .vision-copy p { font-size:14px; }
          .vision-symbol { position:absolute; right:12px; bottom:12px; width:58px; height:58px; font-size:38px; opacity:.24; }
          .values-grid { width:calc(100% - 24px); }
          .value-item { padding:8px 7px 12px; }
          .value-item h3 { font-size:12px; }
          .value-item p { font-size:11px; }
          .value-icon { margin-bottom:6px; }
          .platform-note { align-items:flex-start; }
          .desktop-break { display:none; }
        }
      `}</style>
    </>
  );
}
