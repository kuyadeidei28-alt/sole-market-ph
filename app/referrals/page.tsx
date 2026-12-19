"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Payout = {
  period_start: string;
  period_end: string;
  gross_commission: number;
  platform_fee_amount: number;
  net_amount: number;
  paid_at: string;
  gcash_reference: string;
};
type Summary = {
  referral_code: string;
  commission_rate: number;
  direct_referrals: number;
  approved_commission: number;
  paid_net_commission: number;
  payouts: Payout[];
};
type Application = {
  id: string;
  status: "pending" | "approved" | "rejected";
  full_name: string;
  social_url: string;
  promotion_plan: string;
  gcash_number: string;
  submitted_at: string;
};
const peso = (n: number) => `₱${Number(n || 0).toLocaleString("en-PH",{minimumFractionDigits:2,maximumFractionDigits:2})}`;

export default function ReferralsPage() {
  const router = useRouter();
  const [summary,setSummary] = useState<Summary|null>(null);
  const [application,setApplication] = useState<Application|null>(null);
  const [loading,setLoading] = useState(true);
  const [submitting,setSubmitting] = useState(false);
  const [error,setError] = useState("");
  const [message,setMessage] = useState("");
  const [copied,setCopied] = useState(false);
  const [platformFeeRate,setPlatformFeeRate] = useState<number|null>(null);
  const [fullName,setFullName] = useState("");
  const [socialUrl,setSocialUrl] = useState("");
  const [promotionPlan,setPromotionPlan] = useState("");
  const [gcashNumber,setGcashNumber] = useState("");

  const load = useCallback(async () => {
    if (!supabase) { setError("Supabase connection unavailable."); setLoading(false); return; }
    const {data:auth,error:authError}=await supabase.auth.getSession();
    if(authError||!auth.session?.user){router.replace("/login");return;}
    const [{data:summaryData,error:summaryError},{data:settings},{data:profile}] = await Promise.all([
      supabase.rpc("get_my_referral_summary"),
      supabase.from("subscription_settings").select("platform_fee_rate").eq("id",1).maybeSingle(),
      supabase.from("profiles").select("display_name").eq("id",auth.session.user.id).maybeSingle()
    ]);
    if(settings?.platform_fee_rate!=null) setPlatformFeeRate(Number(settings.platform_fee_rate));
    if(profile?.display_name) setFullName(profile.display_name);
    if(!summaryError && summaryData) {
      setSummary(summaryData as Summary);
      setApplication(null);
      setError("");
    } else if(summaryError?.message?.includes("Referral partner account not enabled")) {
      const {data:app,error:appError}=await supabase.from("referral_partner_applications").select("*").eq("user_id",auth.session.user.id).maybeSingle();
      if(appError) setError(appError.message);
      else setApplication(app as Application|null);
    } else {
      setError(summaryError?.message || "Unable to load referral dashboard.");
    }
    setLoading(false);
  },[router]);

  useEffect(()=>{void load();},[load]);

  async function submitApplication(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(!supabase) return;
    setSubmitting(true); setError(""); setMessage("");
    const {data,error:rpcError}=await supabase.rpc("submit_referral_partner_application",{
      p_full_name:fullName.trim(),p_social_url:socialUrl.trim(),p_promotion_plan:promotionPlan.trim(),p_gcash_number:gcashNumber.trim()
    });
    if(rpcError) setError(rpcError.message);
    else if(data==="submitted") { setMessage("Application submitted! Our admin team will review it."); await load(); }
    else if(data==="already_partner") { setMessage("Your referral partner account is already active."); await load(); }
    setSubmitting(false);
  }

  async function copyLink() {
    if(!summary?.referral_code) return;
    const link=`${window.location.origin}/login?invite=${encodeURIComponent(summary.referral_code)}`;
    try { await navigator.clipboard.writeText(link); setCopied(true); setError(""); }
    catch { setError("Unable to copy automatically. Copy this link: "+link); }
  }

  if(loading) return <main className="panel referral-dashboard-panel">Loading your referral dashboard…</main>;

  return <>
    <header className="top"><Link className="brand" href="/">SOLE MARKET PH</Link><nav><Link className="dashboard-back-link" href="/">← Back to Marketplace</Link></nav></header>
    <main className="referral-dashboard-page">
      <section className="panel referral-dashboard-panel">
        <h1>Referral Partner Program</h1>
        <p className="muted">Promote SOLE MARKET PH, invite new sellers, and earn a commission when they make their first verified subscription payment.</p>
        {error && <p className="notice" role="alert">{error}</p>}
        {message && <p className="notice" role="status">{message}</p>}

        {!summary && application?.status==="pending" && <div className="card referral-terms-card"><h2>Application Under Review</h2><p>Thank you, {application.full_name}. Your application was submitted on {new Date(application.submitted_at).toLocaleDateString("en-PH")}. Our admin team will review your details and activate your referral link after approval.</p><strong>Status: Pending</strong></div>}

        {!summary && application?.status==="rejected" && <div className="card referral-terms-card"><h2>Application Not Approved</h2><p>You may review your details and submit a new application.</p></div>}

        {!summary && application?.status!=="pending" && <form className="card referral-invite-card" onSubmit={submitApplication}>
          <h2>Apply as a Referral Partner</h2>
          <p className="muted">Open to SOLE MARKET PH sellers who want to promote the marketplace. Admin approval is required before your referral link is activated.</p>
          <label className="referral-field">Full Name<input required minLength={2} maxLength={120} value={fullName} onChange={e=>setFullName(e.target.value)} placeholder="Your full name"/></label>
          <label className="referral-field">Facebook / TikTok / Social Media Link<input required type="url" minLength={8} maxLength={500} value={socialUrl} onChange={e=>setSocialUrl(e.target.value)} placeholder="https://facebook.com/yourprofile"/></label>
          <label className="referral-field">How will you promote SOLE MARKET PH?<textarea required minLength={10} maxLength={2000} rows={4} value={promotionPlan} onChange={e=>setPromotionPlan(e.target.value)} placeholder="Tell us how you plan to invite sellers and promote the marketplace."/></label>
          <label className="referral-field">GCash Number for Payouts<input required minLength={8} maxLength={32} value={gcashNumber} onChange={e=>setGcashNumber(e.target.value)} placeholder="09XXXXXXXXX"/></label>
          <div className="referral-terms-card"><strong>Commission: 5%</strong><p className="muted">Earn 5% of the first verified subscription payment made by each seller who registers through your referral link. Renewals and repeat payments do not earn additional commission.</p></div>
          <button type="submit" disabled={submitting}>{submitting?"Submitting…":"Submit Partner Application"}</button>
        </form>}

        {summary && <>
          <div className="card referral-invite-card">
            <p className="muted">Your Referral Code</p><h2>{summary.referral_code}</h2>
            <button type="button" onClick={copyLink}>{copied?"Link copied!":"Copy Referral Link"}</button>
            <p className="muted">Commission Rate: <strong>{Number(summary.commission_rate).toFixed(2)}%</strong> on the first verified subscription payment of each directly referred seller.</p>
          </div>
          <div className="grid">
            <div className="card"><h3>Total Direct Referrals</h3><h2>{summary.direct_referrals}</h2></div>
            <div className="card"><h3>Approved Commissions</h3><h2>{peso(summary.approved_commission)}</h2></div>
            <div className="card"><h3>Total Net Payouts</h3><h2>{peso(summary.paid_net_commission)}</h2></div>
          </div>
          <div className="card referral-terms-card"><h2>Referral Program Terms</h2>
            <p>Earn <strong>5% commission</strong> from the first verified subscription payment made by each directly referred seller. Renewals and subsequent payments do not generate additional commission.</p>
            <p>Registration alone does not earn commission. There are no second-level or override commissions. Self-referrals, fake accounts, spam, and misleading promotions are prohibited.</p>
            <p>A platform service fee of <strong>{platformFeeRate==null?"loading…":`${platformFeeRate.toFixed(2)}%`}</strong> is deducted from accumulated referral commissions when a payout is recorded. Previously recorded payouts remain unchanged.</p>
            <p>There is no referral quota. Payout requests are processed by admin through GCash after commission verification.</p>
          </div>
          <div className="card referral-payout-card"><h2>Payout History</h2>
            {summary.payouts?.length ? summary.payouts.map((p,i)=><div key={`${p.period_start}-${i}`} className="item">
              <strong>{p.period_start} to {p.period_end}</strong><p>Gross commission: {peso(p.gross_commission)}</p><p>Platform service fee: −{peso(p.platform_fee_amount)}</p><p>Net paid: <strong>{peso(p.net_amount)}</strong></p><p>GCash reference: {p.gcash_reference}</p><small className="muted">Paid: {new Date(p.paid_at).toLocaleString("en-PH")}</small>
            </div>):<p className="muted">No payouts recorded yet.</p>}
          </div>
        </>}
      </section>
    </main>
  </>;
}
