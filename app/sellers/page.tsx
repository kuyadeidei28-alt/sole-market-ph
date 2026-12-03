"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

type Seller = {
  seller_id: string;
  display_name: string | null;
  location: string | null;
  bio: string | null;
  messenger_url: string | null;
  product_count: number;
  latest_listing: string | null;
};

export default function SellerDirectoryPage() {
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    async function load() {
      if (!supabase) { setError("Supabase connection unavailable."); setLoading(false); return; }
      const { data, error: rpcError } = await supabase.rpc("public_seller_directory");
      if (!alive) return;
      if (rpcError) setError(rpcError.message);
      else setSellers((data || []) as Seller[]);
      setLoading(false);
    }
    void load();
    return () => { alive = false; };
  }, []);

  const filtered = useMemo(() => sellers.filter(s =>
    `${s.display_name || ""} ${s.location || ""} ${s.bio || ""}`.toLowerCase().includes(query.toLowerCase())
  ), [sellers, query]);

  return <>
    <header className="top sellers-directory-header">
      <Link className="brand" href="/">SOLE MARKET PH</Link>
      <nav><Link href="/">Marketplace</Link><Link href="/login">Seller Login</Link><Link className="btn" href="/seller">Post a Product</Link></nav>
    </header>
    <main className="sellers-directory-page">
      <section className="hero sellers-directory-hero">
        <h1>Discover Marketplace Sellers</h1>
        <p>Explore sellers with approved listings, learn about their stores, and connect directly through Messenger.</p>
        <input aria-label="Search sellers" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search by seller name, location, or store..." />
      </section>
      <div className="sellers-directory-section-heading"><h2>Marketplace Sellers</h2><span>{filtered.length} {filtered.length === 1 ? "seller" : "sellers"}</span></div>
      {error && <p className="notice" role="alert">{error}</p>}
      {loading ? <p className="sellers-directory-state">Loading marketplace sellers…</p> : filtered.length === 0 ? <section className="panel sellers-directory-empty"><h3>No sellers found</h3><p className="muted">Try another name or location. Sellers appear here when they have approved listings and a public profile.</p></section> :
        <div className="grid sellers-directory-grid">
          {filtered.map(s => <article className="card sellers-directory-card" key={s.seller_id}>
            <h3 className="sellers-directory-name">{s.display_name || "Marketplace Seller"}</h3>
            <p className="muted">{s.location || "Location not listed"}</p>
            <p>{s.bio || "Part of the SOLE MARKET PH marketplace."}</p>
            <p><strong>{Number(s.product_count)} approved listings</strong></p>
            {s.latest_listing && <p className="muted">Latest listing: {new Date(s.latest_listing).toLocaleDateString()}</p>}
            {s.messenger_url ? <a className="btn" href={s.messenger_url} target="_blank" rel="noopener noreferrer">Contact Seller</a> : <p className="muted">Seller contact details are not available yet.</p>}
          </article>)}
        </div>
      }
    </main>
  </>;
}
