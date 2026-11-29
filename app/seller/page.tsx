
"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

export default function Seller() {
  const [title, setTitle] = useState("");
  const [brand, setBrand] = useState("");
  const [category, setCategory] = useState("Sneakers");
  const [size, setSize] = useState("");
  const [price, setPrice] = useState("");
  const [description, setDescription] = useState("");
  const [messenger, setMessenger] = useState("");
  const [seller, setSeller] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [signedInEmail, setSignedInEmail] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!supabase) {
      setAuthChecked(true);
      return;
    }

    let alive = true;

    async function loadSellerProfile(userId: string) {
      const { data } = await supabase!
        .from("profiles")
        .select("display_name,messenger_url")
        .eq("id", userId)
        .maybeSingle();
      if (!alive || !data) return;
      setSeller(current => current || data.display_name || "");
      setMessenger(current => current || data.messenger_url || "");
    }

    // Read the existing session when this page opens, then keep the page's
    // signed-in indicator synchronized with Supabase auth changes.
    void supabase.auth.getSession().then(({ data }) => {
      if (!alive) return;
      const user = data.session?.user;
      setSignedInEmail(user?.email || null);
      setAuthChecked(true);
      if (user) void loadSellerProfile(user.id);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!alive) return;
      const user = session?.user;
      setSignedInEmail(user?.email || null);
      if (user) void loadSellerProfile(user.id);
    });

    return (
    <>
      <header className="top listing-top">
        <Link className="brand" href="/"><span className="listing-brand-mark">SM</span><span>SOLE <b>MARKET PH</b></span></Link>
        <nav>
          <Link href="/">Marketplace</Link>
          <Link href={signedInEmail ? "/dashboard" : "/login"}>{signedInEmail ? "Seller Dashboard" : "Seller Login"}</Link>
        </nav>
      </header>

      <main className="listing-page">
        <section className="listing-hero">
          <div className="listing-hero-copy">
            <span className="listing-eyebrow">SELLER CENTER</span>
            <h1>Post a <span>Shoe Listing</span></h1>
            <p>Showcase your sneakers, runners, slides, and casual shoes to buyers across the Philippines.</p>
          </div>
          <div className="listing-hero-art" aria-hidden="true">👟</div>
        </section>

        <div className="listing-intro">
          <div>
            <h2>Create a Product Listing</h2>
            <p>
              {authChecked
                ? signedInEmail
                  ? `You're signed in as ${signedInEmail}. Complete the details below to submit your listing.`
                  : "Please log in to your seller account before submitting a listing."
                : "Checking your seller login..."}
            </p>
          </div>
          {authChecked && !signedInEmail && <Link className="listing-login-link" href="/login">Seller Login</Link>}
        </div>

        <form className="listing-form" onSubmit={submit}>
          <section className="listing-form-section">
            <div className="listing-section-heading">
              <span className="listing-section-icon">▦</span>
              <div><h2>Product Details</h2><p>Enter accurate information about the shoe you are selling.</p></div>
            </div>
            <div className="listing-fields">
              <div className="listing-field listing-field-full">
                <label htmlFor="listing-title">Product title <em>*</em></label>
                <input id="listing-title" required value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Jordan 1 Low Travis Scott" />
              </div>
              <div className="listing-field">
                <label htmlFor="listing-brand">Brand</label>
                <input id="listing-brand" value={brand} onChange={e => setBrand(e.target.value)} placeholder="e.g. Nike, Adidas, New Balance" />
              </div>
              <div className="listing-field">
                <label htmlFor="listing-category">Category <em>*</em></label>
                <select id="listing-category" value={category} onChange={e => setCategory(e.target.value)}>
                  <option>Sneakers</option><option>Running</option><option>Casual</option><option>Formal</option><option>Sandals</option><option>Others</option>
                </select>
              </div>
              <div className="listing-field">
                <label htmlFor="listing-size">Size</label>
                <input id="listing-size" value={size} onChange={e => setSize(e.target.value)} placeholder="e.g. US 9 / EU 42" />
              </div>
              <div className="listing-field">
                <label htmlFor="listing-price">Price in PHP <em>*</em></label>
                <div className="listing-price-wrap"><span>₱</span><input id="listing-price" required type="number" min="1" step="0.01" value={price} onChange={e => setPrice(e.target.value)} placeholder="e.g. 5,000" /></div>
              </div>
              <div className="listing-field">
                <label htmlFor="listing-seller">Seller / display name</label>
                <input id="listing-seller" value={seller} onChange={e => setSeller(e.target.value)} placeholder="Your shop or display name" />
              </div>
              <div className="listing-field">
                <label htmlFor="listing-messenger">Messenger link <em>*</em></label>
                <input id="listing-messenger" required type="url" value={messenger} onChange={e => setMessenger(e.target.value)} placeholder="https://m.me/yourpage" />
                <small>Buyers will use this link to contact you directly.</small>
              </div>
            </div>
          </section>

          <section className="listing-form-section listing-media-section">
            <div className="listing-section-heading">
              <span className="listing-section-icon">▧</span>
              <div><h2>Product Photo</h2><p>Upload a clear, actual photo of the item.</p></div>
            </div>
            <label className="listing-upload" htmlFor="listing-photo">
              <span className="listing-upload-symbol">↑</span>
              <strong>{photo ? photo.name : "Choose product photo"}</strong>
              <span>Tap to browse your device</span>
              <small>JPG, PNG, WEBP · Maximum 5 MB · 1 photo</small>
              <input ref={fileInputRef} id="listing-photo" type="file" accept="image/*" onChange={e => setPhoto(e.target.files?.[0] || null)} />
            </label>
            {photo && <button className="listing-remove-photo" type="button" onClick={() => { setPhoto(null); if (fileInputRef.current) fileInputRef.current.value = ""; }}>Remove selected photo</button>}
            <div className="listing-field listing-description">
              <label htmlFor="listing-description">Description</label>
              <textarea id="listing-description" rows={5} maxLength={500} value={description} onChange={e => setDescription(e.target.value)} placeholder="Add details about condition, inclusions, box, tags, and other useful information." />
              <small className="listing-counter">{description.length}/500</small>
            </div>
          </section>

          <section className="listing-guidelines">
            <div className="listing-guideline-title"><span>ⓘ</span><h2>Listing Guidelines</h2></div>
            <div className="listing-guideline-grid">
              <p>✓ &nbsp;Post only authentic products.</p>
              <p>✓ &nbsp;Use clear, actual product photos.</p>
              <p>✓ &nbsp;Provide accurate brand, size, and price details.</p>
              <p>✓ &nbsp;No counterfeit, replica, or misleading listings.</p>
            </div>
            <p className="listing-onhand-note"><strong>Listing status:</strong> New listings are automatically marked <b>On Hand</b> under the current marketplace settings.</p>
          </section>

          <button className="listing-submit" type="submit" disabled={submitting}>
            {submitting ? "Submitting listing..." : "↑  Post Listing"}
          </button>
          {message && <p className="listing-feedback" role="status">{message}</p>}
        </form>
      </main>
    </>
  );
}
