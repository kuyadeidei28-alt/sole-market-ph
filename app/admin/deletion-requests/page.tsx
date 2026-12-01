"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type RequestRow = { id: string; user_email: string | null; user_id: string; created_at: string; status: string; admin_notes: string | null };

export default function AdminDeletionRequestsPage() {
  const [rows, setRows] = useState<RequestRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    if (!supabase) { setError("Supabase connection is unavailable."); setLoading(false); return; }
    setError("");
    try {
      const { data, error } = await supabase.rpc("admin_list_account_deletion_requests");
      if (error) throw error;
      setRows((data || []) as RequestRow[]);
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to load deletion requests."); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function update(row: RequestRow, status: string) {
    if (!supabase) return;
    if (status === "completed" && !window.confirm("Only continue if you have already deleted this user's Supabase Auth account and removed or anonymized eligible associated content. Mark request completed?")) return;
    const notes = window.prompt("Admin notes:", row.admin_notes || "");
    if (notes === null) return;
    setBusy(row.id); setError(""); setNotice("");
    try {
      const { error } = await supabase.rpc("admin_update_account_deletion_request", { p_request_id: row.id, p_status: status, p_notes: notes.trim() });
      if (error) throw error;
      setNotice("Request status updated.");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to update deletion request."); }
    finally { setBusy(""); }
  }

  return <section className="panel" style={{ maxWidth: 1000 }}>
    <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
      <div><h1>Account Deletion Requests</h1><p className="muted">Handle requests promptly. Complete the required account and data deletion work before marking a request completed.</p></div>
      <button type="button" onClick={() => { setLoading(true); void load(); }} disabled={loading || busy !== ""}>Refresh</button>
    </header>
    {error && <p role="alert" style={{ color: "#b91c1c" }}>{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {loading ? <p className="muted">Loading deletion requests…</p> : rows.length === 0 ? <p className="muted">No account deletion requests found.</p> : rows.map(row => <article className="card" key={row.id} style={{ marginBottom: 12 }}>
      <h2>{row.user_email || "User account"}</h2><p><strong>User ID:</strong> {row.user_id}</p>
      <p><strong>Requested:</strong> {new Date(row.created_at).toLocaleString()}</p><p><strong>Status:</strong> {row.status}</p>
      {row.admin_notes && <p><strong>Notes:</strong> {row.admin_notes}</p>}
      {row.status !== "completed" && row.status !== "rejected" && <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button disabled={busy !== ""} onClick={() => void update(row, "processing")}>{busy === row.id ? "Saving…" : "Mark Processing"}</button>
        <button disabled={busy !== ""} onClick={() => void update(row, "completed")}>Mark Completed</button>
        <button disabled={busy !== ""} onClick={() => void update(row, "rejected")}>Reject</button>
      </div>}
    </article>)}
  </section>;
}
