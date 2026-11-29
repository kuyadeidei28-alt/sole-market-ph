"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

type SellerType = "personal" | "business";

async function sha256(file: File): Promise<string> {
  const bytes = await file.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest)).map(value => value.toString(16).padStart(2, "0")).join("");
}

export default function SellerVerificationPage() {
  const [sellerType, setSellerType] = useState<SellerType>("personal");
  const [legalName, setLegalName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [facebookUrl, setFacebookUrl] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [registrationType, setRegistrationType] = useState("DTI");
  const [idFile, setIdFile] = useState<File | null>(null);
  const [businessFile, setBusinessFile] = useState<File | null>(null);
  const [readabilityConfirmed, setReadabilityConfirmed] = useState(false);
  const [status, setStatus] = useState("");
  const [reason, setReason] = useState("");
  const [autoStatus, setAutoStatus] = useState("");
  const [autoNotes, setAutoNotes] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [hasVerification, setHasVerification] = useState(false);
  const [editReason, setEditReason] = useState("");
  const [editMessage, setEditMessage] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      if (!supabase) { setMessage("Database connection is unavailable."); setLoading(false); return; }
      const { data: auth } = await supabase.auth.getSession();
      const user = auth.session?.user;
      if (!user) { setMessage("Please log in first."); setLoading(false); return; }
      setEmail(user.email || "");
      const { data } = await supabase.from("seller_verifications").select("*").eq("seller_id", user.id).maybeSingle();
      if (!active) return;
      if (data) {
        setHasVerification(true);
        setStatus(data.status);
        setReason(data.rejection_reason || "");
        setSellerType(data.seller_type);
        setLegalName(data.legal_name || "");
        setPhone(data.phone || "");
        setAddress(data.address || "");
        setFacebookUrl(data.facebook_url || "");
        setBusinessName(data.business_name || "");
        setRegistrationType(data.registration_type || "DTI");
        setAutoStatus(data.automatic_check_status || "");
        setAutoNotes(data.automatic_check_notes || "");
      }
      setLoading(false);
    }
    void load();
    return () => { active = false; };
  }, []);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!supabase || submitting) return;
    if (!idFile) { setMessage("Please upload your valid government ID."); return; }
    if (sellerType === "business" && !businessFile) { setMessage("Please upload your business registration document."); return; }
    const allowed = ["image/jpeg","image/png","image/webp","application/pdf"];
    const files = [idFile, ...(sellerType === "business" && businessFile ? [businessFile] : [])];
    for (const file of files) {
      if (!allowed.includes(file.type) || file.size === 0 || file.size > 5 * 1024 * 1024) {
        setMessage("Documents must be readable JPG, PNG, WEBP, or PDF files and maximum 5 MB each."); return;
      }
    }
    if (legalName.trim().length < 5 || address.trim().length < 8) {
      setMessage("Please enter a complete legal name and full address."); return;
    }
    if (!phone.trim()) {
      setMessage("Please enter your mobile or landline number."); return;
    }
    if (phone.trim().length < 7) {
      setMessage("Please enter a valid mobile or landline number."); return;
    }
    if (!facebookUrl.trim()) {
      setMessage("Please provide your Facebook, Messenger, or Page link."); return;
    }
    if (!readabilityConfirmed) { setMessage("Please confirm that the uploaded documents are clear, complete, and readable."); return; }
    if (sellerType === "business" && (!businessName.trim() || !registrationType)) {
      setMessage("Please complete the business registration details."); return;
    }

    setSubmitting(true); setMessage("");
    let idPath: string | null = null;
    let businessPath: string | null = null;
    try {
      const { data: auth, error: authError } = await supabase.auth.getSession();
      const user = auth.session?.user;
      if (authError || !user) throw new Error("Please log in first.");

      const [idHash, businessHash] = await Promise.all([
        sha256(idFile),
        sellerType === "business" && businessFile ? sha256(businessFile) : Promise.resolve(null)
      ]);
      const { data: duplicateRows, error: duplicateError } = await supabase.rpc("check_seller_verification_duplicates", {
        p_id_document_hash: idHash,
        p_business_document_hash: businessHash
      });
      if (duplicateError) throw new Error("Automatic duplicate checking is not installed yet. Please contact support before submitting.");

      const duplicate = Array.isArray(duplicateRows) ? duplicateRows[0] : duplicateRows;
      const duplicateId = Boolean(duplicate?.duplicate_id_document);
      const duplicateBusiness = Boolean(duplicate?.duplicate_business_document);
      const automaticStatus = duplicateId || duplicateBusiness ? "failed" : "passed";
      const automaticNotes = duplicateId
        ? "The uploaded government ID file matches a document already submitted by another account. Manual review required."
        : duplicateBusiness
          ? "The uploaded business document file matches a document already submitted by another account. Manual review required."
          : "Basic checks passed: required fields, allowed file types, file size, and duplicate-file fingerprint. Document authenticity and identity have not been independently verified.";

      const upload = async (file: File, label: string) => {
        const ext = file.name.split(".").pop()?.toLowerCase() || "file";
        const path = user.id + "/" + crypto.randomUUID() + "-" + label + "." + ext;
        const { error } = await supabase!.storage.from("seller-verification-docs").upload(path,file,{upsert:false,contentType:file.type});
        if (error) throw error;
        return path;
      };
      idPath = await upload(idFile,"id");
      if (sellerType === "business" && businessFile) businessPath = await upload(businessFile,"business");

      const payload = {
        seller_id:user.id, seller_type:sellerType, legal_name:legalName.trim(),
        phone:phone.trim(), email:user.email || email, address:address.trim(),
        facebook_url:facebookUrl.trim() || null,
        business_name:sellerType === "business" ? businessName.trim() : null,
        registration_type:sellerType === "business" ? registrationType : null,
        id_document_path:idPath, business_document_path:businessPath,
        id_document_hash:idHash, business_document_hash:businessHash,
        automatic_check_status:automaticStatus, automatic_check_notes:automaticNotes,
        status:"pending", rejection_reason:null
      };
      const { error } = await supabase.from("seller_verifications").insert(payload);
      if (error) throw error;
      setHasVerification(true); setStatus("pending"); setReason(""); setAutoStatus(automaticStatus); setAutoNotes(automaticNotes);
      setMessage(duplicateId || duplicateBusiness
        ? "Submitted for manual review. The automatic checker detected a duplicate document file; posting remains locked."
        : "Automatic checks passed. Your documents are now awaiting final administrator review; posting remains locked.");
    } catch (error) {
      if (idPath || businessPath) {
        await supabase.storage.from("seller-verification-docs").remove([...(idPath ? [idPath] : []), ...(businessPath ? [businessPath] : [])]);
      }
      setMessage(error instanceof Error ? error.message : "Unable to submit verification.");
    } finally { setSubmitting(false); }
  }

  async function requestEdit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!supabase || editReason.trim().length < 10) {
      setEditMessage("Please explain the requested change in at least 10 characters.");
      return;
    }
    const { data: auth } = await supabase.auth.getSession();
    const user = auth.session?.user;
    if (!user) { setEditMessage("Please log in first."); return; }
    const { data: verification, error: verificationError } = await supabase
      .from("seller_verifications").select("id").eq("seller_id", user.id).single();
    if (verificationError || !verification) {
      setEditMessage("Unable to find your submitted verification record.");
      return;
    }
    const { error } = await supabase.from("seller_verification_edit_requests").insert({
      seller_id: user.id, verification_id: verification.id, reason: editReason.trim()
    });
    if (error) setEditMessage("Unable to send request: " + error.message);
    else { setEditReason(""); setEditMessage("Edit request sent to Admin. Your documents remain locked until Admin reviews your request."); }
  }

  if (loading) return <main className="panel">Loading verification...</main>;

  return (
    <>
      <header className="top verify-top">
        <Link className="brand" href="/"><img className="verify-brand-mark" src="/sole-market-logo.svg" alt="SOLE MARKET PH logo" /><span>SOLE <b>MARKET PH</b></span></Link>
        <nav><Link href="/dashboard">⌂ &nbsp;Dashboard</Link><Link href="/">▦ &nbsp;Marketplace</Link></nav>
      </header>
      <main className="verify-page">
        <section className="verify-card">
          <div className="verify-heading">
            <span className="verify-shield" aria-hidden="true">✓</span>
            <h1>Seller Verification</h1>
            <p>Complete your seller verification to unlock product posting and build trust with buyers.</p>
          </div>

          <div className="verify-alert"><span aria-hidden="true">ⓘ</span><p><strong>Important:</strong> Submit complete and valid documents. Once submitted, your verification details and documents cannot be edited or replaced unless you request an update from our Admin.</p></div>

          {hasVerification ? (
            <div className="verify-locked">
              <div className="verify-status-icon">✓</div>
              <div>
                <span className="verify-kicker">VERIFICATION STATUS</span>
                <h2>{status === "verified" ? "Verified Seller" : status === "pending" ? "Pending Verification" : "Admin Review Required"}</h2>
                <p>{status === "verified" ? "Your seller account is verified." : status === "pending" ? "Your submitted documents are awaiting review." : (reason || "Your submitted verification needs administrator review.")}</p>
                {autoStatus && <p><strong>Automatic check:</strong> {autoStatus.toUpperCase()}</p>}
                {autoNotes && <p className="verify-small-note">{autoNotes}</p>}
                <p className="verify-lock-copy"><strong>Record locked:</strong> Submitted details and documents cannot be edited or replaced directly. This protects your verification record.</p>
              </div>
              <form className="verify-edit-form" onSubmit={requestEdit}>
                <h3>Request an Edit from Admin</h3>
                <p>Tell us which information or document needs correction. Only Admin can authorize and make changes.</p>
                <label htmlFor="edit-reason">Reason for requested change *</label>
                <textarea id="edit-reason" required minLength={10} rows={4} value={editReason} onChange={e=>setEditReason(e.target.value)} placeholder="Explain which information or document needs correction and why." />
                <button className="verify-submit" type="submit">Send Edit Request</button>
                {editMessage && <p className="verify-feedback" role="status">{editMessage}</p>}
              </form>
            </div>
          ) : (
            <div className="verify-layout">
              <aside className="verify-guide">
                <h2><span>▤</span> Verification Guide</h2>
                <div className="verify-guide-item"><span className="verify-guide-icon">♙</span><div><h3>Personal Seller</h3><p>Required: Valid government-issued ID (e.g., UMID, Driver’s License, Passport, PhilID).</p></div></div>
                <div className="verify-guide-item"><span className="verify-guide-icon">▣</span><div><h3>Business / Page Seller</h3><p>Required: Government ID and business registration (e.g., DTI, SEC, CDA, or applicable permit).</p></div></div>
                <ul>
                  <li>All information must be true and complete.</li>
                  <li>Documents must be clear and readable.</li>
                  <li>Your submission will be reviewed by our management team.</li>
                </ul>
              </aside>

              <form className="verify-form" onSubmit={submit}>
                {status === "rejected" && <div className="verify-feedback"><strong>Verification needs changes:</strong> {reason || "Please review your details and documents."}</div>}
                <section className="verify-section">
                  <h2><span>♙</span> Seller Information</h2>
                  <div className="verify-fields">
                    <div className="verify-field"><label htmlFor="seller-type">Seller type <em>*</em></label><select id="seller-type" value={sellerType} onChange={e=>setSellerType(e.target.value as SellerType)}><option value="personal">Personal Seller – personal Facebook / Messenger</option><option value="business">Business / Page Seller – Facebook Business Page</option></select></div>
                    <div className="verify-field"><label htmlFor="legal-name">Full legal name (as shown on ID) <em>*</em></label><input id="legal-name" required minLength={5} value={legalName} onChange={e=>setLegalName(e.target.value)} placeholder="Enter your full legal name" /></div>
                    <div className="verify-field"><label htmlFor="phone">Mobile or landline number <em>*</em></label><input id="phone" required type="tel" value={phone} onChange={e=>setPhone(e.target.value)} placeholder="Enter mobile or landline number" /></div>
                    <div className="verify-field"><label htmlFor="email">Email address</label><input id="email" readOnly value={email} /></div>
                    <div className="verify-field"><label htmlFor="address">Complete address <em>*</em></label><textarea id="address" required minLength={8} rows={3} value={address} onChange={e=>setAddress(e.target.value)} placeholder="House / street, barangay, city, province, ZIP code" /></div>
                    <div className="verify-field"><label htmlFor="facebook-url">Facebook / Messenger / Page link <em>*</em></label><input id="facebook-url" required type="url" value={facebookUrl} onChange={e=>setFacebookUrl(e.target.value)} placeholder="https://facebook.com/... or https://m.me/..." /></div>
                    {sellerType === "business" && <div className="verify-field verify-business-name"><label htmlFor="business-name">Registered business name <em>*</em></label><input id="business-name" required value={businessName} onChange={e=>setBusinessName(e.target.value)} placeholder="Enter registered business name" /></div>}
                    {sellerType === "business" && <div className="verify-field"><label htmlFor="registration-type">Registration type <em>*</em></label><select id="registration-type" value={registrationType} onChange={e=>setRegistrationType(e.target.value)}><option value="DTI">DTI</option><option value="SEC">SEC</option><option value="CDA">CDA</option><option value="OTHER">Other applicable registration</option></select></div>}
                  </div>
                </section>

                <section className="verify-section verify-documents">
                  <h2><span>▤</span> Required Documents</h2>
                  <p className="verify-help">Upload clear and readable files. Accepted formats: JPG, PNG, WEBP, or PDF. Maximum 5 MB per file.</p>
                  <div className="verify-upload-grid">
                    <label className="verify-upload" htmlFor="government-id">
                      <span className="verify-upload-icon">▣</span><span className="verify-upload-copy"><strong>Government ID <em>*</em></strong><small>Upload a clear photo or scan of a valid government ID.</small><b>{idFile ? idFile.name : "Choose file to upload"}</b></span><span className="verify-upload-action">↑ &nbsp;Upload File</span>
                      <input id="government-id" required type="file" accept=".jpg,.jpeg,.png,.webp,.pdf" onChange={e=>setIdFile(e.target.files?.[0] || null)} />
                    </label>
                    {sellerType === "business" && <label className="verify-upload" htmlFor="business-document">
                      <span className="verify-upload-icon">▤</span><span className="verify-upload-copy"><strong>Business Registration Document <em>*</em></strong><small>Required for Business / Page Sellers (DTI, SEC, CDA, etc.).</small><b>{businessFile ? businessFile.name : "Choose file to upload"}</b></span><span className="verify-upload-action">↑ &nbsp;Upload File</span>
                      <input id="business-document" required type="file" accept=".jpg,.jpeg,.png,.webp,.pdf" onChange={e=>setBusinessFile(e.target.files?.[0] || null)} />
                    </label>}
                  </div>
                  <label className="verify-confirm"><input type="checkbox" checked={readabilityConfirmed} onChange={e=>setReadabilityConfirmed(e.target.checked)} required /><span>I confirm that the information is accurate and all uploaded documents are clear, complete, and readable.</span></label>
                </section>

                <button className="verify-submit" type="submit" disabled={submitting}>{submitting ? "Running automatic checks..." : "✓  Submit Verification"}</button>
                {message && <p className="verify-feedback" role="status">{message}</p>}
                <p className="verify-privacy">Your documents are collected only for seller verification and remain private. Automatic checks do not independently confirm document authenticity or identity.</p>
              </form>
            </div>
          )}
        </section>
      </main>
    </>
  );
}
