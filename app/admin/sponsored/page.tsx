"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Campaign = {
  id: string; product_id: string; seller_id: string; status: string;
  budget_php: number | null; starts_at: string | null; ends_at: string | null;
  created_at: string; admin_note: string | null;
  products?: { title?: string; brand?: string | null; image_url?: string | null } | null;
};

export default function SponsoredCampaignAdmin() {
  const router = useRouter();
  const [items, setItems] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    if (!supabase) { setError("Supabase connection is unavailable."); setLoading(false); return; }
    const { data: session } = await supabase.auth.getSession();
    if (!session.session?.user) { router.replace("/login"); return; }
    const { data: admin, error: adminError } = await supabase.rpc("is_sole_market_admin");
    if (adminError || admin !== true) { setError("Admin access required."); setLoading(false); return; }
    const { data, error: queryError } = await supabase
      .from("sponsored_product_campaigns")
      .select("id,product_id,seller_id,status,budget_php,starts_at,ends_at,created_at,admin_note,products(title,brand,image_url)")
      .order("created_at", { ascending: false });
    if (queryError) setError(queryError.message);
    else setItems((data || []) as unknown as Campaign[]);
    setLoading(false);
  }, [router]);

  useEffect(() => { void load(); }, [load]);

  async function review(item: Campaign, status: "approved" | "rejected" | "paused") {
    if (!supabase) return;
    const label = status === "approved" ? "approve for 7 days" : status;
    if (!window.confirm("Are you sure you want to " + label + " this sponsored placement?")) return;
    setBusy(item.id); setError(""); setMessage("");
    const now = new Date();
    const update = status === "approved"
      ? { status, starts_at: now.toISOString(), ends_at: new Date(now.getTime() + 7 * 86400000).toISOString(), reviewed_at: now.toISOString() }
      : { status, reviewed_at: now.toISOString() };
    const { error: updateError } = await supabase.from("sponsored_product_campaigns").update(update).eq("id", item.id);
    if (updateError) setError(updateError.message);
    else { setMessage("Campaign " + status + "."); await load(); }
    setBusy("");
  }

  if (loading) return <main>Loading sponsored campaigns…</main>;
  return (
    <main style={{ maxWidth: 1120, margin: "0 auto", color: "#172033" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 20 }}>
        <div><p style={{ color: "#6d28d9", fontSize: 11, fontWeight: 900, letterSpacing: 2 }}>MARKETPLACE PROMOTION</p><h1>Sponsored Products</h1><p className="muted">Review seller requests and control promoted placements.</p></div>
        <Link href="/admin">← Admin Dashboard</Link>
      </header>
      {error && <p role="alert">{error}</p>}{message && <p role="status">{message}</p>}
      <section style={{ display: "grid", gridTemplateColumns: "repeat(3,minmax(0,1fr))", gap: 10, marginBottom: 18 }}>
        {(["pending", "approved", "rejected"] as const).map(status => <div key={status} style={{ background: "#fff", border: "1px solid #e7e8f0", borderRadius: 13, padding: 15 }}><small style={{ color: "#68768b", textTransform: "uppercase", fontWeight: 800 }}>{status}</small><div style={{ fontSize: 25, fontWeight: 900 }}>{items.filter(x => x.status === status).length}</div></div>)}
      </section>
      {items.length === 0 ? <section className="panel">No sponsored product requests yet.</section> : <div style={{ display: "grid", gap: 12 }}>
        {items.map(item => <article key={item.id} className="panel" style={{ display: "flex", gap: 15, alignItems: "center", flexWrap: "wrap" }}>
          {item.products?.image_url ? <img src={item.products.image_url} alt="" style={{ width: 92, height: 92, objectFit: "cover", borderRadius: 12 }} /> : <div style={{ width: 92, height: 92, borderRadius: 12, background: "#f2eaff", display: "grid", placeItems: "center", fontSize: 28 }}>👟</div>}
          <div style={{ flex: "1 1 220px", minWidth: 0 }}>
            <strong>{item.products?.title || "Product listing"}</strong><p className="muted">{item.products?.brand || "Brand not specified"} · Seller {item.seller_id.slice(0, 8)}…</p>
            <small>Budget: {item.budget_php == null ? "Not specified" : "₱" + Number(item.budget_php).toLocaleString("en-PH")} · Requested {new Date(item.created_at).toLocaleDateString()}</small>
            <p><strong style={{ color: item.status === "approved" ? "#15803d" : item.status === "pending" ? "#a16207" : "#64748b" }}>{item.status.toUpperCase()}</strong>{item.ends_at ? " · Ends " + new Date(item.ends_at).toLocaleString() : ""}</p>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {item.status === "pending" && <><button disabled={busy === item.id} onClick={() => void review(item, "approved")} style={{ background: "#6d28d9", color: "#fff" }}>Approve 7 days</button><button disabled={busy === item.id} onClick={() => void review(item, "rejected")} style={{ background: "#fee2e2", color: "#991b1b" }}>Reject</button></>}
            {item.status === "approved" && <button disabled={busy === item.id} onClick={() => void review(item, "paused")} style={{ background: "#fef3c7", color: "#92400e" }}>Pause</button>}
          </div>
        </article>)}
      </div>}
    </main>
  );
}
