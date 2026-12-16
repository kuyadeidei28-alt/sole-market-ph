"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { convertBrandSize, getBrandSizeSource } from "@/lib/shoe-size-charts";

export default function Seller() {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Basketball Shoes");
  const [brand, setBrand] = useState("Nike");
  const [listingType, setListingType] = useState<"on_hand">("on_hand");
  type ShoeSizeSystem = "US Men" | "US Women" | "UK" | "EU" | "CM" | "GS";
  const primarySizeSystems: ("US Men" | "US Women")[] = ["US Men", "US Women"];
  const optionalSizeSystems: ("UK" | "EU" | "CM" | "GS")[] = ["UK", "EU", "CM", "GS"];
  const [selectedSizeSystems, setSelectedSizeSystems] = useState<ShoeSizeSystem[]>(["US Men"]);
  const [activeSizeSystem, setActiveSizeSystem] = useState<ShoeSizeSystem>("US Men");
  const [sizeSelections, setSizeSelections] = useState<Record<ShoeSizeSystem, string[]>>({
    "US Men": [], "US Women": [], UK: [], EU: [], CM: [], GS: []
  });
  const [customSize, setCustomSize] = useState("");
  const standardSizes: Record<ShoeSizeSystem, string[]> = {
    "US Men": Array.from({ length: 27 }, (_, i) => String(4 + i * 0.5)),
    "US Women": Array.from({ length: 25 }, (_, i) => String(5 + i * 0.5)),
    UK: Array.from({ length: 27 }, (_, i) => String(3 + i * 0.5)),
    EU: Array.from({ length: 21 }, (_, i) => String(35 + i)),
    CM: Array.from({ length: 31 }, (_, i) => (20 + i * 0.5).toFixed(1).replace(/\.0$/, "")),
    GS: Array.from({ length: 8 }, (_, i) => (3.5 + i * 0.5).toFixed(1).replace(/\.0$/, "") + "Y")
  };
  const hasVerifiedSizeChart = !!getBrandSizeSource(brand);
  const automaticSizeGroups = primarySizeSystems.filter(system => sizeSelections[system].length > 0).map(system => {
    const gender = system === "US Men" ? "Men" as const : "Women" as const;
    return { system, values: sizeSelections[system], equivalents: optionalSizeSystems.map(target => ({
      system: target,
      values: sizeSelections[system].map(value => convertBrandSize(brand, gender, value, target)).filter((value): value is string => !!value)
    })) };
  });
  const allSelectedSizes = selectedSizeSystems.flatMap(system => sizeSelections[system]);
  const groupedSelectedSizes = selectedSizeSystems.filter(system => sizeSelections[system].length > 0).map(system => system + ": " + sizeSelections[system].join(", "));
  function toggleSizeSystem(system: ShoeSizeSystem) {
    if (selectedSizeSystems.includes(system)) {
      if (selectedSizeSystems.length === 1) return;
      const next = selectedSizeSystems.filter(item => item !== system);
      setSelectedSizeSystems(next);
      if (activeSizeSystem === system) setActiveSizeSystem(next[0]);
      setSizeSelections(current => ({ ...current, [system]: [] }));
    } else {
      setSelectedSizeSystems(current => [...current, system]);
      setActiveSizeSystem(system);
    }
    setCustomSize("");
  }
  function addCustomSize() {
    const value = customSize.trim().replace(/^(US\\s*Men|US\\s*Women|EU|UK|CM|GS)\\s*/i, "").toUpperCase();
    if (!value || !/^\\d+(?:\\.\\d+)?Y?$/.test(value) || sizeSelections[activeSizeSystem].includes(value)) return;
    setSizeSelections(current => ({ ...current, [activeSizeSystem]: [...current[activeSizeSystem], value] }));
    setCustomSize("");
  }
  const [price, setPrice] = useState("");
  const [srpPrice, setSrpPrice] = useState("");
  const [shoeCondition, setShoeCondition] = useState("");
  const [sellingTags, setSellingTags] = useState<string[]>([]);
  const shoeConditions = ["Deadstock", "Brand New", "Like New", "Mint Condition", "Excellent Condition", "Good Condition", "Used / Pre-owned", "Display Pair"];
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
    if (srpPrice.trim() && (!Number.isFinite(Number(srpPrice)) || Number(srpPrice) <= Number(price))) {
      setMessage("SRP must be higher than the selling price. Leave it blank if you do not want to show an SRP.");
      return;
    }

    if (sellingTags.length > 1 || sellingTags.some(tag => !availableSellingTags.includes(tag))) {
      setMessage("You may select only one valid selling tag.");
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
        brand,
        category,
        size: selectedSizeSystems.filter(system => sizeSelections[system].length > 0).map(system => system + ": " + sizeSelections[system].join(", ")).join(" | "),
        price: Number(price),
        srp_price: srpPrice.trim() ? Number(srpPrice) : null,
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

      setTitle(""); setCategory("Basketball Shoes"); setBrand("Nike"); setListingType("on_hand"); setSelectedSizeSystems(["US Men"]); setActiveSizeSystem("US Men"); setSizeSelections({ "US Men": [], "US Women": [], UK: [], EU: [], CM: [], GS: [] }); setCustomSize(""); setPrice(""); setSrpPrice(""); setShoeCondition(""); setSellingTags([]);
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
                <select id="listing-category" value={category} onChange={e => setCategory(e.target.value)}>
                  <option>Basketball Shoes</option><option>Casual Shoes</option><option>Running Shoes</option><option>Lifestyle Shoes</option><option>Training Shoes</option><option>Walking Shoes</option><option>Skateboarding Shoes</option><option>Slides &amp; Sandals</option><option>Formal Shoes</option><option>Others</option>
                </select>
              </div>
              <div className="listing-field">
                <label htmlFor="listing-brand">Shoe Brand <em>*</em></label>
                <select id="listing-brand" required value={brand} onChange={e => setBrand(e.target.value)}>
                  <option>Nike</option><option>Jordan</option><option>adidas</option><option>New Balance</option><option>ASICS</option><option>PUMA</option><option>Converse</option><option>Under Armour</option><option>Vans</option><option>On Cloud</option><option>HOKA</option><option>Onitsuka Tiger</option><option>Salomon</option><option>ANTA</option><option>Li-Ning</option><option>World Balance</option><option>Skechers</option><option>Crocs</option><option>Birkenstock</option><option>Reebok</option><option>Mizuno</option><option>Others</option>
                </select>
                <small>The selected brand's verified size chart is used for automatic equivalents when available.</small>
              </div>
              <div className="listing-field listing-field-full listing-size-panel">
                <div className="listing-size-heading">
                  <span className="listing-size-heading-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M3 16.5 8.4 11l3.1 2.1 3.2-2.5 2.2 1.2 4.1 4.7c.7.8.1 2-1 2H5c-1.8 0-2.8-1.2-2-2Z"/><path d="m8.4 11 1.2-3.2 2.5 1.8M5.7 17.3h.1m3.1 0h.1m3.1 0h.1m3.1 0h.1"/></svg></span>
                  <div className="listing-size-heading-copy"><label>Available Sizes <em>*</em></label><small>Choose US Men or US Women as your main size. Other systems are optional.</small></div>
                </div>
                <div className="listing-size-choice-layout">
                  <div><span className="listing-size-overline">PRIMARY SIZE</span><div role="group" aria-label="Primary US size system" className="listing-size-systems listing-size-primary-buttons">
                    {primarySizeSystems.map(system => { const selected=selectedSizeSystems.includes(system); const active=activeSizeSystem===system; return <button key={system} type="button" aria-pressed={selected} onClick={()=>{if(!selected)toggleSizeSystem(system);else if(active)toggleSizeSystem(system);else setActiveSizeSystem(system);}} className={active?"listing-size-system active":selected?"listing-size-system selected":"listing-size-system"}>{selected?"✓ ":""}{system}</button>; })}
                  </div></div>
                  <div className="listing-size-optional"><div role="group" aria-label="UK, EU, CM and GS size systems" className="listing-size-systems listing-size-optional-buttons">
                    {optionalSizeSystems.map(system => { const selected=selectedSizeSystems.includes(system); const active=activeSizeSystem===system; return <button key={system} type="button" aria-pressed={selected} onClick={()=>{if(!selected)toggleSizeSystem(system);else if(active)toggleSizeSystem(system);else setActiveSizeSystem(system);}} className={active?"listing-size-system active":selected?"listing-size-system selected":"listing-size-system"}>{selected?"✓ ":""}{system}</button>; })}
                  </div></div>
                </div>
                <div className="listing-size-auto-note" role="note"><span className="listing-size-auto-icon" aria-hidden="true">↻</span><span><strong>Automatic conversion:</strong> Select a US size to preview equivalent UK, EU, CM and GS sizes using the selected brand's chart. You can still manually select other size systems above.</span></div>
                <div className="listing-size-chart-status" role="status"><span className={hasVerifiedSizeChart?"listing-chart-status-dot ready":"listing-chart-status-dot"}/>{hasVerifiedSizeChart?"Verified size chart available for the selected brand.":"A verified size chart is not available for this selection. Automatic equivalents will be shown as unavailable."}</div>
                <div className="listing-size-active-label">{activeSizeSystem} sizes</div>
                <div ref={sizeSliderRef} className="listing-size-grid" role="group" aria-label={activeSizeSystem+" sizes; swipe horizontally to browse"}>
                  {standardSizes[activeSizeSystem].map(value=>{const active=sizeSelections[activeSizeSystem].includes(value);return <button key={value} type="button" aria-pressed={active} onClick={()=>setSizeSelections(current=>({...current,[activeSizeSystem]:active?current[activeSizeSystem].filter(item=>item!==value):[...current[activeSizeSystem],value]}))} className={active?"listing-size-option active":"listing-size-option"}>{value}{active&&<span aria-hidden="true"> ✓</span>}</button>;})}
                </div>
                {automaticSizeGroups.length>0&&<div className="listing-auto-equivalents">{automaticSizeGroups.map(group=><div className="listing-auto-equivalent-row" key={group.system}><strong>{group.system}: {group.values.join(", ")}</strong><div className="listing-auto-equivalent-values">{group.equivalents.map(item=><span key={item.system}><b>{item.system}</b>{item.values.length?item.values.join(", "):"—"}</span>)}</div></div>)}</div>}
                <div className="listing-custom-size-heading">Custom size for <strong>{activeSizeSystem}</strong></div>
                <div className="listing-custom-size"><input aria-label="Custom shoe size" inputMode="decimal" value={customSize} onChange={e=>setCustomSize(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();addCustomSize();}}} placeholder={activeSizeSystem==="GS"?"Enter a size (e.g. 3.5Y, 4Y)":"Enter a size (e.g. 17, 18, 18.5)"}/><button type="button" onClick={addCustomSize} disabled={!customSize.trim()}><span aria-hidden="true">＋</span> Add</button></div>
                {customSize.trim()&&!/^\\d+(?:\\.\\d+)?Y?$/i.test(customSize.trim())&&<small className="listing-size-input-hint">Enter a valid size, such as 17, 18.5 or 4Y.</small>}
                <div className="listing-selected-sizes"><strong>Selected sizes:</strong> {groupedSelectedSizes.length?groupedSelectedSizes.join("  |  "):"No sizes selected yet"}</div>
              </div>
              <div className="listing-field">
                <label htmlFor="listing-srp-price">SRP / Original Price (PHP) <span style={{color:"#64748B",fontWeight:600}}>— Optional</span></label>
                <div className="listing-price-wrap"><span>₱</span><input id="listing-srp-price" type="number" min="0.01" step="0.01" value={srpPrice} onChange={e => setSrpPrice(e.target.value)} placeholder="Enter original retail price (optional)" /></div>
                <small>Leave blank if you do not want to display an SRP. If entered, it must be higher than your selling price.</small>
              </div>
              <div className="listing-field">
                <label htmlFor="listing-price">Selling Price in PHP <em>*</em></label>
                <div className="listing-price-wrap listing-price-highlight"><span>₱</span><input id="listing-price" required type="number" min="1" step="0.01" value={price} onChange={e => setPrice(e.target.value)} placeholder="e.g. 5,000" /></div>
              </div>
              <div className="listing-field">
                <label htmlFor="listing-messenger">Messenger link <em>*</em></label>
                <input id="listing-messenger" required type="url" value={messenger} onChange={e => setMessenger(e.target.value)} placeholder="https://m.me/yourpage" />
                <small>Buyers can tap this link to message you about the product.</small>
                <details className="messenger-link-help" style={{marginTop:8,border:"1px solid #FCA5A5",borderRadius:10,background:"#FFF5F5",padding:"9px 12px"}}>
                  <summary style={{cursor:"pointer",listStyle:"none",color:"#DC2626",fontWeight:900,fontSize:13,lineHeight:1.4,display:"flex",alignItems:"center",justifyContent:"space-between",gap:8}}>
                    <span>How to get my Messenger link?</span>
                    <span aria-hidden="true" style={{fontSize:16,flex:"0 0 auto",color:"#DC2626"}}>＋</span>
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
              <div className="listing-condition-tags-row" style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:14,alignItems:"start",gridColumn:"1 / -1",width:"100%"}}>
              <div className="listing-field listing-tags-field">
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
              <div className="listing-field listing-condition-field">
                <label htmlFor="listing-condition">Shoe Condition <em>*</em></label>
                <select id="listing-condition" required value={shoeCondition} onChange={e => setShoeCondition(e.target.value)}>
                  <option value="">Select shoe condition</option>
                  {shoeConditions.map(condition => <option key={condition} value={condition}>{condition}</option>)}
                </select>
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

          <div className="listing-bottom-info-row" style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:12,alignItems:"stretch",marginTop:14,width:"100%"}}>
            <details className="listing-guidelines" style={{margin:0,width:"100%",minWidth:0,boxSizing:"border-box",alignSelf:"stretch",border:"1px solid #FCA5A5",borderLeft:"4px solid #DC2626",borderRadius:12,background:"#FFF5F5",color:"#B91C1C",padding:"12px 14px"}}>
              <summary style={{cursor:"pointer",listStyle:"none",display:"flex",alignItems:"center",justifyContent:"space-between",gap:10,color:"#DC2626",fontWeight:900,fontSize:13,lineHeight:1.45,minHeight:20}}>
                <span style={{display:"inline-flex",alignItems:"center",gap:8}}><span aria-hidden="true">ⓘ</span> Listing Guidelines</span>
                <span aria-hidden="true">＋</span>
              </summary>
              <div style={{marginTop:12}}>
                <div className="listing-guideline-grid">
                  <p>✓ &nbsp;Post only authentic products.</p>
                  <p>✓ &nbsp;Use clear, actual product photos.</p>
                  <p>✓ &nbsp;Provide accurate size and price details.</p>
                  <p>✓ &nbsp;No counterfeit, replica, or misleading listings.</p>
                </div>
                <p className="listing-onhand-note"><strong>Listing status:</strong> This listing will be marked <b>On Hand</b> and shown after approval. Pre-Order is coming soon and is not available yet.</p>
              </div>
            </details>
            <details className="listing-account-warning" style={{margin:0,width:"100%",minWidth:0,boxSizing:"border-box",alignSelf:"stretch",border:"1px solid #FCA5A5",borderLeft:"4px solid #DC2626",borderRadius:12,background:"#FFF5F5",color:"#B91C1C",padding:"12px 14px"}}>
              <summary style={{cursor:"pointer",listStyle:"none",display:"flex",alignItems:"center",justifyContent:"space-between",gap:10,fontWeight:900,fontSize:13,lineHeight:1.45,color:"#DC2626",minHeight:20}}>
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
          </div>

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
        .listing-size-panel { padding:16px; border:1px solid #e5e7eb; border-radius:15px; background:linear-gradient(180deg,#fff 0%,#fcfaff 100%); }
        .listing-size-heading { display:flex; align-items:center; gap:9px; margin-bottom:12px; }
        .listing-size-heading-icon { display:grid; place-items:center; flex:0 0 34px; width:34px; height:34px; border-radius:10px; background:#f3e8ff; color:#7e22ce; }
        .listing-size-heading-icon svg { width:20px; height:20px; fill:none; stroke:currentColor; stroke-width:1.8; stroke-linecap:round; stroke-linejoin:round; }
        .listing-size-heading-copy { min-width:0; display:flex; align-items:baseline; flex-wrap:wrap; column-gap:8px; row-gap:2px; }
        .listing-size-heading label { display:block; margin:0; font-size:15px; font-weight:850; color:#111827; white-space:nowrap; }
        .listing-size-heading small { display:block; color:#64748b; font-size:11px; line-height:1.35; }
        .listing-size-choice-layout { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1.25fr); gap:15px; align-items:start; }
        .listing-size-optional { min-width:0; padding-left:15px; border-left:1px solid #e5e7eb; }
        .listing-size-overline { display:block; margin-bottom:7px; color:#64748b; font-size:10px; font-weight:900; letter-spacing:.07em; }
        .listing-size-overline small { font-size:10px; font-weight:650; letter-spacing:0; }
        .listing-size-primary-buttons { grid-template-columns:repeat(2,minmax(0,1fr)); }
        .listing-size-optional-buttons { grid-template-columns:repeat(4,minmax(0,1fr)); }
        .listing-size-auto-note { display:flex; gap:9px; align-items:flex-start; margin:13px 0 9px; padding:10px 12px; border:1px solid #eadcff; border-radius:11px; background:#faf5ff; color:#581c87; font-size:12px; line-height:1.5; }
        .listing-size-auto-icon { display:grid; place-items:center; flex:0 0 23px; width:23px; height:23px; border-radius:50%; background:#7e22ce; color:white; font-size:17px; font-weight:800; }
        .listing-size-chart-status { display:flex; align-items:center; gap:7px; margin:0 0 12px; color:#64748b; font-size:11px; line-height:1.4; }
        .listing-chart-status-dot { width:7px; height:7px; flex:0 0 7px; border-radius:50%; background:#f59e0b; }
        .listing-chart-status-dot.ready { background:#16a34a; }
        .listing-size-active-label { margin:0 0 7px; color:#334155; font-size:12px; font-weight:850; }
        .listing-size-grid { display:flex; flex-wrap:wrap; gap:7px; width:100%; max-width:100%; padding:2px 1px 9px; }
        .listing-size-option { flex:1 0 52px; min-width:48px; min-height:38px; padding:6px 4px; border:1px solid #d1d5db; border-radius:9px; background:#fff; color:#172033; font-size:12px; font-weight:750; cursor:pointer; }
        .listing-size-option.active { border:1.5px solid #9333ea; background:#f3e8ff; color:#6b21a8; }
        .listing-auto-equivalents { display:grid; gap:7px; margin:4px 0 12px; padding:10px; border:1px solid #e9d5ff; border-radius:11px; background:#fcfaff; }
        .listing-auto-equivalent-row { display:grid; grid-template-columns:minmax(110px,.8fr) minmax(0,2fr); gap:10px; align-items:center; color:#581c87; font-size:11px; }
        .listing-auto-equivalent-values { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:5px; }
        .listing-auto-equivalent-values span { display:grid; gap:2px; padding:5px 4px; border:1px solid #e9d5ff; border-radius:7px; background:white; text-align:center; color:#334155; overflow-wrap:anywhere; }
        .listing-auto-equivalent-values b { color:#7e22ce; font-size:9px; }
        .listing-custom-size-heading { margin:5px 0 0; color:#64748b; font-size:11px; }
        .listing-size-input-hint { display:block; margin-top:5px; color:#b91c1c; font-size:11px; }
        @media(max-width:680px) {
          .listing-size-panel { padding:12px; }
          .listing-size-heading { flex-wrap:nowrap; align-items:center; gap:8px; margin-bottom:10px; }
          .listing-size-heading-icon { flex-basis:32px; width:32px; height:32px; }
          .listing-size-heading-copy { display:flex; align-items:center; gap:6px; flex-wrap:wrap; }
          .listing-size-heading small { display:none; }
          .listing-size-choice-layout { grid-template-columns:1fr; gap:8px; }
          .listing-size-optional { padding:0; border:0; }
          .listing-size-optional-buttons { display:flex; flex-wrap:nowrap; gap:7px; margin:4px 0 10px; overflow-x:auto; overflow-y:hidden; padding:1px 1px 6px; -webkit-overflow-scrolling:touch; scrollbar-width:none; }
          .listing-size-optional-buttons::-webkit-scrollbar { display:none; }
          .listing-size-optional-buttons .listing-size-system { flex:0 0 66px; min-width:66px; min-height:36px; padding:6px 8px; }
          .listing-size-primary-buttons { grid-template-columns:repeat(2,minmax(0,1fr)); }
          .listing-size-system { min-height:38px; font-size:12px; }
          .listing-size-option { flex:1 0 42px; min-width:40px; min-height:36px; }
          .listing-auto-equivalent-row { grid-template-columns:1fr; gap:6px; }
        }
        @media(max-width:380px) { .listing-auto-equivalent-values { grid-template-columns:repeat(2,minmax(0,1fr)); } }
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
        .listing-price-highlight { border:1.5px solid #DC2626 !important; box-shadow:0 0 0 2px rgba(220,38,38,.07); }
      .listing-price-highlight > span { color:#DC2626 !important; font-weight:900; }
      .listing-price-highlight input::placeholder { color:#B91C1C !important; opacity:.62; }
      .listing-bottom-info-row > details { display:block; width:100%; min-width:0; }
      .listing-bottom-info-row > details > summary { color:#DC2626 !important; font-size:13px !important; font-weight:900 !important; line-height:1.45 !important; }
      .listing-bottom-info-row .listing-guideline-grid { margin-top:8px; }
      @media (max-width: 640px) {
        .listing-bottom-info-row { grid-template-columns:minmax(0,1fr) !important; }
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
          .listing-size-grid { grid-template-columns:repeat(4,minmax(0,1fr)); gap:6px; }
          .listing-size-option { min-height:34px; font-size:12px; }
          .listing-custom-size { margin-top:9px; }
          .listing-custom-size input,.listing-custom-size button { min-height:39px; font-size:12px; }
          .listing-selected-sizes { padding:8px 10px; font-size:12px; }
        }
 
        /* Final responsive overrides for the redesigned size selector. */
        .listing-size-panel { padding:16px; border:1px solid #e5e7eb; border-radius:15px; background:linear-gradient(180deg,#fff 0%,#fcfaff 100%); }
        .listing-size-heading { display:flex; align-items:center; gap:11px; margin-bottom:14px; }
        .listing-size-heading-icon { display:grid; place-items:center; flex:0 0 38px; width:38px; height:38px; border-radius:11px; background:#f3e8ff; color:#7e22ce; }
        .listing-size-heading-icon svg { width:22px; height:22px; fill:none; stroke:currentColor; stroke-width:1.8; stroke-linecap:round; stroke-linejoin:round; }
        .listing-size-heading label { display:block; margin:0 0 3px; font-size:15px; font-weight:850; color:#111827; }
        .listing-size-heading small { display:block; color:#64748b; font-size:12px; line-height:1.45; }
        .listing-size-conversion-tag { margin-left:auto; padding:7px 10px; border-radius:999px; background:#f3e8ff; color:#6b21a8; font-size:11px; font-weight:800; white-space:nowrap; }
        .listing-size-choice-layout { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1.25fr); gap:15px; align-items:start; }
        .listing-size-optional { min-width:0; padding-left:15px; border-left:1px solid #e5e7eb; }
        .listing-size-overline { display:block; margin-bottom:7px; color:#64748b; font-size:10px; font-weight:900; letter-spacing:.07em; }
        .listing-size-overline small { font-size:10px; font-weight:650; letter-spacing:0; }
        .listing-size-primary-buttons { grid-template-columns:repeat(2,minmax(0,1fr)); }
        .listing-size-optional-buttons { grid-template-columns:repeat(4,minmax(0,1fr)); }
        .listing-size-auto-note { display:flex; gap:9px; align-items:flex-start; margin:13px 0 9px; padding:10px 12px; border:1px solid #eadcff; border-radius:11px; background:#faf5ff; color:#581c87; font-size:12px; line-height:1.5; }
        .listing-size-auto-icon { display:grid; place-items:center; flex:0 0 23px; width:23px; height:23px; border-radius:50%; background:#7e22ce; color:white; font-size:17px; font-weight:800; }
        .listing-size-chart-status { display:flex; align-items:center; gap:7px; margin:0 0 12px; color:#64748b; font-size:11px; line-height:1.4; }
        .listing-chart-status-dot { width:7px; height:7px; flex:0 0 7px; border-radius:50%; background:#f59e0b; }
        .listing-chart-status-dot.ready { background:#16a34a; }
        .listing-size-active-label { margin:0 0 7px; color:#334155; font-size:12px; font-weight:850; }
        .listing-size-grid { display:flex; flex-wrap:wrap; gap:7px; width:100%; max-width:100%; padding:2px 1px 9px; }
        .listing-size-option { flex:1 0 52px; min-width:48px; min-height:38px; padding:6px 4px; border:1px solid #d1d5db; border-radius:9px; background:#fff; color:#172033; font-size:12px; font-weight:750; cursor:pointer; }
        .listing-size-option.active { border:1.5px solid #9333ea; background:#f3e8ff; color:#6b21a8; }
        .listing-auto-equivalents { display:grid; gap:7px; margin:4px 0 12px; padding:10px; border:1px solid #e9d5ff; border-radius:11px; background:#fcfaff; }
        .listing-auto-equivalent-row { display:grid; grid-template-columns:minmax(110px,.8fr) minmax(0,2fr); gap:10px; align-items:center; color:#581c87; font-size:11px; }
        .listing-auto-equivalent-values { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:5px; }
        .listing-auto-equivalent-values span { display:grid; gap:2px; padding:5px 4px; border:1px solid #e9d5ff; border-radius:7px; background:white; text-align:center; color:#334155; overflow-wrap:anywhere; }
        .listing-auto-equivalent-values b { color:#7e22ce; font-size:9px; }
        .listing-custom-size-heading { margin:5px 0 0; color:#64748b; font-size:11px; }
        .listing-size-input-hint { display:block; margin-top:5px; color:#b91c1c; font-size:11px; }
        @media(max-width:680px) {
          .listing-size-panel { padding:12px; }
          .listing-size-heading { flex-wrap:wrap; align-items:flex-start; }
          .listing-size-conversion-tag { margin-left:49px; margin-top:-6px; }
          .listing-size-choice-layout { grid-template-columns:1fr; gap:11px; }
          .listing-size-optional { padding:10px 0 0; border-left:0; border-top:1px solid #e5e7eb; }
          .listing-size-primary-buttons { grid-template-columns:repeat(2,minmax(0,1fr)); }
          .listing-size-optional-buttons { grid-template-columns:repeat(4,minmax(0,1fr)); }
          .listing-size-system { min-height:38px; font-size:12px; }
          .listing-size-option { flex:1 0 42px; min-width:40px; min-height:36px; }
          .listing-auto-equivalent-row { grid-template-columns:1fr; gap:6px; }
        }
        @media(max-width:380px) { .listing-size-optional-buttons,.listing-auto-equivalent-values { grid-template-columns:repeat(2,minmax(0,1fr)); } }

      @media (max-width: 640px) {
        .listing-condition-tags-row, .listing-bottom-info-row { grid-template-columns: minmax(0,1fr) !important; }
      }
      `}</style>
    </>
  );
}
