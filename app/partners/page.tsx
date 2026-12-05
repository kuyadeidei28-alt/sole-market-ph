"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

const plans = [
  { name: "Community Partner", price: "FREE", description: "For sneaker groups, collectors, and local communities.", benefits: ["Community introduction", "Partner listing", "Link to your community"], tone: "silver" },
  { name: "Featured Partner", price: "₱299", period: "/ month", description: "For growing sneaker shops and related businesses.", benefits: ["Featured partner card", "Business description and links", "Monthly visibility"], tone: "blue" },
  { name: "Premium Partner", price: "₱599", period: "/ month", description: "For established brands and businesses seeking more exposure.", benefits: ["Priority featured placement", "Expanded partner profile", "Monthly visibility"], tone: "violet", popular: true },
  { name: "Official Sponsor", price: "₱1,500", period: "/ month", description: "For campaigns, events, and major community supporters.", benefits: ["Sponsor highlight", "Campaign or event feature", "Premium brand exposure"], tone: "gold" },
];

const fieldStyle = { width: "100%", boxSizing: "border-box" as const, border: "1px solid #cbd5e1", borderRadius: 10, padding: "12px 13px", color: "#0f172a", background: "#fff", fontSize: 14, outlineColor: "#2563eb" };
const labelStyle = { display: "grid", gap: 7, color: "#334155", fontSize: 12, fontWeight: 800 as const };

