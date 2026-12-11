"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

type StoreProduct = { id:string; title:string; brand:string|null; category:string|null; size:string|null; price:number; description:string|null; image_url:string|null; images:string[] };
export type StoreData = { seller:{display_name:string;location:string|null;bio:string|null;messenger_url:string|null;avatar_url?:string|null;video_call_open?:boolean;vouch_verification_open?:boolean}; expires_at:string; products:StoreProduct[] };

const STORE_CATEGORIES = ["Basketball Shoes","Casual Shoes","Running Shoes","Lifestyle Shoes","Training Shoes","Walking Shoes","Skateboarding Shoes","Slides & Sandals","Formal Shoes","Others"];
function normalizeCategory(value:string|null|undefined){
  const v=(value||"").trim().toLowerCase();
  if(v.includes("basketball")) return "Basketball Shoes";
  if(v.includes("casual")) return "Casual Shoes";
  if(v.includes("running")) return "Running Shoes";
  if(v.includes("lifestyle")) return "Lifestyle Shoes";
  if(v.includes("training")) return "Training Shoes";
  if(v.includes("walking")) return "Walking Shoes";
  if(v.includes("skate")) return "Skateboarding Shoes";
  if(v.includes("slide")||v.includes("sandal")) return "Slides & Sandals";
  if(v.includes("formal")) return "Formal Shoes";
  return "Others";
}

