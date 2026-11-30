"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

export default function SupportPage() {
  const [name,setName]=useState("");
  const [email,setEmail]=useState("");
  const [subject,setSubject]=useState("General support");
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  const [error,setError]=useState("");

  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(!supabase){setError("Support is temporarily unavailable. Please try again later.");return;}
    setBusy(true);setError("");setNotice("");
    const {data:auth}=await supabase.auth.getUser();
    const {error:submitError}=await supabase.from("support_requests").insert({
      user_id:auth.user?.id||null,
      name:name.trim(),email:email.trim(),subject,message:message.trim()
    });
    if(submitError) setError("We could not send your message. Please try again later.");
    else {setNotice("Your support request has been submitted. Keep your email available in case our team needs to follow up.");setName("");setEmail("");setSubject("General support");setMessage("");}
    setBusy(false);
  }

  return (
    <main className="support-page">
      <div className="support-shell">
        <nav className="support-nav" aria-label="Page navigation">
          <Link href="/" className="support-back">← <span>SOLE MARKET PH</span></Link>
          <div className="support-nav-links"><Link href="/">Marketplace</Link><Link href="/privacy">Privacy</Link></div>
        </nav>
        <header className="support-hero">
          <div className="support-eyebrow"><span /> WE’RE HERE TO HELP</div>
          <h1>SOLE MARKET PH<br/>Support</h1>
          <p>Contact the marketplace management team about listings, accounts, seller verification, subscriptions, privacy or safety concerns.</p>
          <div className="support-hero-badge"><span>✉</span> Official support channel</div>
          <div className="support-hero-decoration" aria-hidden="true" />
        </header>
        <section className="support-card">
          <div className="support-card-heading">
            <div><span className="support-section-label">CONTACT US</span><h2>How can we help?</h2><p>Send us a message and our team can review your request.</p></div>
            <div className="support-card-icon" aria-hidden="true">?</div>
          </div>
          {notice&&<p className="support-feedback support-success" role="status">{notice}</p>}
          {error&&<p className="support-feedback support-error" role="alert">{error}</p>}
          <form className="support-form" onSubmit={submit}>
            <div className="support-field"><label htmlFor="support-name">Name</label><input id="support-name" required maxLength={100} value={name} onChange={e=>setName(e.target.value)} placeholder="Your full name"/></div>
            <div className="support-field"><label htmlFor="support-email">Email for reply</label><input id="support-email" type="email" required maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></div>
            <div className="support-field"><label htmlFor="support-subject">Topic</label><select id="support-subject" value={subject} onChange={e=>setSubject(e.target.value)}><option>General support</option><option>Report or safety concern</option><option>Privacy or personal data request</option><option>Account deletion</option><option>Seller verification</option><option>Subscription or payment</option><option>Listing issue</option></select></div>
            <div className="support-field"><label htmlFor="support-message">Message</label><textarea id="support-message" required minLength={10} maxLength={3000} rows={6} value={message} onChange={e=>setMessage(e.target.value)} placeholder="Tell us how we can help..."/></div>
            <button className="support-submit" type="submit" disabled={busy}>{busy?"Sending...":"Send Support Request"} <span>→</span></button>
          </form>
          <div className="support-privacy-note"><span>i</span><p>Do not include passwords, one-time codes, full card numbers or unnecessary identity documents in a support message. See our <Link href="/privacy">Privacy Policy</Link> and <Link href="/terms">Terms of Use</Link>.</p></div>
        </section>
        <footer className="support-footer"><span>SOLE MARKET PH</span><span>We’re here to help keep the marketplace safe.</span></footer>
      </div>
    </main>
  );
}
