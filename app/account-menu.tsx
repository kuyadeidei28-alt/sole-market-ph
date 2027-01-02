"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { SoleTalkMenuButton } from "@/app/components/sole-talk-menu";

const items = [
  ["/dashboard", "▦", "Seller Dashboard"],
  ["/my-products", "▤", "My Products"],
  ["/settings", "◎", "Seller Profile"],
  ["/verification", "✓", "Seller Verification"],
  ["/share-store", "↗", "Share Your Available Stock"],
  ["/subscription", "◇", "Subscription"],
  ["/referrals", "↗", "Referral Dashboard"],
] as const;

export default function AccountMenu() {
  const [open, setOpen] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [storeName, setStoreName] = useState("Seller Account");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [verificationStatus, setVerificationStatus] = useState("");
  const [sellerLocation, setSellerLocation] = useState("");
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    async function loadAccount() {
      if (!supabase) return;
      const { data: { user } } = await supabase.auth.getUser();
      if (!alive || !user) return;
      setLoggedIn(true);
      const { data } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
      if (!alive || !data) return;
      setStoreName(data.display_name || data.store_name || user.email?.split("@")[0] || "Seller Account");
      setAvatarUrl(data.avatar_url || data.profile_image_url || "");
      setSellerLocation(data.location?.trim() || "");
      // Use the verification queue as the source of truth; profile status may be stale.
      const { data: verification } = await supabase
        .from("seller_verifications")
        .select("status")
        .eq("seller_id", user.id)
        .maybeSingle();
      if (!alive) return;
      setVerificationStatus(verification?.status || data.verification_status || "");
    }
    loadAccount();
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      if (root.current && !root.current.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const close = () => setOpen(false);
  const menuLinks = loggedIn ? items.map(([href, icon, label]) => (
    <Link key={href} href={href} onClick={close}><span>{icon}</span> {label}</Link>
  )) : <Link href="/login" onClick={close}>Seller Login</Link>;

  return (
    <div ref={root} className="account-menu-wrap" style={{ order: 2, position: "relative", display: "inline-flex", flex: "0 0 43px", width: 43, height: 43, alignItems: "center", justifyContent: "center", zIndex: 1002 }}>
      <button type="button" className="account-menu-trigger" aria-label="Open account menu" aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen(value => !value)}
        style={{ all: "unset", boxSizing: "border-box", display: "grid", placeItems: "center", width: 43, height: 43, minHeight: 43, padding: 0, border: "1.5px solid #075ce5", borderRadius: 12, background: "#fff", color: "#075ce5", cursor: "pointer" }}>
        <svg viewBox="0 0 24 24" aria-hidden="true" style={{ display: "block", width: 22, height: 22, fill: "none", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round", strokeLinejoin: "round" }}><circle cx="12" cy="8" r="4" /><path d="M4 21c.5-4.2 3.2-6.5 8-6.5s7.5 2.3 8 6.5" /></svg>
      </button>
      {open && (
        <>
          <button className="mobile-seller-drawer-backdrop" aria-label="Close seller menu" onClick={close} />
          <aside className="mobile-seller-drawer" aria-label="Seller dashboard menu">
            {loggedIn && <section className="mobile-seller-drawer-profile" aria-label="Seller profile">
              <div className="mobile-seller-drawer-avatar">{avatarUrl ? <img src={avatarUrl} alt="" /> : <span>{storeName.slice(0, 1).toUpperCase()}</span>}</div>
              <div className="mobile-seller-drawer-profile-copy"><span>WELCOME,</span><strong style={{display:"inline-flex",alignItems:"center",gap:6}}>{storeName}{verificationStatus === "verified" && <span aria-label="Verified" title="Verified" style={{display:"inline-grid",placeItems:"center",width:17,height:17,borderRadius:"50%",background:"#1877f2",color:"#fff",fontSize:11,fontWeight:900,lineHeight:1}}>✓</span>}</strong>{verificationStatus !== "verified" && <small className="mobile-seller-pending">Verification Pending</small>}</div>
              {sellerLocation && <div className="mobile-seller-location-row"><small className="mobile-seller-location" style={{display:"flex",alignItems:"center",gap:7,margin:0,padding:"8px 10px",borderRadius:14,background:"rgba(255,255,255,.13)",border:"1px solid rgba(255,255,255,.22)",color:"#fff",fontSize:11,lineHeight:1.35,fontWeight:500,minWidth:0,width:"100%",maxWidth:"100%",boxSizing:"border-box"}}><span aria-hidden="true">📍</span><span>{sellerLocation}</span></small></div>}
              {verificationStatus === "verified" && <b className="mobile-seller-approved" style={{position:"absolute",top:10,right:10,zIndex:2,padding:"3px 7px",fontSize:8,lineHeight:1.1,whiteSpace:"nowrap"}}>✓ VERIFIED SELLER</b>}
            </section>}
            {loggedIn ? <nav>
              <SoleTalkMenuButton onOpen={close} />
              {menuLinks}
              <div className="mobile-seller-drawer-divider" />
              <Link href="/account-settings" onClick={close}><span>⚙</span> Account Settings</Link>
              <button type="button" onClick={() => { close(); setShowLogoutConfirm(true); }}><span>⇥</span> Log Out</button>
            </nav> : <nav>{menuLinks}</nav>}
          </aside>
          <div className="account-menu-panel" role="menu" style={{ position: "absolute", right: 0, top: "calc(100% + 8px)", zIndex: 1100, display: "flex", flexDirection: "column", gap: 2, width: 230, maxWidth: "calc(100vw - 28px)", padding: 7, border: "1px solid #dbe3ef", borderRadius: 13, background: "#fff", boxShadow: "0 12px 30px rgba(15,23,42,.18)" }}>
            {loggedIn && <SoleTalkMenuButton onOpen={close} />}
            {menuLinks}
            {loggedIn && <><Link href="/account-settings" role="menuitem" onClick={close}>Account Settings</Link><button type="button" role="menuitem" onClick={() => { close(); setShowLogoutConfirm(true); }}>Log Out</button></>}
          </div>
        </>
      )}
      {showLogoutConfirm && (
        <div role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !isSigningOut) setShowLogoutConfirm(false); }} style={{ position: "fixed", inset: 0, zIndex: 12000, display: "grid", placeItems: "center", padding: 20, background: "rgba(15,23,42,.55)", backdropFilter: "blur(3px)" }}>
          <section role="alertdialog" aria-modal="true" aria-labelledby="account-logout-title" aria-describedby="account-logout-description" style={{ width: "100%", maxWidth: 360, boxSizing: "border-box", padding: 22, borderRadius: 20, background: "#fff", boxShadow: "0 24px 70px rgba(0,0,0,.25)", color: "#172033" }}>
            <h2 id="account-logout-title" style={{ margin: "0 0 8px", fontSize: 20, lineHeight: 1.25, fontWeight: 850 }}>Log out of your account?</h2>
            <p id="account-logout-description" style={{ margin: "0 0 20px", color: "#64748b", fontSize: 14, lineHeight: 1.55 }}>Are you sure you want to log out of SOLE MARKET PH?</p>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <button type="button" disabled={isSigningOut} onClick={() => setShowLogoutConfirm(false)} style={{ minHeight: 46, border: "1px solid #dbe3ee", borderRadius: 11, background: "#fff", color: "#334155", fontSize: 14, fontWeight: 800 }}>Cancel</button>
              <button type="button" disabled={isSigningOut} onClick={async () => { if (!supabase) return; setIsSigningOut(true); const { error } = await supabase.auth.signOut(); setIsSigningOut(false); if (error) { setShowLogoutConfirm(false); return; } setShowLogoutConfirm(false); window.location.href = "/"; }} style={{ minHeight: 46, border: 0, borderRadius: 11, background: "#075ce5", color: "#fff", fontSize: 14, fontWeight: 850, opacity: isSigningOut ? .7 : 1 }}>{isSigningOut ? "Logging out…" : "Yes, Log Out"}</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
