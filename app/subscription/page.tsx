
"use client";

import { useEffect, useState, type CSSProperties, type FormEvent } from "react";
import { supabase } from "@/lib/supabase";

const QR_IMAGES = [
  { name: "GCash", file: "1000057693.jpg" },
  { name: "BPI", file: "1000057695.png" },
];

const QR_BUCKET = "subsciption-qr.";
const BUCKET = "subscription-receipts";
type PaymentMethod = "GCash" | "BPI";

export default function SubscriptionPage() {
  const [loading, setLoading] = useState(true);
  const [enabled, setEnabled] = useState(false);
  const [price, setPrice] = useState(99);
  const [userId, setUserId] = useState("");
  const [reference, setReference] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("GCash");
  const [file, setFile] = useState<File | null>(null);
  const [payments, setPayments] = useState<any[]>([]);
  const [subscriptions, setSubscriptions] = useState<any[]>([]);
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
        .select("id,amount,payment_method,reference_number,status,proof_url,rejection_reason,created_at,reviewed_at")
        .order("created_at", { ascending: false }),
      client
        .from("seller_subscriptions")
        .select("id,status,started_at,expires_at,created_at")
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
          .select("is_enabled,monthly_price")
          .eq("id", 1)
          .single();

        if (settingsError) throw settingsError;
        if (!alive) return;

        setEnabled(Boolean(settings.is_enabled));
        setPrice(Number(settings.monthly_price ?? 99));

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
      } catch (e: any) {
        if (alive) {
          setError(e?.message || "Unable to load subscription data.");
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
    } catch (e: any) {
      console.error("PAYMENT SUBMISSION ERROR:", e);

      if (objectPath) {
        await client.storage.from(BUCKET).remove([objectPath]);
      }

      setError(
        e?.message ||
        e?.error_description ||
        e?.details ||
        "Payment submission failed."
      );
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
          <a href="/dashboard" className="subscription-back">← Back to Dashboard</a>
          <div className="subscription-brand-row"><div className="subscription-brand-mark"><img src="data:image/webp;base64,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" alt="SOLE MARKET PH logo" /></div><div><h1>SOLE MARKET PH</h1><p>Seller Subscription</p></div></div>
        </header>
        {error && <div className="subscription-alert subscription-alert-error" role="alert">{error}</div>}
        {message && <div className="subscription-alert subscription-alert-success" role="status">{message}</div>}
        <div className="subscription-overview">
          <section className="subscription-panel subscription-plan-panel">
            <div className="subscription-plan-banner"><div><span className="subscription-eyebrow">SELLER MEMBERSHIP</span><span className="subscription-plan-label">▣ &nbsp; MONTHLY PLAN</span><div className="subscription-price">₱{price.toFixed(2)}</div><p>per 30 days</p></div><div className="subscription-shoe-mark"><img src="data:image/webp;base64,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" alt="SOLE MARKET PH logo" /></div></div>
            <div className="subscription-detail-row"><span className="subscription-detail-icon">▱</span><span>Subscription Status</span><strong className={current ? "subscription-status-active" : "subscription-status-inactive"}>{current ? "ACTIVE" : "INACTIVE"}</strong></div>
            {current && <div className="subscription-detail-row"><span className="subscription-detail-icon">▦</span><span>Valid until</span><strong>{new Date(current.expires_at).toLocaleString()}</strong></div>}
            <div className="subscription-notice"><span className="subscription-notice-icon">ⓘ</span><p>{!enabled ? "Subscription payments are currently disabled." : "Payments are reviewed manually. Your subscription activates only after admin approval."}</p></div>
            <div className="subscription-admin-note"><span>♢</span><p>Payment submissions are manually verified by SOLE MARKET PH admin.</p></div>
          </section>
          <section className="subscription-panel subscription-history-panel">
            <div className="subscription-panel-heading"><span>▤</span><h2>Payment History</h2></div>
            {payments.length === 0 ? <p className="subscription-empty">No payments submitted yet.</p> : <div className="subscription-history-list">{payments.map((p) => <article key={p.id} className="subscription-payment-item"><div className="subscription-payment-top"><strong>₱{Number(p.amount).toFixed(2)}</strong><span className={`subscription-payment-status status-${String(p.status).toLowerCase()}`}>{p.status.toUpperCase()}</span></div><p><span>Method</span><strong>{p.payment_method || "—"}</strong></p><p><span>Reference</span><strong className="subscription-reference">{p.reference_number || "—"}</strong></p><small>{new Date(p.created_at).toLocaleString()}</small>{p.rejection_reason && <p className="subscription-rejection">Reason: {p.rejection_reason}</p>}</article>)}</div>}
          </section>
        </div>
        {enabled && <section className="subscription-panel subscription-payment-panel">
          <div className="subscription-panel-heading"><span>▣</span><h2>Renew Your Subscription</h2></div><p className="subscription-section-description">Scan the QR code for your selected payment method. Pay exactly ₱{price.toFixed(2)}.</p>
          <div className="subscription-qr-grid">{QR_IMAGES.map((img) => <div key={img.name} className="subscription-qr-card"><h3>{img.name}</h3>{qrUrls[img.name] ? <img src={qrUrls[img.name]} alt={`${img.name} Payment QR`} /> : <p className="subscription-empty">QR code is temporarily unavailable.</p>}</div>)}</div>
          <div className="subscription-notice subscription-payment-instructions"><span className="subscription-notice-icon">ⓘ</span><p>Submit your payment details and receipt below. Do not submit until your payment is complete. Your subscription activates only after admin approval.</p></div>
          <form onSubmit={submitPayment} className="subscription-payment-form">
            <div className="subscription-agreement"><h3>Seller Subscription Agreement</h3><p>SOLE MARKET PH operates as an online marketplace and intermediary that helps sellers display listings and connect with potential buyers. The platform is not the seller or buyer in any transaction between users.</p><p>Any sale, payment arrangement, delivery, return, refund, and other transaction terms are agreed directly between the seller and buyer. Users are responsible for checking product details, authenticity, condition, seller or buyer information, and the terms of their transaction before proceeding.</p><p>To the extent permitted by applicable law, SOLE MARKET PH is not responsible for disputes or losses arising from separate transactions between users, including payment, delivery, product authenticity or condition, or a user's failure to meet an agreed obligation. Nothing in this agreement removes rights or obligations that cannot lawfully be excluded.</p><label><input type="checkbox" checked={agreementAccepted} onChange={(e) => setAgreementAccepted(e.target.checked)} required /><span>I have read and agree to the Seller Subscription Agreement.</span></label></div>
            <div className="subscription-form-grid"><label>Select payment method<select id="payment-method" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)} required><option value="GCash">GCash</option><option value="BPI">BPI</option></select></label><label>Payment reference number<input id="reference" value={reference} onChange={(e) => setReference(e.target.value)} required placeholder="Enter reference number" /></label><label className="subscription-file-field">Upload receipt / proof <small>JPG, PNG, WEBP, PDF · Max 5 MB</small><input id="receipt-file" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" required onChange={(e) => setFile(e.target.files?.[0] || null)} /></label></div>
            <button className="subscription-submit" disabled={busy || pending}>{busy ? "Submitting..." : pending ? "Payment Pending Review" : "Submit Payment for Approval"}</button>{pending && <p className="subscription-empty">You already have a pending payment. Please wait for the admin decision.</p>}
          </form>
        </section>}
        <section className="subscription-panel subscription-history-panel subscription-subhistory"><div className="subscription-panel-heading"><span>◷</span><h2>Subscription History</h2></div>{subscriptions.length === 0 ? <p className="subscription-empty">No subscription history yet.</p> : <div className="subscription-history-list">{subscriptions.map((s) => <article key={s.id} className="subscription-payment-item"><div className="subscription-payment-top"><strong>{s.status.toUpperCase()}</strong><span className="subscription-history-pill">{s.status.toUpperCase()}</span></div><p><span>Started</span><strong>{s.started_at ? new Date(s.started_at).toLocaleString() : "—"}</strong></p><p><span>Expires</span><strong>{s.expires_at ? new Date(s.expires_at).toLocaleString() : "—"}</strong></p></article>)}</div>}</section>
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
