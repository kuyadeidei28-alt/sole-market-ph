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
    <main className="share-store-page">
      <header className="share-store-header">
        <Link href="/dashboard" className="share-store-brand"><img src="/sole-market-logo.svg" alt="" /> <span>SOLE MARKET <b>PH</b><small>Built for the sneaker community</small></span></Link>
        <Link href="/dashboard" className="share-store-back">← Dashboard</Link>
      </header>
      <section className="share-store-panel">
        <span className="share-store-kicker">SELLER TOOLS</span>
        <h1>Share Your Stock</h1>
        <p className="share-store-lead">Create a private link to show customers your approved, available On-Hand listings. Buyers can browse this collection for free without creating an account.</p>
        <div className="share-store-benefits">
          <span>✓ Approved On-Hand listings only</span>
          <span>✓ Not publicly searchable</span>
          <span>✓ Expires after 30 days</span>
          <span>✓ Revoke access whenever you need</span>
        </div>
        <button className="share-store-primary" onClick={createLink} disabled={busy}>{busy ? "Creating secure link…" : "Create Private Store Link"}</button>
        {shareUrl && <div className="share-store-linkbox">
          <label htmlFor="private-store-link">Your private collection link</label>
          <input id="private-store-link" readOnly value={shareUrl} onFocus={e => e.currentTarget.select()} />
          <div className="share-store-actions">
            <button onClick={shareLink}>Share via Messenger</button>
            <button className="share-store-secondary" onClick={async () => { await navigator.clipboard.writeText(shareUrl); setMessage("Private link copied."); }}>Copy Link</button>
          </div>
          <small>Valid until {expiresAt ? new Date(expiresAt).toLocaleString() : "30 days from creation"}. Use your device share menu and choose Messenger.</small>
        </div>}
        <button className="share-store-revoke" onClick={revokeLinks} disabled={busy}>Revoke all active shared links</button>
        {message && <p className="share-store-message" role="status">{message}</p>}
      </section>
      <p className="share-store-note">Private links can still be forwarded by anyone who receives them. Revoke a link to immediately disable access.</p>
      <style jsx>{`
        .share-store-page{min-height:100vh;background:radial-gradient(circle at 10% 0%,#3b1765 0,#130d22 42%,#080b13 100%);color:#f8fafc;padding:24px;box-sizing:border-box;font-family:Arial,sans-serif}
        .share-store-header{max-width:1000px;margin:0 auto 32px;display:flex;align-items:center;justify-content:space-between;gap:14px}
        .share-store-brand{display:flex;align-items:center;gap:10px;color:inherit;text-decoration:none;font-weight:900}
        .share-store-brand img{width:42px;height:42px;object-fit:contain}
        .share-store-brand small{display:block;font-size:11px;color:#c4b5fd;margin-top:3px}
        .share-store-brand b{color:#60a5fa}
        .share-store-back{color:#dbeafe;text-decoration:none;font-weight:700}
        .share-store-panel{max-width:720px;margin:0 auto;background:rgba(255,255,255,.07);border:1px solid rgba(196,181,253,.28);border-radius:24px;padding:clamp(22px,5vw,42px);box-shadow:0 24px 70px rgba(0,0,0,.3)}
        .share-store-kicker{font-size:12px;letter-spacing:2px;color:#c4b5fd;font-weight:900}
        h1{font-size:clamp(30px,5vw,44px);margin:12px 0}
        .share-store-lead{color:#cbd5e1;line-height:1.65}
        .share-store-benefits{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:24px 0;color:#e2e8f0;font-size:14px}
        .share-store-primary,.share-store-actions button{border:0;border-radius:12px;background:linear-gradient(100deg,#7c3aed,#2563eb);color:white;font-weight:800;padding:14px 18px;cursor:pointer}
        .share-store-primary{width:100%;font-size:16px}
        button:disabled{opacity:.6;cursor:wait}
        .share-store-linkbox{margin-top:22px;padding:18px;background:rgba(2,6,23,.55);border:1px solid #6d28d9;border-radius:16px}
        .share-store-linkbox label,.share-store-linkbox small{display:block;color:#cbd5e1;font-size:12px;margin-bottom:8px}
        .share-store-linkbox input{width:100%;box-sizing:border-box;padding:12px;border-radius:9px;border:1px solid #64748b;background:#0f172a;color:#fff}
        .share-store-actions{display:flex;gap:10px;margin:12px 0}
        .share-store-actions button{flex:1}
        .share-store-actions .share-store-secondary{background:#334155}
        .share-store-linkbox small{margin:8px 0 0;line-height:1.5}
        .share-store-revoke{margin-top:20px;background:transparent;color:#fca5a5;border:1px solid #7f1d1d;border-radius:10px;padding:10px 13px;cursor:pointer}
        .share-store-message{color:#bbf7d0;margin-top:16px}
        .share-store-note{max-width:720px;margin:18px auto;color:#94a3b8;font-size:12px;line-height:1.5}
        @media(max-width:560px){.share-store-page{padding:14px}.share-store-header{margin-bottom:20px}.share-store-brand img{width:34px;height:34px}.share-store-benefits{grid-template-columns:1fr}.share-store-actions{flex-direction:column}}
      `}</style>
    </main>
  );
}
