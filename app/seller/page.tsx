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
  const [verificationStatus, setVerificationStatus] = useState<"checking" | "not_submitted" | "pending" | "verified" | "rejected" | "suspended" | "unavailable">("checking");
  const [subscriptionModeEnabled, setSubscriptionModeEnabled] = useState(false);
  const [brandSlide, setBrandSlide] = useState(0);
  const shoeBrandLogos = [
    { name: "NIKE", style: "nike" },
    { name: "adidas", style: "adidas" },
    { name: "JORDAN", style: "jordan" },
    { name: "new balance", style: "new-balance" },
    { name: "ASICS", style: "asics" },
    { name: "PUMA", style: "puma" },
    { name: "VANS", style: "vans" },
    { name: "CONVERSE", style: "converse" },
    { name: "REEBOK", style: "reebok" },
    { name: "HOKA", style: "hoka" },
    { name: "MIZUNO", style: "mizuno" },
    { name: "SALOMON", style: "salomon" },
    { name: "UNDER ARMOUR", style: "under-armour" },
    { name: "On", style: "on" },
    { name: "LI-NING", style: "li-ning" }
  ];;

  useEffect(() => {
    const timer = window.setInterval(() => {
      setBrandSlide(current => (current + 1) % shoeBrandLogos.length);
    }, 3000);
    return () => window.clearInterval(timer);
  }, []);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!supabase) {
      setAuthChecked(true);
      return;
    }

    let alive = true;

    async function loadSellerProfile(userId: string) {
      const { data: profile } = await supabase!
        .from("profiles")
        .select("display_name,messenger_url")
        .eq("id", userId)
        .maybeSingle();
      if (!alive) return;
      if (profile) {
        setSeller(current => current || profile.display_name || "");
        setMessenger(current => current || profile.messenger_url || "");
      }

      const [{ data: verification, error: verificationError }, { data: settings, error: settingsError }] = await Promise.all([
        supabase!.from("seller_verifications")
          .select("status")
          .eq("seller_id", userId)
          .maybeSingle(),
        supabase!.from("subscription_settings")
          .select("is_enabled")
          .eq("id", 1)
          .single()
      ]);
      if (!alive) return;
      setVerificationStatus(verificationError || settingsError ? "unavailable" : (verification?.status || "not_submitted"));
      if (!settingsError && settings) setSubscriptionModeEnabled(Boolean(settings.is_enabled));
    }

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

    return () => {
      alive = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");

    if (!supabase) {
      setMessage("Database is not configured. Please check the setup.");
      return;
    }
    if (submitting) return;

    if (photo) {
      if (!photo.type.startsWith("image/")) {
        setMessage("Please select a valid image file.");
        return;
      }
      if (photo.size > 5 * 1024 * 1024) {
        setMessage("Photo must not exceed 5 MB.");
        return;
      }
    }

    setSubmitting(true);
    try {
      const { data: auth, error: authError } = await supabase.auth.getSession();
      const user = auth.session?.user;
      if (authError || !user) {
        setMessage("Please log in first at the Seller Login page.");
        return;
      }

      const { data: postingSettings, error: settingsError } = await supabase
        .from("subscription_settings").select("is_enabled").eq("id", 1).single();
      if (settingsError || !postingSettings) {
        setMessage("Unable to check seller posting settings. Please try again.");
        return;
      }

      const { data: verification, error: verificationError } = await supabase
        .from("seller_verifications")
        .select("status,seller_type,id_document_path,business_document_path,automatic_check_status")
        .eq("seller_id", user.id).maybeSingle();
      if (verificationError) {
        setMessage("Seller verification is not ready yet. Please submit your required documents first.");
        return;
      }

      const documentsSubmitted =
        !!verification?.id_document_path &&
        (verification.seller_type !== "business" || !!verification.business_document_path) &&
        verification.status !== "rejected" &&
        verification.automatic_check_status !== "failed";

      if (!documentsSubmitted) {
        setMessage("Please submit all required Seller Verification documents before posting. Personal sellers must submit a government ID; business sellers must submit a government ID and business registration document.");
        return;
      }

      if (postingSettings.is_enabled && verification.status !== "verified") {
        setMessage("Seller Verification must be fully approved while seller subscriptions are ON.");
        return;
      }

      let imageUrl: string | null = null;
      let uploadedPath: string | null = null;
      if (photo) {
        const ext = photo.name.split(".").pop()?.toLowerCase() || "jpg";
        uploadedPath = `${user.id}/${crypto.randomUUID()}.${ext}`;
        const { error: uploadError } = await supabase.storage.from("product-images")
          .upload(uploadedPath, photo, { upsert: false });
        if (uploadError) {
          setMessage(`Photo upload failed: ${uploadError.message}`);
          return;
        }
        const { data } = supabase.storage.from("product-images").getPublicUrl(uploadedPath);
        imageUrl = data.publicUrl;
      }

      const { data: createdProduct, error } = await supabase.from("products").insert({
        seller_id: user.id,
        title: title.trim(),
        brand: brand.trim() || null,
        category,
        size: size.trim() || null,
        price: Number(price),
        description: description.trim() || null,
        messenger_url: messenger.trim(),
        seller_name: seller.trim() || null,
        image_url: imageUrl,
        status: "pending"
      }).select("id,status").single();

      if (error) {
        if (uploadedPath) await supabase.storage.from("product-images").remove([uploadedPath]);
        if (error.code === "42501" || error.message.toLowerCase().includes("row-level security")) {
          setMessage("You currently do not have permission to post. Please check your seller subscription or the free posting promo.");
        } else {
          setMessage(`Listing submission failed: ${error.message}`);
        }
        return;
      }

      setMessage(createdProduct?.status === "approved"
        ? "Listing posted successfully! Your product is now ON HAND under the temporary free-posting mode."
        : "Listing submitted successfully! It is pending admin review. Seller subscription and full verification are required while subscriptions are ON.");

      setTitle(""); setBrand(""); setCategory("Sneakers"); setSize(""); setPrice("");
      setDescription(""); setMessenger(""); setSeller(""); setPhoto(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch {
      setMessage("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <header className="top listing-top">
        <Link className="brand" href="/"><img className="listing-brand-mark" src="/sole-market-logo.svg" alt="SOLE MARKET PH logo" /><span>SOLE <b>MARKET PH</b></span></Link>
        <nav>
          <Link className="listing-back-marketplace" href="/"><span aria-hidden="true">←</span> Back to Marketplace</Link>
        </nav>
      </header>

      <main className="listing-page">
        <section className="listing-hero listing-brand-carousel" aria-label="Featured shoe brand logos">
          {shoeBrandLogos.map((brand, index) => (
            <div
              key={brand.style}
              className={"listing-brand-slide" + (brandSlide === index ? " listing-brand-slide-active" : "")}
              aria-hidden={brandSlide !== index}
            >
              <span className={"listing-brand-wordmark listing-brand-wordmark-" + brand.style}>{brand.name}</span>
            </div>
          ))}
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

        {authChecked && signedInEmail && verificationStatus !== "verified" && (
          <section className={`listing-verification-notice listing-verification-${verificationStatus}`} role="status">
            <div>
              <strong>
                {verificationStatus === "checking" ? "Checking seller verification…" :
                 verificationStatus === "pending" ? "Seller verification is under review" :
                 verificationStatus === "rejected" ? "Seller verification needs correction" :
                 verificationStatus === "suspended" ? "Seller verification is suspended" :
                 verificationStatus === "unavailable" ? "Unable to check seller verification" :
                 "Complete Seller Verification before posting"}
              </strong>
              <p>
                {verificationStatus === "pending"
                  ? subscriptionModeEnabled
                    ? "Your documents are submitted, but approval is required while paid seller subscriptions are enabled."
                    : "Your documents are submitted. You can post while the current free-posting mode is active, provided the automatic document checks pass."
                  : verificationStatus === "rejected"
                    ? "Open Seller Verification to review the rejection reason and submit corrected documents."
                    : verificationStatus === "suspended"
                      ? "Please contact SOLE MARKET PH support before posting products."
                      : verificationStatus === "unavailable"
                        ? "Refresh the page or contact support before submitting a listing."
                        : "Personal Seller: government ID. Business/Page Seller: government ID plus DTI, SEC, CDA, or other accepted business registration document."}
              </p>
            </div>
            <Link href="/verification">Open Seller Verification <span aria-hidden="true">→</span></Link>
          </section>
        )}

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

          <button className="listing-submit" type="submit" disabled={submitting || !signedInEmail || verificationStatus === "checking" || verificationStatus === "not_submitted" || verificationStatus === "rejected" || verificationStatus === "suspended" || verificationStatus === "unavailable" || (subscriptionModeEnabled && verificationStatus !== "verified")}>
            {submitting ? "Submitting listing..." : "↑  Post Listing"}
          </button>
          {message && <p className="listing-feedback" role="status">{message}</p>}
        </form>
      </main>

      <style jsx>{`
        .listing-brand-carousel {
          position: relative;
          display: grid;
          place-items: center;
          min-height: 190px;
          height: clamp(170px, 25vw, 260px);
          overflow: hidden;
          padding: 20px;
          margin-bottom: 23px;
          border: 1px solid #202020;
          border-radius: 18px;
          background: #000;
          color: #fff;
        }
        .listing-brand-slide {
          position: absolute;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 24px;
          opacity: 0;
          transform: scale(.94);
          transition: opacity 650ms ease, transform 650ms ease;
          pointer-events: none;
        }
        .listing-brand-slide-active {
          opacity: 1;
          transform: scale(1);
        }
        .listing-brand-wordmark {
          display: block;
          max-width: 90%;
          color: #fff;
          font-family: Arial, Helvetica, sans-serif;
          font-size: clamp(32px, 7vw, 76px);
          font-weight: 950;
          line-height: 1;
          letter-spacing: -2px;
          text-align: center;
          text-transform: uppercase;
          white-space: nowrap;
          text-shadow: 0 1px 0 rgba(255,255,255,.08);
        }
        .listing-brand-wordmark-nike { font-style: italic; font-weight: 1000; letter-spacing: -5px; transform: skew(-12deg); }
        .listing-brand-wordmark-adidas { font-weight: 1000; letter-spacing: -3px; text-transform: lowercase; }
        .listing-brand-wordmark-jordan { font-family: Impact, Arial Black, sans-serif; font-style: italic; letter-spacing: -1px; }
        .listing-brand-wordmark-new-balance { font-size: clamp(25px, 5.5vw, 58px); letter-spacing: -3px; font-weight: 1000; }
        .listing-brand-wordmark-asics { font-style: italic; letter-spacing: 1px; }
        .listing-brand-wordmark-puma { font-style: italic; letter-spacing: 2px; }
        .listing-brand-wordmark-vans { font-weight: 1000; letter-spacing: -4px; }
        .listing-brand-wordmark-converse { font-size: clamp(26px, 5.5vw, 60px); letter-spacing: 1px; }
        .listing-brand-wordmark-reebok { letter-spacing: 3px; }
        .listing-brand-wordmark-hoka { letter-spacing: 5px; }
        .listing-brand-wordmark-mizuno { font-style: italic; letter-spacing: 1px; }
        .listing-brand-wordmark-salomon { letter-spacing: 2px; }
        .listing-brand-wordmark-under-armour { font-size: clamp(22px, 4.8vw, 52px); letter-spacing: -1px; }
        .listing-brand-wordmark-on { font-size: clamp(54px, 10vw, 100px); font-weight: 700; letter-spacing: -7px; text-transform: none; }
        .listing-brand-wordmark-li-ning { font-style: italic; letter-spacing: 1px; }
        @media (max-width: 640px) {
          .listing-brand-carousel { min-height: 155px; height: 190px; border-radius: 16px; }
          .listing-brand-wordmark { max-width: 94%; }
        }
        @media (prefers-reduced-motion: reduce) {
          .listing-brand-slide { transition: none; }
        }
      `}</style>
    </>
  );
}
