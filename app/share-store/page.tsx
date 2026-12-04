"use client";

import { useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

export default function ShareStorePage() {
  const [shareUrl, setShareUrl] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  function makeToken() {
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);
    let binary = "";
    bytes.forEach(value => { binary += String.fromCharCode(value); });
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  }

  async function createLink() {
    if (!supabase || busy) return;
    setBusy(true);
    setMessage("");
    setShareUrl("");
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData.session?.user) {
        setMessage("Please log in to create your private store link.");
        return;
      }
      const token = makeToken();
      const { data, error } = await supabase.rpc("create_seller_store_link", { p_token: token });
      if (error) throw error;
      setShareUrl(`${window.location.origin}/s/${token}`);
      setExpiresAt(String(data));
      setMessage("Your private collection link is ready. It expires in 30 days.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to create your private link.");
    } finally {
      setBusy(false);
    }
  }

  async function shareLink() {
    if (!shareUrl) return;
    try {
      if (navigator.share) {
        await navigator.share({
          title: "My available sneakers | SOLE MARKET PH",
          text: "Here are my currently available on-hand stocks.",
          url: shareUrl
        });
      } else {
        await navigator.clipboard.writeText(shareUrl);
        setMessage("Link copied. Open Messenger and paste it into your customer chat.");
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      try {
        await navigator.clipboard.writeText(shareUrl);
        setMessage("Link copied. Paste it into your Messenger conversation.");
      } catch {
        setMessage("Please copy the link manually.");
      }
    }
  }

  async function revokeLinks() {
    if (!supabase || !confirm("Revoke all active private store links? Shared links will stop working.")) return;
    setBusy(true);
    const { data, error } = await supabase.rpc("revoke_seller_store_links");
    setBusy(false);
    if (error) setMessage(error.message);
    else {
      setShareUrl("");
      setMessage(`Revoked ${data ?? 0} active private link(s).`);
    }
  }

  return (
    <main className="share-store-page" style={{minHeight:"100vh",width:"100%",background:"linear-gradient(135deg,#24103f 0%,#101827 60%,#080b13 100%)",color:"#f8fafc",padding:"24px",boxSizing:"border-box",fontFamily:"Arial,sans-serif"}}>
      <header className="share-store-header" style={{maxWidth:1000,margin:"0 auto 28px",display:"flex",alignItems:"center",justifyContent:"space-between",gap:14}}>
        <Link href="/dashboard" className="share-store-brand"><img src="/sole-market-logo.svg" alt="" /> <span>SOLE MARKET <b>PH</b><small>Built for the sneaker community</small></span></Link>
        <Link href="/dashboard" className="share-store-back">← Dashboard</Link>
      </header>
      <section className="share-store-panel" style={{maxWidth:720,margin:"0 auto",background:"#1b2433",border:"1px solid #66518c",borderRadius:22,padding:"clamp(22px,5vw,42px)",boxShadow:"0 20px 60px rgba(0,0,0,.3)"}}>
        <span className="share-store-kicker" style={{fontSize:12,letterSpacing:2,color:"#c4b5fd",fontWeight:900}}>SELLER TOOLS</span>
        <h1 style={{fontSize:"clamp(30px,5vw,44px)",lineHeight:1.1,margin:"12px 0",color:"#fff"}}>Share Your Stock</h1>
        <p className="share-store-lead" style={{color:"#d5deea",lineHeight:1.65}}>Create a private link to show customers your approved, available On-Hand listings. Buyers can browse this collection for free without creating an account.</p>
        <div className="share-store-benefits" style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(210px,1fr))",gap:12,margin:"24px 0",color:"#e2e8f0",fontSize:14}}>
          <span>✓ Approved On-Hand listings only</span>
          <span>✓ Not publicly searchable</span>
          <span>✓ Expires after 30 days</span>
          <span>✓ Revoke access whenever you need</span>
        </div>
        <button className="share-store-primary" style={{width:"100%",border:0,borderRadius:12,background:"linear-gradient(100deg,#7c3aed,#2563eb)",color:"#fff",fontWeight:800,padding:"15px 18px",fontSize:16,cursor:"pointer"}} onClick={createLink} disabled={busy}>{busy ? "Creating secure link…" : "Create Private Store Link"}</button>
        {shareUrl && <div className="share-store-linkbox" style={{marginTop:22,padding:18,background:"#0b1220",border:"1px solid #6d28d9",borderRadius:16}}>
          <label htmlFor="private-store-link">Your private collection link</label>
          <input id="private-store-link" style={{width:"100%",boxSizing:"border-box",padding:12,borderRadius:9,border:"1px solid #64748b",background:"#111827",color:"#fff"}} readOnly value={shareUrl} onFocus={e => e.currentTarget.select()} />
          <div className="share-store-actions" style={{display:"flex",flexWrap:"wrap",gap:10,margin:"12px 0"}}>
            <button style={{flex:1,border:0,borderRadius:10,background:"#2563eb",color:"#fff",fontWeight:800,padding:13}} onClick={shareLink}>Share via Messenger</button>
            <button style={{flex:1,border:0,borderRadius:10,background:"#334155",color:"#fff",fontWeight:800,padding:13}} onClick={async () => { await navigator.clipboard.writeText(shareUrl); setMessage("Private link copied."); }}>Copy Link</button>
          </div>
          <small>Valid until {expiresAt ? new Date(expiresAt).toLocaleString() : "30 days from creation"}. Use your device share menu and choose Messenger.</small>
        </div>}
        <button style={{marginTop:20,background:"transparent",color:"#fca5a5",border:"1px solid #7f1d1d",borderRadius:10,padding:"10px 13px",cursor:"pointer"}} className="share-store-revoke" onClick={revokeLinks} disabled={busy}>Revoke all active shared links</button>
        {message && <p className="share-store-message" role="status">{message}</p>}
      </section>
      <p className="share-store-note" style={{maxWidth:720,margin:"18px auto",color:"#cbd5e1",fontSize:12,lineHeight:1.5}}>Private links can still be forwarded by anyone who receives them. Revoke a link to immediately disable access.</p>
    </main>
  );
}
