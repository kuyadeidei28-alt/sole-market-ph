"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";

export default function ShareStoreActions() {
  const [shareUrl,setShareUrl]=useState("");
  const [expiresAt,setExpiresAt]=useState("");
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  function makeToken(){
    const bytes=new Uint8Array(32);crypto.getRandomValues(bytes);
    let binary="";bytes.forEach(value=>{binary+=String.fromCharCode(value);});
    return btoa(binary).split("+").join("-").split("/").join("_").replace(/=+$/g,"");
  }
  async function createLink(){
    if(busy)return;
    if(!supabase){setMessage("Connection is unavailable. Please refresh and try again.");return;}
    setBusy(true);setMessage("");setShareUrl("");
    try{
      const {data:sessionData,error:sessionError}=await supabase.auth.getSession();
      if(sessionError)throw sessionError;
      if(!sessionData.session?.user){setMessage("Please log in to create your store link.");return;}
      const token=makeToken();
      const {data:profile,error:profileError}=await supabase.from("profiles").select("display_name,referral_code").eq("id",sessionData.session.user.id).maybeSingle();
      if(profileError)throw profileError;
      const baseSlug=(profile?.display_name||"seller").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,48)||"seller";
      const {data:slug,error}=await supabase.rpc("create_seller_store_link",{p_token:token,p_slug:baseSlug});
      if(error)throw error;
      if(typeof slug!=="string"||!slug)throw new Error("Unable to create your public stock link.");
      const referralCode=typeof profile?.referral_code==="string"?profile.referral_code.trim().toUpperCase():"";
      const link=new URL("/stock/"+slug,window.location.origin);
      if(referralCode)link.searchParams.set("invite",referralCode);
      setShareUrl(link.toString());
      setExpiresAt(new Date(Date.now()+30*24*60*60*1000).toISOString());
      setMessage("Your public store link is ready. Anyone can view your approved On-Hand products without logging in. It expires in 30 days.");
    }catch(error){setMessage(error instanceof Error?error.message:"Only verified sellers can create a public stock link. Please complete seller verification first.");}
    finally{setBusy(false);}
  }
  async function shareLink(){
    if(!shareUrl)return;
    try{
      if(navigator.share){await navigator.share({title:"My available sneakers | SOLE MARKET PH",text:"Here are my currently available On-Hand stocks.",url:shareUrl});}
      else{await navigator.clipboard.writeText(shareUrl);setMessage("Store link copied. Open Messenger and paste it into your customer chat.");}
    }catch(error){
      if(error instanceof Error&&error.name==="AbortError")return;
      setMessage("Sharing was unavailable. Copy the link and paste it into Messenger.");
    }
  }
  async function copyLink(){
    try{await navigator.clipboard.writeText(shareUrl);setMessage("Store link copied.");}
    catch{setMessage("Please select and copy the link manually.");}
  }
  async function revokeLinks(){
    if(!supabase||!window.confirm("Deactivate all active shared links? Customers will no longer be able to view them."))return;
    setBusy(true);
    try{const {data,error}=await supabase.rpc("revoke_seller_store_links");if(error)throw error;setShareUrl("");setMessage("Deactivated "+(data??0)+" active shared link(s).");}
    catch(error){setMessage(error instanceof Error?error.message:"Unable to revoke links.");}
    finally{setBusy(false);}
  }
  const button={border:0,borderRadius:12,background:"linear-gradient(100deg,#7c3aed,#2563eb)",color:"#fff",fontWeight:800,padding:"15px 18px",fontSize:16,cursor:"pointer"};
  return <div>
    <button type="button" onClick={createLink} disabled={busy} style={{...button,width:"100%",opacity: busy ? 0.65 : 1}}>{busy?"Creating your store link…":"Create My Store Link →"}</button>
    {shareUrl&&<div style={{marginTop:22,padding:18,background:"#0b1220",border:"1px solid #6d28d9",borderRadius:16}}>
      <label htmlFor="store-link" style={{display:"block",color:"#cbd5e1",fontSize:13,marginBottom:8}}>Your store link</label>
      <input id="store-link" readOnly value={shareUrl} onFocus={e=>e.currentTarget.select()} style={{width:"100%",boxSizing:"border-box",padding:12,borderRadius:9,border:"1px solid #64748b",background:"#111827",color:"#fff"}}/>
      <div style={{display:"flex",flexWrap:"wrap",gap:10,margin:"12px 0"}}>
        <button type="button" onClick={shareLink} style={{...button,flex:1,background:"#2563eb"}}>Share via Messenger</button>
        <button type="button" onClick={copyLink} style={{...button,flex:1,background:"#334155"}}>Copy Link</button>
      </div>
      <small style={{color:"#cbd5e1"}}>Valid until {expiresAt?new Date(expiresAt).toLocaleString():"30 days from creation"}.</small>
    </div>}
    <button type="button" onClick={revokeLinks} disabled={busy} style={{marginTop:20,background:"transparent",color:"#fca5a5",border:"1px solid #7f1d1d",borderRadius:10,padding:"10px 13px",cursor:"pointer"}}>Deactivate All Shared Links</button>
    {message&&<p role="status" style={{color:"#bbf7d0",lineHeight:1.5,marginTop:14}}>{message}</p>}
  </div>;
}
