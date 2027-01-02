"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";

export type Account = {user_id:string;display_name:string|null;email:string;eligible:boolean;is_partner:boolean};
export type Member = {id:string;display_name:string|null;registered_at:string;paid:boolean;active:boolean};
export type RepPayout = {id:string;amount:number;reference:string;proof_path:string;paid_at:string};
export type Rep = {id:string;slot:number;representative_id:string;display_name:string|null;email:string;partner_id:string;partner_name:string|null;code:string;rate:number;invites:number;paid_subscribers:number;earned:number;awaiting_partner_funding:number;unpaid:number;paid:number;members:Member[];commissions:{id:string;rate:number;amount:number;created_at:string;status:string}[];payouts:RepPayout[]};
export type PartnerPayout = {id:string;period_start:string;period_end:string;gross_commission:number;platform_fee_amount:number;net_amount:number;gcash_reference:string;paid_at:string};
export type PartnerCommission = {id:string;member_name:string|null;amount:number;payment_amount:number;day:string;paid:boolean;representative_share:number};
export type Partner = {user_id:string;display_name:string|null;email:string|null;referral_code:string;commission_rate:number;status:string;direct_referrals:number;total_referrals:number;paid_subscribers:number;approved_commission:number;gross_commission:number;paid_net_commission:number;representative_share:number;commissions:PartnerCommission[];representatives:Rep[];members:Member[];payouts:PartnerPayout[]};
export const peso=(val:number)=>Number(val||0).toLocaleString("en-PH",{style:"currency",currency:"PHP"});
export const date=(v:string)=>new Date(v).toLocaleDateString("en-PH",{timeZone:"Asia/Manila"});
export const inviteLink=(code:string)=>typeof window==="undefined"?"/login?invite="+encodeURIComponent(code):window.location.origin+"/login?invite="+encodeURIComponent(code);
const inputStyle:React.CSSProperties={width:"100%",minWidth:0,boxSizing:"border-box",padding:"10px 12px",border:"1px solid #cbd5e1",borderRadius:10,fontSize:14,background:"#fff",color:"#172033"};
const btn:React.CSSProperties={background:"#075ce5",color:"#fff",border:0,borderRadius:10,padding:"11px 14px",fontWeight:700,cursor:"pointer",minHeight:42};
const sub:React.CSSProperties={border:"1px solid #dce4ef",background:"#fff",padding:14,borderRadius:12,display:"grid",gap:10,minWidth:0,overflowWrap:"anywhere"};
const row:React.CSSProperties={display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"};
const statsStyle:React.CSSProperties={display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(120px,1fr))",gap:8};

export function Stats({values}:{values:[string,React.ReactNode][]}) {
  return <div style={statsStyle}>{values.map(([label,value])=><div key={label} style={{...sub,gap:6,padding:12}}><small style={{color:"#64748b",fontWeight:650}}>{label}</small><strong style={{fontSize:19,color:"#172033"}}>{value}</strong></div>)}</div>;
}
export function LinkCopy({code,label="Invitation link"}:{code:string;label?:string}) {
  const [copied,setCopied]=useState(false);
  return <div style={{display:"grid",gap:6}}><label style={{fontSize:13,fontWeight:700}}>{label}</label>
    <div style={row}><input aria-label={label} readOnly value={inviteLink(code)} onFocus={e=>e.currentTarget.select()} style={{...inputStyle,flex:"1 1 200px"}}/><button type="button" style={btn} onClick={async()=>{try{await navigator.clipboard.writeText(inviteLink(code));setCopied(true);}catch{setCopied(false);}}}>{copied?"Copied!":"Copy link"}</button></div>
  </div>;
}
export function AccountSearch({onSelect,actionLabel,busy=false}:{onSelect:(a:Account)=>void;actionLabel:string;busy?:boolean}){
  const [email,setEmail]=useState("");const [account,setAccount]=useState<Account|null>(null);const [loading,setLoading]=useState(false);const [notice,setNotice]=useState("");
  async function lookup(e:React.FormEvent){e.preventDefault();if(!supabase)return;setLoading(true);setAccount(null);setNotice("");
    try{const {data,error}=await supabase.rpc("referral_team_lookup_email",{p_email:email.trim()});if(error)throw error;if(!data)setNotice("No confirmed account found. Check the registered email.");else setAccount(data as Account);}
    catch(error){setNotice((error as Error).message||"Unable to search account.");}finally{setLoading(false);}
  }
  return <div style={{display:"grid",gap:10}}>
    <form onSubmit={lookup} style={row}><input aria-label="Registered email" type="email" value={email} onChange={e=>{setEmail(e.target.value);setAccount(null);setNotice("");}} placeholder="Search exact registered email" required style={{...inputStyle,flex:"1 1 220px"}}/><button disabled={loading||busy} style={btn} type="submit">{loading?"Searching...":"Search"}</button></form>
    {notice&&<p role="status" style={{margin:0,color:"#64748b"}}>{notice}</p>}
    {account&&<div style={{...sub,background:"#f8fafc"}}><strong>{account.display_name||"Registered member"}</strong><small>{account.email}</small>{account.is_partner?<p style={{margin:0}}>Already an official partner.</p>:!account.eligible?<p style={{margin:0}}>This account is not eligible for this assignment.</p>:<button type="button" disabled={busy} style={btn} onClick={()=>onSelect(account)}>{actionLabel}</button>}</div>}
  </div>;
}
export function MemberRecords({members}:{members:Member[]}){
  return <details style={sub}><summary style={{cursor:"pointer",fontWeight:700}}>Invited members ({members.length})</summary>{members.length?members.map(m=><div key={m.id} style={{borderBottom:"1px solid #e2e8f0",padding:"8px 0",display:"grid",gap:4}}><strong>{m.display_name||"Registered member"}</strong><small>{date(m.registered_at)} · {m.active?"Active subscription":m.paid?"Previously paid":"No approved payment"}</small></div>):<p className="muted">No invited members yet.</p>}</details>;
}
async function viewProof(path:string){if(!supabase)return;const {data,error}=await supabase.storage.from("referral-team-proofs").createSignedUrl(path,120);if(error){window.alert(error.message);return;}if(data?.signedUrl)window.open(data.signedUrl,"_blank","noopener,noreferrer");}
export function PartnerCommissionHistory({commissions}:{commissions:PartnerCommission[]}){
  return <details style={sub}><summary style={{cursor:"pointer",fontWeight:700}}>Commission history ({commissions.length})</summary>{commissions.length?commissions.map(c=><div key={c.id} style={{borderBottom:"1px solid #e2e8f0",padding:"8px 0"}}><strong>{peso(c.amount)}</strong> · {c.member_name||"Member"} · {c.day}<p style={{margin:"4px 0"}}>Subscription: {peso(c.payment_amount)} · Representative share: {peso(c.representative_share)} · {c.paid?"Paid to partner":"Approved unpaid"}</p></div>):<p className="muted">No commissions recorded.</p>}</details>;
}
export function PartnerPayoutHistory({payouts}:{payouts:PartnerPayout[]}){
  return <details style={sub}><summary style={{cursor:"pointer",fontWeight:700}}>Owner payout history ({payouts.length})</summary>{payouts.length?payouts.map(p=><div key={p.id} style={{borderBottom:"1px solid #e2e8f0",padding:"8px 0"}}><strong>{peso(p.net_amount)}</strong> · {p.period_start} – {p.period_end}<p style={{margin:"4px 0"}}>GCash reference: {p.gcash_reference} · {date(p.paid_at)}</p>{Number(p.platform_fee_amount)>0&&<small>Past recorded fee: {peso(p.platform_fee_amount)}</small>}</div>):<p className="muted">No payouts recorded.</p>}</details>;
}
export function RepresentativeCard({rep,mode,onRefresh,active=true}:{rep:Rep;mode:"admin"|"partner"|"representative";onRefresh:()=>Promise<void>;active?:boolean}){
  const [rate,setRate]=useState(String(rep.rate));const [reference,setReference]=useState("");const [file,setFile]=useState<File|null>(null);const [busy,setBusy]=useState(false);const [error,setError]=useState("");const [message,setMessage]=useState("");
  async function saveRate(){if(!supabase)return;const next=Number(rate);if(!rate.trim()||!Number.isFinite(next)||next<0||next>10){setError("Enter a rate from 0 to 10%.");return;}if(!window.confirm("Change commission for future approved payments only? Existing earnings will not change."))return;
    setBusy(true);setError("");setMessage("");try{const {error}=await supabase.rpc("referral_team_set_rep_rate",{p_rep_id:rep.id,p_rate:next});if(error)throw error;setMessage("Commission rate updated.");await onRefresh();}catch(error){setError((error as Error).message);}finally{setBusy(false);}}
  async function recordPaid(e:React.FormEvent){e.preventDefault();if(!supabase||!file)return;if(!["image/jpeg","image/png","image/webp","application/pdf"].includes(file.type)||file.size>5*1024*1024){setError("Upload a JPG, PNG, WebP or PDF receipt (max 5 MB).");return;}
    if(!window.confirm("Confirm that you already paid "+peso(rep.unpaid)+" to this representative. This records payment; it does not transfer funds."))return;
    setBusy(true);setError("");setMessage("");try{const {data:auth,error:authError}=await supabase.auth.getUser();if(authError||!auth.user)throw new Error("Authentication required.");
      const ext=file.type==="application/pdf"?"pdf":file.type==="image/png"?"png":file.type==="image/webp"?"webp":"jpg";
      const path=auth.user.id+"/"+rep.id+"/"+crypto.randomUUID()+"."+ext;
      const {error:uploadError}=await supabase.storage.from("referral-team-proofs").upload(path,file,{contentType:file.type,upsert:false});if(uploadError)throw uploadError;
      const {error:recordError}=await supabase.rpc("referral_team_record_rep_payout",{p_rep_id:rep.id,p_reference:reference.trim(),p_proof_path:path,p_expected_amount:Number(rep.unpaid)});if(recordError)throw recordError;
      setReference("");setFile(null);setMessage("Representative payout recorded.");await onRefresh();
    }catch(error){setError((error as Error).message||"Unable to record payout.");}finally{setBusy(false);}}
  return <article style={{...sub,background:"#f8fafc"}}>
    <div style={row}><strong>{mode==="representative"?"My assigned referral link":"Representative "+rep.slot+" · "+(rep.display_name||"Member")}</strong><span style={{marginLeft:"auto",color:"#075ce5",fontWeight:750}}>{Number(rep.rate)}%</span></div>
    {mode!=="representative"&&<small>{rep.email}</small>}
    {mode==="representative"&&<p style={{margin:0}}>Official partner: <strong>{rep.partner_name||"Referral partner"}</strong>. Your partner pays your commission directly.</p>}
    <LinkCopy code={rep.code} label="Assigned invitation link"/>
    <Stats values={[["Invited members",rep.invites],["Paid subscribers",rep.paid_subscribers],["Total earnings",peso(rep.earned)],["Awaiting owner payout",peso(rep.awaiting_partner_funding)],["Awaiting partner payment",peso(rep.unpaid)],["Partner paid",peso(rep.paid)]]}/>
    {mode==="partner"&&active&&<div style={row}><label style={{fontSize:13}}>Future commission (%)<input aria-label="Representative commission rate" type="number" min="0" max="10" step=".01" value={rate} onChange={e=>setRate(e.target.value)} style={{...inputStyle,maxWidth:140,display:"block"}}/></label><button type="button" disabled={busy} onClick={()=>void saveRate()} style={btn}>Save rate</button></div>}
    {mode==="partner"&&Number(rep.unpaid)>0&&<form onSubmit={recordPaid} style={{...sub,background:"white"}}><strong>Record payment to representative</strong><p style={{margin:0}}>Pay {peso(rep.unpaid)} outside the website first.</p><input style={inputStyle} value={reference} onChange={e=>setReference(e.target.value)} required maxLength={150} placeholder="Payment reference"/><label style={{fontSize:13}}>Upload proof of payment (max 5 MB)<input style={inputStyle} type="file" required accept=".jpg,.jpeg,.png,.webp,.pdf" onChange={e=>setFile(e.target.files?.[0]||null)}/></label><button type="submit" disabled={busy||!file} style={btn}>{busy?"Saving...":"Mark as Paid"}</button></form>}
    {error&&<p role="alert" style={{color:"#b91c1c",margin:0}}>{error}</p>}{message&&<p role="status" style={{color:"#166534",margin:0}}>{message}</p>}
    <MemberRecords members={rep.members}/>
    <details style={sub}><summary style={{cursor:"pointer",fontWeight:700}}>Commission history ({rep.commissions.length})</summary>{rep.commissions.length?rep.commissions.map(c=><div key={c.id} style={{padding:"8px 0",borderBottom:"1px solid #e2e8f0"}}><strong>{peso(c.amount)}</strong> · {Number(c.rate)}% · {date(c.created_at)}<br/><small>{c.status}</small></div>):<p className="muted">No approved commissions yet.</p>}</details>
    <details style={sub}><summary style={{cursor:"pointer",fontWeight:700}}>Representative payout history ({rep.payouts.length})</summary>{rep.payouts.length?rep.payouts.map(p=><div key={p.id} style={{padding:"8px 0",borderBottom:"1px solid #e2e8f0"}}><strong>{peso(p.amount)}</strong> · {date(p.paid_at)}<p>Reference: {p.reference}</p><button style={btn} type="button" onClick={()=>void viewProof(p.proof_path)}>View proof of payment</button></div>):<p className="muted">No representative payouts recorded.</p>}</details>
  </article>;
}
