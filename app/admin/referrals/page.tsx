

"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { AccountSearch, LinkCopy, MemberRecords, PartnerPayoutHistory, PartnerCommissionHistory, RepresentativeCard, Stats, peso, type Account, type Partner } from "@/app/referrals/referral-team";

type ActivityReport = { id:string; partner_id:string; partner_name:string; report_type:"daily"|"weekly_video"; report_date:string; activity_summary:string; proof_url:string|null; status:string; admin_note:string|null; submitted_at:string; };

type Application = {
  id: string; user_id: string; full_name: string; email: string | null;
  social_url: string; promotion_plan: string; gcash_number: string;
  status: "pending" | "approved" | "rejected"; submitted_at: string;
};

export default function AdminReferralsPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [activityReports, setActivityReports] = useState<ActivityReport[]>([]);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [periodStart, setPeriodStart] = useState("");
  const [periodEnd, setPeriodEnd] = useState("");
  const [references, setReferences] = useState<Record<string, string>>({});
  const [ownerInviteUrl, setOwnerInviteUrl] = useState("");

  const loadData = useCallback(async () => {
    const client = supabase;

    if (!client) {
      setError("Supabase connection is unavailable.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    const { data: auth } =
      await client.auth.getSession();

    if (!auth.session?.user) {
      router.replace("/login");
      return;
    }

    const { data: adminResult, error: adminError } =
      await client.rpc("is_sole_market_admin");

    if (adminError || adminResult !== true) {
      setIsAdmin(false);
      setLoading(false);
      return;
    }

    setIsAdmin(true);

    const [{ data, error: partnersError }, { data: applicationRows, error: applicationsError }, { data: reportRows, error: reportsError }] = await Promise.all([
      client.rpc("referral_team_admin_dashboard"),
      client.rpc("admin_list_referral_partner_applications"),
      client.rpc("admin_list_referral_activity_reports"),
    ]);

    if (partnersError) setError(partnersError.message);
    else {
      const rows = (data || []) as Partner[];
      setPartners(rows);
    }
    if (applicationsError) setError((current) => current || applicationsError.message);
    else setApplications((applicationRows || []) as Application[]);
    if (reportsError) setError((current) => current || reportsError.message);
    else setActivityReports((reportRows || []) as ActivityReport[]);

    setLoading(false);
  }, [router]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function makeInviteUrl(token: string) {
    return `${window.location.origin}/login?invite=${encodeURIComponent(token)}`;
  }

  async function copyInviteUrl(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setMessage("Invitation link copied. You can now share it.");
      setError("");
    } catch {
      setError("Unable to copy automatically. Please select and copy the invitation link.");
    }
  }

  async function createOwnerInvite() {
    const client = supabase;
    if (!client) return;

    if (!window.confirm("Create or retrieve your permanent owner invitation link? People who register through it will be attributed to you but will not receive referral privileges.")) {
      return;
    }

    setBusy("owner-invite");
    setError("");
    setMessage("");

    const { data, error: rpcError } = await client.rpc("admin_get_owner_invitation_code");

    if (rpcError) {
      setError(rpcError.message);
    } else if (typeof data !== "string" || !data) {
      setError("The invitation was created, but no token was returned. Refresh and check before creating another.");
    } else {
      const url = `${window.location.origin}/login?invite=${encodeURIComponent(data)}&source=owner`;
      setOwnerInviteUrl(url);
      setMessage("Your permanent owner invitation link is ready.");
    }

    setBusy("");
  }

  async function issuePartnerInvite(partner: Account) {
    const client = supabase;
    if (!client) return;

    const partnerName = partner.display_name || partner.email || "this member";
    if (!window.confirm(`Activate ${partnerName} as an official partner with a fixed 10% recurring commission?`)) {
      return;
    }

    setBusy(partner.user_id);
    setError("");
    setMessage("");

    const { data, error: rpcError } = await client.rpc(
      "admin_issue_partner_invite",
      { p_referrer_id: partner.user_id }
    );

    if (rpcError) {
      setError(rpcError.message);
    } else if (typeof data !== "string" || !data) {
      setError("The invitation was created, but no token was returned. Refresh and check before creating another.");
    } else {
      const url = makeInviteUrl(data);
      setMessage(`Invitation link created for ${partnerName}.`);
      await copyInviteUrl(url);
      await loadData();
    }

    setBusy("");
  }

  async function reviewActivity(report: ActivityReport, decision: "reviewed" | "needs_followup" | "warning" | "suspend" | "reactivate") {
    const client = supabase;
    if (!client) return;
    const labels: Record<string,string> = {reviewed:"mark this report reviewed",needs_followup:"request a follow-up",warning:"issue a partner warning with a 7-day grace period",suspend:"temporarily suspend this partner",reactivate:"reactivate this partner"};
    if (!window.confirm("Are you sure you want to "+labels[decision]+" for "+report.partner_name+"?")) return;
    const note = decision==="warning" || decision==="suspend" || decision==="needs_followup" ? window.prompt("Optional note for the partner:") : null;
    setBusy(report.id); setError(""); setMessage("");
    const {error:rpcError}=await client.rpc("admin_review_referral_activity_report",{p_report_id:report.id,p_decision:decision,p_admin_note:note});
    if(rpcError) setError(rpcError.message);
    else { setMessage("Partner activity action saved."); await loadData(); }
    setBusy("");
  }

  async function reviewApplication(application: Application, decision: "approved" | "rejected") {
    const client = supabase;
    if (!client) return;
    const label = decision === "approved" ? "approve" : "reject";
    if (!window.confirm(`Are you sure you want to ${label} ${application.full_name}'s referral partner application?${decision === "approved" ? "\\n\\nThey will receive an official referral code and a 10% commission rate." : ""}`)) return;
    setBusy(application.id); setError(""); setMessage("");
    const { error: rpcError } = await client.rpc("admin_review_referral_partner_application", { p_application_id: application.id, p_decision: decision });
    if (rpcError) setError(rpcError.message);
    else { setMessage(`Application ${decision} successfully.`); await loadData(); }
    setBusy("");
  }

  async function setPartnerStatus(partner: Partner) {
    if(!supabase) return;
    const next=partner.status==="suspended"?"active":"suspended";
    if(!window.confirm(next==="suspended"?"Suspend this partner? New signups and accrual stop until reactivation. Existing earnings remain.":"Reactivate this partner and their links?"))return;
    setBusy(partner.user_id);setError("");setMessage("");
    const {error}=await supabase.rpc("referral_team_set_status",{p_partner_id:partner.user_id,p_status:next});
    if(error)setError(error.message);else{setMessage("Partner status updated.");await loadData();}
    setBusy("");
  }

  async function markPaid(partner: Partner) {
    const client = supabase;
    if (!client) return;

    if (!periodStart || !periodEnd) {
      setError("Please select the payout period.");
      return;
    }

    if (periodEnd < periodStart) {
      setError("Payout end date cannot be earlier than start date.");
      return;
    }

    const reference = (references[partner.user_id] || "").trim();

    if (!reference) {
      setError("Please enter the GCash reference number.");
      return;
    }

    const eligible = Math.round(partner.commissions.filter(c=>!c.paid&&c.day>=periodStart&&c.day<=periodEnd).reduce((sum,c)=>sum+Number(c.amount),0)*100)/100;
    if (eligible < 100) {
      setError("Minimum payout is ₱100 in approved unpaid commissions.");
      return;
    }

    if (
      !window.confirm(
        `Record ${peso(eligible)} payout for ${partner.display_name || partner.email}?\n\nConfirm you have already paid the full eligible commission (no platform fee) for the selected period. This records the payout; it does not transfer funds.`
      )
    ) return;

    setBusy(partner.user_id);
    setError("");
    setMessage("");

    const { error: rpcError } = await client.rpc(
      "referral_team_mark_owner_paid",
      {
        p_referrer_id: partner.user_id,
        p_period_start: periodStart,
        p_period_end: periodEnd,
        p_gcash_reference: reference,
        p_expected_amount: eligible,
      }
    );

    if (rpcError) {
      setError(rpcError.message);
    } else {
      setMessage("Referral payout successfully recorded.");
      setReferences((prev) => ({
        ...prev,
        [partner.user_id]: "",
      }));
      await loadData();
    }

    setBusy("");
  }

  if (loading) {
    return (
      <main style={styles.page}>
        Loading referral management...
      </main>
    );
  }

  if (!isAdmin) {
    return (
      <main style={styles.page}>
        <div style={styles.container}>
          <h1>Access Denied</h1>
          <p>This page is for SOLE MARKET PH admin only.</p>
          <Link href="/admin">Back to Admin Dashboard</Link>
        </div>
      </main>
    );
  }

  const totalPartners = partners.length;

  const totalReferrals = partners.reduce(
    (sum, p) => sum + Number(p.total_referrals || 0),
    0
  );

  const totalApproved = partners.reduce(
    (sum, p) => sum + Number(p.approved_commission || 0),
    0
  );

  const totalPaid = partners.reduce(
    (sum, p) => sum + Number(p.paid_net_commission || 0),
    0
  );

  return (
    <main style={styles.page}>
      <div style={styles.container}>
        <header style={styles.header}>
          <div>
            <h1 style={styles.title}>SOLE MARKET PH</h1>
            <p style={styles.muted}>
              Partners & Referrals
            </p>
          </div>

          <div style={styles.actions}>
            <button
              style={styles.secondaryButton}
              onClick={() => void loadData()}
              disabled={busy !== ""}
            >
              Refresh
            </button>

            <Link href="/admin">Admin Dashboard</Link>
          </div>
        </header>

        {error && (
          <div style={styles.error}>{error}</div>
        )}

        {message && (
          <div style={styles.success}>{message}</div>
        )}

        <section className="referral-stats-grid" style={styles.stats}>
          <div className="referral-stat-card" style={styles.stat}>
            <p className="referral-stat-label">TOTAL PARTNERS</p><h2 className="referral-stat-value">{totalPartners}</h2>
          </div>

          <div className="referral-stat-card" style={styles.stat}>
            <p className="referral-stat-label">TOTAL REFERRALS</p><h2 className="referral-stat-value">{totalReferrals}</h2>
          </div>

          <div className="referral-stat-card" style={styles.stat}>
            <p className="referral-stat-label">APPROVED COMMISSIONS</p><h2 className="referral-stat-value">₱{totalApproved.toFixed(2)}</h2>
          </div>

          <div className="referral-stat-card" style={styles.stat}>
            <p className="referral-stat-label">NET PAID COMMISSIONS</p><h2 className="referral-stat-value">₱{totalPaid.toFixed(2)}</h2>
          </div>
        </section>

        <section style={styles.card}>
          <h2 className="referral-section-title">Select an Official Referral Partner</h2>
          <p style={styles.muted}>Search a confirmed existing account using the exact registered email. The partner receives one invitation link, a fixed 10% recurring commission on approved monthly subscriptions, and up to two permanent representative slots.</p>
          <AccountSearch onSelect={account=>void issuePartnerInvite(account)} actionLabel="Activate official partner" busy={busy!==""}/>
          <p style={styles.muted}>SOLE MARKET PH pays official partners only. Each partner pays their representatives from their own 10%. Existing earnings and past payments are preserved. Minimum owner payout remains ₱100.</p>
        </section>

        <section style={styles.card}>
          <h2 className="referral-section-title">Existing Partner Applications</h2>
          {applications.filter((a) => a.status === "pending").length === 0 ? <p style={styles.muted}>No pending partner applications.</p> : applications.filter((a) => a.status === "pending").map((application) => (
            <article key={application.id} style={styles.partner}>
              <h3 className="referral-partner-name">{application.full_name}</h3>
              <p className="referral-partner-email">{application.email || "No email"} · Submitted {new Date(application.submitted_at).toLocaleDateString("en-PH")}</p>
              <p><strong>Social profile:</strong> <a href={application.social_url} target="_blank" rel="noreferrer">{application.social_url}</a></p>
              <p><strong>Promotion plan:</strong> {application.promotion_plan}</p>
              <p><strong>GCash payout number:</strong> {application.gcash_number}</p>
              <div style={styles.rateRow}>
                <button style={styles.button} disabled={busy !== ""} onClick={() => void reviewApplication(application, "approved")}>{busy === application.id ? "Processing..." : "Approve · 10% Commission"}</button>
                <button style={styles.secondaryButton} disabled={busy !== ""} onClick={() => void reviewApplication(application, "rejected")}>Reject</button>
              </div>
            </article>
          ))}
        </section>

        <section style={styles.card}>
          <h2 className="referral-section-title">Partner Activity Reports</h2>
          <p style={styles.muted}>Missed reports do not automatically suspend a partner. Admin may mark reports reviewed, request follow-up, issue a warning with a 7-day grace period, or suspend only after review. Previously earned commissions remain preserved.</p>
          {activityReports.length===0 ? <p style={styles.muted}>No activity reports submitted yet.</p> : activityReports.map(report=>(
            <article key={report.id} style={styles.partner}>
              <h3 className="referral-partner-name">{report.partner_name} · {report.report_type==="daily"?"Daily report":"Weekly promotional video"}</h3>
              <p className="referral-partner-email">{report.report_date} · Submitted {new Date(report.submitted_at).toLocaleString("en-PH")} · Status: {report.status}</p>
              <p>{report.activity_summary}</p>
              {report.proof_url && <p><a href={report.proof_url} target="_blank" rel="noreferrer">Open promotional video proof</a></p>}
              {report.admin_note && <p><strong>Admin note:</strong> {report.admin_note}</p>}
              <div style={styles.rateRow}>
                <button style={styles.button} disabled={busy!==""} onClick={()=>void reviewActivity(report,"reviewed")}>Mark Reviewed</button>
                <button style={styles.secondaryButton} disabled={busy!==""} onClick={()=>void reviewActivity(report,"needs_followup")}>Request Follow-up</button>
                <button style={styles.secondaryButton} disabled={busy!==""} onClick={()=>void reviewActivity(report,"warning")}>Warning · 7 Days</button>
                <button style={styles.secondaryButton} disabled={busy!==""} onClick={()=>void reviewActivity(report,"suspend")}>Suspend Partner</button>
                <button style={styles.secondaryButton} disabled={busy!==""} onClick={()=>void reviewActivity(report,"reactivate")}>Reactivate</button>
              </div>
            </article>
          ))}
        </section>

        <section style={styles.card}>
          <h2 className="referral-section-title">Referral Partners</h2>

          <div style={styles.invitePanel}>
            <p>
              <strong>Official Owner Invitation Link</strong>
            </p>
            <p style={styles.muted}>
              This permanent link is issued for the SOLE MARKET PH owner only. Android visitors can open it in Chrome to install the app; iPhone visitors will see Safari Add to Home Screen guidance. Every signup through this link is attributed directly to the owner. Invited members do not become referral partners and do not receive their own referral code.
            </p>
            <button
              style={styles.button}
              disabled={busy !== ""}
              onClick={() => void createOwnerInvite()}
            >
              {busy === "owner-invite" ? "Preparing..." : ownerInviteUrl ? "Refresh Owner Invitation Link" : "Generate Owner Invitation Link"}
            </button>
            {ownerInviteUrl && (
              <div style={styles.inviteLinkBox}>
                <input
                  type="text"
                  readOnly
                  value={ownerInviteUrl}
                  onFocus={(e) => e.currentTarget.select()}
                  style={styles.input}
                />
                <button
                  style={styles.secondaryButton}
                  onClick={() => void copyInviteUrl(ownerInviteUrl)}
                >
                  Copy Official Link
                </button>
              </div>
            )}
          </div>

          {partners.length === 0 ? (
            <p>No referral partners found.</p>
          ) : (
            partners.map((partner) => (
              <article
                key={partner.user_id}
                style={styles.partner}
              >
                <div className="referral-partner-heading"><div><h3 className="referral-partner-name">{partner.display_name || "Unnamed Partner"}</h3><p className="referral-partner-email">{partner.email || "No email"} · {partner.status}</p></div><button type="button" style={styles.secondaryButton} disabled={busy!==""} onClick={()=>void setPartnerStatus(partner)}>{partner.status==="suspended"?"Reactivate":"Suspend"}</button></div>
                <LinkCopy code={partner.referral_code} label="Official partner invitation link"/>
                <Stats values={[["Direct referrals",partner.direct_referrals],["All team referrals",partner.total_referrals],["Paid subscribers",partner.paid_subscribers],["Fixed commission","10%"],["Approved unpaid",peso(partner.approved_commission)],["Paid to partner",peso(partner.paid_net_commission)],["Representative share",peso(partner.representative_share)],["Partner retained earnings",peso(Number(partner.gross_commission)-Number(partner.representative_share))]]}/>
                <MemberRecords members={partner.members}/>
                <h4>Representatives ({partner.representatives.length}/2)</h4>
                {partner.representatives.length?partner.representatives.map(rep=><RepresentativeCard key={rep.id} rep={rep} mode="admin" onRefresh={loadData}/>):<p style={styles.muted}>No representatives assigned yet.</p>}
                <PartnerCommissionHistory commissions={partner.commissions}/><PartnerPayoutHistory payouts={partner.payouts}/>
                <div style={styles.payout}>
                  <h4>Record GCash Payout to Official Partner</h4>

                  <p>
                    Select the period you have already paid. Representatives are paid separately by this partner.
                  </p>

                  <div style={styles.rateRow}>
                    <label>
                      Period Start
                      <input
                        type="date"
                        value={periodStart}
                        onChange={(e) =>
                          setPeriodStart(e.target.value)
                        }
                        style={styles.input}
                      />
                    </label>

                    <label>
                      Period End
                      <input
                        type="date"
                        value={periodEnd}
                        onChange={(e) =>
                          setPeriodEnd(e.target.value)
                        }
                        style={styles.input}
                      />
                    </label>
                  </div>

                  {periodStart&&periodEnd&&periodStart<=periodEnd&&<p><strong>Eligible payout: {peso(partner.commissions.filter(c=>!c.paid&&c.day>=periodStart&&c.day<=periodEnd).reduce((sum,c)=>sum+Number(c.amount),0))}</strong></p>}
                  <label className="referral-field">
                    GCash Reference Number
                    <input
                      type="text"
                      placeholder="Enter GCash reference"
                      value={references[partner.user_id] || ""}
                      onChange={(e) =>
                        setReferences((prev) => ({
                          ...prev,
                          [partner.user_id]: e.target.value,
                        }))
                      }
                      style={styles.input}
                    />
                  </label>

                  <button
                    style={styles.payButton}
                    disabled={busy !== ""}
                    onClick={() => void markPaid(partner)}
                  >
                    {busy === partner.user_id
                      ? "Processing..."
                      : "Mark Selected Period as Paid"}
                  </button>
                </div>
              </article>
            ))
          )}
        </section>

        <style jsx global>{`
.referral-stat-label{margin:0;color:#718096;font-size:12px;line-height:1.45;font-weight:750;letter-spacing:.2px;overflow-wrap:normal;word-break:normal}
.referral-stat-value{margin:9px 0 0;color:#14213a;font-size:clamp(20px,2.2vw,30px);font-weight:850;letter-spacing:-.7px;white-space:nowrap;overflow-wrap:normal;font-variant-numeric:tabular-nums}
.referral-section-title{margin:0;color:#14213a;font-size:19px;font-weight:850;letter-spacing:-.3px}
.referral-partner-heading{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap}
.referral-partner-name{margin:0;color:#172033;font-size:18px;font-weight:850}
.referral-partner-email{margin:4px 0 0;color:#718096;font-size:13px}
.referral-info-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:6px 0}
.referral-info-cell{background:#fff;border:1px solid #e7edf5;border-radius:11px;padding:12px;min-width:0}
.referral-info-cell strong{display:block;color:#718096;font-size:11px;margin-bottom:6px}
.referral-info-cell span{display:block;color:#172033;font-size:14px;font-weight:800;overflow-wrap:anywhere}
.referral-field{display:grid;gap:6px;min-width:190px;flex:1;color:#526176;font-size:12px;font-weight:750}
.referral-field input{width:100%}
@media(max-width:900px){.referral-info-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:680px){
  .referral-stats-grid{grid-template-columns:repeat(2,minmax(0,1fr)) !important;gap:12px !important}
  .referral-stat-card{padding:18px 16px !important;min-width:0}
  .referral-info-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
  .referral-stat-value{font-size:clamp(19px,5vw,24px);letter-spacing:-.5px}
  .referral-stat-label{font-size:11px;line-height:1.4}
  .referral-partner-heading{display:block}
  .referral-field{min-width:100%}
}
@media(max-width:420px){
  .referral-stats-grid{grid-template-columns:repeat(2,minmax(0,1fr)) !important;gap:10px !important}
  .referral-stat-card{padding:16px 14px !important}
  .referral-stat-label{font-size:11px;line-height:1.35;letter-spacing:0;overflow-wrap:normal;word-break:normal}
  .referral-stat-value{font-size:19px}
  .referral-info-grid{gap:8px}
}
`}</style><footer style={styles.footer}>
          SOLE MARKET PH · Referral Administration
        </footer>
      </div>
    </main>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page:{minHeight:"100vh",background:"transparent",padding:0,color:"#172033"},
  container:{width:"100%",maxWidth:1440,margin:"0 auto",display:"grid",gap:22},
  header:{display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:18,background:"#fff",border:"1px solid #e5eaf2",borderRadius:18,padding:"24px 26px",boxShadow:"0 8px 26px rgba(15,35,65,.045)"},
  title:{margin:0,color:"#14213a",fontSize:27,lineHeight:1.2,fontWeight:850,letterSpacing:"-.6px"},
  muted:{color:"#718096",fontSize:13,lineHeight:1.6,margin:"7px 0 0"},
  actions:{display:"flex",alignItems:"center",flexWrap:"wrap",gap:10},
  stats:{display:"grid",gridTemplateColumns:"repeat(4,minmax(0,1fr))",gap:14,minWidth:0},
  stat:{minWidth:0,background:"#fff",padding:"20px 22px",borderRadius:16,border:"1px solid #e5eaf2",boxShadow:"0 6px 20px rgba(15,35,65,.04)"},
  card:{minWidth:0,background:"#fff",padding:24,borderRadius:18,border:"1px solid #e5eaf2",boxShadow:"0 8px 26px rgba(15,35,65,.045)",display:"grid",gap:14},
  partner:{minWidth:0,background:"#fbfcfe",border:"1px solid #e3eaf4",borderRadius:16,padding:22,marginTop:8,display:"grid",gap:10,overflowWrap:"anywhere"},
  invitePanel:{background:"linear-gradient(135deg,#eff6ff 0%,#f8fbff 100%)",border:"1px solid #cfe1ff",borderRadius:15,padding:20,marginTop:4,marginBottom:8,display:"grid",gap:10},
  inviteLinkBox:{display:"flex",alignItems:"end",flexWrap:"wrap",gap:10,marginTop:6},
  rateRow:{display:"flex",alignItems:"end",flexWrap:"wrap",gap:14,marginTop:8},
  input:{display:"block",width:"100%",maxWidth:360,boxSizing:"border-box",padding:"11px 13px",marginTop:7,border:"1px solid #d6dfeb",borderRadius:10,background:"#fff",color:"#172033",fontSize:14,minHeight:44},
  button:{background:"#075ce5",color:"#fff",border:"1px solid #075ce5",borderRadius:10,padding:"12px 17px",minHeight:44,fontWeight:750,cursor:"pointer",boxShadow:"0 5px 12px rgba(7,92,229,.14)"},
  secondaryButton:{background:"#fff",color:"#24517f",border:"1px solid #d5e0ee",borderRadius:10,padding:"11px 15px",minHeight:42,fontWeight:750,cursor:"pointer"},
  payout:{background:"#f5f8fc",border:"1px solid #e1e8f1",padding:20,borderRadius:14,marginTop:10,display:"grid",gap:12},
  payButton:{background:"#087b55",color:"#fff",border:"1px solid #087b55",borderRadius:10,padding:"12px 17px",minHeight:44,fontWeight:750,cursor:"pointer",marginTop:6},
  error:{background:"#fff1f2",color:"#9f1239",border:"1px solid #fecdd3",padding:"13px 16px",borderRadius:12,overflowWrap:"anywhere"},
  success:{background:"#ecfdf5",color:"#166534",border:"1px solid #bbf7d0",padding:"13px 16px",borderRadius:12,overflowWrap:"anywhere"},
  footer:{textAlign:"center",color:"#8793a5",padding:"14px 10px 28px",fontSize:12},
};

