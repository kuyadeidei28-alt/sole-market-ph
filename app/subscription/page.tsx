
"use client";

import { useEffect, useState, type CSSProperties, type FormEvent } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

const QR_IMAGES = [
  { name: "GCash", file: "1000057693.jpg" },
  { name: "BPI", file: "1000057695.png" },
];

const QR_BUCKET = "subsciption-qr.";
const BUCKET = "subscription-receipts";
type PaymentMethod = "GCash" | "BPI";
type MembershipTier = "monthly" | "silver" | "gold";
type PaymentHistoryRecord = {
  id: string; amount: number; membership_tier: string | null; payment_method: string | null;
  reference_number: string | null; status: string; proof_url: string | null;
  rejection_reason: string | null; created_at: string; reviewed_at: string | null;
};
type SubscriptionHistoryRecord = {
  id: string; status: string; membership_tier: string | null;
  started_at: string | null; expires_at: string | null; created_at: string;
};
function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object") {
    const value = error as { message?: unknown; error_description?: unknown; details?: unknown };
    for (const candidate of [value.message, value.error_description, value.details]) {
      if (typeof candidate === "string" && candidate.trim()) return candidate;
    }
  }
  return fallback;
}

export default function SubscriptionPage() {
  const [loading, setLoading] = useState(true);
  const [enabled, setEnabled] = useState(false);
  const [prices, setPrices] = useState<Record<MembershipTier, number>>({ monthly: 99, silver: 295, gold: 590 });
  const [selectedTier, setSelectedTier] = useState<MembershipTier>("monthly");
  const price = prices[selectedTier];
  const [userId, setUserId] = useState("");
  const [reference, setReference] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("GCash");
  const [file, setFile] = useState<File | null>(null);
  const [payments, setPayments] = useState<PaymentHistoryRecord[]>([]);
  const [subscriptions, setSubscriptions] = useState<SubscriptionHistoryRecord[]>([]);
  const [qrUrls, setQrUrls] = useState<Record<string, string>>({});
  const [agreementAccepted, setAgreementAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function refresh() {
    const client = supabase;
    if (!client) throw new Error("Supabase connection unavailable.");

    const [
      { data: paymentRows, error: paymentError },
      { data: subscriptionRows, error: subscriptionError },
    ] = await Promise.all([
      client
        .from("subscription_payments")
        .select("id,amount,membership_tier,payment_method,reference_number,status,proof_url,rejection_reason,created_at,reviewed_at")
        .order("created_at", { ascending: false }),
      client
        .from("seller_subscriptions")
        .select("id,status,membership_tier,started_at,expires_at,created_at")
        .order("created_at", { ascending: false }),
    ]);

    if (paymentError) throw paymentError;
    if (subscriptionError) throw subscriptionError;

    setPayments(paymentRows || []);
    setSubscriptions(subscriptionRows || []);
  }

  useEffect(() => {
    let alive = true;

    async function init() {
      const client = supabase;

      if (!client) {
        setError("Supabase connection unavailable.");
        setLoading(false);
        return;
      }

      try {
        const { data: auth, error: authError } = await client.auth.getSession();

        if (authError || !auth.session?.user) {
          window.location.href = "/login";
          return;
        }

        if (!alive) return;
        setUserId(auth.session.user.id);

        const { data: settings, error: settingsError } = await client
          .from("subscription_settings")
          .select("is_enabled,monthly_price,silver_price,gold_price")
          .eq("id", 1)
          .single();

        if (settingsError) throw settingsError;
        if (!alive) return;

        setEnabled(Boolean(settings.is_enabled));
        setPrices({ monthly: Number(settings.monthly_price ?? 99), silver: Number(settings.silver_price ?? 295), gold: Number(settings.gold_price ?? 590) });

        // QR storage is private: generate temporary signed URLs instead
        // of using the previously malformed public URLs.
        const qrEntries = await Promise.all(
          QR_IMAGES.map(async (img) => {
            const { data, error: qrError } = await client.storage
              .from(QR_BUCKET)
              .createSignedUrl(img.file, 60 * 60);

            if (qrError) {
              console.error(`Unable to load ${img.name} QR:`, qrError);
              return [img.name, ""] as const;
            }

            return [img.name, data?.signedUrl || ""] as const;
          })
        );
        if (!alive) return;
        setQrUrls(Object.fromEntries(qrEntries));

        await refresh();
      } catch (e: unknown) {
        if (alive) {
          setError(getErrorMessage(e, "Unable to load subscription data."));
        }
      } finally {
        if (alive) setLoading(false);
      }
    }

    void init();

    return () => {
      alive = false;
    };
  }, []);

  async function submitPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const client = supabase;

    if (!client || !userId) {
      setError("Supabase connection unavailable. Please log in again.");
      return;
    }

    if (!agreementAccepted) {
      setError("Please read and accept the Seller Subscription Agreement.");
      return;
    }

    if (!reference.trim()) {
      setError("Please enter your payment reference number.");
      return;
    }

    if (!file) {
      setError("Please choose your payment receipt.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Maximum receipt size is 5 MB.");
      return;
    }

    const allowed = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "application/pdf",
    ];

    if (!allowed.includes(file.type)) {
      setError("Upload JPG, PNG, WEBP, or PDF only.");
      return;
    }

    setBusy(true);
    setError("");
    setMessage("");

    let objectPath = "";

    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      objectPath = `${userId}/${crypto.randomUUID()}-${safeName}`;

      const { error: uploadError } = await client.storage
        .from(BUCKET)
        .upload(objectPath, file, {
          upsert: false,
          contentType: file.type,
        });

      if (uploadError) throw uploadError;

      const { error: insertError } = await client
        .from("subscription_payments")
        .insert({
          seller_id: userId,
          payment_method: paymentMethod,
          amount: price,
          membership_tier: selectedTier,
          proof_url: objectPath,
          reference_number: reference.trim(),
          status: "pending",
        });

      if (insertError) throw insertError;

      setReference("");
      setFile(null);
      setAgreementAccepted(false);

      const input = document.getElementById(
        "receipt-file"
      ) as HTMLInputElement | null;

      if (input) input.value = "";

      setMessage(
        "Payment submitted successfully! Please wait for admin verification."
      );

      try {
        await refresh();
      } catch (refreshError) {
        console.error("Payment saved, but history refresh failed:", refreshError);
      }
    } catch (e: unknown) {
      console.error("PAYMENT SUBMISSION ERROR:", e);

      if (objectPath) {
        await client.storage.from(BUCKET).remove([objectPath]);
      }

      setError(getErrorMessage(e, "Payment submission failed."));
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <main style={styles.page}>Loading subscription...</main>;
  }

  const current = subscriptions.find(
    (s) =>
      s.status === "active" &&
      s.expires_at &&
      new Date(s.expires_at) > new Date()
  );

  const pending = payments.some((p) => p.status === "pending");

  return (
    <main className="subscription-page">
      <div className="subscription-shell">
        <header className="subscription-header">
          <Link href="/" className="dashboard-back-link subscription-back">← Back to Marketplace</Link>
          <div className="subscription-brand-row"><div className="subscription-brand-mark"><img src="/sole-market-logo.svg" alt="SOLE MARKET PH logo" /></div><div><h1>SOLE MARKET PH</h1><p>Seller Subscription</p></div></div>
        </header>
        {error && <div className="subscription-alert subscription-alert-error" role="alert">{error}</div>}
        {message && <div className="subscription-alert subscription-alert-success" role="status">{message}</div>}
        <div className="subscription-overview">
          <section className="subscription-panel subscription-plan-panel">
            <button type="button" className={`subscription-monthly-card${selectedTier === "monthly" ? " subscription-plan-selected" : ""}`} aria-pressed={selectedTier === "monthly"} disabled={!enabled} aria-label={`Select Monthly Plan, ₱${prices.monthly.toFixed(2)} per 30 days`} onClick={() => { setSelectedTier("monthly"); setMessage(""); document.querySelector(".subscription-payment-panel")?.scrollIntoView({ behavior: "smooth", block: "start" }); }}><span className="subscription-monthly-popular">♨ POPULAR</span><span className="subscription-monthly-eyebrow"><span aria-hidden="true">♛</span> SELLER MEMBERSHIP</span><span className="subscription-monthly-title"><span aria-hidden="true">▦</span> MONTHLY PLAN</span><span className="subscription-monthly-price">₱{prices.monthly.toFixed(2)}</span><span className="subscription-monthly-period">per 30 days</span></button>
            <button type="button" className={`subscription-silver-card${selectedTier === "silver" ? " subscription-plan-selected" : ""}`} aria-pressed={selectedTier === "silver"} disabled={!enabled} aria-label={`Select Silver Plan, ₱${prices.silver.toFixed(2)} per 30 days`} onClick={() => { setSelectedTier("silver"); setMessage(""); document.querySelector(".subscription-payment-panel")?.scrollIntoView({ behavior: "smooth", block: "start" }); }}><div className="subscription-silver-content"><span className="subscription-silver-eyebrow">SELLER MEMBERSHIP</span><span className="subscription-silver-title">◇ &nbsp; SILVER PLAN</span><div className="subscription-silver-price">₱{prices.silver.toFixed(2)}</div><p>per 30 days</p></div><span className="subscription-silver-ribbon">SELECT PLAN</span></button>
            <button type="button" className={`subscription-gold-card${selectedTier === "gold" ? " subscription-plan-selected" : ""}`} aria-pressed={selectedTier === "gold"} disabled={!enabled} aria-label={`Select Gold Plan, ₱${prices.gold.toFixed(2)} per 30 days`} onClick={() => { setSelectedTier("gold"); setMessage(""); document.querySelector(".subscription-payment-panel")?.scrollIntoView({ behavior: "smooth", block: "start" }); }}><div className="subscription-gold-content"><span className="subscription-gold-eyebrow">SELLER MEMBERSHIP</span><span className="subscription-gold-title">♛ &nbsp; GOLD PLAN</span><div className="subscription-gold-price">₱{prices.gold.toFixed(2)}</div><p>per 30 days</p></div><span className="subscription-gold-ribbon">SELECT PLAN</span></button>
            <section className="subscription-benefits" aria-labelledby="subscription-benefits-title">
              <div className="subscription-benefits-heading"><span aria-hidden="true">▱</span><div><h2 id="subscription-benefits-title">Membership Plans &amp; Benefits</h2><p>Alamin ang inclusions ng bawat plan at piliin ang swak sa iyong needs.</p></div></div>
              <article className="subscription-benefit-card subscription-benefit-monthly">
                <div className="subscription-benefit-plan"><span className="subscription-benefit-icon">▦</span><div><h3>Monthly Plan</h3><p>Standard Seller Membership</p><strong>₱{prices.monthly.toFixed(2)} / 30 days</strong></div></div>
                <div className="subscription-benefit-details"><b className="subscription-benefit-label">Included Benefits:</b><ul><li>Standard seller membership</li><li>Product listing gamit ang basic features</li><li>Access sa seller dashboard at order management</li></ul></div>
              </article>
              <article className="subscription-benefit-card subscription-benefit-silver">
                <div className="subscription-benefit-plan"><span className="subscription-benefit-icon">◇</span><div><h3>Silver Plan</h3><p>Enhanced Seller Membership</p><strong>₱{prices.silver.toFixed(2)} / 30 days</strong></div></div>
                <div className="subscription-benefit-details"><b className="subscription-benefit-label">✓ Lahat ng benefits ng Monthly Plan, plus:</b><ul><li><strong>Share Your Available Stock</strong> <span className="subscription-exclusive">🔒 EXCLUSIVE</span></li><li>Gumawa at mamahala ng sariling store link para maibahagi ang available products sa customers</li><li>Silver membership badge sa iyong listings</li></ul></div>
              </article>
              <article className="subscription-benefit-card subscription-benefit-gold">
                <div className="subscription-benefit-plan"><span className="subscription-benefit-icon">♛</span><div><h3>Gold Plan</h3><p>Premium Seller Membership</p><strong>₱{prices.gold.toFixed(2)} / 30 days</strong></div></div>
                <div className="subscription-benefit-details"><b className="subscription-benefit-label">✓ Lahat ng benefits ng Silver Plan, plus:</b><ul><li>Gold membership badge sa iyong listings</li><li>Mas mataas na visibility sa marketplace</li><li>Priority support mula sa admin team</li><li>Access sa future premium features</li></ul></div>
              </article>
              <div className="subscription-benefits-note"><span aria-hidden="true">ⓘ</span><p><strong>Mahalagang Paalala:</strong> Ang Silver Plan ay upgrade ng Monthly Plan, at ang Gold Plan ay upgrade ng Silver Plan. Ibig sabihin, kasama na ang lahat ng benefits ng mas mababang plan.</p></div>
            </section>
            <details className="subscription-detail-row" style={{display:"block",padding:"14px 0",borderBottom:"1px solid #e2e8f0"}}>
              <summary style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,cursor:"pointer",listStyle:"none",flexWrap:"wrap"}}>
                <span style={{display:"flex",alignItems:"center",gap:10,minWidth:0}}>
                  <span className="subscription-detail-icon">▱</span>
                  <span>Subscription Status</span>
                </span>
                <span style={{display:"flex",alignItems:"center",gap:10}}>
                  <strong className={current ? "subscription-status-active" : "subscription-status-inactive"}>{current ? "ACTIVE · " + String(current.membership_tier || "monthly").toUpperCase() : "INACTIVE"}</strong>
                  <span aria-hidden="true" style={{color:"#64748b",fontSize:18}}>⌄</span>
                </span>
              </summary>
              <div style={{margin:"14px 0 2px 30px",padding:"12px 14px",borderRadius:10,background:"#f8fafc",display:"flex",flexWrap:"wrap",alignItems:"center",justifyContent:"space-between",gap:8}}>
                <span style={{color:"#64748b",fontSize:14}}>Valid until</span>
                <strong style={{fontSize:14,color:"#172033"}}>{current?.expires_at ? new Date(current.expires_at).toLocaleString() : "No active subscription"}</strong>
              </div>
            </details>
            <div className="subscription-notice"><span className="subscription-notice-icon">ⓘ</span><p>{!enabled ? "Subscription payments are currently disabled." : "Your selected plan is reviewed manually. Your membership and listing border update automatically after admin approval."}</p></div>
            <div className="subscription-admin-note"><span>♢</span><p>Payment submissions are manually verified by SOLE MARKET PH admin.</p></div>
          </section>
          <details className="subscription-panel subscription-history-panel">
            <summary className="subscription-panel-heading subscription-history-toggle"><span>▤</span><h2>Payment & Subscription History</h2><span className="subscription-history-panel-chevron">⌄</span></summary>
            <div className="subscription-history-content">
            <p className="subscription-history-hint">Tap any record to view its details.</p>
            {payments.length === 0 && subscriptions.length === 0 ? <p className="subscription-empty">No payment or subscription history yet.</p> : <div className="subscription-history-list">
              {payments.map((p) => <details key={`payment-${p.id}`} className="subscription-history-record">
                <summary><span className="subscription-history-record-icon">₱</span><span className="subscription-history-record-main"><strong>{String(p.membership_tier || "monthly").toUpperCase()} PLAN · ₱{Number(p.amount).toFixed(2)}</strong><small>{new Date(p.created_at).toLocaleDateString()}</small></span><span className={`subscription-payment-status status-${String(p.status).toLowerCase()}`}>{p.status.toUpperCase()}</span><span className="subscription-history-chevron">⌄</span></summary>
                <div className="subscription-history-record-details"><p><span>Payment method</span><strong>{p.payment_method || "—"}</strong></p><p><span>Reference number</span><strong className="subscription-reference">{p.reference_number || "—"}</strong></p><p><span>Submitted</span><strong>{new Date(p.created_at).toLocaleString()}</strong></p>{p.rejection_reason && <p className="subscription-rejection">Reason: {p.rejection_reason}</p>}</div>
              </details>)}
              {subscriptions.map((s) => <details key={`subscription-${s.id}`} className="subscription-history-record">
                <summary><span className="subscription-history-record-icon">◷</span><span className="subscription-history-record-main"><strong>{String(s.membership_tier || "monthly").toUpperCase()} · {s.status.toUpperCase()}</strong><small>{s.started_at ? new Date(s.started_at).toLocaleDateString() : "Date unavailable"}</small></span><span className="subscription-history-pill">{s.status.toUpperCase()}</span><span className="subscription-history-chevron">⌄</span></summary>
                <div className="subscription-history-record-details"><p><span>Started</span><strong>{s.started_at ? new Date(s.started_at).toLocaleString() : "—"}</strong></p><p><span>Expires</span><strong>{s.expires_at ? new Date(s.expires_at).toLocaleString() : "—"}</strong></p></div>
              </details>)}
            </div>}
            </div>
          </details>
        </div>
        {enabled && <section className="subscription-panel subscription-payment-panel">
          <div className="subscription-panel-heading"><span>▣</span><h2>Renew Your Subscription</h2></div><p className="subscription-section-description">Selected plan: <strong>{selectedTier.toUpperCase()}</strong>. Scan the QR code for your selected payment method and pay exactly ₱{price.toFixed(2)} for 30 days.</p>
          <div className="subscription-qr-grid" style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:10,marginTop:12,alignItems:"start"}}>
            {QR_IMAGES.map((img) => <div key={img.name} className="subscription-qr-card" style={{minWidth:0,padding:8,border:"1px solid #e2e8f0",borderRadius:12,textAlign:"center",background:"#fff"}}>
              <h3 style={{fontSize:14,margin:"2px 0 8px"}}>{img.name}</h3>
              {qrUrls[img.name] ? <img src={qrUrls[img.name]} alt={`${img.name} Payment QR`} style={{display:"block",width:"100%",maxWidth:190,maxHeight:230,height:"auto",objectFit:"contain",margin:"0 auto"}} /> : <p className="subscription-empty">QR code is temporarily unavailable.</p>}
            </div>)}
          </div>
          <div className="subscription-notice subscription-payment-instructions"><span className="subscription-notice-icon">ⓘ</span><p>Submit your payment details and receipt below. Do not submit until your payment is complete. Your subscription activates only after admin approval.</p></div>
          <form onSubmit={submitPayment} className="subscription-payment-form">
            <div className="subscription-agreement"><h3>Seller Subscription Agreement</h3><p>SOLE MARKET PH operates as an online marketplace and intermediary that helps sellers display listings and connect with potential buyers. The platform is not the seller or buyer in any transaction between users.</p><p>Any sale, payment arrangement, delivery, return, refund, and other transaction terms are agreed directly between the seller and buyer. Users are responsible for checking product details, authenticity, condition, seller or buyer information, and the terms of their transaction before proceeding.</p><p>To the extent permitted by applicable law, SOLE MARKET PH is not responsible for disputes or losses arising from separate transactions between users, including payment, delivery, product authenticity or condition, or a user&apos;s failure to meet an agreed obligation. Nothing in this agreement removes rights or obligations that cannot lawfully be excluded.</p><label><input type="checkbox" checked={agreementAccepted} onChange={(e) => setAgreementAccepted(e.target.checked)} required /><span>I have read and agree to the Seller Subscription Agreement.</span></label></div>
            <div className="subscription-form-grid"><label>Select payment method<select id="payment-method" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)} required><option value="GCash">GCash</option><option value="BPI">BPI</option></select></label><label>Payment reference number<input id="reference" value={reference} onChange={(e) => setReference(e.target.value)} required placeholder="Enter reference number" /></label><label className="subscription-file-field">Upload receipt / proof <small>JPG, PNG, WEBP, PDF · Max 5 MB</small><input id="receipt-file" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" required onChange={(e) => setFile(e.target.files?.[0] || null)} /></label></div>
            <button className="subscription-submit" disabled={busy || pending}>{busy ? "Submitting..." : pending ? "Payment Pending Review" : "Submit Payment for Approval"}</button>{pending && <p className="subscription-empty">You already have a pending payment. Please wait for the admin decision.</p>}
          </form>
        </section>}

        <footer className="subscription-footer">SOLE MARKET PH · Your Shoe Marketplace</footer>
      </div>
    </main>
  );
}

