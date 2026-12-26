"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type PageApplication = {
  id: string;
  page_name: string;
  page_url: string;
  category: string;
  location: string | null;
  phone: string | null;
  image_url: string | null;
  status: string;
  signer_full_name: string | null;
  signer_position: string | null;
  agreement_version: string | null;
  consented_at: string | null;
  authorization_confirmed: boolean;
  is_legacy_listing: boolean;
  created_at: string;
};

export default function FeaturedFacebookPagesAdmin() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [rows, setRows] = useState<PageApplication[]>([]);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    if (!supabase) { setError("Supabase connection is unavailable."); setLoading(false); return; }
    setLoading(true);
    setError("");
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) { router.replace("/login"); return; }
    const { data: admin, error: adminError } = await supabase.rpc("is_sole_market_admin");
    if (adminError || admin !== true) { setIsAdmin(false); setLoading(false); return; }
    setIsAdmin(true);
    const { data, error: queryError } = await supabase.from("featured_facebook_pages")
      .select("id,page_name,page_url,category,location,phone,image_url,status,signer_full_name,signer_position,agreement_version,consented_at,authorization_confirmed,is_legacy_listing,created_at")
      .in("status", ["pending_review", "pending_authorization"])
      .order("created_at", { ascending: true });
    if (queryError) setError(queryError.message);
    else setRows((data || []) as PageApplication[]);
    setLoading(false);
  }, [router]);

  useEffect(() => { void load(); }, [load]);

  async function review(row: PageApplication, status: "approved" | "rejected") {
    if (!supabase) return;
    if (row.is_legacy_listing || !row.authorization_confirmed || !row.signer_full_name || !row.consented_at) {
      setError("This legacy listing has no recorded owner authorization. It cannot be approved until its owner submits the authorization form.");
      return;
    }
    const note = status === "rejected" ? window.prompt("Reason for rejecting this application (required):") : null;
    if (status === "rejected" && (!note || !note.trim())) return;
    if (!window.confirm(status === "approved" ? `Approve ${row.page_name} for the public directory?` : `Reject ${row.page_name}?`)) return;
    setBusy(row.id); setError(""); setMessage("");
    const { data: auth } = await supabase.auth.getUser();
    const { error: updateError } = await supabase.from("featured_facebook_pages").update({
      status,
      admin_note: note?.trim() || null,
      reviewed_by: auth.user?.id || null,
      reviewed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }).eq("id", row.id).eq("status", "pending_review");
    if (updateError) setError(updateError.message);
    else { setMessage(status === "approved" ? `${row.page_name} is now approved and can appear publicly.` : `${row.page_name} was rejected.`); await load(); }
    setBusy("");
  }

  if (loading) return <main style={styles.page}>Loading Facebook Page applications...</main>;
  if (!isAdmin) return <main style={styles.page}><section style={styles.panel}><h1>Access Denied</h1><p>This page is for SOLE MARKET PH admins only.</p><Link href="/admin">Back to Admin Dashboard</Link></section></main>;

  const applications = rows.filter((row) => row.status === "pending_review");
  const legacy = rows.filter((row) => row.status === "pending_authorization");

  return <main style={styles.page}>
    <div style={styles.wrap}>
      <Link href="/admin" style={styles.back}>← Admin Dashboard</Link>
      <header style={styles.header}>
        <div><p style={styles.kicker}>SOLE MARKET PH · ADMIN WORKSPACE</p><h1 style={styles.title}>Featured Facebook Pages</h1><p style={styles.muted}>Review owner-authorized Page directory applications.</p></div>
        <button style={styles.refresh} onClick={() => void load()}>↻ Refresh</button>
      </header>
      {error && <p role="alert" style={styles.error}>{error}</p>}
      {message && <p role="status" style={styles.success}>{message}</p>}
      <section style={styles.panel}>
        <div style={styles.sectionHead}><div><h2 style={styles.heading}>New Applications</h2><p style={styles.muted}>Only submissions with recorded owner authorization can be approved.</p></div><strong style={styles.count}>{applications.length} Pending</strong></div>
        {applications.length === 0 ? <p style={styles.muted}>No new applications waiting for review.</p> : applications.map((row) => <article key={row.id} style={styles.item}>
          <div style={styles.itemHead}><div><h3 style={styles.name}>{row.page_name}</h3><a href={row.page_url} target="_blank" rel="noopener noreferrer" style={styles.link}>Open Facebook Page ↗</a></div><span style={styles.pending}>PENDING REVIEW</span></div>
          <p style={styles.detail}><b>Category:</b> {row.category} · <b>Location:</b> {row.location || "Not provided"}</p>
          <p style={styles.detail}><b>Contact:</b> {row.phone || "Not provided"}</p>
          <p style={styles.detail}><b>Authorized by:</b> {row.signer_full_name || "Missing"} ({row.signer_position || "Position not provided"})</p>
          <p style={styles.detail}><b>Agreement:</b> {row.agreement_version || "Missing"} · <b>Consent recorded:</b> {row.consented_at ? new Date(row.consented_at).toLocaleString("en-PH") : "Missing"}</p>
          {row.image_url && <a href={row.image_url} target="_blank" rel="noopener noreferrer" style={styles.link}>View submitted Page image ↗</a>}
          <div style={styles.actions}><button disabled={busy === row.id} onClick={() => void review(row, "approved")} style={styles.approve}>{busy === row.id ? "Processing..." : "Approve Page"}</button><button disabled={busy === row.id} onClick={() => void review(row, "rejected")} style={styles.reject}>Reject</button></div>
        </article>)}
      </section>
      <section style={styles.panel}>
        <div style={styles.sectionHead}><div><h2 style={styles.heading}>Legacy Listings Awaiting Authorization</h2><p style={styles.muted}>Existing directory records are preserved, but cannot be published until their owners submit consent.</p></div><strong style={styles.count}>{legacy.length} Pending</strong></div>
        {legacy.length === 0 ? <p style={styles.muted}>No legacy listings awaiting authorization.</p> : <div style={styles.legacyList}>{legacy.map((row) => <div key={row.id} style={styles.legacyRow}><div><strong>{row.page_name}</strong><a href={row.page_url} target="_blank" rel="noopener noreferrer" style={styles.link}>Open Page ↗</a></div><span style={styles.pending}>OWNER CONSENT REQUIRED</span></div>)}</div>}
      </section>
    </div>
  </main>;
}

