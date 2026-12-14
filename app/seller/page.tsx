"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { getBrandSizeSource } from "@/lib/shoe-size-charts";

export default function Seller() {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Basketball Shoes");
  const [categoryPickerOpen, setCategoryPickerOpen] = useState(false);
  const [categorySearch, setCategorySearch] = useState("");
  const categoryOptions = ["Basketball Shoes", "Casual Shoes", "Running Shoes", "Lifestyle Shoes", "Training Shoes", "Walking Shoes", "Skateboarding Shoes", "Slides & Sandals", "Formal Shoes", "Others"];
  const [brand, setBrand] = useState("Nike");
  const [otherBrandName, setOtherBrandName] = useState("");
  const [brandPickerOpen, setBrandPickerOpen] = useState(false);
  const [brandSearch, setBrandSearch] = useState("");
  const brandOptions = ["Nike", "Jordan", "adidas", "New Balance", "ASICS", "PUMA", "Converse", "Under Armour", "Vans", "On Cloud", "HOKA", "Onitsuka Tiger", "Salomon", "ANTA", "Li-Ning", "World Balance", "Skechers", "Crocs", "Birkenstock", "Others"];
  const [listingType, setListingType] = useState<"on_hand">("on_hand");
  type ShoeSizeSystem = "US" | "UK" | "EU" | "CM" | "GS";
  type ShoeSizeGroup = "US Men" | "US Women" | "UK" | "EU" | "CM" | "GS";
  const [activeSizeSystem, setActiveSizeSystem] = useState<ShoeSizeSystem>("US");
  const [activeUSGroup, setActiveUSGroup] = useState<"US Men" | "US Women">("US Men");
  const [sizeSelections, setSizeSelections] = useState<Record<ShoeSizeGroup, string[]>>({
    "US Men": [], "US Women": [], UK: [], EU: [], CM: [], GS: []
  });
  const [customSize, setCustomSize] = useState("");
  const standardSizes: Record<ShoeSizeGroup, string[]> = {
    "US Men": Array.from({ length: 27 }, (_, i) => String(2 + i * 0.5)),
    "US Women": Array.from({ length: 25 }, (_, i) => String(4 + i * 0.5)),
    UK: Array.from({ length: 27 }, (_, i) => String(1 + i * 0.5)),
    EU: Array.from({ length: 21 }, (_, i) => String(30 + i)),
    CM: Array.from({ length: 25 }, (_, i) => (21 + i * 0.5).toFixed(1).replace(/\.0$/, "")),
    GS: Array.from({ length: 13 }, (_, i) => String(1 + i * 0.5))
  };
  const activeSizeGroup: ShoeSizeGroup = activeSizeSystem === "US" ? activeUSGroup : activeSizeSystem;
  const allSelectedSizes = (Object.keys(sizeSelections) as ShoeSizeGroup[]).flatMap(system => sizeSelections[system]);
  const sortShoeSizes = (values: string[]) => [...values].sort((a,b) => { const an=Number(a),bn=Number(b); return Number.isFinite(an)&&Number.isFinite(bn)?an-bn:a.localeCompare(b); });
  const groupedSelectedSizes = (Object.keys(sizeSelections) as ShoeSizeGroup[]).filter(system => sizeSelections[system].length > 0).map(system => system + ": " + sortShoeSizes(sizeSelections[system]).join(", "));
  function addCustomSize() {
    const value = customSize.trim();
    if (!value || !/^\d+(?:\.\d+)?$/.test(value) || sizeSelections[activeSizeGroup].includes(value)) return;
    setSizeSelections(current => ({ ...current, [activeSizeGroup]: [...current[activeSizeGroup], value] }));
    setCustomSize("");
  }
  const [price, setPrice] = useState("");
  const [shoeCondition, setShoeCondition] = useState("");
  const [sellingTags, setSellingTags] = useState<string[]>([]);
  const shoeConditions = ["Deadstock", "Brand New", "Like New", "Mint Condition", "Excellent Condition", "Good Condition", "Used / Pre-owned", "B-Grade", "Display Pair"];
  const availableSellingTags = ["Steal Deal", "Below SRP", "No Box", "OG All", "Sale", "Clearance"];
  const [messenger, setMessenger] = useState("");
  const [courierOptions, setCourierOptions] = useState<string[]>([]);
  const availableCouriers = ["Lalamove", "J&T Express", "JRS Express", "LBC", "Flash Express", "Ninja Van", "SPX Express", "Other"];
  const [seller, setSeller] = useState("");
  const [photos, setPhotos] = useState<File[]>([]);
  const [message, setMessage] = useState("");
  const [successStatus, setSuccessStatus] = useState<"pending" | "approved" | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [signedInEmail, setSignedInEmail] = useState<string | null>(null);
  const [verificationStatus, setVerificationStatus] = useState<"checking" | "not_submitted" | "pending" | "verified" | "rejected" | "suspended" | "unavailable">("checking");
  const [showVerificationHint, setShowVerificationHint] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const sizeSliderRef = useRef<HTMLDivElement>(null);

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

    if (allSelectedSizes.length === 0) {
      setMessage("Please select at least one available shoe size.");
      return;
    }

    if (!shoeConditions.includes(shoeCondition)) {
      setMessage("Please select the shoe condition before submitting your listing.");
      return;
    }
    if (sellingTags.length > 1 || sellingTags.some(tag => !availableSellingTags.includes(tag))) {
      setMessage("You may select only one valid selling tag.");
      return;
    }

    if (brand === "Others" && !otherBrandName.trim()) {
      setMessage("Please enter the shoe brand name when selecting Others.");
      return;
    }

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
        brand: brand === "Others" ? otherBrandName.trim() : brand,
        category,
        size: groupedSelectedSizes.join(" | "),
        price: Number(price),
        shoe_condition: shoeCondition,
        selling_tags: sellingTags,
        description: null,
        messenger_url: messenger.trim(),
        courier_options: courierOptions,
        seller_name: seller.trim() || null,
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

      setTitle(""); setCategory("Basketball Shoes"); setBrand("Nike"); setOtherBrandName(""); setListingType("on_hand"); setActiveSizeSystem("US"); setActiveUSGroup("US Men"); setSizeSelections({ "US Men": [], "US Women": [], UK: [], EU: [], CM: [], GS: [] }); setCustomSize(""); setPrice(""); setShoeCondition(""); setSellingTags([]);
 setMessenger(""); setCourierOptions([]); setSeller(""); setPhotos([]);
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
        <section className="listing-hero listing-brand-carousel sm-brand-carousel" aria-label="Sole Market PH">
          <div className="listing-brand-slide listing-brand-slide-active sm-brand-slide sm-brand-slide-active">
            <div className="sm-brand-slide-content">
              <div className="sm-brand-intro">
                <img src="/sole-market-logo.svg" alt="Sole Market PH" />
                <span>BUILT FOR THE SNEAKER COMMUNITY.</span>
              </div>
            </div>
          </div>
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
                <label htmlFor="listing-type">Listing type <em>*</em></label>
                <select id="listing-type" required value={listingType} onChange={() => setListingType("on_hand")}>
                  <option value="on_hand">On Hand — Ready stock</option>
                  <option value="pre_order" disabled>Pre-Order — Advance order (NOT AVAILABLE YET)</option>
                </select>
                <small>Pre-Order is coming soon and cannot be selected or submitted yet.</small>
              </div>
              <div className="listing-field">
                <label htmlFor="listing-category">Category <em>*</em></label>
                <div className="listing-brand-picker">
                  <button id="listing-category" type="button" className="listing-brand-trigger" aria-haspopup="listbox" aria-expanded={categoryPickerOpen} onClick={() => { setCategoryPickerOpen(open => !open); setCategorySearch(""); }}>
                    <span><small>SELECTED CATEGORY</small><strong>{category}</strong></span><span className="listing-brand-trigger-icon" aria-hidden="true">{categoryPickerOpen ? "−" : "⌄"}</span>
                  </button>
                  {categoryPickerOpen && <div className="listing-brand-panel">
                    <input className="listing-brand-search" type="search" aria-label="Search product categories" placeholder="Search category..." value={categorySearch} onChange={event => setCategorySearch(event.target.value)} autoComplete="off" />
                    <div className="listing-brand-options" role="listbox" aria-label="Product categories">
                      {categoryOptions.filter(option => option.toLowerCase().includes(categorySearch.trim().toLowerCase())).map(option => <button key={option} type="button" role="option" aria-selected={category === option} className={category === option ? "listing-brand-option active" : "listing-brand-option"} onClick={() => { setCategory(option); setCategoryPickerOpen(false); setCategorySearch(""); }}>{option}{category === option && <span aria-hidden="true">✓</span>}</button>)}
                      {categoryOptions.every(option => !option.toLowerCase().includes(categorySearch.trim().toLowerCase())) && <p className="listing-brand-empty">No matching category found.</p>}
                    </div>
                  </div>}
                </div>
              </div>
              <div className="listing-field">
                <label htmlFor="listing-brand">Shoe Brand <em>*</em></label>
                <div className="listing-brand-picker">
                  <button id="listing-brand" type="button" className="listing-brand-trigger" aria-haspopup="listbox" aria-expanded={brandPickerOpen} onClick={() => { setBrandPickerOpen(open => !open); setBrandSearch(""); }}>
                    <span><small>SELECTED BRAND</small><strong>{brand}</strong></span><span className="listing-brand-trigger-icon" aria-hidden="true">{brandPickerOpen ? "−" : "⌄"}</span>
                  </button>
                  {brandPickerOpen && <div className="listing-brand-panel">
                    <input className="listing-brand-search" type="search" aria-label="Search shoe brands" placeholder="Search brand..." value={brandSearch} onChange={event => setBrandSearch(event.target.value)} autoComplete="off" />
                    <div className="listing-brand-options" role="listbox" aria-label="Shoe brands">
                      {brandOptions.filter(option => option.toLowerCase().includes(brandSearch.trim().toLowerCase())).map(option => <button key={option} type="button" role="option" aria-selected={brand === option} className={brand === option ? "listing-brand-option active" : "listing-brand-option"} onClick={() => { setBrand(option); setBrandPickerOpen(false); setBrandSearch(""); if (option !== "Others") setOtherBrandName(""); }}>{option}{brand === option && <span aria-hidden="true">✓</span>}</button>)}
                      {brandOptions.every(option => !option.toLowerCase().includes(brandSearch.trim().toLowerCase())) && <p className="listing-brand-empty">No matching brand. Choose Others to enter a custom brand.</p>}
                    </div>
                  </div>}
                </div>
                {brand === "Others" && <input aria-label="Other shoe brand name" required value={otherBrandName} onChange={event=>setOtherBrandName(event.target.value)} placeholder="Enter shoe brand name (e.g. On, HOKA)" style={{marginTop:8}} />}
                <small>Verified brand size conversions are shown to buyers when an official chart is available.</small>
                {getBrandSizeSource(brand) ? <a href={getBrandSizeSource(brand) || "#"} target="_blank" rel="noopener noreferrer" style={{display:"inline-block",marginTop:5,color:"#0752b5",fontSize:12,fontWeight:800,textDecoration:"underline"}}>View official {brand} size chart ↗</a> : brand === "Others" ? <a href={`https://www.google.com/search?q=${encodeURIComponent("official " + (otherBrandName.trim() || "shoe") + " footwear size chart")}`} target="_blank" rel="noopener noreferrer" style={{display:"inline-block",marginTop:5,color:"#0752b5",fontSize:12,fontWeight:800,textDecoration:"underline"}}>Find an official size chart ↗</a> : <small style={{display:"block",marginTop:5,color:"#64748b"}}>No verified chart yet. Original seller sizes will be shown without estimated conversions.</small>}
              </div>
              <div className="listing-field listing-field-full">
                <label>Available Sizes <em>*</em></label>
                <small style={{display:"block",marginBottom:10}}>Choose a size system, then select applicable groups.</small>
                <div className="listing-size-systems listing-size-system-slider" role="group" aria-label="Shoe size system; swipe horizontally to browse" style={{display:"flex",flexWrap:"nowrap",gap:8,width:"100%",maxWidth:"100%",overflowX:"auto",overflowY:"hidden",padding:"2px 1px 10px",scrollSnapType:"x mandatory",WebkitOverflowScrolling:"touch",scrollbarWidth:"none"}}>
                  {(["US", "UK", "EU", "CM", "GS"] as const).map(system => <button key={system} style={{flex:"0 0 96px",width:96,minWidth:96,flexShrink:0,scrollSnapAlign:"start"}} type="button" aria-pressed={activeSizeSystem === system} onClick={() => { setActiveSizeSystem(system); setCustomSize(""); }} className={activeSizeSystem === system ? "listing-size-system active" : "listing-size-system"}>{activeSizeSystem === system ? "✓ " : ""}{system}</button>)}
                </div>
                {activeSizeSystem === "US" && <>
                  <small style={{display:"block",marginBottom:8,color:"#64748b",fontWeight:700}}>US Size Groups</small>
                  <div className="listing-size-systems listing-size-groups" role="group" aria-label="US size group">
                    {(["US Men", "US Women"] as const).map(group => <button key={group} type="button" aria-pressed={activeUSGroup === group} onClick={() => { setActiveUSGroup(group); setCustomSize(""); }} className={activeUSGroup === group ? "listing-size-system active" : "listing-size-system"}>{activeUSGroup === group ? "✓ " : ""}{group === "US Men" ? "US Men's" : "US Women's"}</button>)}
                  </div>
                </>}
                <small style={{display:"block",marginBottom:8,color:"#64748b",fontWeight:700}}>{activeSizeGroup} sizes</small>
                <div ref={sizeSliderRef} className="listing-size-grid" role="group" aria-label={activeSizeGroup + " sizes; swipe horizontally to browse"} style={{display:"flex",flexWrap:"nowrap",gap:8,width:"100%",maxWidth:"100%",overflowX:"auto",overflowY:"hidden",padding:"2px 1px 10px",scrollSnapType:"x mandatory",WebkitOverflowScrolling:"touch",scrollbarWidth:"none"}}>
                  {standardSizes[activeSizeGroup].map(value => {
                    const active = sizeSelections[activeSizeGroup].includes(value);
                    return <button key={value} type="button" aria-pressed={active} onClick={() => setSizeSelections(current => ({ ...current, [activeSizeGroup]: active ? current[activeSizeGroup].filter(item => item !== value) : [...current[activeSizeGroup], value] }))} className={active ? "listing-size-option active" : "listing-size-option"} style={{flex:"0 0 54px",width:54,minWidth:54,flexShrink:0,scrollSnapAlign:"start"}}>{value}{active && <span aria-hidden="true"> ✓</span>}</button>;
                  })}
                </div>
                <small style={{display:"block",marginTop:8,marginBottom:-3}}>Custom size for: <strong>{activeSizeGroup}</strong></small>
                <div className="listing-custom-size">
                  <input aria-label="Custom shoe size" inputMode="decimal" value={customSize} onChange={e => setCustomSize(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addCustomSize(); } }} placeholder="Add custom size (e.g. 17, 18, 18.5)" />
                  <button type="button" onClick={addCustomSize} disabled={!customSize.trim()}>+ Add</button>
                </div>
                {customSize.trim() && !/^\d+(?:\.\d+)?$/.test(customSize.trim()) && <small style={{color:"#B91C1C"}}>Enter a number only, such as 17 or 18.5.</small>}
                <div className="listing-selected-sizes"><strong>Selected:</strong> {groupedSelectedSizes.length ? groupedSelectedSizes.join("  |  ") : "No sizes selected yet"}</div>
              </div>
              <div className="listing-field">
                <label htmlFor="listing-price">Price in PHP <em>*</em></label>
                <div className="listing-price-wrap"><span>₱</span><input id="listing-price" required type="number" min="1" step="0.01" value={price} onChange={e => setPrice(e.target.value)} placeholder="e.g. 5,000" /></div>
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
                      <li>Use your profile link if personal profile messaging is supported by your setup.</li>                    </ol>
                    <p style={{margin:"14px 0 0",color:"#64748B"}}>Make sure your link is correct and accessible before submitting your listing.</p>                  </div>
                </details>              <div className="listing-field listing-field-full listing-condition-field">
                <label htmlFor="listing-condition">Shoe Condition <em>*</em></label>
                <select id="listing-condition" required value={shoeCondition} onChange={e => setShoeCondition(e.target.value)}>
                  <option value="">Select shoe condition</option>
                  {shoeConditions.map(condition => <option key={condition} value={condition}>{condition}</option>)}
                </select>
              </div>
              <div className="listing-field listing-field-full listing-tags-field">
                <label>Selling Tag <span>(Optional · Choose 1)</span></label>
                <details className="selling-tags-dropdown">
                  <summary>{sellingTags.length ? `${sellingTags.length} tag selected` : "Select selling tags"} <span aria-hidden="true">⌄</span></summary>
                  <div className="selling-tags-options">
                    {availableSellingTags.map(tag => {
                      const selected = sellingTags.includes(tag);
                      return <label key={tag} className={selected ? "selling-tag-option selected" : "selling-tag-option"}>
                        <input type="checkbox" checked={selected} disabled={!selected && sellingTags.length >= 1} onChange={e => setSellingTags(current => e.target.checked ? (current.length < 1 ? [...current, tag] : current) : current.filter(item => item !== tag))} />
                        <span>{tag}</span>
                      </label>;
                    })}
                  </div>
                </details>
                <small>{sellingTags.length}/1 tag selected. You can leave this blank.</small>
              </div>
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
              <p>✓ &nbsp;Provide accurate size and price details.</p>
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
          style={{position:"fixed",inset:0,zIndex:1000,display:"flex",alignItems:"center",justifyContent:"center",padding:12,background:"rgba(3,5,15,.82)",backdropFilter:"blur(9px)"}}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="listing-success-title"
            onClick={event => event.stopPropagation()}
            style={{position:"relative",width:"min(100%,620px)",maxHeight:"min(94vh,900px)",overflowY:"auto",border:"2px solid #9333EA",borderRadius:25,background:"radial-gradient(ellipse at 0% 0%,rgba(126,34,206,.22),transparent 35%),linear-gradient(145deg,#090B18 0%,#101426 55%,#090B18 100%)",padding:"24px 20px 20px",boxShadow:"0 0 36px rgba(168,85,247,.24),0 28px 90px rgba(0,0,0,.55)",textAlign:"center",color:"#F8FAFC"}}
          >
            <button type="button" aria-label="Close" onClick={() => setSuccessStatus(null)} style={{position:"absolute",right:13,top:12,width:36,height:36,border:0,borderRadius:18,background:"rgba(148,163,184,.12)",color:"#E2E8F0",fontSize:23,cursor:"pointer"}}>×</button>
            <div aria-hidden="true" style={{width:82,height:82,margin:"3px auto 13px",borderRadius:44,display:"grid",placeItems:"center",background:"radial-gradient(circle,#16A34A 0%,#04752D 72%)",border:"5px solid #86EFAC",boxShadow:"0 0 0 8px rgba(34,197,94,.12),0 0 28px rgba(34,197,94,.4)",color:"#FFFFFF",fontSize:48,fontWeight:900}}>✓</div>
            <h2 id="listing-success-title" style={{margin:"0 0 7px",fontSize:29,lineHeight:1.15,fontWeight:850,letterSpacing:"-.7px"}}>Listing <span style={{color:"#D946EF"}}>Submitted!</span></h2>
            <p style={{margin:"0 0 20px",fontSize:14,lineHeight:1.55,color:"#CBD5E1"}}>Your product listing has been successfully posted.</p>

            <div style={{display:"flex",alignItems:"center",gap:13,padding:"15px 14px",marginBottom:14,border:"2px solid #A855F7",borderRadius:17,background:"linear-gradient(110deg,rgba(88,28,135,.22),rgba(15,23,42,.72))",boxShadow:"0 0 17px rgba(168,85,247,.12)",textAlign:"left"}}>
              <span aria-hidden="true" style={{width:48,height:48,flex:"0 0 48px",display:"grid",placeItems:"center",borderRadius:13,background:"rgba(126,34,206,.28)",color:"#D8B4FE",fontSize:29}}>◴</span>
              <div style={{minWidth:0}}>
                <strong style={{display:"block",fontSize:17,color:"#F8FAFC",marginBottom:4}}>Review & Approval</strong>
                <p style={{margin:0,fontSize:13,lineHeight:1.5,color:"#E2E8F0"}}>Your listing will be reviewed and approved within <strong style={{display:"inline-block",whiteSpace:"nowrap",borderRadius:20,padding:"3px 9px",background:"#FACC15",color:"#171717",fontSize:13}}>3–5 minutes.</strong></p>
              </div>
            </div>

            <div style={{padding:15,border:"1px solid #343653",borderRadius:17,background:"rgba(15,18,35,.82)",textAlign:"left"}}>
              <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:8}}>
                <span aria-hidden="true" style={{width:38,height:38,display:"grid",placeItems:"center",borderRadius:12,background:"rgba(126,34,206,.3)",color:"#D8B4FE",fontSize:22}}>◇</span>
                <strong style={{fontSize:19,color:"#F8FAFC"}}>Next Step</strong>
              </div>
              <p style={{margin:"0 0 13px",fontSize:14,lineHeight:1.55,color:"#E2E8F0"}}>Go to your Dashboard and open <strong style={{color:"#D946EF"}}>My Products</strong> to check the status of your listing.</p>
              <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:9}}>
                <div style={{padding:11,borderRadius:13,background:"rgba(20,83,45,.32)",border:"1.5px solid #22C55E"}}>
                  <strong style={{display:"block",fontSize:14,color:"#86EFAC",marginBottom:4}}>✓ Approved</strong>
                  <span style={{fontSize:12,lineHeight:1.4,color:"#E2E8F0"}}>Your listing is live and visible in the marketplace.</span>
                </div>
                <div style={{padding:11,borderRadius:13,background:"rgba(113,63,18,.28)",border:"1.5px solid #EAB308"}}>
                  <strong style={{display:"block",fontSize:14,color:"#FACC15",marginBottom:4}}>◷ Pending</strong>
                  <span style={{fontSize:12,lineHeight:1.4,color:"#E2E8F0"}}>Your listing is under review (usually within 3–5 minutes).</span>
                </div>
              </div>
            </div>

            <Link href="/my-products" onClick={() => setSuccessStatus(null)} style={{display:"flex",alignItems:"center",justifyContent:"center",gap:10,width:"100%",minHeight:57,marginTop:17,padding:"13px 14px",border:"2px solid #C084FC",borderRadius:15,background:"linear-gradient(100deg,#7E22CE,#6B21A8,#7E22CE)",color:"#FFFFFF",fontSize:17,fontWeight:850,textDecoration:"none",boxShadow:"0 0 22px rgba(168,85,247,.3)"}}>
              ▦ &nbsp; Go to My Products <span aria-hidden="true">→</span>
            </Link>
            <button type="button" onClick={() => setSuccessStatus(null)} style={{width:"100%",minHeight:49,marginTop:9,padding:"11px 14px",borderRadius:15,border:"1.5px solid #A78BFA",background:"rgba(15,23,42,.62)",color:"#F8FAFC",fontSize:15,fontWeight:750,cursor:"pointer"}}>＋ &nbsp; Post Another Listing</button>
          </section>
        </div>
      )}

      <style jsx>{`
        .listing-brand-picker { position:relative; width:100%; }
        .listing-brand-trigger { display:flex; align-items:center; justify-content:space-between; gap:12px; width:100%; min-height:54px; padding:8px 13px; border:1px solid #cbd5e1; border-radius:11px; background:#fff; color:#172033; text-align:left; cursor:pointer; }
        .listing-brand-trigger>span:first-child { display:flex; flex-direction:column; gap:2px; min-width:0; }
        .listing-brand-trigger small { color:#64748b; font-size:9px; font-weight:800; letter-spacing:.08em; }
        .listing-brand-trigger strong { overflow:hidden; color:#172033; font-size:15px; font-weight:800; text-overflow:ellipsis; white-space:nowrap; }
        .listing-brand-trigger-icon { display:grid; flex:0 0 30px; width:30px; height:30px; place-items:center; border-radius:9px; background:#eff6ff; color:#075ce5; font-size:19px; font-weight:900; }
        .listing-brand-panel { position:absolute; z-index:40; top:calc(100% + 6px); left:0; right:0; padding:9px; border:1px solid #d7e2f0; border-radius:13px; background:#fff; box-shadow:0 14px 35px rgba(15,35,65,.16); }
        .listing-brand-search { width:100%; min-height:39px; margin:0 0 8px; padding:8px 11px; border:1px solid #d8e2ef; border-radius:9px; background:#f8fbff; color:#172033; font:inherit; font-size:13px; outline:none; }
        .listing-brand-search:focus { border-color:#2563eb; box-shadow:0 0 0 3px rgba(37,99,235,.12); }
        .listing-brand-options { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:6px; max-height:216px; overflow-y:auto; overscroll-behavior:contain; }
        .listing-brand-option { display:flex; align-items:center; justify-content:space-between; gap:6px; min-width:0; min-height:37px; padding:7px 9px; border:1px solid #e2e8f0; border-radius:8px; background:#fff; color:#26364c; font-size:12px; font-weight:750; text-align:left; cursor:pointer; }
        .listing-brand-option.active { border-color:#2563eb; background:#eff6ff; color:#0752b5; }
        .listing-brand-option span { color:#075ce5; font-weight:900; }
        .listing-brand-empty { grid-column:1/-1; margin:0; padding:12px 8px; color:#64748b; font-size:12px; line-height:1.45; }
        .listing-size-systems { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:7px; margin:8px 0 12px; }
        .listing-size-system { min-height:42px; padding:8px 5px; border:1px solid #d1d5db; border-radius:10px; background:#fff; color:#172033; font-size:13px; font-weight:750; cursor:pointer; }
        .listing-size-system.active { border:2px solid #9333ea; background:#f3e8ff; color:#6b21a8; }
        .listing-size-system.selected { border-color:#a78bfa; background:#faf5ff; color:#6b21a8; }\n
        .listing-size-grid { display:flex; flex-wrap:nowrap; gap:8px; width:100%; overflow-x:auto; overflow-y:hidden; padding:2px 1px 10px; scroll-snap-type:x mandatory; scroll-behavior:smooth; -webkit-overflow-scrolling:touch; scrollbar-width:none; }
        .listing-size-grid::-webkit-scrollbar { display:none; }
        .listing-size-option { flex:0 0 54px; width:54px; min-width:54px; min-height:48px; border:1px solid #d1d5db; border-radius:12px; background:#fff; color:#172033; font-size:14px; font-weight:700; cursor:pointer; scroll-snap-align:start; }
        .listing-size-option.active { border:2px solid #9333ea; background:#f3e8ff; color:#6b21a8; }
        .listing-custom-size { display:grid; grid-template-columns:minmax(0,1fr) auto; gap:8px; margin-top:12px; }
        .listing-custom-size input { width:100%; min-width:0; min-height:44px; border:1px solid #cbd5e1; border-radius:10px; padding:10px 12px; font:inherit; }
        .listing-custom-size button { border:0; border-radius:10px; padding:0 15px; background:#7e22ce; color:#fff; font-weight:800; }
        .listing-custom-size button:disabled { opacity:.45; }
        .listing-selected-sizes { margin-top:10px; padding:11px 12px; border:1px solid #e9d5ff; border-radius:10px; background:#faf5ff; color:#581c87; font-size:13px; line-height:1.5; overflow-wrap:anywhere; }
        @media (max-width:380px) { .listing-size-systems { grid-template-columns:repeat(2,minmax(0,1fr)); } .listing-size-option { flex-basis:50px; width:50px; min-width:50px; } }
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

        /* Compact shoe-size picker: reduce vertical space without removing any size options. */
        .listing-size-systems { gap:6px; margin:6px 0 9px; }
        .listing-size-system { min-height:36px; padding:6px 5px; border-radius:9px; font-size:12px; }
        .listing-size-system.active { border-width:1.5px; }
        .listing-size-grid { grid-template-columns:repeat(5,minmax(0,1fr)); gap:6px; }
        .listing-size-option { min-height:34px; padding:4px 2px; border-radius:8px; font-size:12px; line-height:1.1; }
        .listing-size-option.active { border-width:1.5px; }
        .listing-custom-size { gap:7px; margin-top:9px; }
        .listing-custom-size input { min-height:39px; padding:8px 10px; font-size:13px; }
        .listing-custom-size button { min-height:39px; padding:0 12px; font-size:13px; }
        .listing-selected-sizes { margin-top:8px; padding:8px 10px; font-size:12px; line-height:1.4; }
        @media (max-width:680px) {
          .listing-size-systems { grid-template-columns:repeat(2,minmax(0,1fr)); gap:6px; margin:6px 0 9px; }
          .listing-size-system { min-height:36px; font-size:12px; }
          .listing-size-grid { grid-template-columns:repeat(4,minmax(0,1fr)); gap:6px; }          .listing-size-option { min-height:34px; font-size:12px; }          .listing-custom-size { margin-top:9px; }          .listing-custom-size input,.listing-custom-size button { min-height:39px; font-size:12px; }
          .listing-selected-sizes { padding:8px 10px; font-size:12px; }
        }
      `}</style>
    </>
  );
}