const styles: Record<string, CSSProperties> = {
  page: {
    fontFamily: "Inter, Arial, sans-serif",
    minHeight: "100vh",
    background: "#f3f6fb",
    padding: "32px 16px",
    color: "#172033",
  },
  container: { maxWidth: 760, margin: "0 auto" },
  back: {
    display: "inline-block",
    marginBottom: 24,
    color: "#2563eb",
    textDecoration: "none",
    fontWeight: 600,
  },
  title: { fontSize: 30, fontWeight: 800, margin: 0 },
  subtitle: { color: "#64748b", marginTop: 8, marginBottom: 28 },
  card: {
    background: "#fff",
    borderRadius: 18,
    padding: 28,
    marginBottom: 22,
    boxShadow: "0 5px 24px rgba(15,23,42,0.06)",
  },
  tag: {
    color: "#2563eb",
    fontSize: 12,
    fontWeight: 800,
    letterSpacing: 1,
  },
  price: { fontSize: 38, margin: "14px 0 0" },
  muted: { color: "#64748b" },
  status: { marginTop: 24, fontSize: 17 },
  notice: {
    background: "#eff6ff",
    borderRadius: 12,
    padding: 18,
    marginTop: 22,
    lineHeight: 1.6,
  },
  agreement: {
    background: "#f8fafc",
    border: "1px solid #cbd5e1",
    borderRadius: 12,
    padding: 18,
    marginBottom: 20,
    lineHeight: 1.6,
    fontSize: 14,
  },
  agreementCheck: {
    display: "flex",
    alignItems: "flex-start",
    gap: 10,
    marginTop: 16,
    fontWeight: 700,
    cursor: "pointer",
  },
  error: {
    background: "#fee2e2",
    color: "#991b1b",
    padding: 14,
    borderRadius: 10,
    marginBottom: 14,
    overflowWrap: "anywhere",
  },
  success: {
    background: "#dcfce7",
    color: "#166534",
    padding: 14,
    borderRadius: 10,
    marginBottom: 14,
  },
  qrGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    gap: 18,
    marginTop: 20,
  },
  qrBox: {
    border: "1px solid #e2e8f0",
    borderRadius: 12,
    padding: 14,
    textAlign: "center",
  },
  qr: {
    width: "100%",
    maxHeight: 260,
    height: "auto",
    objectFit: "contain",
  },
  label: { display: "block", fontWeight: 700, margin: "16px 0 7px" },
  input: {
    width: "100%",
    boxSizing: "border-box",
    border: "1px solid #cbd5e1",
    borderRadius: 9,
    padding: 12,
    background: "white",
  },
  button: {
    marginTop: 18,
    width: "100%",
    border: 0,
    borderRadius: 9,
    padding: 14,
    background: "#1769e0",
    color: "white",
    fontWeight: 800,
    cursor: "pointer",
  },
  historyItem: {
    borderTop: "1px solid #e2e8f0",
    padding: "14px 0",
    overflowWrap: "anywhere",
  },
  footer: {
    textAlign: "center",
    color: "#94a3b8",
    fontSize: 13,
    marginTop: 30,
  },
};
