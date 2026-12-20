"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Product = { id: string; title: string; brand: string | null; image_url: string | null };
type Campaign = { id: string; product_id: string; status: string; budget_php: number | null; created_at: string; ends_at: string | null };

export default function SponsoredProductsPage() {
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [productId, setProductId] = useState("");
  const [budget, setBudget] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    if (!supabase) { setError("Supabase connection is unavailable."); setLoading(false); return; }
    const { data: session } = await supabase.auth.getSession();
    const user = session.session?.user;
    if (!user) { router.replace("/login"); return; }
    const [{ data: productRows, error: productError }, { data: campaignRows, error: campaignError }] = await Promise.all([
      supabase.from("products").select("id,title,brand,image_url").eq("seller_id", user.id).eq("status", "approved").order("created_at", { ascending: false }),
      supabase.from("sponsored_product_campaigns").select("id,product_id,status,budget_php,created_at,ends_at").eq("seller_id", user.id).order("created_at", { ascending: false }),
    ]);
    if (productError) setError(productError.message);
    else setProducts((productRows || []) as Product[]);
    if (campaignError) setError(current => current || campaignError.message);
    else setCampaigns((campaignRows || []) as Campaign[]);
    setLoading(false);
  }, [router]);

  useEffect(() => { void load(); }, [load]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!supabase || !productId) return;
    setSending(true); setError(""); setMessage("");
    const { data: session } = await supabase.auth.getSession();
    const user = session.session?.user;
    if (!user) { router.replace("/login"); return; }
    const { error: insertError } = await supabase.from("sponsored_product_campaigns").insert({
      product_id: productId, seller_id: user.id, budget_php: budget.trim() ? Number(budget) : null, status: "pending"
    });
    if (insertError) setError(insertError.message);
    else { setMessage("Request sent. Your sponsored placement will appear after admin approval."); setProductId(""); setBudget(""); await load(); }
    setSending(false);
  }

  if (loading) return <main style={{ padding: 24 }}>Loading sponsored product tools…</main>;
  return (
    <main style={{ minHeight: "100vh", background: "#f7f8fc", padding: "28px 16px 70px", color: "#172033" }}>
      <div style={{ maxWidth: 860, margin: "0 auto" }}>
        <Link href="/dashboard" style={{ color: "#6d28d9", fontWeight: 800 }}>← Seller Dashboard</Link>
        <p style={{ color: "#6d28d9", fontSize: 11, fontWeight: 900, letterSpacing: 2, marginTop: 25 }}>GROW YOUR REACH</p>
        <h1 style={{ fontSize: 30, fontWeight: 900 }}>Sponsored Products</h1>
        <p style={{ color: "#64748b", lineHeight: 1.6 }}>Request a featured placement for one of your approved products. Every request is reviewed by the SOLE MARKET PH admin team.</p>
        {error && <p role="alert">{error}</p>}{message && <p role="status">{message}</p>}
        <form onSubmit={submit} style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 16, padding: 20, marginTop: 20, display: "grid", gap: 13 }}>
          <h2 style={{ fontSize: 19, fontWeight: 850 }}>Request a promotion</h2>
          <label style={{ display: "grid", gap: 7, fontWeight: 750, fontSize: 13 }}>Approved product
            <select required value={productId} onChange={e => setProductId(e.target.value)} style={{ padding: 12, border: "1px solid #cbd5e1", borderRadius: 9, background: "#fff" }}>
              <option value="">Choose a product</option>{products.map(p => <option key={p.id} value={p.id}>{p.title}{p.brand ? " · " + p.brand : ""}</option>)}
            </select>
          </label>
          <label style={{ display: "grid", gap: 7, fontWeight: 750, fontSize: 13 }}>Proposed budget (PHP, optional)
            <input type="number" min="1" step="0.01" value={budget} onChange={e => setBudget(e.target.value)} placeholder="e.g. 500" style={{ padding: 12, border: "1px solid #cbd5e1", borderRadius: 9 }} />
          </label>
          <button disabled={sending || !productId} style={{ padding: 13, border: 0, borderRadius: 10, background: "#6d28d9", color: "#fff", fontWeight: 900 }}>{sending ? "Submitting…" : "Submit promotion request"}</button>
          {products.length === 0 && <p style={{ color: "#64748b", fontSize: 12 }}>You need at least one approved product before requesting a promotion.</p>}
          <small style={{ color: "#64748b" }}>Submitting a request does not charge you. Pricing and payment will be confirmed separately before any paid campaign goes live.</small>
        </form>
        <section style={{ marginTop: 24, background: "#fff", border: "1px solid #e5e7eb", borderRadius: 16, padding: 20 }}>
          <h2 style={{ fontSize: 19, fontWeight: 850 }}>My promotion requests</h2>
          {campaigns.length === 0 ? <p style={{ color: "#64748b" }}>You have no promotion requests yet.</p> : campaigns.map(c => <article key={c.id} style={{ borderTop: "1px solid #e5e7eb", padding: "14px 0" }}>
            <strong>{products.find(p => p.id === c.product_id)?.title || "Product promotion"}</strong>
            <p style={{ color: "#64748b", fontSize: 13 }}>Status: <b>{c.status.toUpperCase()}</b> · Budget: {c.budget_php == null ? "To be discussed" : "₱" + Number(c.budget_php).toLocaleString("en-PH")}</p>
            {c.ends_at && <small style={{ color: "#64748b" }}>Scheduled end: {new Date(c.ends_at).toLocaleString()}</small>}
          </article>)}
        </section>
      </div>
    </main>
  );
}
