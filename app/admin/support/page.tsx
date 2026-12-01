"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

type SupportRow = { id: string; name: string; email: string; subject: string; message: string; status: string; admin_notes: string | null; created_at: string };

export default function AdminSupportPage() {
  const [rows, setRows] = useState<SupportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    if (!supabase) { setError("Supabase connection is unavailable."); setLoading(false); return; }
    setError("");
    try {
      const { data, error } = await supabase.rpc("admin_list_support_requests");
      if (error) throw error;
      setRows((data || []) as SupportRow[]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load support requests.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function update(row: SupportRow, status: string) {
    if (!supabase) return;
    const notes = window.prompt("Internal admin notes (optional):", row.admin_notes || "");
    if (notes === null) return;
    setBusy(row.id); setError(""); setNotice("");
    try {
      const { error } = await supabase.rpc("admin_update_support_request", { p_request_id: row.id, p_status: status, p_notes: notes.trim() });
      if (error) throw error;
      setNotice("Support request updated.");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to update support request."); }
    finally { setBusy(""); }
  }

  return <section className="panel" style={{ maxWidth: 1000 }}>
    <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
      <div><h1>Support Inbox</h1><p className="muted">Review user questions, safety concerns and privacy requests. Reply using the configured support channel.</p></div>
      <button type="button" onClick={() => { setLoading(true); void load(); }} disabled={loading || busy !== ""}>Refresh</button>
    </header>
    {error && <p role="alert" style={{ color: "#b91c1c" }}>{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {loading ? <p className="muted">Loading support requests…</p> : rows.length === 0 ? <p className="muted">No support requests found.</p> : rows.map(row => <article className="card" key={row.id} style={{ marginBottom: 12 }}>
      <h2>{row.subject}</h2><p><strong>From:</strong> {row.name} · <a href={"mailto:" + row.email}>{row.email}</a></p>
      <p><strong>Date:</strong> {new Date(row.created_at).toLocaleString()}</p><p style={{ whiteSpace: "pre-wrap" }}>{row.message}</p>
      <p><strong>Status:</strong> {row.status}</p>{row.admin_notes && <p><strong>Notes:</strong> {row.admin_notes}</p>}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button disabled={busy !== ""} onClick={() => void update(row, "in_progress")}>{busy === row.id ? "Saving…" : "In Progress"}</button>
        <button disabled={busy !== ""} onClick={() => void update(row, "resolved")}>Resolve</button>
        <button disabled={busy !== ""} onClick={() => void update(row, "closed")}>Close</button>
      </div>
    </article>)}
  </section>;
}
