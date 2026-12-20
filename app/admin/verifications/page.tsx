"use client";

import { useEffect, useMemo, useState, type CSSProperties, type FormEvent } from "react";
import { supabase } from "@/lib/supabase";

type EditRequest = { id:string; seller_id:string; verification_id:string; reason:string; status:string; admin_note:string|null; created_at:string };
type RequestRow = {
  id:string; seller_id:string; seller_type:string; legal_name:string; phone:string; email:string; address:string;
  facebook_url:string|null; business_name:string|null; registration_type:string|null; id_document_path:string;
  business_document_path:string|null; status:string; rejection_reason:string|null; created_at:string;
  automatic_check_status:string; automatic_check_notes:string|null; reviewed_by:string|null; reviewed_at:string|null;
  claimed_by:string|null; claim_expires_at:string|null; assigned_to:string|null;
};
type HistoryRow = { id:number; application_version:number; action:string; previous_status:string|null; new_status:string|null; reason:string|null; admin_note:string|null; actor_id:string|null; actor_name:string|null; created_at:string; assigned_to:string|null };
type TeamMember = { user_id:string; display_name:string|null; email:string; status:string };
type EditDraft = { legal_name:string; phone:string; email:string; address:string; facebook_url:string; business_name:string; registration_type:string };

const inputStyle:CSSProperties={width:"100%",boxSizing:"border-box",border:"1px solid #d9dce8",borderRadius:10,padding:"11px 12px",background:"#fff",color:"#172033",font:"inherit"};
const dateTime=(value:string)=>new Date(value).toLocaleString("en-PH",{dateStyle:"medium",timeStyle:"short"});
const initials=(value:string)=>value.split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0]).join("").toUpperCase();

async function sha256(file:File):Promise<string>{
  const digest=await crypto.subtle.digest("SHA-256",await file.arrayBuffer());
  return Array.from(new Uint8Array(digest)).map(v=>v.toString(16).padStart(2,"0")).join("");
}

