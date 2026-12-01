"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Report = { id: string; product_title: string | null; reason: string; seller_id: string | null; product_id: string | null; details: string | null; created_at: string; status: string; admin_notes: string | null };

export default function AdminReportsPage() {
  const [rows, setRows] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    if (!supabase) { setError("Supabase connection is unavailable."); setLoading(false); return; }
    setError("");
    try {
      const { data, error } = await supabase.rpc("admin_list_marketplace_reports");
      if (error) throw error;
      setRows((data || []) as Report[]);
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to load marketplace reports."); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function update(row: Report, status: string) {
    if (!supabase) return;
    const notes = window.prompt("Admin notes (optional):", row.admin_notes || "");
    if (notes === null) return;
    setBusy(row.id); setError(""); setNotice("");
    try {
      const { error } = await supabase.rpc("admin_update_marketplace_report", { p_report_id: row.id, p_status: status, p_notes: notes.trim() });
      if (error) throw error;
      setNotice("Report updated.");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to update report."); }
    finally { setBusy(""); }
  }

  return <section className="panel">
    <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
      <div><h1>Reported Listings &amp; Sellers</h1><p className="muted">Review buyer reports and record the action taken.</p></div>
      <button type="button" onClick={() => { setLoading(true); void load(); }} disabled={loading || busy !== ""}>Refresh</button>
    </header>
    {error && <p role="alert" style={{ color: "#b91c1c" }}>{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {loading ? <p className="muted">Loading reports…</p> : rows.length === 0 ? <p className="muted">No marketplace reports found.</p> : rows.map(row => <article className="card" key={row.id} style={{ marginBottom: 12 }}>
      <h2>{row.product_title || "Seller report"} · {row.reason.replaceAll("_", " ")}</h2>
      <p><strong>Reported seller ID:</strong> {row.seller_id || "—"}</p><p><strong>Product ID:</strong> {row.product_id || "—"}</p>
      <p><strong>Details:</strong> {row.details || "No additional details."}</p><p><strong>Date:</strong> {new Date(row.created_at).toLocaleString()}</p>
      <p><strong>Status:</strong> {row.status}</p>{row.admin_notes && <p><strong>Admin notes:</strong> {row.admin_notes}</p>}
      {row.status !== "resolved" && row.status !== "dismissed" && <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button disabled={busy !== ""} onClick={() => void update(row, "reviewing")}>{busy === row.id ? "Saving…" : "Mark Reviewing"}</button>
        <button disabled={busy !== ""} onClick={() => void update(row, "resolved")}>Resolve</button>
        <button disabled={busy !== ""} onClick={() => void update(row, "dismissed")}>Dismiss</button>
      </div>}
    </article>)}
  </section>;
}
