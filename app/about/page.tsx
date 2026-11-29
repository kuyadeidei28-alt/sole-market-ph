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
            <Link href="/sellers">Seller Directory</Link>
            <Link href="/community">Community</Link>
            <Link href="/chat">Chat</Link>
            <Link className="nav-active" href="/about">About Us</Link>
          </nav>
          <div className="header-actions">
            <Link className="login-link" href="/login">Seller Login</Link>
            <Link className="btn" href="/seller">+ Post a Product</Link>
          </div>
        </div>
      </header>

      <main className="about-main">
        <section className="mission-vision-section">
          <div className="mission-vision-heading">
            <img className="mission-vision-logo" src="/sole-market-logo.svg" alt="SOLE MARKET PH logo" />
            <span className="section-kicker">WHO WE ARE</span>
            <h1>Built on Trust. Driven by Authenticity.</h1>
            <p>Making it easier for the Filipino sneaker community to connect.</p>
          </div>
          <div className="mission-vision-grid">
            <article className="mission-vision-card">
              <span className="mission-vision-label">OUR MISSION</span>
              <h2>Making Every Connection Easier</h2>
              <p>To make buying and selling authentic shoes easier, safer, and more convenient by connecting buyers with trusted sellers across the Philippines. Buyers can contact sellers directly through Facebook Messenger to ask questions and discuss their purchases. We aim to promote transparency, build trust, and create a reliable marketplace for the sneaker community.</p>
            </article>
            <article className="mission-vision-card">
              <span className="mission-vision-label">OUR VISION</span>
              <h2>A Trusted Marketplace Nationwide</h2>
              <p>To become one of the Philippines' trusted online marketplaces for authentic shoes, where buyers and sellers nationwide can connect with confidence and be part of a community built on trust, authenticity, and convenience.</p>
            </article>
          </div>
          <div className="mission-vision-commitment">
            <strong>OUR COMMITMENT</strong>
            <p>At SOLE MARKET PH, we believe that every buyer deserves a better shopping experience and every honest seller deserves an opportunity to grow.</p>
            <span>Authenticity Matters. Trust Connects Us.</span>
          </div>
          <div className="about-marketplace-link">
            <Link className="btn" href="/">Explore Marketplace <span aria-hidden="true">→</span></Link>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="footer-inner">
          <Link className="brand footer-brand" href="/">
            <img className="brand-mark-image" src="/sole-market-logo.svg" alt="Sole Market PH logo" />
            <span>SOLE MARKET <b>PH</b></span>
          </Link>
          <span>Connecting shoe buyers and sellers across the Philippines.</span>
          <nav aria-label="Legal links" style={{display:"flex",flexWrap:"wrap",gap:"12px",fontSize:11,fontWeight:700}}>
            <Link href="/privacy">Privacy Policy</Link><Link href="/terms">Terms</Link><Link href="/community-guidelines">Community Guidelines</Link><Link href="/support">Support</Link><Link href="/account-deletion">Account Deletion</Link>
          </nav>
          <span>© {new Date().getFullYear()} SOLE MARKET PH</span>
        </div>
      </footer>

      <style jsx>{`
        .about-main { min-height:60vh; padding:26px 0 56px; }
        .mission-vision-logo { display:block; width:68px; height:68px; margin:0 auto 15px; object-fit:contain; border-radius:14px; box-shadow:0 6px 18px rgba(0,0,0,.16); }
        .mission-vision-section { width:min(1120px, calc(100% - 40px)); margin:0 auto 20px; padding:42px 0 0; }
        .mission-vision-heading { max-width:650px; margin:0 auto 24px; text-align:center; }
        .mission-vision-heading h1 { margin:8px 0; color:var(--foreground, #111827); font-size:clamp(27px, 4vw, 40px); line-height:1.15; letter-spacing:-.7px; }
        .mission-vision-heading p { margin:0; color:#64748b; font-size:16px; }
        .mission-vision-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:16px; }
        .mission-vision-card { padding:25px; border:1px solid #e2e8f0; border-radius:16px; background:var(--card, #fff); }
        .mission-vision-label { color:#075CE5; font-size:11px; font-weight:900; letter-spacing:1.2px; }
        .mission-vision-card h2 { margin:10px 0; color:var(--foreground, #111827); font-size:22px; }
        .mission-vision-card p,.mission-vision-commitment p { margin:0; color:#64748b; font-size:15px; line-height:1.75; }
        .mission-vision-commitment { margin-top:16px; padding:22px 25px; border-radius:16px; background:#071426; color:#fff; }
        .mission-vision-commitment strong { color:#93c5fd; font-size:11px; letter-spacing:1.2px; }
        .mission-vision-commitment p { margin:8px 0 12px; color:#e2e8f0; }
        .mission-vision-commitment span { color:#fff; font-size:13px; font-weight:900; letter-spacing:.3px; }
        .about-marketplace-link { display:flex; justify-content:center; margin-top:24px; }
        @media(max-width:640px) { .about-main { padding-top:8px; } .mission-vision-section { width:calc(100% - 28px); margin-bottom:12px; padding-top:30px; } .mission-vision-grid { grid-template-columns:1fr; gap:11px; } .mission-vision-card { padding:20px; } .mission-vision-commitment { padding:19px; } }
        .brand-mark-image { display:block; flex:0 0 auto; width:34px; height:34px; object-fit:contain; border-radius:8px; }
        .footer-brand .brand-mark-image { width:27px; height:27px; }
      `}</style>
    </>
  );
}
