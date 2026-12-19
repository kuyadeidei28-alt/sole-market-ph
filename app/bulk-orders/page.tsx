"use client";

import Link from "next/link";
import { useState } from "react";

const CATEGORIES = ["All Bulk Orders", "Sneakers", "Runners", "Slides", "Casual", "Others"];

export default function BulkOrdersPage() {
  const [category, setCategory] = useState("All Bulk Orders");
  const [query, setQuery] = useState("");

  const hasApprovedOffers = false;
  const searchActive = query.trim().length > 0;
  const emptyTitle = searchActive || category !== "All Bulk Orders"
    ? "No matching bulk offers yet"
    : "Approved bulk offers are coming soon";

  return (
    <main className="bulk-market-page">
      <div className="bulk-market-topbar">
        <Link href="/" className="bulk-market-back">← Back to Marketplace</Link>
        <span className="bulk-market-top-label">SOLE MARKET PH · WHOLESALE</span>
      </div>

      <section className="bulk-market-hero">
        <div className="bulk-market-hero-copy">
          <span className="bulk-market-eyebrow">SOLE MARKET PH EXCLUSIVE</span>
          <h1>BULK <span>ORDERS</span></h1>
          <p>Wholesale deals • Bulk buying • Approved suppliers only. Discover larger-quantity offers from trusted marketplace suppliers.</p>
          <div className="bulk-market-trust-row">
            <span>✓ Approved Sellers</span>
            <span>▦ Wholesale Deals</span>
            <span>✓ Verified Suppliers</span>
          </div>
        </div>
        <div className="bulk-market-hero-art" aria-hidden="true">
          <div className="bulk-market-box bulk-market-box-one">SM</div>
          <div className="bulk-market-box bulk-market-box-two">SM</div>
          <div className="bulk-market-box bulk-market-box-three">SM</div>
        </div>
      </section>

      <section className="bulk-market-content">
        <div className="bulk-market-heading">
          <span className="bulk-market-kicker">WHOLESALE MARKETPLACE</span>
          <h2>Find Bulk Suppliers</h2>
          <p>Explore wholesale offers from suppliers approved by SOLE MARKET PH.</p>
        </div>

        <div className="bulk-market-search-row">
          <label className="bulk-market-search">
            <span aria-hidden="true">⌕</span>
            <input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search bulk orders, brands, or models..." aria-label="Search bulk orders, brands, or models" />
            {query && <button type="button" onClick={() => setQuery("")} aria-label="Clear search">×</button>}
          </label>
          <span className="bulk-market-filter-note">Approved supplier offers only</span>
        </div>

        <div className="bulk-market-categories" aria-label="Bulk order categories">
          {CATEGORIES.map(item => (
            <button key={item} type="button" className={category === item ? "is-active" : ""} onClick={() => setCategory(item)} aria-pressed={category === item}>{item}</button>
          ))}
        </div>

        <div className="bulk-market-results-head">
          <div className="bulk-market-results-title">
            <strong>{hasApprovedOffers ? "Approved Offers" : "Supplier Offers"}</strong>
            <span>Verified wholesale listings from approved suppliers.</span>
          </div>
          <span className="bulk-market-zero">0 approved offers</span>
        </div>

        <section className="bulk-market-empty" aria-live="polite">
          <div className="bulk-market-empty-icon" aria-hidden="true">▣</div>
          <span className="bulk-market-empty-tag">COMING SOON</span>
          <h3>{emptyTitle}</h3>
          <p>We’re preparing this space for approved wholesale suppliers. Bulk offers will appear here after they pass SOLE MARKET PH’s review.</p>
          <Link href="/seller" className="bulk-market-seller-cta">Become a Supplier <span>↗</span></Link>
          <small>Regular on-hand marketplace listings remain separate.</small>
        </section>

        <div className="bulk-market-footer-note">
          <span>✓</span> Supplier access is reviewed by SOLE MARKET PH to help keep wholesale offers reliable.
        </div>
      </section>
    </main>
  );
}
