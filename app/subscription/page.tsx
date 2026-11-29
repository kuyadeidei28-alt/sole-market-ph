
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
          <div className="subscription-brand-row"><div className="subscription-brand-mark"><img src={"data:image/jpeg;base64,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"} alt="SOLE MARKET PH logo" /></div><div><h1>SOLE MARKET PH</h1><p>Seller Subscription</p></div></div>
        </header>
        {error && <div className="subscription-alert subscription-alert-error" role="alert">{error}</div>}
        {message && <div className="subscription-alert subscription-alert-success" role="status">{message}</div>}
        <div className="subscription-overview">
          <section className="subscription-panel subscription-plan-panel">
            <div className="subscription-plan-banner"><div><span className="subscription-eyebrow">SELLER MEMBERSHIP</span><span className="subscription-plan-label">▣ &nbsp; MONTHLY PLAN</span><div className="subscription-price">₱{price.toFixed(2)}</div><p>per 30 days</p></div><div className="subscription-shoe-mark"><img src={"data:image/jpeg;base64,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"} alt="SOLE MARKET PH logo" /></div></div>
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
