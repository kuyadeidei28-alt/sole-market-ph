"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type ActivityRow = {
  id: number;
  actor_id: string | null;
  action: string;
  target_table: string;
  target_id: string | null;
  changed_columns: string[] | null;
  created_at: string;
};

export default function AdminActivityLogsPage() {
  const [rows, setRows] = useState<ActivityRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (quiet = false) => {
    if (!supabase) { setError("Supabase is unavailable."); setLoading(false); return; }
    if (quiet) setRefreshing(true); else setLoading(true);
    setError("");
    const { data, error: requestError } = await supabase.rpc("admin_list_activity_logs", {
      p_limit: 100,
      p_before: null,
    });
    if (requestError) {
      setError("Unable to load the audit trail. Confirm the database migration has been applied.");
      setRows([]);
    } else {
      setRows((data || []) as ActivityRow[]);
    }
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  return (
    <main className="activity-page">
      <header className="activity-header">
        <div>
          <p className="eyebrow">SECURITY & ACCOUNTABILITY</p>
          <h1>Admin Activity Log</h1>
          <p className="intro">A record of administrative changes made in the marketplace.</p>
        </div>
        <button type="button" onClick={() => void load(true)} disabled={refreshing}>
          {refreshing ? "Refreshing..." : "Refresh"}
        </button>
      </header>

      <section className="privacy-note">
        <strong>Audit privacy</strong>
        <span>This log stores who performed an action, which record was affected, the changed field names, and when it happened. It does not store document contents, payment proofs, message bodies, or full before-and-after records.</span>
      </section>

      {error && <p className="error" role="alert">{error}</p>}
      {loading ? <p className="empty">Loading activity...</p> : rows.length === 0 && !error ? (
        <section className="empty">No recorded admin changes yet. New supported admin changes will appear here.</section>
      ) : (
        <section className="log-list" aria-label="Admin activity entries">
          <div className="table-wrap">
            <table>
              <thead><tr><th>Action</th><th>Record</th><th>Changed fields</th><th>Admin user ID</th><th>Date & time</th></tr></thead>
              <tbody>{rows.map((row) => (
                <tr key={row.id}>
                  <td><span className={"action " + row.action}>{row.action}</span></td>
                  <td><strong>{row.target_table.replaceAll("_", " ")}</strong><small>{row.target_id || "Record ID unavailable"}</small></td>
                  <td>{row.changed_columns?.length ? row.changed_columns.join(", ") : "—"}</td>
                  <td className="actor">{row.actor_id || "System / unavailable"}</td>
                  <td>{new Date(row.created_at).toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short" })}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          <div className="mobile-list">{rows.map((row) => (
            <article key={row.id} className="mobile-item">
              <div className="mobile-top"><span className={"action " + row.action}>{row.action}</span><time>{new Date(row.created_at).toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short" })}</time></div>
              <strong>{row.target_table.replaceAll("_", " ")}</strong>
              <small>Record: {row.target_id || "Unavailable"}</small>
              <p>Changed: {row.changed_columns?.length ? row.changed_columns.join(", ") : "—"}</p>
              <small className="actor">Admin user ID: {row.actor_id || "System / unavailable"}</small>
            </article>
          ))}</div>
          <p className="footnote">Showing the latest {rows.length} entries. This page currently loads up to 100 records.</p>
        </section>
      )}

      <style jsx>{`
        .activity-page{max-width:1200px;margin:0 auto;color:#172033}
        .activity-header{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-bottom:20px}
        .eyebrow{font-size:10px;letter-spacing:1.7px;font-weight:900;color:#075ce5;margin:0 0 8px}
        h1{font-size:clamp(24px,3vw,32px);margin:0;font-weight:900;letter-spacing:-.7px}
        .intro{margin:8px 0 0;color:#64748b;font-size:14px}
        button{border:0;border-radius:10px;background:#075ce5;color:white;padding:11px 16px;font-weight:800;min-height:42px}
        button:disabled{opacity:.6}
        .privacy-note{display:grid;gap:5px;padding:15px 17px;border:1px solid #bfdbfe;background:#eff6ff;border-radius:13px;color:#1e40af;font-size:13px;line-height:1.55;margin-bottom:18px}
        .privacy-note strong{color:#1d4ed8}
        .error{padding:13px 15px;border-radius:10px;background:#fff1f2;color:#9f1239}
        .empty{padding:30px 18px;text-align:center;border:1px solid #e2e8f0;background:white;border-radius:14px;color:#64748b}
        .log-list{background:white;border:1px solid #e2e8f0;border-radius:14px;overflow:hidden}
        .table-wrap{overflow-x:auto}
        table{width:100%;border-collapse:collapse;min-width:850px}
        th,td{text-align:left;padding:13px 14px;border-bottom:1px solid #edf1f6;font-size:12px;vertical-align:top}
        th{background:#f8fafc;color:#64748b;font-size:10px;letter-spacing:.8px;text-transform:uppercase}
        td strong,td small{display:block}td small{color:#64748b;margin-top:4px;max-width:190px;overflow-wrap:anywhere}
        .action{display:inline-flex;border-radius:20px;padding:5px 9px;font-size:10px;font-weight:900;text-transform:uppercase;background:#e0f2fe;color:#075985}
        .action.update{background:#dbeafe;color:#1d4ed8}.action.insert{background:#dcfce7;color:#166534}.action.delete{background:#fee2e2;color:#991b1b}
        .actor{font-family:ui-monospace,monospace;font-size:11px;overflow-wrap:anywhere}
        .mobile-list{display:none}.footnote{margin:0;padding:12px 14px;color:#94a3b8;font-size:11px}
        @media(max-width:760px){.table-wrap{display:none}.mobile-list{display:grid;gap:0}.mobile-item{padding:15px;border-bottom:1px solid #edf1f6;display:grid;gap:7px}.mobile-top{display:flex;align-items:center;justify-content:space-between;gap:8px}.mobile-top time{font-size:10px;color:#64748b}.mobile-item>strong{text-transform:capitalize;font-size:14px}.mobile-item small{font-size:11px;color:#64748b;overflow-wrap:anywhere}.mobile-item p{margin:0;font-size:12px;color:#475569;overflow-wrap:anywhere}}
      `}</style>
    </main>
  );
}
