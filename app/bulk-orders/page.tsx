"use client";

import Link from "next/link";
import { useState } from "react";
import { supabase } from "@/lib/supabase";

export default function BulkOrdersPage() {
  const [query, setQuery] = useState("");
  const [showSupplierForm, setShowSupplierForm] = useState(false);
  const [supplierStep, setSupplierStep] = useState(1);
  const [contactPerson, setContactPerson] = useState("");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [businessType, setBusinessType] = useState("retailer_reseller");
  const [registrationType, setRegistrationType] = useState("DTI");
  const [address, setAddress] = useState("");
  const [description, setDescription] = useState("");
  const [facebook, setFacebook] = useState("");
  const [instagram, setInstagram] = useState("");
  const [otherLink, setOtherLink] = useState("");
  const [supplierMessage, setSupplierMessage] = useState("");
  const [supplierGateMessage, setSupplierGateMessage] = useState("");
  const [submittingSupplier, setSubmittingSupplier] = useState(false);

  async function openSupplierApplication() {
    setSupplierGateMessage("");
    if (!supabase) {
      setSupplierGateMessage("Connection unavailable. Please try again later.");
      return;
    }
    const { data: auth, error: authError } = await supabase.auth.getSession();
    if (authError || !auth.session?.user) {
      window.location.href = "/login?next=/bulk-orders";
      return;
    }
    const { data: verification, error: verificationError } = await supabase
      .from("seller_verifications")
      .select("id")
      .eq("seller_id", auth.session.user.id)
      .eq("status", "verified")
      .limit(1)
      .maybeSingle();
    if (verificationError) {
      setSupplierGateMessage("We couldn't confirm your seller verification right now. Please try again.");
      return;
    }
    if (!verification) {
      setSupplierGateMessage("Supplier applications are available to verified sellers only. Please complete seller verification and wait for approval before applying.");
      return;
    }
    setShowSupplierForm(true);
    setSupplierStep(1);
    setSupplierMessage("");
  }

  async function continueSupplierApplication() {
    setSupplierMessage("");
    if (!contactPerson.trim() || !mobile.trim() || !email.trim() || !address.trim() || description.trim().length < 30) {
      setSupplierMessage("Please complete all required fields. Description must be at least 30 characters."); return;
    }
    if (![facebook, instagram, otherLink].some(value => value.trim())) {
      setSupplierMessage("Please provide at least one store or business link."); return;
    }
    if (!supabase) { setSupplierMessage("Connection unavailable. Please try again later."); return; }
    const { data: auth } = await supabase.auth.getSession();
    if (!auth.session?.user) { window.location.href = "/login?next=/bulk-orders"; return; }
    setSupplierStep(2);
  }

  async function submitSupplierApplication() {
    setSupplierMessage("");
    if (!supabase) { setSupplierMessage("Connection unavailable. Please try again later."); return; }
    setSubmittingSupplier(true);
    try {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError || !auth.user) { window.location.href = "/login?next=/bulk-orders"; return; }
      const { error } = await supabase.from("bulk_supplier_applications").insert({
        applicant_id: auth.user.id, contact_person: contactPerson.trim(), mobile_number: mobile.trim(), email: email.trim(),
        business_type: businessType, registration_type: registrationType, business_address: address.trim(), description: description.trim(),
        facebook_url: facebook.trim() || null, instagram_url: instagram.trim() || null, other_store_url: otherLink.trim() || null
      });
      if (error) throw error;
      setSupplierMessage("Application submitted! It is now pending admin review.");
      setSupplierStep(3);
    } catch (error) {
      setSupplierMessage(error instanceof Error && error.message.includes("duplicate") ? "You already have a pending supplier application." : (error instanceof Error ? error.message : "Could not submit application."));
    } finally { setSubmittingSupplier(false); }
  }

  const hasApprovedOffers = false;
  const searchActive = query.trim().length > 0;
  const emptyTitle = searchActive ? "No matching bulk offers yet" : "Approved bulk offers are coming soon";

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
          <button type="button" className="bulk-market-seller-cta" onClick={openSupplierApplication}>Become a Supplier <span>↗</span></button>
          {supplierGateMessage && <p className="bulk-supplier-gate-message" role="status">{supplierGateMessage}</p>}
          <small>Regular on-hand marketplace listings remain separate.</small>
        </section>

        <div className="bulk-market-footer-note">
          <span>✓</span> Supplier access is reviewed by SOLE MARKET PH to help keep wholesale offers reliable.
        </div>
      </section>
      {showSupplierForm && <div className="bulk-supplier-overlay" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setShowSupplierForm(false); }}>
        <section className="bulk-supplier-modal" role="dialog" aria-modal="true" aria-labelledby="bulk-supplier-title">
          <button className="bulk-supplier-close" type="button" onClick={() => setShowSupplierForm(false)} aria-label="Close">×</button>
          <h2 id="bulk-supplier-title">🤝 Become a Supplier</h2><p>Apply to be a verified wholesale supplier on SOLE MARKET PH.</p>
          <div className="bulk-supplier-steps"><span className={supplierStep===1?"active":""}>1 · Supplier Details</span><span className={supplierStep===2?"active":""}>2 · Review</span><span className={supplierStep===3?"active":""}>3 · Submitted</span></div>
          {supplierStep===1 && <>
            <h3>Supplier Details</h3>
            <label>Contact Person (Full Name) *<input required value={contactPerson} onChange={e=>setContactPerson(e.target.value)} placeholder="e.g. Juan Dela Cruz"/></label>
            <div className="bulk-supplier-two"><label>Mobile Number *<input required value={mobile} onChange={e=>setMobile(e.target.value)} placeholder="09XX XXX XXXX"/></label><label>Email Address *<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="supplier@email.com"/></label></div>
            <label>Business Type *<select value={businessType} onChange={e=>setBusinessType(e.target.value)}><option value="retailer_reseller">Retailer / Reseller</option><option value="wholesaler">Wholesaler</option><option value="distributor">Distributor</option><option value="manufacturer">Manufacturer</option></select></label>
            <label>Business Registration Type *<select value={registrationType} onChange={e=>setRegistrationType(e.target.value)}><option value="DTI">DTI</option><option value="SEC">SEC</option><option value="CDA">CDA</option><option value="BARANGAY_PERMIT">Barangay Business Permit</option><option value="MAYORS_PERMIT">Mayor’s / Business Permit</option><option value="NOT_REGISTERED">Not Yet Registered</option></select></label>
            <label>Business Address *<textarea rows={2} value={address} onChange={e=>setAddress(e.target.value)} placeholder="Complete address (Barangay, City/Municipality, Province)"/></label>
            <label className="bulk-supplier-description">Tell Us About Your Wholesale Business *<small>Please introduce your business and describe the shoe brands and products you plan to offer.</small><textarea rows={7} maxLength={1000} value={description} onChange={e=>setDescription(e.target.value)} placeholder={"You can include:\n• Shoe brands: Nike, Adidas, Jordan, New Balance, ASICS\n• Product types: Sneakers, Running, Basketball, Slides\n• Available quantities and wholesale deals\n• Source of products and minimum order\n• Other important business details"}/><small className="bulk-supplier-count">{description.length} / 1,000</small></label>
            <label>Facebook Page / Profile<input value={facebook} onChange={e=>setFacebook(e.target.value)} placeholder="https://facebook.com/yourstore"/></label>
            <div className="bulk-supplier-two"><label>Instagram (Optional)<input value={instagram} onChange={e=>setInstagram(e.target.value)} placeholder="Instagram link"/></label><label>Other Store Link (Optional)<input value={otherLink} onChange={e=>setOtherLink(e.target.value)} placeholder="Shopee, Lazada, TikTok"/></label></div>
            <p className="bulk-supplier-note">At least one store/business link is required. Only legitimate suppliers approved by SOLE MARKET PH will be featured. Supporting documents may be requested during review.</p>
            <button type="button" className="bulk-supplier-primary" onClick={continueSupplierApplication}>Review Application →</button>
          </>}
          {supplierStep===2 && <><h3>Review & Submit</h3><p>Please check your contact details, business registration, address, store links, and description before submitting. Applications are reviewed by the SOLE MARKET PH admin team.</p><div className="bulk-supplier-review"><strong>{contactPerson}</strong><span>{email} · {mobile}</span><span>{businessType.replace("_"," / ")} · {registrationType}</span><p>{description}</p></div><button type="button" className="bulk-supplier-primary" disabled={submittingSupplier} onClick={submitSupplierApplication}>{submittingSupplier?"Submitting…":"Submit Application →"}</button><button type="button" className="bulk-supplier-secondary" onClick={()=>setSupplierStep(1)}>← Edit Details</button></>}
          {supplierStep===3 && <><h3>Application Submitted</h3><p>Your supplier application has been received and is pending admin review. Approval is not automatic.</p><button type="button" className="bulk-supplier-primary" onClick={()=>setShowSupplierForm(false)}>Done</button></>}
          {supplierMessage && <p className="bulk-supplier-message" role="status">{supplierMessage}</p>}
        </section>
      </div>}
    </main>
  );
}
