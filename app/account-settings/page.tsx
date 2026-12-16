"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

function Icon({ name }: { name: "settings" | "store" | "mail" | "lock" | "shield" | "eye" | "eyeOff" | "check" }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const paths = {
    settings: <><circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.5.9l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.5-.9l-1.7.7-1.4-2.4 1.4-1.1a7 7 0 0 1 0-1.8l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.5-.9l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.5.9l1.7-.7 1.4 2.4-1.4 1.1a7 7 0 0 1 0 1.8Z" transform="translate(-1 -1)"/></>,
    store: <><path d="M3 10.5 4.5 4h15L21 10.5"/><path d="M4 10.5V20h16v-9.5"/><path d="M3 10.5a2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 5 0"/><path d="M9 20v-5h6v5"/></>,
    mail: <><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/></>,
    lock: <><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3"/><path d="M12 14v3"/></>,
    shield: <><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/></>,
    eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></>,
    eyeOff: <><path d="m3 3 18 18"/><path d="M10.6 5.1A10.7 10.7 0 0 1 12 5c6.5 0 10 7 10 7a16 16 0 0 1-3 3.8M6.2 6.2C3.5 8 2 12 2 12s3.5 7 10 7a10 10 0 0 0 3-.5"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></>,
    check: <path d="m5 12 4 4L19 6"/>
  } as const;
  return <svg viewBox="0 0 24 24" aria-hidden="true" style={{ width: 25, height: 25, ...common }}>{paths[name]}</svg>;
}

export default function AccountSettingsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [verified, setVerified] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void (async () => {
      if (!supabase) { if (active) { setError("Account service is unavailable. Please try again later."); setLoading(false); } return; }
      const { data, error: authError } = await supabase.auth.getUser();
      if (!active) return;
      if (authError || !data.user) { router.replace("/login?next=/account-settings"); return; }
      setEmail(data.user.email || "");
      setVerified(Boolean(data.user.email_confirmed_at));
      setLoading(false);
    })();
    return () => { active = false; };
  }, [router]);

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(""); setMessage("");
    if (password.length < 8) { setError("Use at least 8 characters for your new password."); return; }
    if (password !== confirmPassword) { setError("The passwords do not match."); return; }
    if (!supabase) { setError("Account service is unavailable."); return; }
    setSaving(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setSaving(false);
    if (updateError) { setError(updateError.message); return; }
    setPassword(""); setConfirmPassword("");
    setMessage("Your password has been updated.");
  }

  async function resendVerification() {
    setError(""); setMessage("");
    if (!supabase || !email) return;
    const { error: resendError } = await supabase.auth.resend({ type: "signup", email });
    if (resendError) setError(resendError.message);
    else setMessage("A verification email has been sent. Check your inbox.");
  }

  if (loading) return <main className="account-settings-loading">Loading account settings…</main>;

  return (
    <main className="account-settings-page">
      <div className="account-settings-shell">
        <header className="account-settings-header">
          <Link href="/" className="account-settings-brand">SOLE MARKET <span>PH</span></Link>
          <Link href="/" className="account-settings-back">← <span>Back to Marketplace</span></Link>
        </header>

        <section className="account-settings-intro">
          <div className="account-settings-intro-icon"><Icon name="settings"/></div>
          <div><p>YOUR ACCOUNT</p><h1>Account Settings</h1><span>Manage your sign-in details and account information.</span></div>
        </section>

        <section className="account-settings-panel">
          {error && <p className="account-settings-alert error" role="alert">{error}</p>}
          {message && <p className="account-settings-alert success" role="status">{message}</p>}

          <Link href="/settings" className="account-settings-card seller-profile-card">
            <span className="account-settings-icon"><Icon name="store"/></span>
            <span className="account-settings-card-copy"><strong>Seller Profile</strong><small>View or edit your existing store details, profile photo, location and contact options.</small></span>
            <span className="account-settings-chevron" aria-hidden="true">›</span>
          </Link>

          <div className="account-settings-card email-card">
            <span className="account-settings-icon"><Icon name="mail"/></span>
            <span className="account-settings-card-copy"><strong>Email Verification</strong><small>{email}</small>{!verified && <button className="account-settings-resend" type="button" onClick={resendVerification}>Resend verification email</button>}</span>
            <span className={verified ? "account-settings-verified" : "account-settings-unverified"}>{verified && <Icon name="check"/>}{verified ? "Verified" : "Not verified"}</span>
          </div>

          <section className="account-settings-card password-card">
            <div className="account-settings-password-heading">
              <span className="account-settings-icon"><Icon name="lock"/></span>
              <span className="account-settings-card-copy"><strong>Change Password</strong><small>Choose a strong password with at least 8 characters.</small></span>
            </div>
            <form onSubmit={changePassword} className="account-settings-password-form">
              <label>New password
                <span className="account-settings-input-wrap"><input type={showPassword ? "text" : "password"} autoComplete="new-password" minLength={8} value={password} onChange={e=>setPassword(e.target.value)} placeholder="Enter new password" required/><button type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={()=>setShowPassword(v=>!v)}><Icon name={showPassword ? "eyeOff" : "eye"}/></button></span>
              </label>
              <label>Confirm new password
                <span className="account-settings-input-wrap"><input type={showConfirmPassword ? "text" : "password"} autoComplete="new-password" minLength={8} value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} placeholder="Re-enter new password" required/><button type="button" aria-label={showConfirmPassword ? "Hide password" : "Show password"} onClick={()=>setShowConfirmPassword(v=>!v)}><Icon name={showConfirmPassword ? "eyeOff" : "eye"}/></button></span>
              </label>
              <button type="submit" disabled={saving} className="account-settings-update-button"><Icon name="lock"/>{saving ? "Updating…" : "Update Password"}</button>
            </form>
          </section>

          <Link href="/privacy-policy" className="account-settings-card privacy-card">
            <span className="account-settings-icon"><Icon name="shield"/></span>
            <span className="account-settings-card-copy"><strong>Privacy &amp; Security</strong><small>Review your privacy policy and account deletion information.</small></span>
            <span className="account-settings-chevron" aria-hidden="true">›</span>
          </Link>
          <p className="account-settings-footnote">For account deletion information, <Link href="/account-deletion">view the deletion process</Link>.</p>
        </section>
      </div>
    </main>
  );
}
