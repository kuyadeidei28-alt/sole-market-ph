"use client";

import {useCallback,useEffect,useState} from "react";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {supabase} from "@/lib/supabase";
import {AccountSearch,LinkCopy,MemberRecords,PartnerPayoutHistory, PartnerCommissionHistory,RepresentativeCard,Stats,peso,type Account,type Partner,type Rep} from "./referral-team";

type Dashboard={role:"member"}|{role:"partner";partner:Partner}|{role:"representative";representative:Rep};
export default function ReferralsPage(){
  const router=useRouter();
  const [dashboard,setDashboard]=useState<Dashboard|null>(null);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [message,setMessage]=useState("");
  const [selected,setSelected]=useState<Account|null>(null);
  const [rate,setRate]=useState("0");
  const [assigning,setAssigning]=useState(false);
  const load=useCallback(async()=>{
    if(!supabase){setError("Supabase connection unavailable.");setLoading(false);return;}
    const {data:auth}=await supabase.auth.getSession();
    if(!auth.session?.user){router.replace("/login");return;}
    const {data,error}=await supabase.rpc("referral_team_my_dashboard");
    if(error){setError(error.message);setLoading(false);return;}
    const result=data as Dashboard;
    setDashboard(result);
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
        <div className="card referral-terms-card"><h2>Referral Program Rules</h2><p>Registration alone does not earn commission. Only confirmed monthly subscription payments and renewals qualify. Self-referrals, fake accounts, spam and misleading promotions are prohibited.</p><p>SOLE MARKET PH pays the official partner their full recorded 10% commission (minimum ₱100). The partner is responsible for paying representatives their assigned share and recording proof. Representatives cannot generate new links.</p><p>Commission changes apply only to future approved payments; existing records remain unchanged.</p></div>
        <PartnerCommissionHistory commissions={partner.commissions}/><PartnerPayoutHistory payouts={partner.payouts}/>
      </>}
    </section></main>
  </>;
}
