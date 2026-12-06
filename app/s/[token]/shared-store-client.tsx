"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

type StoreProduct = { id:string; title:string; brand:string|null; category:string|null; size:string|null; price:number; description:string|null; image_url:string|null; images:string[] };
export type StoreData = { seller:{display_name:string;location:string|null;bio:string|null;messenger_url:string|null;avatar_url?:string|null}; expires_at:string; products:StoreProduct[] };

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

export default function SharedStoreClient({ token, sellerId, initialStore, initialError }: { token:string; sellerId?:string; initialStore:StoreData|null; initialError:string }) {
  const [store,setStore]=useState<StoreData|null>(initialStore);
  const [loading,setLoading]=useState(!initialStore && !initialError);
  const [query,setQuery]=useState("");
  const [category,setCategory]=useState("All categories");
  const [error,setError]=useState(initialError);
  const [authRequired,setAuthRequired]=useState(false);
  useEffect(()=>{
    if(initialStore || initialError){setLoading(false);return;}
    let active=true;
    async function load(){
      try {
        if(!supabase){if(active){setError("Store connection is unavailable. Please try again later.");setLoading(false);}return;}
        const {data:authData,error:authError}=await supabase.auth.getSession();
        if(authError)throw authError;
        if(!authData.session?.user){if(active){setAuthRequired(true);setLoading(false);}return;}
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
  if(loading)return <main className="shared-store-state">Loading private collection…</main>;
  if(authRequired)return <main className="shared-store-state"><h1>Sign in to view this stock</h1><p>This private seller collection is available only to registered SOLE MARKET PH buyers. Please sign up or log in to continue.</p><Link href={`/login?redirect=${encodeURIComponent(`/s/${token}`)}`}>Sign Up / Log In</Link><p><Link href="/">Back to SOLE MARKET PH</Link></p></main>;
  if(error||!store)return <main className="shared-store-state"><h1>Private collection unavailable</h1><p>{error}</p><Link href="/">Visit SOLE MARKET PH</Link></main>;
  return <main className="shared-store">
    <header className="shared-store-header"><Link href="/" className="shared-store-logo"><span className="shared-store-logo-mark"><img src="/sole-market-logo.svg" alt="SOLE MARKET PH" /></span><span className="shared-store-brand-copy"><span className="shared-store-brand-name">SOLE MARKET <b>PH</b></span><small>Built for the sneaker community</small></span></Link><span className="private-badge">🔒 Private Collection</span></header>
    <section className="shared-seller-banner"><div className="seller-avatar">{store.seller.avatar_url?<img src={store.seller.avatar_url} alt={`${store.seller.display_name} profile`} />:<span>{store.seller.display_name.slice(0,1).toUpperCase()}</span>}</div><div><h1>{store.seller.display_name}</h1><p>{store.seller.location||"Sneaker seller"} · Shared collection</p>{store.seller.bio&&<small>{store.seller.bio}</small>}</div></section>
    <section className="shared-store-content">
      <div className="shared-store-title"><div><h2>Available On-Hand</h2><p>Browse this Silver member’s currently approved available stock.</p></div><strong>{products.length} pairs</strong></div>
      <div className="shared-store-filters"><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search this collection…"/><select aria-label="Filter by shoe category" value={category} onChange={e=>setCategory(e.target.value)}><option>All categories</option>{STORE_CATEGORIES.map(c=><option key={c}>{c}</option>)}</select></div>
      {products.length===0?<p className="empty-store">No available On-Hand listings found.</p>:<div className="shared-product-grid">{products.map(p=><article className="shared-product-card" key={p.id}><div className="shared-product-photo">{(p.images?.[0]||p.image_url)?<img src={p.images?.[0]||p.image_url||""} alt={p.title}/>:<span className="shared-no-photo">No product photo</span>}</div><div className="shared-product-info"><h3>{p.title}</h3><strong>₱{Number(p.price).toLocaleString("en-PH")}</strong><p>{p.brand||p.category||"Sneakers"}</p><small>Sizes: {p.size||"Message seller"}</small><span className="stock-label">ON-HAND</span></div></article>)}</div>}
      <section className="shared-store-cta"><div><h2>Want to explore more?</h2><p>You are viewing a private stock link shared by a Silver member. Keep your SOLE MARKET PH account signed in to view this collection.</p></div><Link href="/login">Account</Link></section>
      {store.seller.messenger_url&&<a className="messenger-contact" href={store.seller.messenger_url} target="_blank" rel="noreferrer">Message seller on Messenger</a>}
    </section>
    <footer>SOLE MARKET PH · Built for the sneaker community · <Link href="/">Explore Marketplace</Link></footer>
    <style jsx>{`
      .shared-store{min-height:100vh;background:radial-gradient(ellipse at 5% 3%,rgba(255,92,125,.34) 0%,transparent 36%),radial-gradient(ellipse at 96% 9%,rgba(0,211,220,.30) 0%,transparent 38%),radial-gradient(ellipse at 82% 92%,rgba(255,153,58,.26) 0%,transparent 40%),radial-gradient(ellipse at 10% 88%,rgba(130,91,255,.30) 0%,transparent 42%),linear-gradient(132deg,#21133f 0%,#38205a 34%,#172c55 68%,#073e56 100%);background-attachment:fixed;color:#f8fafc;padding:22px;box-sizing:border-box;font-family:Arial,sans-serif}
      .shared-store-header{max-width:1400px;margin:0 auto 20px;display:flex;justify-content:space-between;align-items:center;gap:12px}
      .shared-store-logo{display:flex;align-items:center;gap:11px;min-width:0;max-width:100%;color:white;text-decoration:none;font-weight:900}.shared-store-logo-mark{display:grid;place-items:center;flex:0 0 44px;width:44px;height:44px;min-width:44px;max-width:44px;overflow:hidden}.shared-store-logo-mark img{display:block!important;width:44px!important;height:44px!important;min-width:44px!important;max-width:44px!important;min-height:44px!important;max-height:44px!important;object-fit:contain!important;object-position:center!important;flex:0 0 44px!important}.shared-store-brand-copy{display:flex;flex-direction:column;gap:4px;min-width:0;line-height:1.2}.shared-store-brand-name{display:block;white-space:nowrap;font-size:16px;letter-spacing:.1px}.shared-store-logo b{color:#60a5fa}.shared-store-logo small{display:block;color:#cbd5e1;font-size:11px;font-weight:500;line-height:1.35}
      .private-badge{flex:0 0 auto;border:1px solid #a855f7;color:#e9d5ff;border-radius:12px;padding:9px 12px;font-weight:800;font-size:12px;line-height:1.25;text-align:center}
      .shared-seller-banner{max-width:1400px;margin:0 auto 26px;padding:22px;border:1px solid #475569;border-radius:18px;background:linear-gradient(100deg,#171126,#0f172a);display:flex;align-items:center;gap:16px}
      .seller-avatar{width:88px;height:88px;min-width:88px;flex:0 0 88px;border-radius:50%;display:grid;place-items:center;overflow:hidden;background:#312e81;border:2px solid #a78bfa;font-size:30px;font-weight:900}.seller-avatar img{display:block;width:100%;height:100%;object-fit:cover;border-radius:50%}.shared-seller-banner h1{margin:0 0 6px;font-size:26px}.shared-seller-banner p,.shared-seller-banner small{color:#cbd5e1;margin:0;line-height:1.5}
      .shared-store-content{max-width:1400px;margin:auto}.shared-store-title{display:flex;justify-content:space-between;align-items:flex-start;gap:18px;margin:0 0 18px}.shared-store-title h2{margin:0 0 8px;line-height:1.15}.shared-store-title p{margin:0;color:#94a3b8;line-height:1.5;max-width:520px}.shared-store-title strong{font-size:19px;color:#facc15;white-space:nowrap;padding-top:2px}
      .shared-store-filters{display:flex;gap:12px;margin-bottom:22px}.shared-store-filters input,.shared-store-filters select{min-height:50px;box-sizing:border-box;background:#111827;color:white;border:1px solid #475569;border-radius:12px;padding:13px 15px;line-height:1.35}.shared-store-filters input{flex:1 1 0%;width:100%;min-width:0}.shared-store-filters select{width:260px;min-width:220px;flex:0 0 260px;cursor:pointer}
      .shared-product-grid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:12px}.shared-product-card{overflow:hidden;border:1px solid rgba(191,208,255,.28);border-radius:13px;background:rgba(13,22,48,.94);min-width:0;box-shadow:0 10px 26px rgba(5,8,28,.20)}.shared-product-photo{height:150px;background:rgba(221,226,255,.94);display:grid;place-items:center}.shared-product-photo img{width:100%;height:100%;object-fit:contain}.shared-product-info{padding:11px;display:flex;flex-direction:column;gap:5px}.shared-product-info h3{font-size:14px;margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.shared-product-info strong{font-size:17px}.shared-product-info p,.shared-product-info small{margin:0;color:#cbd5e1;font-size:12px}.stock-label{align-self:flex-start;margin-top:4px;background:#15803d;color:white;border-radius:99px;padding:4px 9px;font-size:10px;font-weight:900}
      .shared-store-cta{margin:22px 0 12px;padding:22px;border:1px solid rgba(231,180,255,.55);border-radius:16px;background:rgba(35,20,67,.92);display:flex;justify-content:space-between;align-items:center;gap:16px}.shared-store-cta h2{margin:0 0 9px;line-height:1.2}.shared-store-cta p{margin:0;color:#cbd5e1;line-height:1.6;max-width:680px}.shared-store-cta a,.messenger-contact{display:inline-flex;background:#6d28d9;color:white;text-decoration:none;padding:12px 17px;border-radius:10px;font-weight:800;white-space:nowrap}.messenger-contact{background:#087cf0;margin-bottom:20px}
      footer{max-width:1400px;margin:20px auto 0;color:#94a3b8;font-size:12px}footer a{color:#93c5fd}
      .shared-store-state{min-height:100vh;background:linear-gradient(132deg,#21133f 0%,#38205a 34%,#172c55 68%,#073e56 100%);color:white;display:grid;place-content:center;text-align:center;padding:24px;box-sizing:border-box}.shared-store-state a{color:#93c5fd}
      .empty-store{margin:0 0 20px;padding:24px 18px;border:1px solid #334155;border-radius:14px;background:#0f172a;text-align:center;color:#cbd5e1;line-height:1.5}
      @media(max-width:1100px){.shared-product-grid{grid-template-columns:repeat(4,minmax(0,1fr))}}
      @media(max-width:680px){.shared-store{padding:18px 16px}.shared-store-header{align-items:center;gap:10px;margin-bottom:22px}.shared-store-brand-name{font-size:14px}.shared-store-logo{gap:8px}.private-badge{font-size:10px;padding:8px 9px;max-width:105px}.shared-seller-banner{padding:18px;margin-bottom:26px;gap:14px}.seller-avatar{width:76px;height:76px;min-width:76px;flex-basis:76px;font-size:27px}.shared-seller-banner h1{font-size:21px;margin-bottom:7px}.shared-seller-banner p{line-height:1.5}.shared-store-title{align-items:flex-start;gap:10px;margin-bottom:17px}.shared-store-title h2{font-size:25px}.shared-store-title p{font-size:14px}.shared-store-title strong{font-size:17px}.shared-store-filters{flex-direction:column;gap:10px;margin-bottom:20px}.shared-store-filters input,.shared-store-filters select{width:100%;min-width:0;flex:1 1 auto}.shared-product-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}.shared-product-photo{height:125px}.shared-product-info{padding:9px}.shared-store-cta{display:block}.shared-store-cta a{margin-top:12px}.shared-store-logo-mark{flex-basis:34px;width:34px;height:34px;min-width:34px;max-width:34px}.shared-store-logo-mark img{width:34px!important;height:34px!important;min-width:34px!important;max-width:34px!important;min-height:34px!important;max-height:34px!important;flex-basis:34px!important}}
    `}</style>
  </main>;
}
