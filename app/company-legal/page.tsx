"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";


export default function CompanyLegalPage() {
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
            <Link href="/apparel"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4 12 2l4 2 4 2-2 5-2-1v10H8V10l-2 1-2-5 4-2Z"/></svg><span>Essentials</span></Link>
            <Link href="/community"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><circle cx="17" cy="9" r="2.5"/><path d="M2.5 20c.4-4 2.7-6 6.5-6s6.1 2 6.5 6M15 14.5c3.5-.2 5.5 1.5 6 4.5"/></svg><span>Community</span></Link>
            <Link href="/partners"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM19 8v6M22 11h-6"/></svg><span>Partners</span></Link>
            <Link className="main-nav-company-link nav-active" href="/company-legal" aria-current="page">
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

      <main className="company-legal-page">
        <div className="company-legal-heading">
          <span className="company-legal-kicker">SOLE MARKET PH</span>
          <h1>Company &amp; Legal</h1>
          <p>Learn more about our marketplace and how we protect your information.</p>
        </div>

        <section className="company-legal-cards" aria-label="Company and legal resources">
          <Link className="company-legal-card" href="/privacy-policy">
            <span className="company-legal-card-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="M12 2.5 20 6v5.5c0 5-3.2 8.5-8 10-4.8-1.5-8-5-8-10V6l8-3.5Z"/><path d="m8.5 12 2.2 2.2 4.8-5"/></svg>
            </span>
            <span className="company-legal-card-copy">
              <strong>Privacy Policy</strong>
              <span>Understand what information we collect, how we use it, and how we keep it protected.</span>
              <b>Read Privacy Policy <span aria-hidden="true">→</span></b>
            </span>
            <span className="company-legal-card-arrow" aria-hidden="true">›</span>
          </Link>

          <Link className="company-legal-card" href="/about">
            <span className="company-legal-card-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5h.01"/></svg>
            </span>
            <span className="company-legal-card-copy">
              <strong>About Us</strong>
              <span>Discover our mission, vision, and commitment to the Filipino sneaker community.</span>
              <b>Learn About Us <span aria-hidden="true">→</span></b>
            </span>
            <span className="company-legal-card-arrow" aria-hidden="true">›</span>
          </Link>
        </section>

        <div className="company-legal-back">
          <Link href="/">← Back to Marketplace</Link>
        </div>
      </main>
    </>
  );
}