export default function PartnersPage() {
  useEffect(() => {
    // Start the Partners page at the same top position as the other public pages.
    window.scrollTo(0, 0);
  }, []);

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submitApplication(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setMessage(""); setError("");
    if (!supabase) {
      setError("Application service is not configured yet. Please try again later.");
      setBusy(false); return;
    }
    const form = new FormData(event.currentTarget);
    const payload = {
      organization_name: String(form.get("organization_name") || "").trim(),
      partner_type: String(form.get("partner_type") || ""),
      package_name: String(form.get("package_name") || ""),
      description: String(form.get("description") || "").trim(),
      website_url: String(form.get("website_url") || "").trim() || null,
      facebook_url: String(form.get("facebook_url") || "").trim() || null,
      instagram_url: String(form.get("instagram_url") || "").trim() || null,
      contact_person: String(form.get("contact_person") || "").trim(),
      email: String(form.get("email") || "").trim(),
      contact_number: String(form.get("contact_number") || "").trim() || null,
      location: String(form.get("location") || "").trim(),
      status: "pending",
    };
    const { error: submitError } = await supabase.from("sole_market_partner_applications").insert(payload);
    if (submitError) {
      setError(submitError.code === "42P01" || submitError.message.toLowerCase().includes("schema cache")
        ? "The application form is ready, but its database setup is still pending. Please try again later."
        : "We could not submit your application. Please check your details and try again.");
    } else {
      event.currentTarget.reset();
      setMessage("Application submitted! Our team will review your details. Submission does not guarantee approval.");
    }
    setBusy(false);
  }

  return (
    <main className="partners-page" style={{ minHeight: "100vh", width: "100%", maxWidth: "100%", margin: 0, background: "#f3f6fb", color: "#0f172a" }}>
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
            <Link className="nav-active" href="/partners"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM19 8v6M22 11h-6"/></svg><span>Partners</span></Link>
            <Link className="main-nav-company-link" href="/company-legal">
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5h.01"/></svg>
              <span>Company &amp; Legal</span>
            </Link>
          </nav>
          <div className="header-actions">
            <Link className="btn" href="/seller">+ Post a Product</Link>
            <Link className="profile-link" href="/dashboard">My Profile</Link>
          </div>
        </div>
      </header>
      <section className="partners-hero" style={{ width: "100%", background: "linear-gradient(135deg,#071426 0%,#0b2342 58%,#102f58 100%)", color: "#fff", padding: "clamp(42px,7vw,82px) clamp(18px,4vw,48px) 58px" }}>
        <div style={{ width: "100%", maxWidth: 1440, margin: "0 auto" }}>
          <span style={{ color: "#93c5fd", fontSize: 11, fontWeight: 900, letterSpacing: 2 }}>✦ COMMUNITY • BRANDS • BUSINESSES</span>
          <h1 style={{ margin: "14px 0", fontSize: "clamp(34px,6vw,58px)", lineHeight: 1.04, letterSpacing: "-2px", fontWeight: 950 }}>SOLE MARKET <span style={{ color: "#60a5fa" }}>PARTNERS</span></h1>
          <p style={{ maxWidth: 720, margin: 0, color: "#d7e5f6", fontSize: "clamp(15px,2vw,18px)", lineHeight: 1.8 }}>A dedicated space for sneaker businesses, brands, communities, and sponsors to connect with the Filipino sneaker community.</p>
        </div>
      </section>
      <section className="partners-content" style={{ width: "100%", maxWidth: 1440, margin: "0 auto", padding: "38px clamp(18px,4vw,48px) 72px" }}>
        <div style={{ marginBottom: 24 }}>
          <span style={{ color: "#2563eb", fontSize: 10, fontWeight: 950, letterSpacing: 1.8 }}>PARTNERSHIP OPTIONS</span>
          <h2 style={{ margin: "8px 0", fontSize: "clamp(25px,4vw,34px)", letterSpacing: "-1px" }}>Choose how to partner with us</h2>
          <p style={{ margin: 0, color: "#64748b", fontSize: 14, lineHeight: 1.7 }}>Packages for communities, growing businesses, established brands, and sponsors.</p>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,245px),1fr))", gap: 16 }}>
          {plans.map((plan) => <article key={plan.name} style={{ position: "relative", display: "flex", flexDirection: "column", padding: 22, borderRadius: 18, background: "#fff", border: plan.popular ? "2px solid #818cf8" : "1px solid #dbe4f0", boxShadow: "0 10px 28px rgba(15,23,42,.06)" }}>
            {plan.popular && <span style={{ position: "absolute", top: 14, right: 14, padding: "5px 8px", borderRadius: 99, background: "#e0e7ff", color: "#3730a3", fontSize: 9, fontWeight: 950 }}>POPULAR</span>}
            <h3 style={{ margin: "0 0 12px", paddingRight: plan.popular ? 68 : 0, color: plan.tone === "gold" ? "#a16207" : plan.tone === "violet" ? "#6d28d9" : plan.tone === "blue" ? "#1d4ed8" : "#475569", fontSize: 16, fontWeight: 900 }}>{plan.name}</h3>
            <div style={{ color: "#0f172a", fontSize: 32, fontWeight: 950, letterSpacing: "-1px" }}>{plan.price}<span style={{ marginLeft: 5, color: "#64748b", fontSize: 11, fontWeight: 700 }}>{plan.period || ""}</span></div>
            <p style={{ minHeight: 56, margin: "10px 0 16px", color: "#64748b", fontSize: 13, lineHeight: 1.6 }}>{plan.description}</p><div style={{ height: 1, background: "#e2e8f0", marginBottom: 15 }} />
            <ul style={{ display: "grid", gap: 11, margin: 0, padding: 0, listStyle: "none", color: "#334155", fontSize: 12, lineHeight: 1.45 }}>{plan.benefits.map((benefit) => <li key={benefit}><span style={{ color: "#2563eb", marginRight: 8, fontWeight: 950 }}>✓</span>{benefit}</li>)}</ul>
          </article>)}
        </div>

        <section id="apply" style={{ marginTop: 34, padding: "clamp(20px,4vw,32px)", border: "1px solid #dbe4f0", borderRadius: 20, background: "#fff", boxShadow: "0 12px 30px rgba(15,23,42,.05)" }}>
          <span style={{ color: "#2563eb", fontSize: 10, fontWeight: 950, letterSpacing: 1.8 }}>PARTNER APPLICATION</span>
          <h2 style={{ margin: "8px 0", fontSize: "clamp(23px,4vw,30px)", letterSpacing: "-.7px" }}>Become a SOLE MARKET Partner</h2>
          <p style={{ margin: "0 0 22px", color: "#64748b", fontSize: 13, lineHeight: 1.7 }}>Tell us about your business, brand, community, or sponsorship proposal. All applications are reviewed by our admin team.</p>
          <form onSubmit={submitApplication} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,260px),1fr))", gap: 15 }}>
            <label style={labelStyle}>Business / Brand / Community Name<input name="organization_name" required maxLength={120} style={fieldStyle} placeholder="Your organization name" /></label>
            <label style={labelStyle}>Partner Type<select name="partner_type" required style={fieldStyle} defaultValue=""><option value="" disabled>Select type</option><option value="business">Business</option><option value="brand">Brand</option><option value="community">Community</option><option value="sponsor">Sponsor</option></select></label>
            <label style={labelStyle}>Interested Package<select name="package_name" required style={fieldStyle} defaultValue=""><option value="" disabled>Select package</option>{plans.map(p => <option key={p.name} value={p.name}>{p.name} — {p.price}{p.period || ""}</option>)}</select></label>
            <label style={labelStyle}>Contact Person<input name="contact_person" required maxLength={100} style={fieldStyle} placeholder="Full name" /></label>
            <label style={labelStyle}>Email Address<input name="email" type="email" required maxLength={254} style={fieldStyle} placeholder="you@example.com" /></label>
            <label style={labelStyle}>Contact Number <span style={{ color: "#94a3b8", fontWeight: 500 }}>(optional)</span><input name="contact_number" type="tel" maxLength={30} style={fieldStyle} placeholder="+63..." /></label>
            <label style={labelStyle}>Location<input name="location" required maxLength={120} style={fieldStyle} placeholder="City / Province" /></label>
            <label style={labelStyle}>Website <span style={{ color: "#94a3b8", fontWeight: 500 }}>(optional)</span><input name="website_url" type="url" maxLength={500} style={fieldStyle} placeholder="https://..." /></label>
            <label style={labelStyle}>Facebook Page / Profile <span style={{ color: "#94a3b8", fontWeight: 500 }}>(optional)</span><input name="facebook_url" type="url" maxLength={500} style={fieldStyle} placeholder="https://facebook.com/..." /></label>
            <label style={labelStyle}>Instagram <span style={{ color: "#94a3b8", fontWeight: 500 }}>(optional)</span><input name="instagram_url" type="url" maxLength={500} style={fieldStyle} placeholder="https://instagram.com/..." /></label>
            <label style={{ ...labelStyle, gridColumn: "1 / -1" }}>About your organization / partnership proposal<textarea name="description" required minLength={20} maxLength={1500} rows={5} style={{ ...fieldStyle, resize: "vertical" }} placeholder="Tell us about your business, brand, community, audience, or proposed collaboration." /></label>
            <div style={{ gridColumn: "1 / -1", display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12 }}>
              <button type="submit" disabled={busy} style={{ border: 0, borderRadius: 10, padding: "13px 20px", background: busy ? "#94a3b8" : "#2563eb", color: "#fff", fontWeight: 900, cursor: busy ? "wait" : "pointer" }}>{busy ? "Submitting..." : "Submit Application"}</button>
              <span style={{ color: "#94a3b8", fontSize: 11 }}>Submission is subject to manual review and does not guarantee approval.</span>
            </div>
          </form>
          {message && <p role="status" style={{ marginTop: 16, padding: 13, borderRadius: 10, background: "#ecfdf5", color: "#166534", fontSize: 13 }}>{message}</p>}
          {error && <p role="alert" style={{ marginTop: 16, padding: 13, borderRadius: 10, background: "#fef2f2", color: "#b91c1c", fontSize: 13 }}>{error}</p>}
        </section>
        <p style={{ margin: "18px 0 0", color: "#94a3b8", fontSize: 11, lineHeight: 1.6 }}>Introductory proposal rates only. Final prices, benefits, and program availability are subject to confirmation by SOLE MARKET PH.</p>
      </section>
      <footer className="partners-footer" style={{ width: "100%", background: "#090f1a", color: "#cbd5e1", padding: "25px clamp(18px,4vw,48px)", fontSize: 12 }}><div style={{ width: "100%", maxWidth: 1440, margin: "0 auto", display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 12 }}><span>© {new Date().getFullYear()} SOLE MARKET PH. All Rights Reserved.</span><Link href="/" style={{ color: "#bfdbfe" }}>Back to Marketplace</Link></div></footer>
    </main>
  );
}