const styles: Record<string, React.CSSProperties> = {
  page: { minHeight: "100vh", background: "#f8fafc", color: "#182235", padding: "28px 16px 60px", boxSizing: "border-box" },
  wrap: { width: "100%", maxWidth: 980, margin: "0 auto" },
  back: { color: "#075ce5", fontWeight: 750, textDecoration: "none" },
  header: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 14, flexWrap: "wrap", margin: "22px 0" },
  kicker: { color: "#075ce5", fontSize: 10, fontWeight: 900, letterSpacing: 2, margin: "0 0 8px" },
  title: { margin: 0, fontSize: "clamp(25px,5vw,36px)", fontWeight: 900 },
  muted: { color: "#64748b", fontSize: 13, lineHeight: 1.5 },
  refresh: { border: "1px solid #cbd5e1", background: "#fff", borderRadius: 10, padding: "10px 14px", fontWeight: 750, color: "#182235" },
  panel: { background: "#fff", border: "1px solid #e2e8f0", borderRadius: 16, padding: "18px 16px", marginBottom: 18, boxShadow: "0 4px 16px rgba(15,23,42,.04)" },
  sectionHead: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" },
  heading: { margin: 0, fontSize: 19, fontWeight: 850 },
  count: { borderRadius: 999, background: "#eff6ff", color: "#075ce5", padding: "7px 11px", fontSize: 12 },
  item: { borderTop: "1px solid #e2e8f0", marginTop: 14, paddingTop: 15 },
  itemHead: { display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "center" },
  name: { margin: "0 0 5px", fontSize: 17, fontWeight: 850 },
  link: { color: "#075ce5", fontSize: 12, fontWeight: 700, textDecoration: "none", display: "inline-block", marginRight: 12 },
  pending: { color: "#92400e", background: "#fef3c7", borderRadius: 999, padding: "5px 8px", fontSize: 10, fontWeight: 850 },
  detail: { margin: "8px 0", color: "#475569", fontSize: 12, lineHeight: 1.5 },
  actions: { display: "flex", gap: 9, marginTop: 12, flexWrap: "wrap" },
  approve: { border: 0, borderRadius: 9, padding: "10px 15px", background: "#075ce5", color: "#fff", fontWeight: 800 },
  reject: { border: "1px solid #fecaca", borderRadius: 9, padding: "10px 15px", background: "#fff", color: "#b91c1c", fontWeight: 800 },
  legacyList: { display: "grid", gap: 8, marginTop: 12 },
  legacyRow: { display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center", flexWrap: "wrap", borderTop: "1px solid #f1f5f9", padding: "10px 0" },
  error: { color: "#b91c1c", background: "#fef2f2", padding: 12, borderRadius: 10 },
  success: { color: "#166534", background: "#f0fdf4", padding: 12, borderRadius: 10 },
};