export default function AdminVerifications(){
  const [rows,setRows]=useState<RequestRow[]>([]);
  const [editRequests,setEditRequests]=useState<EditRequest[]>([]);
  const [team,setTeam]=useState<TeamMember[]>([]);
  const [currentUserId,setCurrentUserId]=useState("");
  const [currentRole,setCurrentRole]=useState("verification");
  const [reapplicationsCount,setReapplicationsCount]=useState(0);
  const [links,setLinks]=useState<Record<string,string>>({});
  const [history,setHistory]=useState<HistoryRow[]>([]);
  const [selectedId,setSelectedId]=useState("");
  const [detailsOpen,setDetailsOpen]=useState(false);
  const [search,setSearch]=useState("");
  const [filter,setFilter]=useState("all");
  const [sortOrder,setSortOrder]=useState("newest");
  const [message,setMessage]=useState("Loading seller verification queue...");
  const [busy,setBusy]=useState("");
  const [editing,setEditing]=useState<RequestRow|null>(null);
  const [draft,setDraft]=useState<EditDraft|null>(null);
  const [idReplacement,setIdReplacement]=useState<File|null>(null);
  const [businessReplacement,setBusinessReplacement]=useState<File|null>(null);

  const assignedRows=useMemo(()=>currentRole==="owner"?rows:rows.filter(r=>r.assigned_to===currentUserId),[rows,currentRole,currentUserId]);
  const selected=assignedRows.find(r=>r.id===selectedId)||assignedRows[0]||null;
  const visibleRows=useMemo(()=>assignedRows.filter(r=>{
    const matchesStatus=filter==="all"||r.status===filter;
    const q=search.trim().toLowerCase();
    const matchesSearch=!q||[r.legal_name,r.email,r.phone,r.id,r.seller_id].some(v=>(v||"").toLowerCase().includes(q));
    return matchesStatus&&matchesSearch;
  }).sort((a,b)=>sortOrder==="newest"?new Date(b.created_at).getTime()-new Date(a.created_at).getTime():new Date(a.created_at).getTime()-new Date(b.created_at).getTime()),[assignedRows,filter,search,sortOrder]);

  async function load(){
    if(!supabase){setMessage("Supabase unavailable.");return;}
    const [{data,error},{data:userResult},{data:roleResult}]=await Promise.all([
      supabase.rpc("admin_list_seller_verifications"),supabase.auth.getUser(),supabase.rpc("admin_get_current_role")
    ]);
    if(error){setMessage("Unable to load seller verifications: "+error.message);return;}
    setCurrentUserId(userResult.user?.id||"");
    setCurrentRole(typeof roleResult==="string"?roleResult:"verification");
    const list=(data||[]) as RequestRow[];
    setRows(list);
    const userId=userResult.user?.id||"";
    const role=typeof roleResult==="string"?roleResult:"verification";
    const visibleForUser=role==="owner"?list:list.filter(r=>r.assigned_to===userId);
    setSelectedId(current=>current&&visibleForUser.some(r=>r.id===current)?current:(visibleForUser.find(r=>r.status==="pending")?.id||visibleForUser[0]?.id||""));

    const [edits,admins,reapplications]=await Promise.all([
      supabase.from("seller_verification_edit_requests").select("id,seller_id,verification_id,reason,status,admin_note,created_at").order("created_at",{ascending:false}),
      supabase.rpc("admin_list_verification_team"),
      supabase.rpc("admin_count_seller_verification_reapplications")
    ]);
    if(!edits.error)setEditRequests((edits.data||[]) as EditRequest[]);
    if(!admins.error)setTeam((admins.data||[]) as TeamMember[]);
    if(!reapplications.error)setReapplicationsCount(Number(reapplications.data||0));

    const urls:Record<string,string>={};
    await Promise.all(list.flatMap(v=>[v.id_document_path,v.business_document_path].filter(Boolean).map(async path=>{
      const {data:signed}=await supabase!.storage.from("seller-verification-docs").createSignedUrl(path as string,300);
      if(signed?.signedUrl)urls[path as string]=signed.signedUrl;
    })));
    setLinks(urls);
    setMessage(edits.error?"Seller queue loaded. Edit-request list could not be loaded.":"");
  }

  async function loadHistory(id:string){
    if(!supabase||!id){setHistory([]);return;}
    const {data,error}=await supabase.rpc("admin_list_seller_verification_history",{p_verification_id:id});
    if(error){setHistory([]);return;}
    setHistory((data||[]) as HistoryRow[]);
  }

  useEffect(()=>{void load();},[]);
  useEffect(()=>{if(selectedId)void loadHistory(selectedId);else setHistory([]);},[selectedId]);

  async function review(v:RequestRow,approve:boolean){
    if(!supabase)return;
    const reason=approve?null:window.prompt("Enter the reason for rejecting this seller application. The seller will see this and can correct the issue and reapply:");
    if(!approve&&(reason===null||!reason.trim()))return;
    setBusy("review:"+v.id);
    const {error}=await supabase.rpc("admin_review_seller_verification",{p_verification_id:v.id,p_approve:approve,p_reason:reason});
    setBusy("");
    if(error){setMessage(error.message);return;}
    setMessage(approve?"Seller approved and verified. The admin and timestamp are saved in permanent history.":"Seller rejected. The reason was saved; the seller can correct the issue and reapply.");
    await load(); await loadHistory(v.id);
  }

  function beginEdit(v:RequestRow){
    setEditing(v);
    setDraft({legal_name:v.legal_name||"",phone:v.phone||"",email:v.email||"",address:v.address||"",facebook_url:v.facebook_url||"",business_name:v.business_name||"",registration_type:v.registration_type||"DTI"});
    setIdReplacement(null);setBusinessReplacement(null);
  }

  async function reviewEditRequest(r:EditRequest,approve:boolean){
    if(!supabase)return;
    const note=window.prompt(approve?"Optional admin note before applying the requested correction:":"Reason for rejecting this edit request:");
    if(note===null)return;
    if(!approve&&!note.trim()){setMessage("Please enter a rejection reason.");return;}
    setBusy("edit-request:"+r.id);
    const {error}=await supabase.from("seller_verification_edit_requests").update({status:approve?"approved":"rejected",admin_note:note.trim()||null,reviewed_at:new Date().toISOString()}).eq("id",r.id);
    setBusy("");
    if(error){setMessage("Unable to update edit request: "+error.message);return;}
    await load();
    setMessage(approve?"Correction request approved. Open the seller record and use Edit Record to apply it.":"Correction request rejected.");
  }

  async function saveEdit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(!supabase||!editing||!draft)return;
    const current=editing;const d=draft;
    if(d.legal_name.trim().length<5||d.phone.trim().length<7||d.address.trim().length<8){setMessage("Enter a complete legal name, phone number, and address.");return;}
    if(d.facebook_url.trim()&&!/^https?:\/\//i.test(d.facebook_url.trim())){setMessage("Facebook or Messenger link must begin with https://");return;}
    if(current.seller_type==="business"&&(!d.business_name.trim()||!d.registration_type)){setMessage("Business name and registration type are required.");return;}
    const allowed=["image/jpeg","image/png","image/webp","application/pdf"];
    for(const file of [idReplacement,businessReplacement].filter(Boolean) as File[])if(!allowed.includes(file.type)||!file.size||file.size>5*1024*1024){setMessage("Replacement documents must be JPG, PNG, WEBP, or PDF and no larger than 5 MB.");return;}
    setBusy("save-edit");setMessage("");
    const uploaded:string[]=[];
    try{
      let idPath=current.id_document_path;let businessPath=current.business_document_path;let idHash:string|undefined;let businessHash:string|undefined;
      const upload=async(file:File,label:string)=>{const ext=file.name.split(".").pop()?.toLowerCase()||"file";const path=current.seller_id+"/"+crypto.randomUUID()+"-admin-"+label+"."+ext;const {error}=await supabase!.storage.from("seller-verification-docs").upload(path,file,{upsert:false,contentType:file.type});if(error)throw error;uploaded.push(path);return path;};
      if(idReplacement){idPath=await upload(idReplacement,"id");idHash=await sha256(idReplacement);}
      if(businessReplacement){businessPath=await upload(businessReplacement,"business");businessHash=await sha256(businessReplacement);}
      const update:Record<string,unknown>={legal_name:d.legal_name.trim(),phone:d.phone.trim(),address:d.address.trim(),facebook_url:d.facebook_url.trim()||null,business_name:current.seller_type==="business"?d.business_name.trim():null,registration_type:current.seller_type==="business"?d.registration_type:null,id_document_path:idPath,business_document_path:businessPath,status:"pending",rejection_reason:null,automatic_check_status:"needs_review",automatic_check_notes:"An administrator updated this verification record. A new manual review is required.",reviewed_at:null,reviewed_by:null,updated_at:new Date().toISOString()};
      if(idHash)update.id_document_hash=idHash;if(businessHash!==undefined)update.business_document_hash=businessHash;
      const {error}=await supabase.from("seller_verifications").update(update).eq("id",current.id);
      if(error)throw error;
      await supabase.from("seller_verification_edit_requests").update({status:"completed",admin_note:"Administrator applied the requested correction.",reviewed_at:new Date().toISOString()}).eq("verification_id",current.id).eq("status","approved");
      // Keep replaced private documents in storage for audit/record-file retention.
      setEditing(null);setDraft(null);setIdReplacement(null);setBusinessReplacement(null);
      await load();await loadHistory(current.id);
      setMessage("Record updated and returned to Pending for a fresh review. The previous decision remains in history.");
    }catch(error){
      if(uploaded.length)await supabase.storage.from("seller-verification-docs").remove(uploaded);
      setMessage(error instanceof Error?error.message:"Unable to save verification changes.");
    }finally{setBusy("");}
  }

  const pending=assignedRows.filter(r=>r.status==="pending").length;
  const approved=assignedRows.filter(r=>r.status==="verified").length;
  const rejected=assignedRows.filter(r=>r.status==="rejected").length;
  const reapplications=reapplicationsCount;

  return <main className="sv-page">
    <header className="sv-heading">
      <div><div className="sv-breadcrumb">SOLE MARKET PH Admin <span>›</span> Seller Verification</div><h1>Seller Verification</h1><p>Review, approve, or reject seller applications. Every action is recorded with admin details and history.</p></div>
      <div className="sv-team-pill"><span>♟</span> Verification Team <b>{team.filter(a=>a.status==="active").length} Active</b></div>
    </header>

    <section className="sv-stats">
      <article><span className="sv-stat-icon purple">▤</span><div><small>Pending Review</small><strong>{pending.toLocaleString()}</strong></div></article>
      <article><span className="sv-stat-icon green">✓</span><div><small>Approved</small><strong>{approved.toLocaleString()}</strong></div></article>
      <article><span className="sv-stat-icon red">×</span><div><small>Rejected</small><strong>{rejected.toLocaleString()}</strong></div></article>
      <article><span className="sv-stat-icon violet">↻</span><div><small>Reapplications</small><strong>{reapplications.toLocaleString()}</strong></div></article>
      <article><span className="sv-stat-icon blue">♟</span><div><small>Verification Admins</small><strong>{team.filter(a=>a.status==="active").length} Active</strong></div></article>
    </section>

    {message&&<div className="sv-message" role="status">{message}</div>}

    <div className="sv-workspace">
      <section className="sv-queue">
        <div className="sv-section-title"><h2>Seller Verification Requests</h2><span>{visibleRows.length} shown</span></div>
        <div className="sv-status-tabs" role="tablist" aria-label="Application status"><button type="button" role="tab" aria-selected={filter==="pending"} className={filter==="pending"?"active":""} onClick={()=>setFilter("pending")}>Pending ({pending})</button><button type="button" role="tab" aria-selected={filter==="verified"} className={filter==="verified"?"active":""} onClick={()=>setFilter("verified")}>Approved ({approved})</button><button type="button" role="tab" aria-selected={filter==="rejected"} className={filter==="rejected"?"active":""} onClick={()=>setFilter("rejected")}>Rejected ({rejected})</button><button type="button" role="tab" aria-selected={filter==="all"} className={filter==="all"?"active":""} onClick={()=>setFilter("all")}>All</button></div><div className="sv-filters"><input aria-label="Search seller applications" placeholder="⌕  Search by name or email..." value={search} onChange={e=>setSearch(e.target.value)}/><select aria-label="Sort applications" value={sortOrder} onChange={e=>setSortOrder(e.target.value)}><option value="newest">Newest First</option><option value="oldest">Oldest First</option></select></div>
        <div className="sv-list">
          <div className="sv-table-head"><span>REF. NO.</span><span>APPLICANT (SELLER)</span><span>SUBMITTED</span><span>STATUS</span><span>ASSIGNED TO</span></div>
          {visibleRows.map(v=><button type="button" key={v.id} className={"sv-row "+(selectedId===v.id?"selected":"")} onClick={()=>{setSelectedId(v.id);setDetailsOpen(true);}}>
            <span className="sv-ref">{v.id.slice(0,8).toUpperCase()}</span>
            <span className="sv-applicant"><span className="sv-avatar">{initials(v.legal_name||"Seller")}</span><span className="sv-seller"><b>{v.legal_name}</b><small>{v.email}</small></span></span>
            <span className="sv-submitted">{dateTime(v.created_at)}</span>
            <span className={"sv-status "+(v.status==="verified"?"approved":v.status)}>{v.status==="verified"?"Approved":v.status==="pending"?"Pending":v.status==="rejected"?"Rejected":v.status}</span>
            <span className="sv-assignee">{v.assigned_to?(team.find(a=>a.user_id===v.assigned_to)?.display_name||team.find(a=>a.user_id===v.assigned_to)?.email||"Assigned"):"Awaiting team"}</span><span className="sv-chevron">›</span>
          </button>)}
          {visibleRows.length===0&&<div className="sv-empty">No applications match this filter.</div>}
        </div>
        <div className="sv-queue-foot">Showing {visibleRows.length} of {assignedRows.length} assigned applications</div>
        <div className="sv-team-list"><b>Verification Team</b>{team.length?team.map(a=><span key={a.user_id}><i>{initials(a.display_name||a.email)}</i>{a.display_name||a.email}<small>{a.status}</small></span>):<small>No verification admins have been assigned yet.</small>}</div>
      </section>

      <section className={"sv-details "+(!detailsOpen?"sv-details-collapsed":"")}>
        {!detailsOpen?<div className="sv-detail-placeholder"><span>▤</span><b>Application details are hidden</b><p>Select an applicant above to view their contact information, submitted documents, history, and review actions.</p></div>:!selected?<div className="sv-empty large">Select a seller application to review.</div>:<>
          <div className="sv-detail-top"><button type="button" className="sv-close-details" onClick={()=>setDetailsOpen(false)}>← Back to applications</button><div className="sv-applicant-heading"><span className="sv-detail-avatar">{initials(selected.legal_name||"Seller")}</span><div><small>APPLICATION DETAILS</small><h2>{selected.legal_name}</h2><span className="sv-refline">Ref. No.: SV-{selected.id.slice(0,8).toUpperCase()}</span></div></div><span className={"sv-status "+(selected.status==="verified"?"approved":selected.status)}>{selected.status==="verified"?"Approved":selected.status==="pending"?"Pending Review":selected.status}</span></div>
          <div className="sv-contact-grid"><div><small>EMAIL</small><b>{selected.email}</b></div><div><small>MOBILE</small><b>{selected.phone}</b></div><div><small>SELLER TYPE</small><b>{selected.seller_type==="personal"?"Personal Seller":"Business / Page Seller"}</b></div><div><small>ADDRESS</small><b>{selected.address}</b></div>{selected.facebook_url&&<div className="wide"><small>FACEBOOK</small><a href={selected.facebook_url} target="_blank" rel="noreferrer">{selected.facebook_url}</a></div>}</div>
          {selected.seller_type==="business"&&<div className="sv-business"><b>{selected.business_name}</b><span>{selected.registration_type} registration</span></div>}
          <div className="sv-subheading">Submitted Requirements</div>
          <div className="sv-docs">
            <a href={links[selected.id_document_path]||"#"} target="_blank" rel="noreferrer" className={!links[selected.id_document_path]?"disabled":""}>{ /\.(jpe?g|png|webp)$/i.test(selected.id_document_path) ? <img className="sv-doc-image" src={links[selected.id_document_path]} alt="Government ID preview"/> : <span className="sv-doc-preview">PDF</span>}<b>Government ID</b><small>Private document · 5-minute link</small></a>
            {selected.business_document_path&&<a href={links[selected.business_document_path]||"#"} target="_blank" rel="noreferrer" className={!links[selected.business_document_path]?"disabled":""}>{ /\.(jpe?g|png|webp)$/i.test(selected.business_document_path) ? <img className="sv-doc-image" src={links[selected.business_document_path]} alt="Business registration preview"/> : <span className="sv-doc-preview">FILE</span>}<b>Business Registration</b><small>Private document · 5-minute link</small></a>}
          </div>
          <div className="sv-check"><span>Automatic checks</span><b>{(selected.automatic_check_status||"needs_review").replaceAll("_"," ").toUpperCase()}</b><p>{selected.automatic_check_notes||"No automatic check notes."}</p></div>
          {selected.rejection_reason&&<div className="sv-rejection"><b>Previous rejection reason</b><p>{selected.rejection_reason}</p><small>The seller can correct the issue and reapply.</small></div>}
          <div className="sv-subheading">Application History <span>(Permanent Records)</span></div>
          <div className="sv-history">{history.length?history.map(h=><div className="sv-history-item" key={h.id}><i className={"dot "+h.action}/><div><b>{h.action==="submitted"?"Submitted (New Application)":h.action==="reapplied"?"Reapplied After Rejection":h.action==="approved"?"Approved":h.action==="rejected"?"Rejected":h.action==="claimed"?"Claimed for Review":h.action==="claim_released"?"Returned to Queue":h.action==="assigned"?"Automatically Assigned":h.action==="reassigned"?"Reassigned by Round Robin":h.action.replaceAll("_"," ")}</b><small>{h.actor_name||"System"}{h.assigned_to?" · Assigned to "+(team.find(a=>a.user_id===h.assigned_to)?.display_name||team.find(a=>a.user_id===h.assigned_to)?.email||"Verification Admin"):""}{h.reason?" · "+h.reason:""}{h.admin_note?" · "+h.admin_note:""}</small></div><time>{dateTime(h.created_at)}</time></div>):<div className="sv-empty">No history available yet.</div>}</div>
          {selected.status==="pending"&&<div className="sv-assignment-banner"><b>Automatically assigned to</b><span>{selected.assigned_to?(team.find(a=>a.user_id===selected.assigned_to)?.display_name||team.find(a=>a.user_id===selected.assigned_to)?.email||"Verification Admin"):"Waiting for an active verification admin"}</span><small>Round-robin distribution keeps assignments balanced across the team.</small></div>}
          {selected.status==="pending"&&<div className="sv-actions">
            <button className="sv-approve" disabled={!!busy} onClick={()=>void review(selected,true)}>✓ Approve & Verify</button>
            <button className="sv-reject" disabled={!!busy} onClick={()=>void review(selected,false)}>× Reject</button>
          </div>}
          <button type="button" className="sv-edit-toggle" onClick={()=>editing?.id===selected.id?(setEditing(null),setDraft(null)):beginEdit(selected)}>Edit Record / Correct Information</button>
          {editing?.id===selected.id&&draft&&<form className="sv-edit-form" onSubmit={saveEdit}>
            <h3>Edit Seller Verification</h3>
            <label>Legal name<input style={inputStyle} required minLength={5} value={draft.legal_name} onChange={e=>setDraft({...draft,legal_name:e.target.value})}/></label>
            <label>Phone<input style={inputStyle} required value={draft.phone} onChange={e=>setDraft({...draft,phone:e.target.value})}/></label>
            <label>Account email<input style={inputStyle} type="email" readOnly value={draft.email}/></label>
            <label>Address<textarea style={inputStyle} required minLength={8} rows={2} value={draft.address} onChange={e=>setDraft({...draft,address:e.target.value})}/></label>
            <label>Facebook / Messenger link<input style={inputStyle} value={draft.facebook_url} onChange={e=>setDraft({...draft,facebook_url:e.target.value})}/></label>
            {selected.seller_type==="business"&&<><label>Business name<input style={inputStyle} required value={draft.business_name} onChange={e=>setDraft({...draft,business_name:e.target.value})}/></label><label>Registration type<select style={inputStyle} value={draft.registration_type} onChange={e=>setDraft({...draft,registration_type:e.target.value})}><option>DTI</option><option>SEC</option><option>CDA</option><option>OTHER</option></select></label></>}
            <label>Replace Government ID (optional)<input style={inputStyle} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={e=>setIdReplacement(e.target.files?.[0]||null)}/></label>
            {selected.seller_type==="business"&&<label>Replace Business Registration (optional)<input style={inputStyle} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={e=>setBusinessReplacement(e.target.files?.[0]||null)}/></label>}
            <div className="sv-actions"><button type="submit" className="sv-approve" disabled={busy==="save-edit"}>{busy==="save-edit"?"Saving...":"Save Changes & Reset to Pending"}</button><button type="button" className="sv-secondary" onClick={()=>{setEditing(null);setDraft(null);}}>Cancel</button></div>
          </form>}
        </>}
      </section>
    </div>

    <details className="sv-edit-requests"><summary>Seller Verification Edit Requests <span>{editRequests.filter(r=>r.status==="pending").length} pending</span></summary>
      <p>Correction requests are reviewed here. Approved requests can be applied using Edit Record above.</p>
      {editRequests.filter(r=>r.status==="pending").map(r=><article key={r.id}><div><b>Seller ID: {r.seller_id}</b><small>{dateTime(r.created_at)}</small><p>{r.reason}</p></div><div><button type="button" disabled={!!busy} onClick={()=>void reviewEditRequest(r,true)}>Approve Request</button><button type="button" className="sv-reject" disabled={!!busy} onClick={()=>void reviewEditRequest(r,false)}>Reject Request</button></div></article>)}
      {!editRequests.some(r=>r.status==="pending")&&<p className="sv-empty">No pending edit requests.</p>}
    </details>

    <style jsx>{`
      .sv-page{width:100%;max-width:1540px;margin:0 auto;color:#171b2c;min-width:0}.sv-heading{background:linear-gradient(115deg,#27104e,#5814a0 58%,#8b2be2);color:#fff;border-radius:18px;padding:22px 24px;box-shadow:0 12px 30px #4c1d9524}.sv-heading .sv-breadcrumb,.sv-heading p{color:#eee3ff}.sv-breadcrumb span{color:#d7b9ff}.sv-team-pill{background:#ffffff1c;border:1px solid #ffffff30;box-shadow:none}
      .sv-heading{display:flex;align-items:flex-end;justify-content:space-between;gap:18px;flex-wrap:wrap;margin:0 0 20px}
      .sv-breadcrumb{font-size:11px;font-weight:800;color:#6d28d9;letter-spacing:.5px;margin-bottom:9px}.sv-breadcrumb span{color:#a3a3b3;padding:0 7px}
      .sv-heading h1{font-size:30px;font-weight:900;letter-spacing:-.8px;margin:0 0 7px}.sv-heading p{font-size:13px;color:#687187;margin:0;line-height:1.5}
      .sv-team-pill{display:flex;align-items:center;gap:10px;background:#5b21b6;color:white;border-radius:12px;padding:12px 16px;font-size:13px;font-weight:800;box-shadow:0 6px 18px #5b21b622}.sv-team-pill b{font-size:11px;background:#ffffff24;border-radius:20px;padding:5px 8px}
      .sv-stats{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px;margin-bottom:18px}.sv-stats article{display:flex;align-items:center;gap:12px;background:#fff;border:1px solid #e8e8f0;border-radius:14px;padding:15px;min-width:0;box-shadow:0 5px 18px #17203a08}.sv-stats small{display:block;font-size:11px;color:#6d7486;font-weight:700}.sv-stats strong{display:block;font-size:23px;line-height:1.2;margin-top:4px;white-space:nowrap}.sv-stat-icon{width:42px;height:42px;flex:0 0 42px;border-radius:13px;display:grid;place-items:center;font-size:24px;font-weight:900}.purple{background:#f1eaff;color:#7c3aed}.green{background:#e3f7eb;color:#16834a}.red{background:#ffebeb;color:#dc2626}.violet{background:#f2eaff;color:#6d28d9}.blue{background:#e7f1ff;color:#2563eb}
      .sv-message{margin-bottom:14px;padding:11px 14px;border:1px solid #bfdbfe;border-radius:10px;background:#eff6ff;color:#174ea6;font-size:12px;line-height:1.5}
      .sv-workspace{display:grid;grid-template-columns:minmax(420px,.95fr) minmax(480px,1.05fr);gap:16px;align-items:start}
      .sv-queue,.sv-details,.sv-edit-requests{background:#fff;border:1px solid #e6e7ef;border-radius:16px;padding:16px;box-shadow:0 7px 24px #17203a08;min-width:0}
      .sv-section-title{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:13px}.sv-section-title h2{font-size:17px;font-weight:900;margin:0}.sv-section-title>span{font-size:11px;color:#64748b}
      .sv-status-tabs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;padding:4px;background:#f0edf7;border:1px solid #e1dcec;border-radius:12px;margin-bottom:12px}.sv-status-tabs button{min-width:0;border:0;border-radius:9px;background:transparent;color:#443b55;padding:10px 7px;font-size:11px;font-weight:800;cursor:pointer}.sv-status-tabs button.active{background:linear-gradient(120deg,#7b20bd,#4b087f);color:#fff;box-shadow:0 3px 9px #5814a033}.sv-filters{display:grid;grid-template-columns:minmax(0,1fr) 125px;gap:8px;margin-bottom:12px}.sv-filters input,.sv-filters select{min-width:0;width:100%;height:40px;border:1px solid #dce0ea;border-radius:9px;padding:0 11px;background:#fff;color:#273047;font:inherit;font-size:12px}
      .sv-list{display:grid}.sv-table-head{display:grid;grid-template-columns:65px minmax(120px,1.5fr) minmax(82px,.9fr) auto minmax(65px,.75fr) 10px;gap:7px;padding:9px 6px;background:#f8f7fc;border-radius:8px;color:#7b8497;font-size:8px;font-weight:900;letter-spacing:.45px}.sv-row{display:grid;grid-template-columns:65px minmax(120px,1.5fr) minmax(82px,.9fr) auto minmax(65px,.75fr) 10px;gap:7px;align-items:center;width:100%;text-align:left;background:#fff;border:0;border-bottom:1px solid #edf0f5;padding:11px 6px;cursor:pointer;color:inherit}.sv-row.selected{background:#f5f0ff;border-radius:9px;box-shadow:inset 0 0 0 1px #e6d8ff}.sv-ref{font-size:8px;font-weight:900;color:#606b80;overflow-wrap:anywhere}.sv-applicant{display:flex;align-items:center;gap:8px;min-width:0}.sv-avatar{width:30px;height:30px;flex:0 0 30px;border-radius:9px;background:#ede9fe;color:#6d28d9;display:grid;place-items:center;font-size:9px;font-weight:900}.sv-seller{min-width:0;display:grid;gap:3px}.sv-seller b{font-size:10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.sv-seller small{font-size:9px;color:#748096;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.sv-submitted{font-size:9px;color:#667085;line-height:1.4}.sv-table-head span:nth-child(2){grid-column:2}.sv-status{display:inline-flex;align-items:center;justify-content:center;border-radius:20px;padding:5px 8px;background:#fff1cc;color:#a65b00;font-size:10px;font-weight:900;white-space:nowrap}.sv-status.approved{background:#dcfce7;color:#166534}.sv-status.rejected{background:#fee2e2;color:#991b1b}.sv-status.suspended{background:#e2e8f0;color:#475569}.sv-assignee{font-size:9px;color:#6d28d9;overflow-wrap:anywhere}.sv-chevron{grid-column:4;grid-row:1/3;color:#7c3aed;font-size:22px}.sv-queue-foot{padding:12px 5px;border-top:1px solid #edf0f5;font-size:10px;color:#748096}
      .sv-team-list{display:grid;gap:8px;border-top:1px solid #edf0f5;padding:13px 4px 2px}.sv-team-list>b{font-size:11px}.sv-team-list>span{display:flex;align-items:center;gap:8px;font-size:11px}.sv-team-list i{font-style:normal;width:25px;height:25px;border-radius:50%;display:grid;place-items:center;background:#f1eaff;color:#6d28d9;font-size:9px;font-weight:900}.sv-team-list small{margin-left:auto;color:#64748b;font-size:10px}
      .sv-detail-top{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;border-bottom:1px solid #edf0f5;padding-bottom:13px}.sv-applicant-heading{display:flex;align-items:center;gap:11px;min-width:0}.sv-detail-avatar{width:42px;height:42px;flex:0 0 42px;border-radius:12px;background:#ede9fe;color:#6d28d9;display:grid;place-items:center;font-size:13px;font-weight:900}.sv-detail-top small,.sv-contact-grid small{display:block;font-size:9px;letter-spacing:.8px;color:#8a91a2;font-weight:900}.sv-detail-top h2{font-size:20px;font-weight:900;margin:5px 0}.sv-refline{font-size:10px;color:#687187}
      .sv-contact-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;padding:14px 0}.sv-contact-grid>div{min-width:0}.sv-contact-grid b,.sv-contact-grid a{display:block;margin-top:4px;font-size:11px;line-height:1.45;overflow-wrap:anywhere;color:#273047}.sv-contact-grid .wide{grid-column:1/-1}.sv-contact-grid a{color:#5b21b6}.sv-business{display:flex;justify-content:space-between;gap:8px;background:#faf8ff;border:1px solid #eee7ff;border-radius:9px;padding:10px;margin-bottom:12px;font-size:11px}.sv-business span{color:#64748b}
      .sv-subheading{font-size:12px;font-weight:900;border-top:1px solid #edf0f5;padding:13px 0 9px}.sv-subheading span{font-size:10px;color:#7c3aed;font-weight:700}.sv-docs{display:flex;gap:10px;flex-wrap:wrap}.sv-docs a{flex:1;min-width:140px;display:grid;gap:4px;text-decoration:none;border:1px solid #e7e8ef;border-radius:11px;padding:10px;color:#273047}.sv-docs a.disabled{opacity:.45;pointer-events:none}.sv-doc-preview{height:86px;border-radius:8px;background:linear-gradient(135deg,#f3f0ff,#e8edff);display:grid;place-items:center;color:#6d28d9;font-weight:900;font-size:17px}.sv-doc-image{width:100%;height:86px;object-fit:contain;background:#f8f9fc;border-radius:8px}.sv-docs b{font-size:11px}.sv-docs small{font-size:9px;color:#7b8497}
      .sv-check,.sv-rejection{background:#f8fafc;border:1px solid #e7ebf1;border-radius:10px;padding:11px;margin:12px 0}.sv-check{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.sv-check span{font-size:11px;font-weight:800}.sv-check b{font-size:10px;color:#9a5b00}.sv-check p{flex-basis:100%;margin:0;font-size:10px;color:#687187}.sv-rejection{background:#fff7f7;border-color:#fecaca}.sv-rejection b{font-size:11px;color:#991b1b}.sv-rejection p{font-size:11px;margin:6px 0;color:#7f1d1d}.sv-rejection small{font-size:10px;color:#991b1b}
      .sv-history{display:grid;gap:0}.sv-history-item{display:grid;grid-template-columns:12px minmax(0,1fr) auto;gap:9px;align-items:start;padding:9px 0;border-top:1px solid #f0f1f5}.sv-history-item .dot{width:9px;height:9px;border-radius:50%;background:#a78bfa;margin-top:4px}.sv-history-item .dot.approved{background:#16a34a}.sv-history-item .dot.rejected{background:#dc2626}.sv-history-item b{display:block;font-size:10px;text-transform:capitalize}.sv-history-item small{display:block;font-size:9px;color:#718096;line-height:1.4;margin-top:3px;overflow-wrap:anywhere}.sv-history-item time{font-size:9px;color:#718096;white-space:nowrap}
      .sv-assignment-banner{display:grid;gap:4px;padding:10px 12px;background:#f5f0ff;border:1px solid #e6d8ff;border-radius:9px;color:#4c1d95;font-size:11px;margin-top:10px}.sv-assignment-banner span{font-weight:900}.sv-assignment-banner small{font-size:9px;color:#6b5a88}.sv-actions{display:flex;gap:8px;flex-wrap:wrap;margin:13px 0}.sv-actions button,.sv-edit-toggle,.sv-edit-requests button{border:0;border-radius:9px;padding:10px 13px;font-size:11px;font-weight:900;cursor:pointer;min-height:38px}.sv-approve{background:#16834a;color:white}.sv-reject{background:#dc2626;color:white}.sv-secondary{background:#f1f5f9;color:#334155}.sv-actions button:disabled{opacity:.55;cursor:wait}.sv-edit-toggle{width:100%;background:#f7f4ff;color:#5b21b6;border:1px solid #e7dcff;margin-top:3px}
      .sv-edit-form{display:grid;gap:11px;padding:14px;border:1px solid #e4ddf5;border-radius:12px;margin-top:12px;background:#fcfbff}.sv-edit-form h3{margin:0;font-size:14px}.sv-edit-form label{display:grid;gap:5px;font-size:11px;font-weight:800}.sv-empty{padding:24px 10px;text-align:center;color:#788196;font-size:11px}.sv-empty.large{padding:100px 20px}
      .sv-edit-requests{margin-top:16px}.sv-edit-requests summary{font-size:13px;font-weight:900;cursor:pointer}.sv-edit-requests summary span{margin-left:8px;color:#6d28d9;font-size:10px}.sv-edit-requests>p{font-size:11px;color:#687187}.sv-edit-requests article{display:flex;justify-content:space-between;align-items:center;gap:14px;padding:12px 0;border-top:1px solid #edf0f5}.sv-edit-requests article b,.sv-edit-requests article small{display:block;font-size:10px}.sv-edit-requests article small{color:#718096;margin-top:4px}.sv-edit-requests article p{font-size:11px;margin:6px 0}.sv-edit-requests article>div:last-child{display:flex;gap:6px;flex-wrap:wrap}
      .sv-details-collapsed{display:none!important}.sv-detail-placeholder{min-height:210px;display:grid;place-content:center;justify-items:center;text-align:center;gap:9px;padding:24px;color:#667085}.sv-detail-placeholder>span{width:48px;height:48px;display:grid;place-items:center;border-radius:14px;background:#f1eaff;color:#6d28d9;font-size:24px}.sv-detail-placeholder b{font-size:14px;color:#273047}.sv-detail-placeholder p{max-width:330px;margin:0;font-size:11px;line-height:1.5}.sv-close-details{display:none}
      @media(max-width:1150px){.sv-stats{grid-template-columns:repeat(3,minmax(0,1fr))}.sv-workspace{grid-template-columns:1fr}.sv-queue,.sv-details{width:100%}}
      @media(max-width:680px){.sv-details-collapsed{display:none}.sv-close-details{display:inline-flex;align-items:center;justify-content:center;min-height:38px;padding:8px 12px;margin:0 0 12px;border:1px solid #e5d8f5;border-radius:10px;background:#f8f2ff;color:#6b21a8;font-size:11px;font-weight:800}.sv-table-head{display:none}.sv-row{grid-template-columns:48px minmax(0,1fr) auto 12px;gap:6px}.sv-row .sv-applicant{grid-column:2}.sv-row .sv-submitted{display:none}.sv-row .sv-assignee{display:none}.sv-row .sv-ref{font-size:7px}.sv-heading{display:block;padding:18px 16px;border-radius:14px}.sv-heading h1{font-size:24px}.sv-team-pill{display:inline-flex;margin-top:12px}.sv-stats{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.sv-stats article{padding:10px;gap:8px}.sv-stat-icon{width:34px;height:34px;flex-basis:34px;font-size:19px}.sv-stats small{font-size:9px}.sv-stats strong{font-size:19px}.sv-workspace{gap:12px}.sv-queue,.sv-details,.sv-edit-requests{padding:12px;border-radius:13px}.sv-filters{grid-template-columns:1fr 105px}.sv-status-tabs button{font-size:9px;padding:9px 3px}.sv-row{padding:10px 2px}.sv-avatar{width:28px;height:28px;flex-basis:28px;font-size:9px}.sv-seller b{font-size:10px}.sv-seller small{font-size:9px}.sv-status{font-size:8px;padding:4px 6px}.sv-assignee{font-size:8px}.sv-chevron{font-size:18px}.sv-detail-top h2{font-size:17px}.sv-contact-grid{gap:10px}.sv-contact-grid b,.sv-contact-grid a{font-size:10px}.sv-docs a{min-width:120px}.sv-actions{display:grid;grid-template-columns:1fr 1fr}.sv-actions button{width:100%}.sv-history-item{grid-template-columns:10px minmax(0,1fr)}.sv-history-item time{grid-column:2}.sv-edit-requests article{display:grid}.sv-edit-requests article>div:last-child{width:100%}}
    `}</style>
  </main>;
}
