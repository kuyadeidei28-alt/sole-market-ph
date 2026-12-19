"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

export default function Dashboard() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [storeName, setStoreName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [verificationStatus, setVerificationStatus] = useState("");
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
      const { data: profile } = await supabase
        .from("profiles")
        .select("display_name,avatar_url")
        .eq("id", session.user.id)
        .maybeSingle();
      const { data: verification } = await supabase
        .from("seller_verifications")
        .select("status")
        .eq("seller_id", session.user.id)
        .maybeSingle();
      setStoreName(profile?.display_name?.trim() || "Your Seller Store");
      setAvatarUrl(profile?.avatar_url || "");
      setVerificationStatus(verification?.status || "");
      setLoading(false);
    }

    checkUser();
  }, [router]);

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
        </nav>
      </header>

      <main className="seller-dashboard-main">
        <section className="seller-dashboard-heading">
          <div>
            <span className="seller-dashboard-eyebrow">SELLER CENTER</span>
            <h1>Seller Dashboard</h1>
            <p>Welcome back, Seller! Manage your store and listings in one place.</p>
          </div>
          <div className="seller-dashboard-account">
            <span className="seller-dashboard-avatar">SM</span>
            <span><small>LOGGED IN AS</small><strong>{email}</strong></span>
          </div>
        </section>

        <section className="seller-dashboard-mobile-profile" aria-label="Seller profile status">
          <div className="seller-dashboard-mobile-avatar">
            {avatarUrl ? <img src={avatarUrl} alt="" /> : <span>{storeName.slice(0, 1).toUpperCase()}</span>}
          </div>
          <div className="seller-dashboard-mobile-profile-copy">
            <span className="seller-dashboard-mobile-welcome">WELCOME,</span>
            <strong>{storeName}</strong>
            <div className="seller-dashboard-mobile-badges">
              {verificationStatus === "verified" ? (
                <>
                  <span className="seller-dashboard-approved">✓ Approved Seller</span>
                  <span className="seller-dashboard-verified">✓ Verified Supplier</span>
                </>
              ) : verificationStatus === "pending" ? (
                <span className="seller-dashboard-pending">◷ Verification Pending</span>
              ) : verificationStatus === "rejected" || verificationStatus === "suspended" ? (
                <span className="seller-dashboard-pending">! Verification {verificationStatus}</span>
              ) : (
                <span className="seller-dashboard-pending">Verification Not Submitted</span>
              )}
            </div>
          </div>
          <span className="seller-dashboard-mobile-crown" aria-hidden="true">♛</span>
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
            <span className="seller-dashboard-card-kicker">SELLER TOOLS</span>
            <h2>Share Your Available Stock</h2>
            <p>Share your approved On-Hand shoes with customers through one store link.</p>
            <Link className="seller-dashboard-action" href="/share-store">Create My Store Link <span>→</span></Link>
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

