"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

const categories = [
  {
    title: "Clothing",
    subtitle: "Shirts, jerseys & tops",
    image: "https://images.unsplash.com/photo-1523398002811-999ca8dec234?auto=format&fit=crop&w=900&q=85",
    tag: "01",
  },
  {
    title: "Shorts & Joggers",
    subtitle: "Training & casual wear",
    image: "https://images.unsplash.com/photo-1522897355400-c4fdec73d979?auto=format&fit=crop&w=1200&q=85",
    tag: "02",
  },
  {
    title: "Bags",
    subtitle: "Backpacks & gym bags",
    image: "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=900&q=85",
    tag: "03",
  },
  {
    title: "Sports Accessories",
    subtitle: "Caps, socks & essentials",
    image: "https://images.unsplash.com/photo-1521369909029-2afed882baee?auto=format&fit=crop&w=900&q=85",
    tag: "04",
  },
  {
    title: "Fitness Gear",
    subtitle: "Workout & training gear",
    image: "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=900&q=85",
    tag: "05",
  },
  {
    title: "Activewear",
    subtitle: "Performance & lifestyle",
    image: "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=900&q=85",
    tag: "06",
  },
];

export default function ApparelPage() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  useEffect(() => {
    let active = true;
    const loadAuth = async () => { if (!supabase) return; const { data } = await supabase.auth.getUser(); if (active) setIsLoggedIn(!!data.user); };
    void loadAuth();
    const { data: authListener } = supabase?.auth.onAuthStateChange((_event, session) => { if (active) setIsLoggedIn(!!session?.user); }) || { data: { subscription: null } };
    return () => { active = false; authListener?.subscription?.unsubscribe(); };
  }, []);
  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <Link className="brand" href="/" aria-label="Sole Market PH home">
            <img className="brand-mark-image" src="/sole-market-logo.svg" alt="Sole Market PH logo" />
            <span>SOLE MARKET <b>PH</b></span>
          </Link>
          <nav className="main-nav" aria-label="Main navigation">
            <Link href="/"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10.5 5 5h14l2 5.5M4 10.5V20h16v-9.5M3 10.5c0 2 3 2 3 0 0 2 3 2 3 0 0 2 3 2 3 0 0 2 3 2 3 0 0 2 3 2 3 0"/></svg><span>Marketplace</span></Link>
            <Link className="nav-active" href="/apparel"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4 12 2l4 2 4 2-2 5-2-1v10H8V10l-2 1-2-5 4-2Z"/></svg><span>Essentials</span></Link>
            <Link href="/community"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><circle cx="17" cy="9" r="2.5"/><path d="M2.5 20c.4-4 2.7-6 6.5-6s6.1 2 6.5 6M15 14.5c3.5-.2 5.5 1.5 6 4.5"/></svg><span>Community</span></Link>

            <Link href="/partners"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM19 8v6M22 11h-6"/></svg><span>Partners</span></Link>
            <Link className="main-nav-company-link" href="/company-legal">
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5h.01"/></svg>
              <span>Company &amp; Legal</span>
            </Link>
          </nav>
          <div className="header-actions">
            {!isLoggedIn && <Link className="login-link" href="/login">Seller Login</Link>}
            <Link className="btn" href="/seller">+ Post a Product</Link>
            <Link className="profile-link" href="/dashboard">My Profile</Link>
          </div>
        </div>
      </header>

      <main className="apparel-page">
        <section className="apparel-hero">
          <div className="apparel-hero-copy">
            <span className="apparel-eyebrow"><span /> MORE THAN SNEAKERS</span>
            <h1>ESSENTIALS</h1>
            <p>Explore sportswear, everyday essentials, bags, and accessories — all in one place.</p>
            <div className="apparel-hero-actions">
              <a className="apparel-primary-link" href="#categories">Explore Categories <span>↓</span></a>
              <Link className="apparel-secondary-link" href="/">Back to Sneakers</Link>
            </div>
          </div>
          <div className="apparel-hero-image" role="img" aria-label="Athletic clothing and lifestyle fashion" />
          <div className="apparel-coming-soon" aria-label="Essentials coming soon">COMING SOON</div>
          <div className="apparel-hero-index">SM / 02</div>
        </section>

        <section className="apparel-intro" id="categories">
          <div>
            <span className="apparel-kicker">CURATED FOR YOUR EVERYDAY</span>
            <h2>Find your kind of gear.</h2>
          </div>
          <p>From training days to everyday fits, discover more essentials from the SOLE MARKET PH community.</p>
        </section>

        <section className="apparel-category-grid" aria-label="Essentials categories">
          {categories.map((category) => (
            <article className="apparel-category-card" key={category.title}>
              <div className="apparel-category-image" style={{ backgroundImage: `url("${category.image}")` }}>
                <span className="apparel-category-number">{category.tag}</span>
                <span className="apparel-category-arrow" aria-hidden="true">↗</span>
              </div>
              <div className="apparel-category-details">
                <div>
                  <h3>{category.title}</h3>
                  <p>{category.subtitle}</p>
                </div>
              </div>
            </article>
          ))}
        </section>

      </main>

      <footer className="site-footer apparel-site-footer">
        <div className="apparel-footer-inner">
          <div className="apparel-footer-legal">
            <strong>© {new Date().getFullYear()} SOLE MARKET PH. All Rights Reserved.</strong>
            <p>Platform operated by SOLE MARKET PH.</p>
            <p>SOLE MARKET PH is an independent marketplace and is not affiliated with, endorsed by, or officially connected to any shoe brand, manufacturer, or trademark owner.</p>
            <p>All product names, logos, and trademarks are the property of their respective owners.</p>
          </div>
          <nav className="apparel-footer-links" aria-label="Legal and support links">
            <Link href="/privacy">Privacy Policy</Link>
            <Link href="/terms">Terms</Link>
            <Link href="/community-guidelines">Community Guidelines</Link>
            <Link href="/support">Support</Link>
            <Link href="/account-deletion">Account Deletion</Link>
          </nav>
        </div>
      </footer>

      <style jsx>{`
        .apparel-site-footer {
          margin-top:0;
          display:block;
          width:100%;
          box-sizing:border-box;
          background:#FFFFFF;
          border-top:1px solid #E5E7EB;
          padding:38px 22px 34px;
        }
        .apparel-footer-inner {
          width:100%;
          max-width:1180px;
          margin:0 auto;
          padding:0;
          display:flex;
          flex-direction:column;
          align-items:flex-start;
          justify-content:flex-start;
          gap:16px;
          color:#475569;
          font-size:14px;
        }
        .apparel-footer-legal {
          width:100%;
          max-width:1000px;
          color:#475569;
          font-size:clamp(13px,1.8vw,16px);
          line-height:1.8;
          text-align:left;
        }
        .apparel-footer-legal strong {
          display:block;
          margin:0 0 16px;
          color:#111827;
          font-size:clamp(20px,3vw,30px);
          line-height:1.35;
          font-weight:800;
          letter-spacing:-.5px;
        }
        .apparel-footer-legal p {
          margin:0 0 14px;
          color:#64748B;
          font-size:clamp(13px,1.8vw,16px);
          line-height:1.8;
          text-align:left;
        }
        .apparel-footer-links {
          display:flex;
          flex-wrap:wrap;
          justify-content:flex-start;
          align-items:center;
          gap:12px 20px;
          padding-top:8px;
        }
        .apparel-footer-links a {
          color:#174EA6;
          font-size:clamp(12px,1.25vw,14px);
          font-weight:800;
          text-decoration:underline;
          text-underline-offset:4px;
          min-height:30px;
        }
        .apparel-footer-links a:hover { color:#0B367A; }
        @media(max-width:640px) {
          .apparel-site-footer { padding:30px 18px 32px; }
          .apparel-footer-inner { gap:14px; }
          .apparel-footer-legal { font-size:13px; line-height:1.7; }
          .apparel-footer-legal strong { font-size:21px; margin-bottom:12px; }
          .apparel-footer-legal p { font-size:13px; line-height:1.7; margin-bottom:12px; }
          .apparel-footer-links { gap:8px 16px; padding-top:4px; }
          .apparel-footer-links a { font-size:12px; min-height:28px; }
        }
        .brand-mark-image { display:block; width:34px; height:34px; object-fit:contain; border-radius:8px; }
        .apparel-page { max-width:1220px; margin:0 auto; padding:30px 26px 76px; }
        .apparel-hero { min-height:390px; position:relative; display:flex; align-items:center; overflow:hidden; padding:56px 58px; border-radius:24px; color:#fff; background:#08111f; isolation:isolate; }
        .apparel-hero:before { content:""; position:absolute; z-index:-1; inset:0; background:linear-gradient(90deg,rgba(3,9,19,.98) 0%,rgba(3,9,19,.88) 42%,rgba(3,9,19,.12) 100%); }
        .apparel-hero-image { position:absolute; z-index:-2; inset:0 0 0 35%; background-image:url("https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=1600&q=90"); background-size:cover; background-position:center 38%; }
        .apparel-coming-soon { position:absolute; z-index:4; left:50%; bottom:18px; transform:translateX(-50%); display:inline-flex; align-items:center; justify-content:center; width:max-content; min-width:190px; padding:12px 28px; box-sizing:border-box; border:0; border-radius:999px; background:#dc2626; color:#fff; font-size:12px; font-weight:900; letter-spacing:1.2px; line-height:1; white-space:nowrap; box-shadow:0 5px 16px rgba(0,0,0,.22); }
        .apparel-hero-copy { max-width:600px; }
        .apparel-eyebrow { display:inline-flex; align-items:center; gap:9px; color:#c9d8ef; font-size:10px; font-weight:900; letter-spacing:1.8px; }
        .apparel-eyebrow span { width:8px; height:8px; border-radius:50%; background:#1688ff; box-shadow:0 0 15px #1688ff; }
        .apparel-hero h1 { margin:22px 0 14px; color:#fff; font-size:clamp(42px,6vw,72px); line-height:.98; letter-spacing:-3px; font-weight:900; }
        .apparel-hero h1 em { color:#268cff; font-style:normal; }
        .apparel-hero-copy p { max-width:460px; margin:0; color:#d2dbea; font-size:15px; line-height:1.7; }
        .apparel-hero-actions { display:flex; align-items:center; gap:22px; margin-top:28px; flex-wrap:wrap; }
        .apparel-primary-link { display:inline-flex; align-items:center; gap:12px; padding:13px 17px; border-radius:10px; background:#075ce5; color:#fff; font-size:12px; font-weight:850; }
        .apparel-secondary-link { color:#e1eaf7; font-size:12px; font-weight:800; }
        .apparel-hero-index { position:absolute; right:28px; bottom:24px; color:#fff9; font-size:10px; font-weight:900; letter-spacing:2px; }
        .apparel-intro { display:flex; align-items:end; justify-content:space-between; gap:24px; margin:46px 0 22px; }
        .apparel-kicker { color:#075ce5; font-size:10px; font-weight:900; letter-spacing:1.5px; }
        .apparel-intro h2 { margin:8px 0 0; color:var(--ink); font-size:30px; letter-spacing:-1.1px; }
        .apparel-intro > p { max-width:390px; margin:0 0 3px; color:var(--muted); font-size:13px; line-height:1.65; }
        .apparel-category-grid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:18px; }
        .apparel-category-card { overflow:hidden; border:1px solid var(--line); border-radius:16px; background:#fff; transition:transform .2s ease,box-shadow .2s ease; }
        .apparel-category-card:hover { transform:translateY(-3px); box-shadow:0 14px 34px #0b1b3215; }
        .apparel-category-image { position:relative; height:210px; background-size:cover; background-position:center; }
        .apparel-category-image:after { content:""; position:absolute; inset:45% 0 0; background:linear-gradient(transparent,rgba(4,12,24,.38)); }
        .apparel-category-number { position:absolute; z-index:1; top:13px; left:14px; padding:6px 9px; border:1px solid #ffffff70; border-radius:7px; background:#07101b66; color:#fff; font-size:10px; font-weight:900; }
        .apparel-category-arrow { position:absolute; z-index:1; right:14px; bottom:12px; display:grid; width:32px; height:32px; place-items:center; border-radius:50%; background:#fff; color:#075ce5; font-size:18px; }
        .apparel-category-details { display:flex; align-items:center; justify-content:space-between; padding:16px 17px 18px; }
        .apparel-category-details h3 { margin:0 0 5px; color:#172235; font-size:16px; font-weight:850; letter-spacing:-.25px; }
        .apparel-category-details p { margin:0; color:#738095; font-size:11px; }
        @media(max-width:760px) {
          .apparel-page { padding:18px 15px 50px; }
          .apparel-hero { min-height:390px; padding:34px 25px; border-radius:18px; }
          .apparel-hero-image { left:18%; background-position:58% center; }
          .apparel-coming-soon { bottom:18px; min-width:178px; padding:11px 24px; font-size:11px; }
          .apparel-hero:before { background:linear-gradient(90deg,rgba(3,9,19,.96),rgba(3,9,19,.76) 62%,rgba(3,9,19,.28)); }
          .apparel-hero h1 { font-size:clamp(42px,10vw,60px); letter-spacing:-2px; }
          .apparel-hero-copy p { max-width:340px; font-size:13px; }
          .apparel-intro { display:block; margin:32px 0 18px; }
          .apparel-intro h2 { font-size:25px; }
          .apparel-intro > p { margin-top:9px; }
          .apparel-category-grid { grid-template-columns:repeat(2,minmax(0,1fr)); gap:11px; }
          .apparel-category-image { height:155px; }
          .apparel-category-details { padding:12px; }
          .apparel-category-details h3 { font-size:13px; }
          .apparel-category-details p { font-size:10px; }
        }
        @media(max-width:380px) {
          .apparel-category-grid { grid-template-columns:1fr; }
          .apparel-category-image { height:190px; }
        }
      `}</style>
    </>
  );
}
