"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Assignment = {
  user_id: string;
  role: "owner" | "moderator" | "support" | "verification";
  status: "active" | "suspended";
  assigned_by: string | null;
  created_at: string;
  updated_at: string;
};
type Permission = { role: string; permission: string; description: string };

const roleMeta = {
  owner: { title: "Owner", subtitle: "Full control of the SOLE MARKET PH admin workspace." },
  moderator: { title: "Moderator", subtitle: "Marketplace moderation and seller verification." },
  support: { title: "Support", subtitle: "Customer support and account deletion requests." },
  verification: { title: "Verification Admin", subtitle: "Seller verification queue only. Can review, approve, reject and record seller reapplications." },
};

export default function AdminRolesPage() {
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [verificationEmail, setVerificationEmail] = useState("");
  const [assigning, setAssigning] = useState(false);
  const [assignMessage, setAssignMessage] = useState("");

  const load = useCallback(async (quiet = false) => {
    if (!supabase) { setError("Supabase is unavailable."); setLoading(false); return; }
    if (quiet) setRefreshing(true);
    else setLoading(true);
    setError("");
    const [a, p] = await Promise.all([
      supabase.rpc("admin_list_role_assignments"),
      supabase.rpc("admin_list_role_permissions"),
    ]);
    if (a.error || p.error) {
      setError("Unable to load role permissions. Confirm the database migration is installed and your Owner account has completed two-step verification.");
      setAssignments([]);
      setPermissions([]);
    } else {
      setAssignments((a.data || []) as Assignment[]);
      setPermissions((p.data || []) as Permission[]);
    }
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const permissionGroups = (["owner", "moderator", "support", "verification"] as const).map((role) => ({
    role,
    items: permissions.filter((p) => p.role === role),
  }));

  return (
    <main className="roles-page">
      <header className="roles-header">
        <div><p className="eyebrow">SECURITY & ACCESS CONTROL</p><h1>Admin Roles & Permissions</h1><p className="intro">Review the access levels designed for the SOLE MARKET PH admin team.</p></div>
        <button type="button" onClick={() => void load(true)} disabled={refreshing}>{refreshing ? "Refreshing..." : "Refresh"}</button>
      </header>

      <section className="safety">
        <strong>Owner protection is active</strong>
        <span>Admin database access continues to require an approved admin account and AAL2 two-step verification. Role assignment is intentionally locked while the existing admin operations are being migrated to permission-by-permission checks. This prevents a new Moderator or Support account from accidentally inheriting Owner-level access.</span>
      </section>

      {error && <p className="error" role="alert">{error}</p>}

      <section className="panel">
        <div className="panel-heading"><div><h2>Registered administrators</h2><p>Only accounts already authorized in the admin registry are listed here.</p></div><span className="count">{assignments.length} account{assignments.length === 1 ? "" : "s"}</span></div>
        {loading ? <p className="empty">Loading admin roles...</p> : assignments.length === 0 && !error ? <p className="empty">No admin assignments were returned.</p> : (
          <div className="assignment-list">{assignments.map((a) => (
            <article className="assignment" key={a.user_id}>
              <div className="avatar">{a.role === "owner" ? "O" : a.role === "moderator" ? "M" : "S"}</div>
              <div className="identity"><strong>{roleMeta[a.role].title}</strong><small>{a.user_id}</small><small>Added {new Date(a.created_at).toLocaleDateString("en-PH")}</small></div>
              <div className="assignment-controls">
                <span className={"status " + a.status}>{a.status}</span>
                {a.role === "verification" && (
                  <button
                    type="button"
                    className={a.status === "active" ? "access-toggle suspend" : "access-toggle restore"}
                    disabled={refreshing}
                    onClick={async () => {
                      if (!supabase) return;
                      const nextStatus = a.status === "active" ? "suspended" : "active";
                      const confirmed = window.confirm(nextStatus === "suspended"
                        ? "Suspend this Verification Admin? They will immediately lose access to Seller Verification."
                        : "Restore this Verification Admin's access?");
                      if (!confirmed) return;
                      setRefreshing(true);
                      setError("");
                      const { error: updateError } = await supabase.rpc("admin_set_verification_admin_status", {
                        p_user_id: a.user_id,
                        p_status: nextStatus,
                      });
                      setRefreshing(false);
                      if (updateError) { setError(updateError.message); return; }
                      await load(true);
                    }}
                  >
                    {a.status === "active" ? "Suspend access" : "Restore access"}
                  </button>
                )}
              </div>
            </article>
          ))}</div>
        )}
      </section>

      <section className="panel assign-panel">
        <h2>Add Seller Verification Admin</h2>
        <p>Enter the email of an existing SOLE MARKET PH account with a confirmed email address. The account will receive access to Seller Verification only and must enable two-step verification before signing in to Admin Workspace.</p>
        <form onSubmit={async (event) => { event.preventDefault(); if (!supabase || !verificationEmail.trim()) return; setAssigning(true); setAssignMessage(""); const { error } = await supabase.rpc("admin_assign_verification_admin", { p_email: verificationEmail.trim() }); setAssigning(false); if (error) { setAssignMessage(error.message); return; } setVerificationEmail(""); setAssignMessage("Verification admin assigned successfully."); await load(true); }}>
          <input type="email" required placeholder="admin@example.com" value={verificationEmail} onChange={event => setVerificationEmail(event.target.value)} />
          <button type="submit" disabled={assigning}>{assigning ? "Adding..." : "Add Verification Admin"}</button>
        </form>
        {assignMessage && <p className="assign-message" role="status">{assignMessage}</p>}
      </section>

      <section className="role-grid">
        {permissionGroups.map(({ role, items }) => (
          <article className="role-card" key={role}>
            <div className={"role-mark " + role}>{role === "owner" ? "O" : role === "moderator" ? "M" : "S"}</div>
            <h2>{roleMeta[role].title}</h2><p>{roleMeta[role].subtitle}</p>
            <div className="permission-list">
              {items.map((item) => <div className="permission" key={item.permission}><span>✓</span>{item.description}</div>)}
              {items.length === 0 && <small>Permissions will appear after the database migration is applied.</small>}
            </div>
            <span className="role-state">{role === "owner" ? "CURRENT ACTIVE ROLE" : role === "verification" ? "ASSIGNABLE · LIMITED ACCESS" : "DESIGNED · NOT ASSIGNABLE YET"}</span>
          </article>
        ))}
      </section>

      <section className="next">
        <h2>Before enabling Moderator and Support</h2>
        <ol>
          <li>Move each admin-only database action to its matching permission check.</li>
          <li>Test Owner, Moderator, Support, normal seller and logged-out access separately.</li>
          <li>Verify payment approvals, seller verification, referrals, reports and account deletion still work correctly.</li>
          <li>Only then enable role assignment and role suspension controls.</li>
        </ol>
      </section>

      <style jsx>{`
        .assign-panel>p{font-size:12px;color:#64748b;line-height:1.6}.assign-panel form{display:flex;gap:10px;flex-wrap:wrap;margin-top:12px}.assign-panel input{flex:1;min-width:220px;border:1px solid #cbd5e1;border-radius:10px;padding:11px 12px;font:inherit}.assign-message{font-size:12px;color:#166534}
        .roles-page{max-width:1200px;margin:0 auto;color:#172033}.roles-header{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-bottom:20px}.eyebrow{font-size:10px;letter-spacing:1.7px;font-weight:900;color:#075ce5;margin:0 0 8px}h1{font-size:clamp(24px,3vw,32px);margin:0;font-weight:900;letter-spacing:-.7px}.intro{margin:8px 0 0;color:#64748b;font-size:14px}button{border:0;border-radius:10px;background:#075ce5;color:white;padding:11px 16px;font-weight:800;min-height:42px}button:disabled{opacity:.6}
        .safety{display:grid;gap:5px;padding:15px 17px;border:1px solid #bfdbfe;background:#eff6ff;border-radius:13px;color:#1e40af;font-size:13px;line-height:1.55;margin-bottom:18px}.safety strong{color:#1d4ed8}.error{padding:13px 15px;border-radius:10px;background:#fff1f2;color:#9f1239}.panel,.role-card,.next{background:white;border:1px solid #e2e8f0;border-radius:15px;padding:18px;margin-bottom:16px}.panel-heading{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}.panel h2,.role-card h2,.next h2{font-size:17px;margin:0 0 6px;font-weight:850}.panel-heading p,.role-card>p{font-size:12px;color:#64748b;margin:0;line-height:1.5}.count{background:#f1f5f9;border-radius:20px;padding:6px 10px;color:#475569;font-size:11px;font-weight:800}.assignment-list{display:grid;margin-top:14px}.assignment{display:flex;align-items:center;gap:12px;padding:13px 0;border-top:1px solid #edf1f6;min-width:0}.avatar,.role-mark{width:38px;height:38px;flex:0 0 38px;border-radius:12px;background:#dbeafe;color:#1d4ed8;display:grid;place-items:center;font-weight:900}.identity{display:grid;gap:3px;min-width:0;flex:1}.identity strong{font-size:13px}.identity small{font-size:10px;color:#64748b;overflow-wrap:anywhere}.status{font-size:10px;text-transform:uppercase;font-weight:900;border-radius:20px;padding:5px 9px;background:#dcfce7;color:#166534}.status.suspended{background:#fee2e2;color:#991b1b}.assignment-controls{display:flex;align-items:center;gap:7px;flex-wrap:wrap;justify-content:flex-end}.access-toggle{font-size:10px;padding:7px 9px;min-height:32px;border-radius:9px;white-space:nowrap}.access-toggle.suspend{background:#fff1f2;color:#be123c;border:1px solid #fecdd3}.access-toggle.restore{background:#ecfdf5;color:#047857;border:1px solid #a7f3d0}.role-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}.role-card{margin:0;min-width:0}.role-mark.owner{background:#dbeafe;color:#1d4ed8}.role-mark.moderator{background:#fef3c7;color:#92400e}.role-mark.support{background:#dcfce7;color:#166534}.role-card h2{margin-top:12px}.permission-list{display:grid;gap:10px;margin:17px 0;min-height:120px}.permission{display:flex;gap:8px;font-size:12px;line-height:1.45;color:#334155}.permission span{color:#15803d;font-weight:900}.role-state{display:inline-block;font-size:9px;font-weight:900;letter-spacing:.8px;color:#64748b;background:#f1f5f9;border-radius:20px;padding:7px 9px}.empty{padding:20px;text-align:center;color:#64748b;font-size:13px}.next{margin-top:16px}.next ol{padding-left:20px;margin:12px 0 0;color:#475569;font-size:13px;line-height:1.8}@media(max-width:800px){.role-grid{grid-template-columns:1fr}.permission-list{min-height:0}.panel,.role-card,.next{padding:15px}}
      `}</style>
    </main>
  );
}
