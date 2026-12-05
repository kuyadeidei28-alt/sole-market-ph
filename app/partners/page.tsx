import Link from "next/link";

const plans = [
  {
    name: "Community Partner",
    price: "FREE",
    description: "For sneaker groups, collectors, and local communities.",
    benefits: ["Community introduction", "Partner listing", "Link to your community"],
    tone: "silver",
  },
  {
    name: "Featured Partner",
    price: "₱299",
    period: "/ month",
    description: "For growing sneaker shops and related businesses.",
    benefits: ["Featured partner card", "Business description and links", "Monthly visibility"],
    tone: "blue",
  },
  {
    name: "Premium Partner",
    price: "₱599",
    period: "/ month",
    description: "For established brands and businesses seeking more exposure.",
    benefits: ["Priority featured placement", "Expanded partner profile", "Monthly visibility"],
    tone: "violet",
    popular: true,
  },
  {
    name: "Official Sponsor",
    price: "₱1,500",
    period: "/ month",
    description: "For campaigns, events, and major community supporters.",
    benefits: ["Sponsor highlight", "Campaign or event feature", "Premium brand exposure"],
    tone: "gold",
  },
];

export default function PartnersPage() {
  return (
    <main style={{ minHeight: "100vh", background: "#f3f6fb", color: "#0f172a" }}>
      <header style={{ position: "sticky", top: 0, zIndex: 20, background: "rgba(255,255,255,.96)", borderBottom: "1px solid #e2e8f0", backdropFilter: "blur(12px)" }}>
        <div style={{ maxWidth: 1180, margin: "0 auto", minHeight: 68, padding: "0 22px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
          <Link href="/" style={{ display: "flex", alignItems: "center", gap: 10, color: "#0f172a", textDecoration: "none", fontSize: 15, fontWeight: 950, letterSpacing: "-.3px" }}>
            <img src="/sole-market-logo.svg" alt="" style={{ width: 34, height: 34, objectFit: "contain" }} />
            SOLE MARKET <span style={{ color: "#2563eb" }}>PH</span>
          </Link>
          <nav aria-label="Partners navigation" style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 12, fontWeight: 800 }}>
            <Link href="/" style={{ color: "#475569", textDecoration: "none" }}>Marketplace</Link>
            <span style={{ color: "#2563eb" }}>Partners</span>
            <Link href="/community" style={{ color: "#475569", textDecoration: "none" }}>Community</Link>
          </nav>
        </div>
      </header>

      <section style={{ background: "linear-gradient(135deg,#071426 0%,#0b2342 58%,#102f58 100%)", color: "#fff", padding: "clamp(42px,7vw,82px) 22px 58px" }}>
        <div style={{ maxWidth: 1180, margin: "0 auto" }}>
          <span style={{ color: "#93c5fd", fontSize: 11, fontWeight: 900, letterSpacing: 2 }}>✦ COMMUNITY • BRANDS • BUSINESSES</span>
          <h1 style={{ margin: "14px 0 14px", fontSize: "clamp(34px,6vw,58px)", lineHeight: 1.04, letterSpacing: "-2px", fontWeight: 950 }}>SOLE MARKET <span style={{ color: "#60a5fa" }}>PARTNERS</span></h1>
          <p style={{ maxWidth: 720, margin: 0, color: "#d7e5f6", fontSize: "clamp(15px,2vw,18px)", lineHeight: 1.8 }}>A dedicated space for sneaker businesses, brands, communities, and sponsors to connect with the Filipino sneaker community.</p>
          <div style={{ marginTop: 25, display: "inline-flex", padding: "9px 14px", border: "1px solid rgba(147,197,253,.38)", borderRadius: 999, color: "#bfdbfe", fontSize: 11, fontWeight: 900, letterSpacing: ".7px" }}>PARTNERSHIP PROGRAM PREVIEW</div>
        </div>
      </section>

      <section style={{ maxWidth: 1180, margin: "0 auto", padding: "38px 22px 72px" }}>
        <div style={{ marginBottom: 24 }}>
          <span style={{ color: "#2563eb", fontSize: 10, fontWeight: 950, letterSpacing: 1.8 }}>PARTNERSHIP OPTIONS</span>
          <h2 style={{ margin: "8px 0", fontSize: "clamp(25px,4vw,34px)", letterSpacing: "-1px" }}>Choose how to partner with us</h2>
          <p style={{ margin: 0, color: "#64748b", fontSize: 14, lineHeight: 1.7 }}>Packages for communities, growing businesses, established brands, and sponsors.</p>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,245px),1fr))", gap: 16 }}>
          {plans.map((plan) => (
            <article key={plan.name} style={{ position: "relative", display: "flex", flexDirection: "column", padding: 22, borderRadius: 18, background: "#fff", border: plan.popular ? "2px solid #818cf8" : "1px solid #dbe4f0", boxShadow: "0 10px 28px rgba(15,23,42,.06)" }}>
              {plan.popular && <span style={{ position: "absolute", top: 14, right: 14, padding: "5px 8px", borderRadius: 99, background: "#e0e7ff", color: "#3730a3", fontSize: 9, fontWeight: 950 }}>POPULAR</span>}
              <h3 style={{ margin: "0 0 12px", paddingRight: plan.popular ? 68 : 0, color: plan.tone === "gold" ? "#a16207" : plan.tone === "violet" ? "#6d28d9" : plan.tone === "blue" ? "#1d4ed8" : "#475569", fontSize: 16, fontWeight: 900 }}>{plan.name}</h3>
              <div style={{ color: "#0f172a", fontSize: 32, fontWeight: 950, letterSpacing: "-1px" }}>{plan.price}<span style={{ marginLeft: 5, color: "#64748b", fontSize: 11, fontWeight: 700 }}>{plan.period || ""}</span></div>
              <p style={{ minHeight: 56, margin: "10px 0 16px", color: "#64748b", fontSize: 13, lineHeight: 1.6 }}>{plan.description}</p>
              <div style={{ height: 1, background: "#e2e8f0", marginBottom: 15 }} />
              <ul style={{ display: "grid", gap: 11, margin: 0, padding: 0, listStyle: "none", color: "#334155", fontSize: 12, lineHeight: 1.45 }}>
                {plan.benefits.map((benefit) => <li key={benefit}><span style={{ color: "#2563eb", marginRight: 8, fontWeight: 950 }}>✓</span>{benefit}</li>)}
              </ul>
            </article>
          ))}
        </div>
        <div style={{ marginTop: 24, padding: 20, border: "1px solid #dbe4f0", borderRadius: 16, background: "#fff" }}>
          <h2 style={{ margin: "0 0 7px", fontSize: 17 }}>Interested in becoming a partner?</h2>
          <p style={{ margin: 0, color: "#64748b", fontSize: 13, lineHeight: 1.7 }}>Partner applications, admin review, and payment processing will be introduced in a later phase. For now, this page is a preview of the proposed packages.</p>
        </div>
        <p style={{ margin: "18px 0 0", color: "#94a3b8", fontSize: 11, lineHeight: 1.6 }}>Introductory proposal rates only. Final prices, benefits, and program availability are subject to confirmation by SOLE MARKET PH.</p>
      </section>

      <footer style={{ background: "#090f1a", color: "#cbd5e1", padding: "25px 22px", fontSize: 12 }}>
        <div style={{ maxWidth: 1180, margin: "0 auto", display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 12 }}>
          <span>© {new Date().getFullYear()} SOLE MARKET PH. All Rights Reserved.</span>
          <Link href="/" style={{ color: "#bfdbfe" }}>Back to Marketplace</Link>
        </div>
      </footer>
    </main>
  );
}