export default function SharedStoreClient({ token, sellerId, publicView = false, initialStore, initialError }: { token:string; sellerId?:string; publicView?:boolean; initialStore:StoreData|null; initialError:string }) {
  const [store,setStore]=useState<StoreData|null>(initialStore);
  const [loading,setLoading]=useState(!initialStore && !initialError);
  const [query,setQuery]=useState("");
  const [category,setCategory]=useState("All categories");
  const [error,setError]=useState(initialError);
  const [authRequired,setAuthRequired]=useState(false);
  const [isSellerOwner,setIsSellerOwner]=useState(false);
  const [copyNotice,setCopyNotice]=useState("");
  async function copyShareLink(url:string,label:string){
    try{
      if(navigator.clipboard?.writeText){
        await navigator.clipboard.writeText(url);
      }else{
        const field=document.createElement("textarea");
        field.value=url;
        field.setAttribute("readonly","");
        field.style.position="fixed";
        field.style.opacity="0";
        document.body.appendChild(field);
        field.select();
        const copied=document.execCommand("copy");
        field.remove();
        if(!copied) throw new Error("Clipboard copy failed");
      }
      setCopyNotice(label+" copied!");
      window.setTimeout(()=>setCopyNotice(""),2400);
    }catch{
      setCopyNotice("Unable to copy. Please copy the link from your browser.");
      window.setTimeout(()=>setCopyNotice(""),3200);
    }
  }
  async function collectionUrl(){
    if(!sellerId) return `${window.location.origin}/s/${token}`;
    if(!supabase) throw new Error("Store connection is unavailable.");
    const alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    const bytes=crypto.getRandomValues(new Uint8Array(48));
    const publicToken=Array.from(bytes,b=>alphabet[b&63]).join("");
    const {error}=await supabase.rpc("create_seller_store_link",{p_token:publicToken});
    if(error) throw error;
    return `${window.location.origin}/s/${publicToken}`;
  }
  async function copyCollectionLink(label:string){
    try{
      const url=await collectionUrl();
      await copyShareLink(url,label);
    }catch{
      setCopyNotice("Unable to create a public link. Please check your Silver membership and try again.");
      window.setTimeout(()=>setCopyNotice(""),3500);
    }
  }

  useEffect(()=>{
    if(initialStore || initialError){setLoading(false);return;}
    let active=true;
    async function load(){
      try {
        if(!supabase){if(active){setError("Store connection is unavailable. Please try again later.");setLoading(false);}return;}
        if(sellerId){
          const {data:authData,error:authError}=await supabase.auth.getSession();
          if(authError)throw authError;
          if(!authData.session?.user){if(active){setAuthRequired(true);setLoading(false);}return;}
          if(active) setIsSellerOwner(authData.session.user.id===sellerId);
        }
        const {data,error}=sellerId
          ? await supabase.rpc("get_marketplace_seller_stock",{p_seller_id:sellerId})
          : await supabase.rpc("get_shared_seller_store",{p_token:token});
        if(!active)return;
        if(error||!data){setError("We could not load this collection. Please ask the seller to create a new link.");setLoading(false);return;}
        const normalized = data as StoreData;
        if(!normalized.seller){setError("Seller information is unavailable for this link.");setLoading(false);return;}
        normalized.products = Array.isArray(normalized.products) ? normalized.products : [];
        setStore(normalized);setLoading(false);
      } catch {
        if(active){setError("Connection problem while loading this collection. Please refresh or ask the seller for a new link.");setLoading(false);}
      }
    }
    load();return()=>{active=false;};
  },[token,sellerId,initialStore,initialError]);
  const products=useMemo(()=> (store?.products||[]).filter(p=>(`${p.title} ${p.brand||""} ${p.category||""} ${p.size||""}`).toLowerCase().includes(query.toLowerCase())&&(category==="All categories"||normalizeCategory(p.category)===category)),[store,query,category]);
  useEffect(()=>{
    if(!store || typeof window==="undefined" || !window.location.hash) return;
    const targetId=decodeURIComponent(window.location.hash.slice(1));
    window.setTimeout(()=>document.getElementById(targetId)?.scrollIntoView({behavior:"smooth",block:"center"}),350);
  },[store]);

  if(loading)return <main className="shared-store-state">Loading shared collection…</main>;
  if(authRequired)return <main className="shared-store-state"><h1>Sign in to view this stock</h1><p>This seller’s shared collection is available only to registered SOLE MARKET PH buyers. Please sign up or log in to continue.</p><Link href={`/login?redirect=${encodeURIComponent(`/s/${token}`)}`}>Sign Up / Log In</Link><p><Link href="/">Back to SOLE MARKET PH</Link></p></main>;
  if(error||!store)return <main className="shared-store-state"><h1>Collection unavailable</h1><p>{error}</p><Link href="/">Visit SOLE MARKET PH</Link></main>;
  return <main className="shared-store">
    <header className="shared-store-header"><Link href="/" className="shared-store-logo"><span className="shared-store-logo-mark"><img src="/sole-market-logo.svg" alt="SOLE MARKET PH" /></span><span className="shared-store-brand-copy"><span className="shared-store-brand-name">SOLE MARKET <b>PH</b></span><small>Built for the sneaker community</small></span></Link><span className="private-badge">Seller Collection</span></header>
    <section className="shared-seller-banner" aria-label="Seller profile"><div className="seller-avatar">{store.seller.avatar_url?<img src={store.seller.avatar_url} alt={`${store.seller.display_name} profile`} />:<span>{store.seller.display_name.slice(0,1).toUpperCase()}</span>}</div><div className="shared-seller-details"><span className="shared-seller-eyebrow">SELLER PROFILE</span><h1>{store.seller.display_name}</h1><p><span aria-hidden="true">⌖</span> {store.seller.location||"Sneaker seller"} <span className="shared-seller-dot">·</span> <span className="shared-seller-collection-tag">Shared collection</span></p>{store.seller.bio&&<small className="shared-seller-bio">{store.seller.bio}</small>}{(store.seller.video_call_open||store.seller.vouch_verification_open)&&<div className="shared-seller-preferences" aria-label="Seller-declared transaction preferences">{store.seller.video_call_open&&<span>▣ VIDEO CALL: YES</span>}{store.seller.vouch_verification_open&&<span>✓ VOUCH: YES</span>}</div>}</div><small className="shared-seller-reminder"><span aria-hidden="true">ⓘ</span><span>Buyers may request a video call or vouch before proceeding. Always verify before payment.</span></small></section>
    <section className="shared-store-content">
      <div className="shared-store-title"><div><h2>Available On-Hand</h2><p>Browse this Silver member’s currently approved available stock.</p></div><strong>{products.length} pairs</strong></div>
      {sellerId&&isSellerOwner&&!publicView&&<div className="shared-collection-share">
              <div className="shared-collection-share-copy"><span className="shared-link-icon" aria-hidden="true">↗</span><div><strong>Share Collection Link</strong><small>Share this available stock with buyers</small></div></div>
              <button type="button" className="shared-copy-collection" onClick={()=>void copyCollectionLink("Collection link")}><span aria-hidden="true">▣</span> Copy Link</button>
            </div>}
      {copyNotice&&<div className="shared-copy-toast" role="status" aria-live="polite">{copyNotice}</div>}
      <div className="shared-store-filters"><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search this collection…"/><select aria-label="Filter by shoe category" value={category} onChange={e=>setCategory(e.target.value)}><option>All categories</option>{STORE_CATEGORIES.map(c=><option key={c}>{c}</option>)}</select></div>
      {products.length===0?<p className="empty-store">No available On-Hand listings found.</p>:<div className="shared-product-grid">{products.map((p,index)=><article className="shared-product-card" id={`product-${p.id}`} key={p.id}>
  <div className="shared-product-status"><span className="stock-label">✓ ON-HAND</span></div>
  <div className="shared-product-photo">{(p.images?.[0]||p.image_url)?<img src={p.images?.[0]||p.image_url||""} alt={p.title} loading={index<2?"eager":"lazy"} decoding="async" fetchPriority={index===0?"high":"auto"}/>:<span className="shared-no-photo">No product photo</span>}</div>
  <div className="shared-product-info">
    <div className="shared-product-brand">{p.brand||p.category||"Sneakers"}</div>
    <h3>{p.title}</h3>
    <div className="shared-product-size"><span className="shared-size-icon" aria-hidden="true">⌁</span><span><small>SIZE AVAILABLE</small><strong>{p.size||"Message seller"}</strong></span></div>
    <div className="shared-product-price"><strong>₱{Number(p.price).toLocaleString("en-PH")}</strong></div>
    {store.seller.messenger_url&&<a className="shared-product-message" href={store.seller.messenger_url} target="_blank" rel="noopener noreferrer" aria-label={`Message seller about ${p.title}`}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5c-5.25 0-9.5 3.86-9.5 8.63 0 2.72 1.39 5.15 3.56 6.73v3.64l3.31-1.82c.84.22 1.72.33 2.63.33 5.25 0 9.5-3.86 9.5-8.63S17.25 2.5 12 2.5Z" fill="currentColor"/><path d="m6.9 13.9 4.1-4.35 2.45 1.98 3.75-1.98-4.1 4.35-2.45-1.98-3.75 1.98Z" fill="#087cf0"/></svg><span>Message Seller</span><span className="shared-message-arrow">↗</span></a>}
  </div>
</article>)}</div>}
      <section className="shared-store-cta">
        <div className="shared-store-cta-copy">
          <h2>Want to Discover More Shoes?</h2>
          <p>Sign up for free and explore more sneaker collections from trusted sellers across the Philippines.</p>
        </div>
        <div className="shared-store-cta-actions">
          <Link href="/login" className="shared-store-cta-button shared-store-signup" style={{display:"flex",alignItems:"center",justifyContent:"space-between",width:"100%",minHeight:58,boxSizing:"border-box",padding:"12px 16px",borderRadius:15,background:"#087cf0",border:"2px solid #2797ff",color:"#fff",textDecoration:"none",fontSize:17,fontWeight:800,gap:12}}><span aria-hidden="true" style={{display:"inline-flex",alignItems:"center",justifyContent:"center",width:34,height:34,flex:"0 0 34px",fontSize:27,lineHeight:1}}>♙+</span><span style={{flex:"1 1 auto",textAlign:"left"}}>Sign Up for Free</span><span aria-hidden="true" style={{fontSize:25,lineHeight:1}}>→</span></Link>
          <Link href="/" className="shared-store-cta-button shared-store-explore" style={{display:"flex",alignItems:"center",justifyContent:"space-between",width:"100%",minHeight:58,boxSizing:"border-box",padding:"12px 16px",borderRadius:15,background:"transparent",border:"2px solid #b65cff",color:"#fff",textDecoration:"none",fontSize:17,fontWeight:800,gap:12}}><span aria-hidden="true" style={{display:"inline-flex",alignItems:"center",justifyContent:"center",width:34,height:34,flex:"0 0 34px",fontSize:27,lineHeight:1}}>⌂</span><span style={{flex:"1 1 auto",textAlign:"left"}}>Explore Marketplace</span><span aria-hidden="true" style={{fontSize:25,lineHeight:1}}>→</span></Link>
        </div>
      </section>
    </section>
    <footer>SOLE MARKET PH · Built for the sneaker community · <Link href="/">Explore Marketplace</Link></footer>
    <style jsx>{`
      .shared-store{min-height:100vh;background:radial-gradient(ellipse at 5% 3%,rgba(255,92,125,.30) 0%,transparent 36%),radial-gradient(ellipse at 96% 9%,rgba(0,211,220,.26) 0%,transparent 38%),radial-gradient(ellipse at 82% 92%,rgba(255,153,58,.22) 0%,transparent 40%),radial-gradient(ellipse at 10% 88%,rgba(130,91,255,.28) 0%,transparent 42%),linear-gradient(132deg,#21133f 0%,#38205a 34%,#172c55 68%,#073e56 100%);background-attachment:fixed;color:#f8fafc;padding:18px;box-sizing:border-box;font-family:Arial,sans-serif}
      .shared-store-header{max-width:1400px;margin:0 auto 16px;display:flex;justify-content:space-between;align-items:center;gap:12px}
      .shared-store-logo{display:flex;align-items:center;gap:10px;min-width:0;max-width:100%;color:white;text-decoration:none;font-weight:900}.shared-store-logo-mark{display:grid;place-items:center;flex:0 0 44px;width:44px;height:44px;min-width:44px;max-width:44px;overflow:hidden}.shared-store-logo-mark img{display:block!important;width:44px!important;height:44px!important;min-width:44px!important;max-width:44px!important;min-height:44px!important;max-height:44px!important;object-fit:contain!important;object-position:center!important;flex:0 0 44px!important}.shared-store-brand-copy{display:flex;flex-direction:column;gap:3px;min-width:0;line-height:1.2}.shared-store-brand-name{display:block;white-space:nowrap;font-size:16px;letter-spacing:.1px}.shared-store-logo b{color:#60a5fa}.shared-store-logo small{display:block;color:#cbd5e1;font-size:11px;font-weight:500;line-height:1.3}
      .private-badge{flex:0 0 auto;border:1px solid #a855f7;color:#e9d5ff;border-radius:12px;padding:9px 12px;font-weight:800;font-size:12px;line-height:1.25;text-align:center}
      .shared-seller-banner{max-width:1400px;margin:0 auto 20px;padding:16px 18px;border:1px solid #475569;border-radius:18px;background:linear-gradient(100deg,#171126,#0f172a);display:flex;align-items:center;gap:14px}
      .seller-avatar{width:76px;height:76px;min-width:76px;flex:0 0 76px;border-radius:50%;display:grid;place-items:center;overflow:hidden;background:#312e81;border:2px solid #a78bfa;font-size:27px;font-weight:900}.seller-avatar img{display:block;width:100%;height:100%;object-fit:cover;border-radius:50%}.shared-seller-banner h1{margin:0 0 5px;font-size:23px;line-height:1.2}.shared-seller-banner p,.shared-seller-banner small{color:#cbd5e1;margin:0;line-height:1.4}
      .shared-seller-details{min-width:0}.shared-seller-preferences{display:flex;flex-wrap:wrap;gap:7px;margin-top:10px}.shared-seller-preferences span{display:inline-flex;align-items:center;gap:5px;padding:5px 9px;border:1px solid #4ade80;border-radius:999px;background:rgba(20,83,45,.45);color:#bbf7d0;font-size:10px;font-weight:900;line-height:1.2}.shared-seller-reminder{display:block;margin-top:8px!important;color:#cbd5e1!important;font-size:11px;line-height:1.4}
      .shared-store{background-attachment:scroll}
      @media(max-width:680px){.shared-seller-banner h1{font-size:19px}.shared-seller-preferences{gap:5px;margin-top:8px}.shared-seller-preferences span{font-size:9px;padding:5px 7px}.shared-seller-reminder{font-size:10px}}
      .shared-store-content{max-width:1400px;margin:auto}.shared-store-title{display:flex;justify-content:space-between;align-items:flex-start;gap:14px;margin:0 0 13px}.shared-store-title h2{margin:0 0 5px;line-height:1.15;font-size:clamp(23px,3vw,32px)}.shared-store-title p{margin:0;color:#aebbd0;line-height:1.4;max-width:650px;font-size:14px}.shared-store-title strong{font-size:19px;color:#facc15;white-space:nowrap;padding-top:2px}
      .shared-store-filters{display:flex;align-items:stretch;gap:10px;margin-bottom:16px}.shared-store-filters input,.shared-store-filters select{min-height:48px;box-sizing:border-box;background:#111827;color:white;border:1px solid #475569;border-radius:12px;padding:11px 14px;line-height:1.3;font-size:15px}.shared-store-filters input{flex:1 1 0%;width:100%;min-width:0}.shared-store-filters select{width:260px;min-width:220px;flex:0 0 260px;cursor:pointer}
      .shared-product-grid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:11px}.shared-product-card{overflow:hidden;border:1px solid rgba(191,208,255,.32);border-radius:14px;background:rgba(13,22,48,.96);min-width:0;box-shadow:0 8px 22px rgba(5,8,28,.18)}.shared-product-photo{height:160px;background:rgba(235,238,248,.98);display:grid;place-items:center}.shared-product-photo img{width:100%;height:100%;object-fit:contain}.shared-product-info{padding:10px;display:flex;flex-direction:column;gap:5px}.shared-product-info h3{font-size:14px;line-height:1.25;margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.shared-product-info strong{font-size:17px;color:#facc15;line-height:1.2}.shared-product-info p,.shared-product-info small{margin:0;color:#cbd5e1;font-size:12px;line-height:1.3}.stock-label{align-self:flex-start;margin-top:3px;background:#15803d;color:white;border-radius:99px;padding:4px 9px;font-size:10px;font-weight:900}
      .shared-collection-share{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 0 14px;padding:10px 12px;border:1.5px solid #a855f7;border-radius:14px;background:rgba(15,23,42,.82);box-shadow:0 8px 22px rgba(5,8,28,.14)}
      .shared-collection-share-copy{display:flex;align-items:center;gap:10px;min-width:0}.shared-link-icon{display:grid;place-items:center;width:34px;height:34px;flex:0 0 34px;border-radius:10px;background:rgba(168,85,247,.18);color:#e9d5ff;font-size:22px;font-weight:900}.shared-collection-share-copy div{display:flex;flex-direction:column;gap:3px;min-width:0}.shared-collection-share-copy strong{font-size:14px;line-height:1.2}.shared-collection-share-copy small{font-size:11px;line-height:1.3;color:#cbd5e1}
      .shared-copy-collection,.shared-copy-product{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:40px;padding:8px 13px;border:1px solid #a855f7;border-radius:10px;background:#7e22ce;color:white;font-size:12px;font-weight:900;white-space:nowrap;cursor:pointer}.shared-copy-collection:hover{background:#6b21a8}.shared-copy-product{width:100%;margin-top:7px;background:transparent;color:#f3e8ff;border-width:1.5px}.shared-copy-product:hover{background:rgba(168,85,247,.18)}
      .shared-copy-toast{position:fixed;z-index:30;left:50%;bottom:22px;transform:translateX(-50%);max-width:calc(100vw - 28px);padding:11px 16px;border:1px solid #22c55e;border-radius:12px;background:#052e24;color:#f0fdf4;box-shadow:0 10px 30px rgba(0,0,0,.35);font-size:13px;font-weight:800;text-align:center}
      .shared-product-message{display:flex;align-items:center;justify-content:center;gap:7px;width:100%;min-height:39px;box-sizing:border-box;margin-top:7px;padding:8px 9px;border-radius:9px;background:#087cf0;color:#fff;text-decoration:none;font-size:12px;font-weight:800;line-height:1.2}.shared-product-message svg{width:18px;height:18px;flex:0 0 18px}.shared-message-arrow{font-size:15px;line-height:1}
      .shared-store-cta{margin:18px 0 10px;padding:22px;border:1.5px solid #b65cff;border-radius:24px;background:rgba(35,20,67,.94);display:flex;flex-direction:column;align-items:stretch;gap:20px;box-shadow:0 12px 30px rgba(5,8,28,.16)}.shared-store-cta-copy{display:flex;flex-direction:column;gap:10px}.shared-store-cta h2{margin:0;font-size:clamp(22px,3vw,32px);line-height:1.18;font-weight:850}.shared-store-cta p{margin:0;color:#d5d3e8;line-height:1.5;max-width:850px;font-size:clamp(14px,1.7vw,18px)}.shared-store-cta-actions{display:flex;flex-direction:column;gap:12px}.shared-store .shared-store-cta-button{display:grid!important;grid-template-columns:42px minmax(0,1fr) 30px!important;flex-direction:row!important;align-items:center!important;justify-content:stretch!important;gap:12px!important;width:100%!important;min-height:64px!important;box-sizing:border-box!important;padding:12px 18px!important;border-radius:18px!important;text-decoration:none!important;color:#fff!important;font-size:clamp(16px,2vw,21px)!important;font-weight:850!important;white-space:normal!important;line-height:1.2!important;transition:transform .15s ease,background .15s ease}.shared-store .shared-store-cta-button:hover{transform:translateY(-1px)}.shared-store .shared-store-cta-button svg{display:block!important;width:32px!important;height:32px!important;min-width:32px!important;min-height:32px!important;max-width:32px!important;max-height:32px!important;flex:none!important;justify-self:center!important;align-self:center!important}.shared-store .shared-store-cta-button span{display:block!important;min-width:0!important;text-align:left!important}.shared-store .shared-store-cta-button b{display:block!important;font-size:28px!important;font-weight:500!important;justify-self:center!important;line-height:1!important}.shared-store-cta .shared-store-signup{background:#087cf0;border:2px solid #2797ff}.shared-store-cta .shared-store-explore{background:transparent;border:2px solid #b65cff}.messenger-contact{display:none!important}
      footer{max-width:1400px;margin:18px auto 0;color:#94a3b8;font-size:12px}footer a{color:#93c5fd}
      .shared-store-state{min-height:100vh;background:linear-gradient(132deg,#21133f 0%,#38205a 34%,#172c55 68%,#073e56 100%);color:white;display:grid;place-content:center;text-align:center;padding:24px;box-sizing:border-box}.shared-store-state a{color:#93c5fd}
      .empty-store{margin:0 0 18px;padding:22px 16px;border:1px solid #334155;border-radius:14px;background:#0f172a;text-align:center;color:#cbd5e1;line-height:1.5}
      @media(max-width:1100px){.shared-product-grid{grid-template-columns:repeat(4,minmax(0,1fr))}}
      @media(max-width:680px){
        .shared-store{padding:14px 14px 18px}
        .shared-store-header{align-items:center;gap:8px;margin-bottom:15px}
        .shared-store-logo{gap:8px}
        .shared-store-logo-mark{flex-basis:38px;width:38px;height:38px;min-width:38px;max-width:38px}
        .shared-store-logo-mark img{width:38px!important;height:38px!important;min-width:38px!important;max-width:38px!important;min-height:38px!important;max-height:38px!important;flex-basis:38px!important}
        .shared-store-brand-name{font-size:14px;letter-spacing:0}
        .shared-store-logo small{font-size:10px}
        .private-badge{font-size:10px;padding:7px 8px;max-width:100px}
        .shared-seller-banner{padding:13px 14px;margin-bottom:18px;gap:11px;border-radius:16px}
        .seller-avatar{width:66px;height:66px;min-width:66px;flex-basis:66px;font-size:24px}
        .shared-seller-banner h1{font-size:19px;margin-bottom:4px}
        .shared-seller-banner p{font-size:13px;line-height:1.4}
        .shared-seller-banner small{font-size:12px}
        .shared-store-title{align-items:flex-start;gap:8px;margin-bottom:11px}
        .shared-store-title h2{font-size:24px;margin-bottom:4px}
        .shared-store-title p{font-size:13px;line-height:1.35}
        .shared-store-title strong{font-size:16px}
        .shared-collection-share{gap:8px;padding:9px 10px;margin-bottom:12px}
        .shared-collection-share-copy{gap:8px}.shared-link-icon{width:30px;height:30px;flex-basis:30px;font-size:19px}
        .shared-collection-share-copy strong{font-size:12px}.shared-collection-share-copy small{font-size:10px}
        .shared-copy-collection{min-height:38px;padding:7px 10px;font-size:11px}
        .shared-copy-product{min-height:36px;padding:7px 6px;font-size:10px}
        .shared-copy-toast{bottom:16px;font-size:12px}
        .shared-store-filters{flex-direction:row;align-items:stretch;gap:8px;margin-bottom:13px}
        .shared-store-filters input,.shared-store-filters select{min-height:44px;padding:10px 11px;font-size:13px;border-radius:11px}
        .shared-store-filters input{flex:1 1 58%;width:58%}
        .shared-store-filters select{flex:0 1 42%;width:42%;min-width:0}
        .shared-product-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
        .shared-product-card{border-radius:13px}
        .shared-product-photo{height:clamp(112px,34vw,150px)}
        .shared-product-info{padding:9px;gap:4px}
        .shared-product-info h3{font-size:13px;line-height:1.2}
        .shared-product-info strong{font-size:16px}
        .shared-product-info p,.shared-product-info small{font-size:11px}
        .stock-label{font-size:9px;padding:4px 8px}
        .shared-store-cta{margin-top:16px;padding:17px;border-radius:20px;gap:16px}
        .shared-store-cta h2{font-size:22px}
        .shared-store-cta p{font-size:14px}
        .shared-store-cta-actions{gap:10px}
        .shared-store-cta-button{min-height:58px;padding:10px 12px!important;grid-template-columns:36px 1fr 24px;gap:10px;font-size:16px;border-radius:15px!important}
        .shared-store-cta-button svg{width:28px;height:28px}
        .shared-store-cta-button b{font-size:25px}
      }

      /* Premium seller profile panel: stronger hierarchy, balanced spacing and consistent marketplace colors. */
      .shared-seller-banner{position:relative;max-width:1400px;margin:0 auto 22px;padding:22px 24px 18px;border:1.5px solid rgba(167,139,250,.72);border-radius:24px;background:linear-gradient(115deg,rgba(27,20,54,.98) 0%,rgba(15,23,48,.98) 58%,rgba(26,35,76,.98) 100%);box-shadow:0 12px 30px rgba(5,8,28,.2),inset 0 1px 0 rgba(255,255,255,.07);display:grid;grid-template-columns:104px minmax(0,1fr);align-items:center;column-gap:20px;row-gap:15px}
      .seller-avatar{width:100px;height:100px;min-width:100px;flex:0 0 100px;border:3px solid #a78bfa;box-shadow:0 0 0 5px rgba(139,92,246,.13),0 8px 22px rgba(0,0,0,.22);background:linear-gradient(135deg,#312e81,#1d4ed8)}
      .shared-seller-details{min-width:0;display:flex;flex-direction:column;align-items:flex-start;gap:0}
      .shared-seller-eyebrow{display:inline-flex;align-items:center;margin:0 0 5px;color:#c4b5fd;font-size:10px;line-height:1.2;font-weight:900;letter-spacing:1.15px}
      .shared-seller-banner h1{margin:0 0 7px;font-size:clamp(22px,3vw,29px);line-height:1.15;letter-spacing:-.35px;font-weight:900;color:#fff;overflow-wrap:anywhere}
      .shared-seller-banner p{display:flex;align-items:center;flex-wrap:wrap;gap:5px;margin:0;color:#dbe4f4;font-size:15px;line-height:1.4}
      .shared-seller-banner p [aria-hidden="true"]{color:#c084fc;font-size:19px;font-weight:900}
      .shared-seller-dot{color:#8b9bb5}.shared-seller-collection-tag{color:#c4b5fd;font-size:12px;font-weight:750}
      .shared-seller-bio{display:block;margin-top:8px;color:#cbd5e1;font-size:13px;line-height:1.45}
      .shared-seller-preferences{display:flex;flex-wrap:wrap;gap:9px;margin-top:13px}
      .shared-seller-preferences span{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:34px;padding:7px 12px;border:1px solid rgba(74,222,128,.72);border-radius:999px;background:rgba(20,83,45,.36);color:#bbf7d0;font-size:11px;font-weight:900;line-height:1.2;letter-spacing:.15px}
      .shared-seller-reminder{grid-column:1 / -1;display:flex!important;align-items:flex-start;gap:9px;margin:0!important;padding:12px 14px;border:1px solid rgba(148,163,184,.22);border-radius:13px;background:rgba(8,15,34,.45);color:#d2dbea!important;font-size:12px!important;line-height:1.45!important}
      .shared-seller-reminder [aria-hidden="true"]{flex:0 0 auto;color:#c4b5fd;font-size:17px;line-height:1}
      @media(max-width:680px){
        .shared-seller-banner{grid-template-columns:76px minmax(0,1fr);column-gap:13px;row-gap:12px;padding:17px 15px 14px;margin-bottom:19px;border-radius:20px}
        .seller-avatar{width:74px;height:74px;min-width:74px;flex-basis:74px;border-width:2px;box-shadow:0 0 0 4px rgba(139,92,246,.12),0 6px 16px rgba(0,0,0,.2)}
        .shared-seller-eyebrow{font-size:9px;letter-spacing:.95px;margin-bottom:4px}
        .shared-seller-banner h1{font-size:20px;margin-bottom:5px;line-height:1.16}
        .shared-seller-banner p{font-size:12px;line-height:1.35;gap:4px}
        .shared-seller-banner p [aria-hidden="true"]{font-size:16px}
        .shared-seller-collection-tag{font-size:10px}.shared-seller-bio{font-size:11px;margin-top:6px}
        .shared-seller-preferences{gap:6px;margin-top:9px}
        .shared-seller-preferences span{min-height:30px;padding:6px 9px;font-size:9px}
        .shared-seller-reminder{padding:10px 11px;font-size:10px!important;line-height:1.4!important}
      }
      @media(max-width:380px){
        .shared-seller-banner{grid-template-columns:64px minmax(0,1fr);column-gap:10px;padding:14px 12px}
        .seller-avatar{width:62px;height:62px;min-width:62px;flex-basis:62px}
        .shared-seller-banner h1{font-size:18px}.shared-seller-banner p{font-size:11px}
        .shared-seller-preferences span{font-size:8px;padding:5px 7px}
      }

      @media(max-width:360px){
        .shared-store{padding-left:11px;padding-right:11px}
        .shared-store-brand-name{font-size:13px}
        .shared-store-logo small{font-size:9px}
        .private-badge{max-width:88px;padding:6px}
        .shared-product-info h3{font-size:12px}
        .shared-product-info strong{font-size:15px}
      }
/* Simple premium product cards inspired by the approved reference. */
      .shared-product-card{display:flex!important;flex-direction:column!important;gap:0!important;overflow:hidden!important;border:1px solid rgba(167,139,250,.42)!important;border-radius:17px!important;background:#f8f9ff!important;color:#111827!important;box-shadow:0 7px 20px rgba(5,8,28,.2)!important}
      .shared-product-status{display:flex;align-items:center;min-height:35px;padding:8px 11px 5px;background:#f8f9ff;box-sizing:border-box}
      .shared-product-card .stock-label{display:inline-flex;align-items:center;align-self:auto;margin:0;padding:5px 10px;border-radius:999px;background:#facc15;color:#172033;font-size:10px;font-weight:900;line-height:1.1;letter-spacing:.2px}
      .shared-product-photo{height:auto!important;aspect-ratio:1.24 / 1!important;min-height:0!important;width:100%;padding:4px 8px;box-sizing:border-box;overflow:hidden;display:flex!important;align-items:center!important;justify-content:center!important;background:#f8f9ff!important}
      .shared-product-photo img{display:block;width:100%;height:100%;max-width:100%;max-height:100%;object-fit:contain!important;object-position:center!important}
      .shared-product-info{display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:7px!important;padding:0 11px 11px!important;background:#f8f9ff!important;color:#111827!important;opacity:1!important}
      .shared-product-brand{margin:0 -11px!important;padding:6px 11px!important;background:linear-gradient(90deg,#31205d,#7950b8 72%,#eee8ff)!important;color:#fff!important;font-size:10px!important;font-weight:900!important;line-height:1.2!important;letter-spacing:.55px!important;text-transform:uppercase}
      .shared-product-info h3{display:block!important;position:relative!important;min-height:0!important;height:auto!important;margin:2px 0 3px!important;padding:0!important;color:#111827!important;-webkit-text-fill-color:#111827!important;opacity:1!important;visibility:visible!important;font-size:15px!important;font-weight:850!important;line-height:1.3!important;white-space:normal!important;overflow:visible!important;text-overflow:clip!important}
      .shared-product-size{display:flex!important;align-items:center!important;gap:8px!important;min-width:0!important;min-height:54px!important;padding:8px!important;border:1px solid #d6d9e7!important;border-radius:10px!important;background:#fff!important;color:#273449!important;opacity:1!important}
      .shared-size-icon{flex:0 0 auto!important;color:#56318d!important;-webkit-text-fill-color:#56318d!important;font-size:19px!important;font-weight:900!important;line-height:1!important}
      .shared-product-size>span:last-child{display:flex!important;flex-direction:column!important;gap:3px!important;min-width:0!important}
      .shared-product-size small{display:block!important;margin:0!important;color:#64748b!important;-webkit-text-fill-color:#64748b!important;font-size:8px!important;font-weight:850!important;line-height:1.2!important;letter-spacing:.55px!important;opacity:1!important}
      .shared-product-size strong{display:block!important;color:#1e293b!important;-webkit-text-fill-color:#1e293b!important;font-size:12px!important;font-weight:800!important;line-height:1.3!important;overflow-wrap:anywhere!important;opacity:1!important}
      .shared-product-price{margin:0 -11px!important;padding:8px 11px!important;background:linear-gradient(100deg,#21163d 0%,#453078 78%,#8554c7 100%)!important}
      .shared-product-price strong{display:block!important;color:#facc15!important;-webkit-text-fill-color:#facc15!important;font-size:20px!important;font-weight:950!important;line-height:1.1!important;opacity:1!important}
      .shared-product-message{min-height:40px!important;margin:0!important;padding:8px 10px!important;border-radius:10px!important;background:#087cf0!important;color:#fff!important;font-size:12px!important;font-weight:850!important;line-height:1.2!important}
      .shared-product-message svg{width:19px!important;height:19px!important;flex:0 0 19px!important}
      @media(max-width:680px){
        .shared-product-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:10px!important}
        .shared-product-card{border-radius:15px!important}
        .shared-product-status{min-height:32px;padding:7px 9px 4px}
        .shared-product-card .stock-label{font-size:9px;padding:5px 8px}
        .shared-product-photo{aspect-ratio:1.16 / 1!important;padding:3px 5px}
        .shared-product-info{padding:0 9px 9px!important;gap:6px!important;background:#f8f9ff!important;color:#111827!important}
        .shared-product-brand{margin:0 -9px;padding:5px 9px;font-size:9px}
        .shared-product-info h3{font-size:13px!important;min-height:0!important;margin:2px 0 3px!important;color:#111827!important;-webkit-text-fill-color:#111827!important}
        .shared-product-size{padding:7px!important;gap:6px!important;background:#fff!important}
        .shared-product-size small{font-size:7px!important;color:#64748b!important;-webkit-text-fill-color:#64748b!important}.shared-product-size strong{font-size:10px!important;color:#1e293b!important;-webkit-text-fill-color:#1e293b!important}
        .shared-product-price{margin:0 -9px!important;padding:7px 9px!important}.shared-product-price strong{font-size:17px!important;color:#facc15!important;-webkit-text-fill-color:#facc15!important}
        .shared-product-message{min-height:37px!important;font-size:10px!important;gap:5px!important}
        .shared-product-message svg{width:17px!important;height:17px!important;flex-basis:17px!important}
      }
      @media(max-width:360px){.shared-product-grid{gap:8px!important}.shared-product-info h3{font-size:12px!important}.shared-product-price strong{font-size:16px}.shared-product-message{font-size:9px!important}}
    `}
      </style>
  </main>;
}
