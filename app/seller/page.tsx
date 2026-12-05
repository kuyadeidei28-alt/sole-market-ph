"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

export default function Seller() {
  const [title, setTitle] = useState("");
  const [brand, setBrand] = useState("");
  const [category, setCategory] = useState("Basketball Shoes");
  const [listingType, setListingType] = useState<"on_hand">("on_hand");
  const [estimatedArrival, setEstimatedArrival] = useState("");
  const [size, setSize] = useState("");
  const [price, setPrice] = useState("");
  const [description, setDescription] = useState("");
  const [messenger, setMessenger] = useState("");
  const [courierOptions, setCourierOptions] = useState<string[]>([]);
  const availableCouriers = ["Lalamove", "J&T Express", "JRS Express", "LBC", "Flash Express", "Ninja Van", "SPX Express", "Other"];
  const [seller, setSeller] = useState("");
  const [sellerAccountName, setSellerAccountName] = useState("");
  const [photos, setPhotos] = useState<File[]>([]);
  const [message, setMessage] = useState("");
  const [successStatus, setSuccessStatus] = useState<"pending" | "approved" | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [signedInEmail, setSignedInEmail] = useState<string | null>(null);
  const [verificationStatus, setVerificationStatus] = useState<"checking" | "not_submitted" | "pending" | "verified" | "rejected" | "suspended" | "unavailable">("checking");
  const [showVerificationHint, setShowVerificationHint] = useState(false);
  const [brandSlide, setBrandSlide] = useState(0);
  const shoeBrandLogos = [
    { name: "Nike", src: "/brand-logos/nike.svg" },
    { name: "adidas", src: "/brand-logos/adidas.svg" },
    { name: "Jordan", src: "/brand-logos/jordan.svg" },
    { name: "New Balance", src: "/brand-logos/newbalance.svg" },
    { name: "Puma", src: "/brand-logos/puma.svg" },
    { name: "Reebok", src: "/brand-logos/reebok.svg" },
    { name: "Under Armour", src: "/brand-logos/underarmour.svg" },
    { name: "Li-Ning", src: "/brand-logos/lining.svg" }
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

      const { data: verification, error: verificationError } = await supabase!
        .from("seller_verifications")
        .select("status")
        .eq("seller_id", userId)
        .maybeSingle();
      if (!alive) return;
      setVerificationStatus(verificationError ? "unavailable" : (verification?.status || "not_submitted"));
    }

    void supabase.auth.getSession().then(({ data }) => {
      if (!alive) return;
      const user = data.session?.user;
      setSignedInEmail(user?.email || null);
      const accountName = user ? String(user.user_metadata?.username || user.user_metadata?.user_name || user.user_metadata?.preferred_username || user.email?.split("@")[0] || "").trim() : "";
      setSellerAccountName(accountName);
      setAuthChecked(true);
      if (user) void loadSellerProfile(user.id);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!alive) return;
      const user = session?.user;
      setSignedInEmail(user?.email || null);
      const accountName = user ? String(user.user_metadata?.username || user.user_metadata?.user_name || user.user_metadata?.preferred_username || user.email?.split("@")[0] || "").trim() : "";
      setSellerAccountName(accountName);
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

    if (photos.length > 4) {
      setMessage("You can upload a maximum of 4 product photos.");
      return;
    }
    const invalidPhoto = photos.find(file =>
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024
    );
    if (invalidPhoto) {
      setMessage("Each photo must be JPG, PNG, or WEBP and must not exceed 5 MB.");
      return;
    }

    setSubmitting(true);
    try {
      const { data: auth, error: authError } = await supabase.auth.getSession();
      const user = auth.session?.user;
      if (authError || !user) {
        setMessage("Please log in first at the Seller Login page.");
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

      if (verification.status !== "verified") {
        setMessage("Seller Verification must be approved before you can post a listing.");
        return;
      }

      const uploadedImages: { image_url: string; storage_path: string; sort_order: number }[] = [];
      for (let index = 0; index < photos.length; index += 1) {
        const file = photos[index];
        const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
        const storagePath = `${user.id}/${crypto.randomUUID()}.${extension}`;
        const { error: uploadError } = await supabase.storage.from("product-images")
          .upload(storagePath, file, { upsert: false, contentType: file.type });
        if (uploadError) {
          if (uploadedImages.length) await supabase.storage.from("product-images").remove(uploadedImages.map(item => item.storage_path));
          setMessage(`Photo upload failed: ${uploadError.message}`);
          return;
        }
        const { data } = supabase.storage.from("product-images").getPublicUrl(storagePath);
        uploadedImages.push({ image_url: data.publicUrl, storage_path: storagePath, sort_order: index });
      }
      const imageUrl = uploadedImages[0]?.image_url ?? null;

      const { data: createdProduct, error } = await supabase.from("products").insert({
        seller_id: user.id,
        title: title.trim(),
        brand: brand.trim() || null,
        category,
        size: size.trim() || null,
        price: Number(price),
        description: null,
        messenger_url: messenger.trim(),
        courier_options: courierOptions,
        seller_name: seller.trim() || null,
        seller_account_name: sellerAccountName || null,
        image_url: imageUrl,
        listing_type: "on_hand",
        estimated_arrival: null,
        status: "pending"
      }).select("id,status").single();

      if (error) {
        if (uploadedImages.length) await supabase.storage.from("product-images").remove(uploadedImages.map(item => item.storage_path));
        if (error.code === "42501" || error.message.toLowerCase().includes("row-level security")) {
          setMessage("You currently do not have permission to post. Please check your seller subscription or the free posting promo.");
        } else {
          setMessage(`Listing submission failed: ${error.message}`);
        }
        return;
      }

      if (uploadedImages.length) {
        const { error: imageRowsError } = await supabase.from("product_images").insert(
          uploadedImages.map(item => ({
            product_id: createdProduct.id,
            seller_id: user.id,
            image_url: item.image_url,
            storage_path: item.storage_path,
            sort_order: item.sort_order
          }))
        );
        if (imageRowsError) {
          await supabase.from("products").delete().eq("id", createdProduct.id).eq("seller_id", user.id);
          await supabase.storage.from("product-images").remove(uploadedImages.map(item => item.storage_path));
          setMessage(`Product photos could not be saved: ${imageRowsError.message}. Your listing was not published.`);
          return;
        }
      }

      setMessage("");
      setSuccessStatus(createdProduct?.status === "approved" ? "approved" : "pending");

      setTitle(""); setBrand(""); setCategory("Basketball Shoes"); setListingType("on_hand"); setEstimatedArrival(""); setSize(""); setPrice("");
      setDescription(""); setMessenger(""); setCourierOptions([]); setSeller(""); setPhotos([]);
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
              key={brand.name}
              className={"listing-brand-slide" + (brandSlide === index ? " listing-brand-slide-active" : "")}
              aria-hidden={brandSlide !== index}
            >
              <img className="listing-brand-logo" src={brand.src} alt={brand.name + " logo"} />
            </div>
          ))}
        </section>

        <div className="listing-intro">
          <div>
            <h2>Create a Product Listing for Free</h2>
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
              <div><h2>Product Details</h2><p>Provide clear and accurate details so buyers can understand your product.</p></div>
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
                <label htmlFor="listing-type">Listing type <em>*</em></label>
                <select id="listing-type" required value={listingType} onChange={() => setListingType("on_hand")}>
                  <option value="on_hand">On Hand — Ready stock</option>
                  <option value="pre_order" disabled>Pre-Order — Advance order (NOT AVAILABLE YET)</option>
                </select>
                <small>Pre-Order is coming soon and cannot be selected or submitted yet.</small>
              </div>
              <div className="listing-field">
                <label htmlFor="listing-category">Category <em>*</em></label>
                <select id="listing-category" value={category} onChange={e => setCategory(e.target.value)}>
                  <option>Basketball Shoes</option><option>Casual Shoes</option><option>Running Shoes</option><option>Lifestyle Shoes</option><option>Training Shoes</option><option>Walking Shoes</option><option>Skateboarding Shoes</option><option>Slides &amp; Sandals</option><option>Formal Shoes</option><option>Others</option>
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
                <label htmlFor="listing-seller">Profile / Shop Name</label>
                <input id="listing-seller" value={seller} onChange={e => setSeller(e.target.value)} placeholder="Enter your shop or profile name" />
                <small>This name appears publicly on your product listing.</small>
              </div>
              <div className="listing-field">
                <label>Logged-in Account Name</label>
                <input value={sellerAccountName} readOnly aria-readonly="true" />
                <small>Automatically taken from your signed-in account. Your email address will not be shown.</small>
              </div>
              <div className="listing-field">
                <label htmlFor="listing-messenger">Messenger link <em>*</em></label>
                <input id="listing-messenger" required type="url" value={messenger} onChange={e => setMessenger(e.target.value)} placeholder="https://m.me/yourpage" />
                <small>Buyers can tap this link to message you about the product.</small>
                <details className="messenger-link-help" style={{marginTop:10,border:"1px solid #D8E5F8",borderRadius:12,background:"#F3F8FF",padding:"10px 13px"}}>
                  <summary style={{cursor:"pointer",listStyle:"none",color:"#174EA6",fontWeight:800,fontSize:13,lineHeight:1.45,display:"flex",alignItems:"center",justifyContent:"space-between",gap:8}}>
                    <span>How to get my Messenger link?</span>
                    <span aria-hidden="true" style={{fontSize:16,flex:"0 0 auto"}}>＋</span>
                  </summary>
                  <div style={{marginTop:14,color:"#172033",fontSize:14,lineHeight:1.65}}>
                    <div style={{display:"flex",alignItems:"center",gap:9,fontWeight:900,fontSize:17,lineHeight:1.35,marginBottom:16}}>
                      <span aria-hidden="true" style={{color:"#2563EB",fontSize:19}}>ⓘ</span>
                      <span>HOW TO GET YOUR MESSENGER LINK</span>
                    </div>
                    <strong style={{display:"block",fontSize:16,marginBottom:8}}>Option 1: Facebook Page</strong>
                    <ol style={{margin:"0 0 14px",paddingLeft:24}}>
                      <li>Open your Facebook Page.</li>
                      <li>Tap the three dots (•••).</li>
                      <li>Find and copy your Page link.</li>
                      <li>Get your Page username.</li>
                      <li>Your Messenger link format is:</li>
                    </ol>
                    <div style={{background:"#FFFFFF",borderRadius:12,padding:"12px 13px",margin:"0 0 18px",overflowWrap:"anywhere"}}>
                      <strong style={{display:"block",color:"#174EA6",fontSize:15}}>https://m.me/YourPageUsername</strong>
                      <span style={{display:"block",textAlign:"right",marginTop:7,color:"#2563EB",fontSize:11,fontWeight:800}}>Example only</span>
                    </div>
                    <strong style={{display:"block",fontSize:16,marginBottom:8}}>Option 2: Personal Facebook Account</strong>
                    <ol style={{margin:"0 0 4px",paddingLeft:24}}>
                      <li>Open your Facebook profile.</li>
                      <li>Tap the three dots (•••).</li>
                      <li>Select Copy link.</li>
                      <li>Use your profile link if personal profile messaging is supported by your setup.</li>
                    </ol>
                    <p style={{margin:"14px 0 0",color:"#64748B"}}>Make sure your link is correct and accessible before submitting your listing.</p>
                  </div>
                </details>
              </div>
              <div className="listing-field listing-field-full listing-courier-field">
                <label>Delivery Options / Available Couriers</label>
                <small>Choose the couriers you can use to deliver this item. You may select more than one. Your choices will appear on the product listing.</small>
                <div className="courier-options-grid">
                  {availableCouriers.map(courier => (
                    <label className="courier-option" key={courier}>
                      <input type="checkbox" checked={courierOptions.includes(courier)} onChange={event => setCourierOptions(current => event.target.checked ? [...current, courier] : current.filter(item => item !== courier))} />
                      <span className="courier-option-check" aria-hidden="true">{courierOptions.includes(courier) ? "✓" : ""}</span>
                      <span>{courier}</span>
                    </label>
                  ))}
                </div>
                <small>{courierOptions.length ? `${courierOptions.length} courier option(s) selected` : "No courier selected yet. Buyers may message you to ask about delivery."}</small>
              </div>
            </div>
          </section>

          <section className="listing-form-section listing-media-section">
            <div className="listing-section-heading">
              <span className="listing-section-icon">▧</span>
              <div><h2>Product Photos</h2><p>Upload clear, actual photos of the product (up to 4 images).</p></div>
            </div>
            <label className="listing-upload" htmlFor="listing-photo">
              <span className="listing-upload-symbol">↑</span>
              <strong>{photos.length ? `${photos.length} photos selected` : "Choose product photos"}</strong>
              <span>Tap to browse your device</span>
              <small>JPG, PNG, WEBP · Maximum 5 MB each · Up to 4 photos</small>
              <input ref={fileInputRef} id="listing-photo" type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={e => {
                const selected = Array.from(e.target.files || []);
                if (selected.length > 20) {
                  setMessage("You can upload a maximum of 4 product photos.");
                  e.target.value = "";
                  setPhotos([]);
                  return;
                }
                setPhotos(selected);
              }} />
            </label>
            {photos.length > 0 && <div style={{display:"grid",gap:6,margin:"12px 0 18px",color:"#52627a",fontSize:12,overflowWrap:"anywhere"}}>
              {photos.map((file, index) => <span key={`${file.name}-${index}`} style={{padding:"7px 10px",border:"1px solid #e2e8f0",borderRadius:8,background:"#f8fafc"}}>{index + 1}. {file.name}</span>)}
              <button className="listing-remove-photo" type="button" onClick={() => { setPhotos([]); if (fileInputRef.current) fileInputRef.current.value = ""; }}>Remove all photos</button>
            </div>}
          </section>

          <section className="listing-guidelines">
            <div className="listing-guideline-title"><span>ⓘ</span><h2>Listing Guidelines</h2></div>
            <div className="listing-guideline-grid">
              <p>✓ &nbsp;Post only authentic products.</p>
              <p>✓ &nbsp;Use clear, actual product photos.</p>
              <p>✓ &nbsp;Provide accurate brand, size, and price details.</p>
              <p>✓ &nbsp;No counterfeit, replica, or misleading listings.</p>
            </div>
            <p className="listing-onhand-note"><strong>Listing status:</strong> This listing will be marked <b>On Hand</b> and shown after approval. Pre-Order is coming soon and is not available yet.</p>
            <details className="listing-account-warning" style={{marginTop:14,border:"1px solid #F3A6AD",borderLeft:"4px solid #DC2626",borderRadius:12,background:"#FFF5F5",color:"#7F1D1D",padding:"12px 14px"}}>
              <summary style={{cursor:"pointer",listStyle:"none",display:"flex",alignItems:"center",justifyContent:"space-between",gap:10,fontWeight:900,fontSize:13,lineHeight:1.45,color:"#B91C1C"}}>
                <span style={{display:"inline-flex",alignItems:"center",gap:8}}>
                  <span aria-hidden="true" style={{fontSize:17}}>⚠</span>
                  <span>IMPORTANT ACCOUNT & LISTING WARNING</span>
                </span>
                <span aria-hidden="true" style={{fontSize:18,flex:"0 0 auto"}}>＋</span>
              </summary>
              <p style={{margin:"10px 0 0",fontSize:13,lineHeight:1.6}}>
                Using a dummy account, providing an incorrect Messenger link, or submitting false/misleading product listings will be automatically detected by our system and will result in a <strong>Permanent Ban</strong> of your account, including your related Personal and Facebook Page accounts.
              </p>
            </details>
          </section>

          {authChecked && signedInEmail && verificationStatus !== "verified" ? (
            <div
              className={`listing-submit-guard${showVerificationHint ? " listing-submit-guard-open" : ""}`}
              onMouseEnter={() => setShowVerificationHint(true)}
              onMouseLeave={() => setShowVerificationHint(false)}
              onBlur={event => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setShowVerificationHint(false);
              }}
            >
              <button
                className="listing-submit listing-submit-locked"
                type="button"
                aria-disabled="true"
                aria-describedby="seller-verification-tooltip"
                onClick={() => setShowVerificationHint(open => !open)}
                onFocus={() => setShowVerificationHint(true)}
              >
                ↑  Post Listing <span aria-hidden="true" className="listing-submit-lock-icon">⛔</span>
              </button>
              <div id="seller-verification-tooltip" className="listing-verification-tooltip" role="status">
                <strong>Seller Verification Required</strong>
                <p>{verificationStatus === "pending"
                  ? "Your documents are being reviewed. You can post once your verification is approved."
                  : verificationStatus === "rejected"
                    ? "Your verification needs an update. Please review the requirements and contact Admin if needed."
                    : verificationStatus === "suspended"
                      ? "Your seller verification is suspended. Please contact Admin for assistance."
                      : verificationStatus === "unavailable" || verificationStatus === "checking"
                        ? "We can’t confirm your verification status right now. Please try again shortly."
                        : "Complete and submit your Seller Verification to unlock product posting."}</p>
                <Link href="/verification">Complete Seller Verification <span aria-hidden="true">→</span></Link>
              </div>
            </div>
          ) : (
            <button className="listing-submit" type="submit" disabled={submitting || !signedInEmail || verificationStatus !== "verified"}>
              {submitting ? "Submitting listing..." : "↑  Post Listing"}
            </button>
          )}
          {message && <p className="listing-feedback" role="status">{message}</p>}
        </form>
      </main>

      {successStatus && (
        <div
          role="presentation"
          onClick={() => setSuccessStatus(null)}
          style={{position:"fixed",inset:0,zIndex:1000,display:"flex",alignItems:"center",justifyContent:"center",padding:16,background:"rgba(15,23,42,.62)",backdropFilter:"blur(7px)"}}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="listing-success-title"
            onClick={event => event.stopPropagation()}
            style={{position:"relative",width:"min(100%,560px)",maxHeight:"min(92vh,850px)",overflowY:"auto",border:"1px solid #E9D5FF",borderRadius:24,background:"#FFFFFF",padding:"28px 22px 22px",boxShadow:"0 28px 90px rgba(15,23,42,.32)",textAlign:"center",color:"#172033"}}
          >
            <button type="button" aria-label="Close" onClick={() => setSuccessStatus(null)} style={{position:"absolute",right:15,top:13,width:36,height:36,border:0,borderRadius:18,background:"#F3F4F6",color:"#475569",fontSize:22,cursor:"pointer"}}>×</button>
            <div aria-hidden="true" style={{width:76,height:76,margin:"2px auto 15px",borderRadius:38,display:"grid",placeItems:"center",background:"#EAF9EF",border:"5px solid #C7F0D3",color:"#16A34A",fontSize:43,fontWeight:800}}>✓</div>
            <h2 id="listing-success-title" style={{margin:"0 0 8px",fontSize:28,lineHeight:1.15,fontWeight:850,letterSpacing:"-.6px"}}>Listing Submitted!</h2>
            <p style={{margin:"0 0 20px",fontSize:14,lineHeight:1.55,color:"#64748B"}}>Your product listing has been successfully submitted.</p>

            <div style={{display:"flex",alignItems:"center",gap:13,padding:"15px 16px",marginBottom:14,border:"1px solid #A7E3B5",borderRadius:15,background:"#F0FFF4",textAlign:"left"}}>
              <span aria-hidden="true" style={{width:42,height:42,flex:"0 0 42px",display:"grid",placeItems:"center",borderRadius:12,background:"#DCFCE7",color:"#16A34A",fontSize:25}}>◷</span>
              <div>
                <strong style={{display:"block",fontSize:15,color:"#166534",marginBottom:3}}>Review & Approval</strong>
                <p style={{margin:0,fontSize:13,lineHeight:1.5,color:"#365B45"}}>{successStatus === "approved" ? "Your listing is approved and visible in the marketplace." : <>Our team aims to review your listing within <strong>5 minutes</strong>.</>}</p>
              </div>
            </div>

            <div style={{padding:16,border:"1px solid #E9D5FF",borderRadius:15,background:"#FCFAFF",textAlign:"left"}}>
              <div style={{display:"flex",alignItems:"center",gap:9,marginBottom:8}}>
                <span aria-hidden="true" style={{width:34,height:34,display:"grid",placeItems:"center",borderRadius:10,background:"#F3E8FF",color:"#7E22CE",fontSize:19}}>☷</span>
                <strong style={{fontSize:16}}>Next Step</strong>
              </div>
              <p style={{margin:"0 0 13px",fontSize:13,lineHeight:1.55,color:"#475569"}}>Go to your Dashboard and open <strong style={{color:"#7E22CE"}}>My Products</strong> to check your listing status.</p>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:9}}>
                <div style={{padding:11,borderRadius:12,background:"#ECFDF3",border:"1px solid #BBF7D0"}}>
                  <strong style={{display:"block",fontSize:13,color:"#15803D",marginBottom:4}}>✓ Approved</strong>
                  <span style={{fontSize:11,lineHeight:1.4,color:"#3F654B"}}>Live and visible in the marketplace.</span>
                </div>
                <div style={{padding:11,borderRadius:12,background:"#FFFBEB",border:"1px solid #FDE68A"}}>
                  <strong style={{display:"block",fontSize:13,color:"#A16207",marginBottom:4}}>◷ Pending</strong>
                  <span style={{fontSize:11,lineHeight:1.4,color:"#785B25"}}>Still waiting for admin review.</span>
                </div>
              </div>
            </div>

            <Link href="/my-products" onClick={() => setSuccessStatus(null)} style={{display:"flex",alignItems:"center",justifyContent:"center",gap:10,width:"100%",minHeight:54,marginTop:18,padding:"13px 16px",borderRadius:13,background:"linear-gradient(110deg,#6D28D9,#7E22CE)",color:"#FFFFFF",fontSize:15,fontWeight:800,textDecoration:"none",boxShadow:"0 8px 20px rgba(109,40,217,.22)"}}>
              ▦ &nbsp; Go to My Products <span aria-hidden="true">→</span>
            </Link>
            <button type="button" onClick={() => setSuccessStatus(null)} style={{width:"100%",minHeight:48,marginTop:9,padding:"11px 16px",borderRadius:13,border:"1px solid #D8B4FE",background:"#FFFFFF",color:"#6D28D9",fontSize:14,fontWeight:750,cursor:"pointer"}}>＋ &nbsp; Post Another Listing</button>
          </section>
        </div>
      )}

      <style jsx>{`
        .listing-submit-guard {
          position: relative;
          width: 100%;
        }
        .listing-submit-locked {
          cursor: not-allowed;
          opacity: .62;
          filter: saturate(.72);
        }
        .listing-submit-lock-icon {
          margin-left: 8px;
          font-size: .9em;
        }
        .listing-verification-tooltip {
          position: absolute;
          z-index: 30;
          left: 50%;
          bottom: calc(100% + 12px);
          width: min(390px, calc(100vw - 48px));
          padding: 16px 18px;
          border: 1px solid #fecaca;
          border-radius: 13px;
          background: #fff;
          box-shadow: 0 12px 32px rgba(15, 23, 42, .16);
          color: #172033;
          opacity: 0;
          visibility: hidden;
          pointer-events: none;
          transform: translate(-50%, 6px);
          transition: opacity 160ms ease, transform 160ms ease, visibility 160ms ease;
        }
        .listing-verification-tooltip::after {
          content: "";
          position: absolute;
          top: 100%;
          left: calc(50% - 7px);
          border: 7px solid transparent;
          border-top-color: #fff;
        }
        .listing-verification-tooltip strong {
          display: block;
          color: #b42318;
          font-size: 15px;
          font-weight: 750;
        }
        .listing-verification-tooltip p {
          margin: 6px 0 12px;
          color: #475569;
          font-size: 13px;
          line-height: 1.5;
        }
        .listing-verification-tooltip a {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          color: #075bd8;
          font-size: 13px;
          font-weight: 750;
          text-decoration: none;
        }
        .listing-submit-guard:hover .listing-verification-tooltip,
        .listing-submit-guard:focus-within .listing-verification-tooltip,
        .listing-submit-guard-open .listing-verification-tooltip {
          opacity: 1;
          visibility: visible;
          pointer-events: auto;
          transform: translate(-50%, 0);
        }
        @media (max-width: 640px) {
          .listing-verification-tooltip {
            bottom: calc(100% + 10px);
            width: min(340px, calc(100vw - 40px));
            padding: 13px 15px;
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .listing-verification-tooltip { transition: none; }
        }
        .listing-verification-title {
          display: flex;
          align-items: center;
          gap: 9px;
          line-height: 1.35;
        }
        .listing-verification-warning-icon {
          display: inline-flex;
          flex: 0 0 26px;
          width: 26px;
          height: 26px;
          align-items: center;
          justify-content: center;
          border: 1px solid #f3c65b;
          border-radius: 8px;
          background: #fff7df;
          color: #a96a00;
          font-size: 15px;
          line-height: 1;
        }
        .listing-verification-options {
          display: grid;
          gap: 12px;
          margin-top: 12px;
        }
        .listing-verification-lead {
          margin: 0;
          color: #475569;
          line-height: 1.6;
        }
        .listing-verification-option {
          padding: 16px 18px;
          border: 1px solid #dbe5f2;
          border-radius: 14px;
          background: #f8fbff;
        }
        .listing-verification-option strong {
          display: block;
          margin-bottom: 5px;
          color: #14213d;
          font-size: 16px;
          font-weight: 750;
        }
        .listing-verification-option p {
          margin: 0 0 8px;
          color: #64748b;
          line-height: 1.5;
        }
        .listing-verification-option ul {
          margin: 0;
          padding-left: 20px;
          color: #26364d;
          line-height: 1.7;
        }
        .listing-verification-footnote {
          margin: 0;
          color: #64748b;
          font-size: 13px;
          line-height: 1.55;
        }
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
        .listing-brand-logo {
          display: block;
          width: min(54%, 230px);
          height: min(68%, 150px);
          object-fit: contain;
          filter: none;
        }
        @media (max-width: 640px) {
          .listing-brand-carousel { min-height: 155px; height: 190px; border-radius: 16px; }
          .listing-brand-logo { width: min(62%, 220px); height: 120px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .listing-brand-slide { transition: none; }
        }
      `}</style>
    </>
  );
}
