"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

export default function Dashboard() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function checkUser() {
      if (!supabase) {
        router.replace("/login");
        return;
      }

      // Read the persisted local session first. A temporary network error while
      // validating the user should not look like an intentional logout.
      const { data: { session }, error } = await supabase.auth.getSession();

      if (error || !session?.user) {
        router.replace("/login");
        return;
      }

      setEmail(session.user.email || "");
      setLoading(false);
    }

    checkUser();
  }, [router]);

  async function logout() {
    if (!supabase) return;

    const { error } = await supabase.auth.signOut();

    if (!error) {
      router.replace("/");
    }
  }

  if (loading) {
    return <main className="panel">Loading dashboard...</main>;
  }

  return (
    <div className="seller-dashboard-page">
      <header className="top seller-dashboard-top">
        <div className="seller-dashboard-brand-group">
          <Link className="seller-dashboard-logo-link" href="/" aria-label="SOLE MARKET PH home">
            <img src="/sole-market-logo.svg" alt="SOLE MARKET PH" width={42} height={42} style={{ width: 42, height: 42, maxWidth: 42, maxHeight: 42, display: "block", objectFit: "contain" }} />
          </Link>
          <span className="seller-dashboard-header-tagline">Built for the sneaker community</span>
        </div>
        <nav>
          <Link href="/">Marketplace</Link>
          <button className="btn seller-dashboard-logout" onClick={logout}>Logout</button>
        </nav>
      </header>

      <main className="seller-dashboard-main">
        <section className="seller-dashboard-heading">
          <div>
            <span className="seller-dashboard-eyebrow">SELLER CENTER</span>
            <h1>Seller Dashboard</h1>
            <p>Welcome back, Seller! Manage your store and listings in one place.</p>
            <span className="seller-dashboard-tagline">Built for the sneaker community</span>
          </div>
          <div className="seller-dashboard-account">
            <span className="seller-dashboard-avatar">SM</span>
            <span><small>LOGGED IN AS</small><strong>{email}</strong></span>
          </div>
        </section>

        <section className="seller-dashboard-grid" aria-label="Seller tools">
          <article className="seller-dashboard-card seller-dashboard-card-primary">
            <span className="seller-dashboard-card-icon">▤</span>
            <span className="seller-dashboard-card-kicker">YOUR INVENTORY</span>
            <h2>My Products</h2>
            <p>Manage, update, and keep track of your shoe listings.</p>
            <Link className="seller-dashboard-action" href="/my-products">Manage Products <span>→</span></Link>
          </article>

          <article className="seller-dashboard-card">
            <span className="seller-dashboard-card-icon">✓</span>
            <span className="seller-dashboard-card-kicker">ACCOUNT TRUST</span>
            <h2>Seller Verification</h2>
            <p>Submit your government ID and business documents when required.</p>
            <Link className="seller-dashboard-action seller-dashboard-action-blue" href="/verification">Verify Seller Account <span>→</span></Link>
          </article>

          <article className="seller-dashboard-card">
            <span className="seller-dashboard-card-icon">↗</span>
            <span className="seller-dashboard-card-kicker">SHARE YOUR STOCK</span>
            <h2>Private Store Link</h2>
            <p>Create a private, expiring link to share your approved On-Hand collection with customers through Messenger.</p>
            <Link className="seller-dashboard-action" href="/share-store">Create Share Link <span>→</span></Link>
          </article>

          <article className="seller-dashboard-card seller-dashboard-subscription-card">
            <span className="seller-dashboard-card-icon">◇</span>
            <span className="seller-dashboard-card-kicker">SELLER MEMBERSHIP</span>
            <h2>Subscription</h2>
            <p>View your membership plans and subscription status.</p>
            <div className="seller-dashboard-plan-price">₱99 <small>/ month</small></div>
            <Link className="seller-dashboard-action" href="/subscription">View Plans <span>→</span></Link>
          </article>

          <article className="seller-dashboard-card">
            <span className="seller-dashboard-card-icon">◎</span>
            <span className="seller-dashboard-card-kicker">YOUR STORE</span>
            <h2>Seller Profile</h2>
            <p>Set your store name, location, bio, and Messenger contact.</p>
            <Link className="seller-dashboard-action" href="/settings">Edit Seller Profile <span>→</span></Link>
          </article>

          <article className="seller-dashboard-card">
            <span className="seller-dashboard-card-icon">⌖</span>
            <span className="seller-dashboard-card-kicker">COMMUNITY</span>
            <h2>Seller Directory</h2>
            <p>Discover sellers and browse their approved listings.</p>
            <Link className="seller-dashboard-action" href="/sellers">Browse Sellers <span>→</span></Link>
          </article>

          <article className="seller-dashboard-card">
            <span className="seller-dashboard-card-icon">↗</span>
            <span className="seller-dashboard-card-kicker">PARTNER PROGRAM</span>
            <h2>Referral Dashboard</h2>
            <p>View your invitation link, direct referrals, and earned commissions.</p>
            <Link className="seller-dashboard-action" href="/referrals">Open Referral Dashboard <span>→</span></Link>
          </article>
        </section>
        <footer className="seller-dashboard-footer">SOLE MARKET PH <span>·</span> Built for the sneaker community</footer>
      </main>
    </div>
  );

}

