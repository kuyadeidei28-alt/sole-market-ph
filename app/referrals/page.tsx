"use client";

import {useCallback,useEffect,useState} from "react";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {supabase} from "@/lib/supabase";
import {AccountSearch,LinkCopy,MemberRecords,PartnerPayoutHistory, PartnerCommissionHistory,RepresentativeCard,Stats,peso,type Account,type Partner,type Rep} from "./referral-team";

type Dashboard={role:"member"}|{role:"partner";partner:Partner}|{role:"representative";representative:Rep};
type ActivityReport = { id:string; report_type:"daily"|"weekly_video"; report_date:string; activity_summary:string; proof_url:string|null; status:string; submitted_at:string; };
type PartnerProfile = { display_name:string|null; referral_partner_status:string|null; referral_partner_status_note:string|null; referral_partner_grace_until:string|null; };

export default function ReferralsPage(){
  const router=useRouter();
  const [dashboard,setDashboard]=useState<Dashboard|null>(null);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [message,setMessage]=useState("");
  const [selected,setSelected]=useState<Account|null>(null);
  const [rate,setRate]=useState("0");
  const [assigning,setAssigning]=useState(false);
  const [partnerProfile,setPartnerProfile]=useState<PartnerProfile|null>(null);
  const [reports,setReports]=useState<ActivityReport[]>([]);
  const [reportType,setReportType]=useState<"daily"|"weekly_video">("daily");
  const [reportDate,setReportDate]=useState(new Date().toLocaleDateString("en-CA",{timeZone:"Asia/Manila"}));
  const [activitySummary,setActivitySummary]=useState("");
  const [proofUrl,setProofUrl]=useState("");
  const [submittingReport,setSubmittingReport]=useState(false);

  const load=useCallback(async()=>{
    if(!supabase){setError("Supabase connection unavailable.");setLoading(false);return;}
    const {data:auth}=await supabase.auth.getSession();
    if(!auth.session?.user){router.replace("/login");return;}
    const {data,error}=await supabase.rpc("referral_team_my_dashboard");
    if(error){setError(error.message);setLoading(false);return;}
    const result=data as Dashboard;
    setDashboard(result);
    if(result.role==="partner"){
      const [{data:profile},{data:rows}]=await Promise.all([supabase.from("profiles").select("display_name,referral_partner_status,referral_partner_status_note,referral_partner_grace_until").eq("id",auth.session.user.id).maybeSingle(),supabase.from("referral_partner_activity_reports").select("id,report_type,report_date,activity_summary,proof_url,status,submitted_at").eq("partner_id",auth.session.user.id).order("submitted_at",{ascending:false}).limit(30)]);
      if(profile)setPartnerProfile(profile as PartnerProfile);
      setReports((rows||[]) as ActivityReport[]);
    }
    setLoading(false);
  },[router]);
  useEffect(()=>{void load();},[load]);

  async function assign(e:React.FormEvent){
    e.preventDefault();if(!supabase||!selected)return;
    const next=Number(rate);if(!rate.trim()||!Number.isFinite(next)||next<0||next>10){setError("Enter a rate from 0 to 10%.");return;}
    if(!window.confirm("Assign "+selected.email+" permanently to one of your two representative slots? The representative will receive "+next+"% from your 10% on their own referrals. You are responsible for paying them."))return;
    setAssigning(true);setError("");setMessage("");
    try{const {error}=await supabase.rpc("referral_team_assign",{p_representative_id:selected.user_id,p_rate:next});if(error)throw error;setSelected(null);setRate("0");setMessage("Representative assigned successfully.");await load();}
    catch(error){setError((error as Error).message||"Unable to assign representative.");}finally{setAssigning(false);}
  }

  async function submitActivityReport(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(!supabase) return;
    setSubmittingReport(true); setError(""); setMessage("");
    const {error:reportError}=await supabase.rpc("submit_referral_activity_report",{p_report_type:reportType,p_report_date:reportDate,p_activity_summary:activitySummary.trim(),p_proof_url:reportType==="weekly_video"?proofUrl.trim():null});
    if(reportError) setError(reportError.message);
    else { setMessage("Activity report submitted successfully."); setActivitySummary(""); setProofUrl(""); await load(); }
    setSubmittingReport(false);
  }

  if(loading)return <main className="panel referral-dashboard-panel">Loading your referral dashboard…</main>;
  const partner=dashboard?.role==="partner"?dashboard.partner:null;
  const representative=dashboard?.role==="representative"?dashboard.representative:null;
  return <>
    <header className="top"><Link className="brand" href="/">SOLE MARKET PH</Link><nav><Link className="dashboard-back-link" href="/">← Back to Marketplace</Link></nav></header>
    <main className="referral-dashboard-page"><section className="panel referral-dashboard-panel">
      <h1>Referral Dashboard</h1>
      {error&&<p className="notice" role="alert">{error}</p>}
      {message&&<p className="notice" role="status">{message}</p>}
      {dashboard?.role==="member"&&<div className="card referral-terms-card"><h2>Referral access not assigned</h2><p>Official partners are selected by SOLE MARKET PH using their registered email. Representatives are assigned by an official partner. Registering via an invitation link does not automatically grant referral privileges.</p></div>}
      {representative&&<><p className="muted">Referral Representative · You can share the assigned invitation link but cannot generate additional links.</p><RepresentativeCard rep={representative} mode="representative" onRefresh={load}/></>}
      {partner&&<>
        <div className="card referral-invite-card">
          <h2>Official Referral Partner</h2>
          <p className="muted">Fixed 10% recurring commission on verified monthly subscription payments and renewals while your partner account is active.</p>
          <LinkCopy code={partner.referral_code} label="My official invitation link"/>
          <Stats values={[["Direct referrals",partner.direct_referrals],["All team referrals",partner.total_referrals],["Paid subscribers",partner.paid_subscribers],["Gross earnings",peso(partner.gross_commission)],["Approved unpaid",peso(partner.approved_commission)],["Paid by owner",peso(partner.paid_net_commission)],["Representative share",peso(partner.representative_share)],["My retained earnings",peso(Number(partner.gross_commission)-Number(partner.representative_share))]]}/>
          <MemberRecords members={partner.members}/>
        </div>
        <div className="card referral-invite-card">
          <h2>My Representatives ({partner.representatives.length}/2)</h2>
          <p className="muted">Create up to two permanent assignments using existing registered accounts. Their optional 0–10% commission is deducted from your 10% on subscribers invited through their assigned links. You pay them directly.</p>
          {partner.representatives.map(rep=><RepresentativeCard key={rep.id} rep={rep} mode="partner" active={partner.status!=="suspended"} onRefresh={load}/>)}
          {partner.representatives.length<2&&partner.status!=="suspended"&&<div className="card" style={{display:"grid",gap:12}}>
            <h3>Assign representative</h3><AccountSearch onSelect={setSelected} actionLabel="Select this account" busy={assigning}/>
            {selected&&<form onSubmit={assign} style={{display:"grid",gap:10}}><strong>Selected: {selected.display_name||selected.email} · {selected.email}</strong><label className="referral-field">Optional commission (%)<input type="number" min="0" max="10" step=".01" required value={rate} onChange={e=>setRate(e.target.value)}/></label><p className="muted">This uses one permanent slot. Future changes only affect subsequent approved payments.</p><button type="submit" disabled={assigning}>{assigning?"Assigning…":"Assign and generate link"}</button></form>}
          </div>}
          {partner.status==="suspended"&&<p className="notice">Referral access is suspended. Previously earned commissions remain available.</p>}
        </div>
        <div className="card referral-terms-card"><h2>Referral Program Rules</h2><p>Registration alone does not earn commission. Only confirmed monthly subscription payments and renewals qualify. Self-referrals, fake accounts, spam and misleading promotions are prohibited.</p><p>SOLE MARKET PH pays the official partner their full recorded 10% commission (minimum ₱100). The partner is responsible for paying representatives their assigned share and recording proof. Representatives cannot generate new links.</p><p>Commission changes apply only to future approved payments; existing records remain unchanged. Daily activity reports and one weekly promotional video are still required.</p></div>
        <PartnerCommissionHistory commissions={partner.commissions}/><PartnerPayoutHistory payouts={partner.payouts}/>
          <div className="card referral-terms-card">
            <h2>Partner Activity & Reports</h2>
            <p className="muted">Submit a short daily activity update and at least one promotional video link each week. Missed submissions receive reminders and a grace period; partner status is not automatically removed for one missed report.</p>
            <p><strong>Partner status:</strong> {partnerProfile?.referral_partner_status==="suspended"?"Temporarily suspended":partnerProfile?.referral_partner_status==="warning"?"Needs attention":"Active"}</p>
            {partnerProfile?.referral_partner_status_note && <p className="notice">{partnerProfile.referral_partner_status_note}{partnerProfile.referral_partner_grace_until ? " Grace period until "+new Date(partnerProfile.referral_partner_grace_until).toLocaleString("en-PH")+"." : ""}</p>}
            <form className="referral-activity-form" onSubmit={submitActivityReport}>
              <label className="referral-field">Report type
                <select value={reportType} onChange={e=>setReportType(e.target.value as "daily"|"weekly_video")}><option value="daily">Daily activity report</option><option value="weekly_video">Weekly promotional video</option></select>
              </label>
              <label className="referral-field">Activity date<input type="date" value={reportDate} max={new Date().toLocaleDateString("en-CA",{timeZone:"Asia/Manila"})} onChange={e=>setReportDate(e.target.value)} required/></label>
              <label className="referral-field">What did you do to promote SOLE MARKET PH?<textarea rows={3} minLength={3} maxLength={2000} required value={activitySummary} onChange={e=>setActivitySummary(e.target.value)} placeholder="Posts shared, people contacted, seller inquiries, or other promotional work."/></label>
              {reportType==="weekly_video" && <label className="referral-field">Published video link<input type="url" required value={proofUrl} onChange={e=>setProofUrl(e.target.value)} placeholder="Paste your published social media video link"/></label>}
              <button type="submit" disabled={submittingReport}>{submittingReport?"Submitting…":"Submit Activity Report"}</button>
            </form>
            <h3>Recent submissions</h3>
            {reports.length?reports.map(report=><div className="item" key={report.id}><strong>{report.report_type==="daily"?"Daily Report":"Weekly Promotional Video"} · {report.report_date}</strong><p>{report.activity_summary}</p>{report.proof_url&&<p><a href={report.proof_url} target="_blank" rel="noreferrer">View promotional video</a></p>}<small className="muted">Status: {report.status}</small></div>):<p className="muted">No activity reports submitted yet.</p>}
          </div>
      </>}
    </section></main>
  </>;
}
