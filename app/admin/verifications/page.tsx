"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

type EditRequest = { id:string; seller_id:string; verification_id:string; reason:string; status:string; admin_note:string|null; created_at:string };
type RequestRow = { id:string; seller_id:string; seller_type:string; legal_name:string; phone:string; email:string; address:string; facebook_url:string|null; business_name:string|null; registration_type:string|null; id_document_path:string; business_document_path:string|null; status:string; rejection_reason:string|null; created_at:string; automatic_check_status:string; automatic_check_notes:string|null };
export default function AdminVerifications(){
 const [rows,setRows]=useState<RequestRow[]>([]); const [editRequests,setEditRequests]=useState<EditRequest[]>([]); const [links,setLinks]=useState<Record<string,string>>({}); const [message,setMessage]=useState("Loading..."); const [busy,setBusy]=useState("");
 async function load(){ if(!supabase){setMessage("Supabase unavailable.");return;} const {data,error}=await supabase.rpc("admin_list_seller_verifications"); if(error){setMessage(error.message);return;} const list=(data||[]) as RequestRow[]; setRows(list); const {data: edits,error:editError}=await supabase.from("seller_verification_edit_requests").select("id,seller_id,verification_id,reason,status,admin_note,created_at").order("created_at",{ascending:false}); if(editError){setMessage("Could not load edit requests: "+editError.message);} else setEditRequests((edits||[]) as EditRequest[]); const urls:Record<string,string>={}; await Promise.all(list.flatMap(v=>[v.id_document_path,v.business_document_path].filter(Boolean).map(async p=>{const {data}=await supabase!.storage.from("seller-verification-docs").createSignedUrl(p as string,300);if(data?.signedUrl)urls[p as string]=data.signedUrl;})));setLinks(urls);setMessage(""); }
 useEffect(()=>{void load();},[]);
 async function reviewEditRequest(r:EditRequest, approve:boolean){
  if(!supabase)return;
  const note=window.prompt(approve?"Optional admin note (what should be corrected/authorized):":"Reason for rejecting this edit request:");
  if(note===null)return;
  if(!approve&&!note.trim()){setMessage("Please enter a reason for rejection.");return;}
  setBusy(r.id);
  const {error}=await supabase.from("seller_verification_edit_requests").update({
    status:approve?"approved":"rejected",admin_note:note.trim()||null,reviewed_at:new Date().toISOString()
  }).eq("id",r.id);
  setBusy("");
  if(error){setMessage("Unable to update request: "+error.message);return;}
  setMessage(approve?"Edit request approved. Admin must make any changes to the locked verification record.":"Edit request rejected.");
  await load();
 }
 async function review(v:RequestRow,approve:boolean){if(!supabase)return;const reason=approve?null:window.prompt("Reason for rejection:");if(!approve&&(reason===null||!reason.trim()))return;setBusy(v.id);const {error}=await supabase.rpc("admin_review_seller_verification",{p_verification_id:v.id,p_approve:approve,p_reason:reason});setBusy("");if(error){setMessage(error.message);return;}setMessage(approve?"Seller verified.":"Verification rejected.");await load();}
 return <><header className="top"><Link className="brand" href="/admin">SOLE MARKET PH</Link><nav><Link href="/admin">Admin Dashboard</Link></nav></header><main><section className="panel" style={{marginBottom:20}}>
  <h2>Seller Verification Edit Requests</h2>
  <p className="muted">Sellers cannot change submitted records themselves. Review the reason and approve or reject the request. After approval, only an administrator can edit the original verification record.</p>
  {editRequests.filter(r=>r.status==="pending").length===0?<p>No pending edit requests.</p>:editRequests.filter(r=>r.status==="pending").map(r=><article key={r.id} className="card" style={{marginBottom:12}}>
    <p><strong>Seller ID:</strong> {r.seller_id}</p>
    <p><strong>Submitted:</strong> {new Date(r.created_at).toLocaleString()}</p>
    <p><strong>Reason:</strong> {r.reason}</p>
    <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
      <button disabled={busy===r.id} onClick={()=>reviewEditRequest(r,true)}>Approve Edit Request</button>
      <button disabled={busy===r.id} onClick={()=>reviewEditRequest(r,false)}>Reject Request</button>
    </div>
  </article>)}
  {editRequests.filter(r=>r.status!=="pending").map(r=><p key={r.id} className="muted">{r.status.toUpperCase()} · {r.seller_id} · {r.reason}</p>)}
</section><section className="panel"><h1>Seller Verification Requests</h1><p className="muted">Private document links expire after five minutes.</p>{message&&<p className="notice">{message}</p>}{rows.length===0&&!message&&<p>No verification requests yet.</p>}{rows.map(v=><article key={v.id} className="card" style={{marginBottom:16}}><h2>{v.legal_name} · {v.seller_type==="personal"?"Personal Seller":"Business/Page Seller"}</h2><p>Email: {v.email}</p><p>Mobile: {v.phone}</p><p>Address: {v.address}</p><p>Facebook: {v.facebook_url||"—"}</p>{v.seller_type==="business"&&<p>Business: {v.business_name} · {v.registration_type}</p>}<p><a href={links[v.id_document_path]} target="_blank" rel="noreferrer">View Government ID</a></p>{v.business_document_path&&<p><a href={links[v.business_document_path]} target="_blank" rel="noreferrer">View Business Registration</a></p>}<p>Status: <strong>{v.status}</strong></p><p>Automatic checks: <strong>{(v.automatic_check_status||'needs_review').toUpperCase()}</strong></p><p>{v.automatic_check_notes||'No automatic check notes.'}</p>{v.status==="pending"&&<div style={{display:"flex",gap:8}}><button disabled={busy===v.id} onClick={()=>review(v,true)}>Approve</button><button disabled={busy===v.id} onClick={()=>review(v,false)}>Reject</button></div>}</article>)}</section></main></>;
}
