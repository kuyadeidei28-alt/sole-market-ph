"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

const cardStyle = { display: "flex", alignItems: "center", gap: 14, minWidth: 0, padding: "16px 15px", border: "1px solid #dbe5f2", borderRadius: 16, background: "#fff", color: "#111827", textDecoration: "none", boxSizing: "border-box" as const, width: "100%" };
const iconBox = { display: "grid", placeItems: "center", flex: "0 0 48px", width: 48, height: 48, borderRadius: 14, background: "#e8f1ff", color: "#075ce5" };
const copyStyle = { display: "flex", flex: "1 1 auto", flexDirection: "column" as const, gap: 5, minWidth: 0 };
const titleStyle = { display: "block", fontSize: 17, lineHeight: 1.25, fontWeight: 800, color: "#172033" };
const descStyle = { display: "block", fontSize: 13, lineHeight: 1.45, color: "#64748b", overflowWrap: "anywhere" as const };
const chevronStyle = { flex: "0 0 auto", color: "#075ce5", fontSize: 27, lineHeight: 1 };

function Icon({ name }: { name: "settings" | "store" | "mail" | "lock" | "shield" | "eye" | "eyeOff" | "check" }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const paths = {
    settings: <><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-1.7 2.9-.2-.1a1.7 1.7 0 0 0-1.9.1 1.7 1.7 0 0 0-.8 1.5v.2h-3.4v-.2a1.7 1.7 0 0 0-1.1-1.6 1.7 1.7 0 0 0-1.8.2l-.2.1L7 17.2l.1-.2a1.7 1.7 0 0 0-.1-1.9 1.7 1.7 0 0 0-1.5-.8h-.2v-3.4h.2a1.7 1.7 0 0 0 1.6-1.1 1.7 1.7 0 0 0-.2-1.8L6.8 8l1.7-2.9.2.1a1.7 1.7 0 0 0 1.9-.1 1.7 1.7 0 0 0 .8-1.5v-.2h3.4v.2a1.7 1.7 0 0 0 1.1 1.6 1.7 1.7 0 0 0 1.8-.2l.2-.1 1.7 2.9-.1.2a1.7 1.7 0 0 0 .1 1.9 1.7 1.7 0 0 0 1.5.8h.2v3.4h-.2a1.7 1.7 0 0 0-1.6.9Z"/></>,
    store: <><path d="M3 10.5 4.5 4h15L21 10.5"/><path d="M4 10.5V20h16v-9.5"/><path d="M3 10.5a2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 5 0"/><path d="M9 20v-5h6v5"/></>,
    mail: <><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/></>,
    lock: <><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3"/><path d="M12 14v3"/></>,
    shield: <><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/></>,
    eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></>,
    eyeOff: <><path d="m3 3 18 18"/><path d="M10.6 5.1A10.7 10.7 0 0 1 12 5c6.5 0 10 7 10 7a16 16 0 0 1-3 3.8M6.2 6.2C3.5 8 2 12 2 12s3.5 7 10 7a10 10 0 0 0 3-.5"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></>,
    check: <path d="m5 12 4 4L19 6"/>
  } as const;
  return <svg viewBox="0 0 24 24" aria-hidden="true" style={{ width: 23, height: 23, display: "block", ...common }}>{paths[name]}</svg>;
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

  if (loading) return <main style={{ maxWidth: 760, margin: "40px auto", padding: 20, color: "#172033" }}>Loading account settings…</main>;

  const inputStyle = { width: "100%", minWidth: 0, height: 48, boxSizing: "border-box" as const, border: 0, outline: 0, background: "transparent", color: "#172033", fontSize: 15 };
  const fieldStyle = { display: "flex", alignItems: "center", gap: 8, width: "100%", minWidth: 0, padding: "0 12px", border: "1px solid #cbd5e1", borderRadius: 11, background: "#fff", boxSizing: "border-box" as const };
  const eyeButtonStyle = { display: "grid", placeItems: "center", flex: "0 0 34px", width: 34, height: 34, padding: 0, border: 0, borderRadius: 8, background: "transparent", color: "#64748b", cursor: "pointer" as const };

  return (
    <main className="account-settings-page" style={{ minHeight: "100vh", boxSizing: "border-box", background: "#f4f8ff", padding: "20px 14px 42px", color: "#172033" }}>
      <div className="account-settings-shell" style={{ width: "100%", maxWidth: 820, margin: "0 auto" }}>
        <header className="account-settings-header" style={{ display: "flex", flexWrap: "nowrap", alignItems: "center", justifyContent: "space-between", gap: 8, width: "100%", minWidth: 0, marginBottom: 22 }}>
          <Link href="/" className="account-settings-brand" style={{ display: "inline-flex", flex: "0 1 auto", alignItems: "center", whiteSpace: "nowrap", color: "#101828", textDecoration: "none", fontSize: 16, lineHeight: 1, fontWeight: 900, letterSpacing: "-.45px" }}>SOLE MARKET <span style={{ color: "#075ce5", marginLeft: 3 }}>PH</span></Link>
          <Link href="/" className="account-settings-back" style={{ display: "inline-flex", flex: "0 0 auto", alignItems: "center", justifyContent: "center", whiteSpace: "nowrap", padding: "9px 11px", border: "1px solid #d8e7ff", borderRadius: 11, background: "#eaf3ff", color: "#0754c8", textDecoration: "none", fontSize: 12, lineHeight: 1.15, fontWeight: 800 }}>← Back to Marketplace</Link>
        </header>

        <section className="account-settings-intro" style={{ display: "flex", alignItems: "center", gap: 14, padding: "12px 4px 22px" }}>
          <div className="account-settings-intro-icon" style={{ ...iconBox, flexBasis: 52, width: 52, height: 52 }}><Icon name="settings"/></div>
          <div style={{ minWidth: 0 }}>
            <p style={{ margin: "0 0 4px", color: "#075ce5", fontSize: 11, fontWeight: 900, letterSpacing: 1.8 }}>YOUR ACCOUNT</p>
            <h1 style={{ margin: "0 0 5px", fontSize: 29, lineHeight: 1.12, letterSpacing: "-.8px", color: "#111827" }}>Account Settings</h1>
            <span style={{ color: "#64748b", fontSize: 14, lineHeight: 1.45 }}>Manage your sign-in details and account information.</span>
          </div>
        </section>

        <section className="account-settings-panel" style={{ display: "grid", gap: 12, padding: 14, border: "1px solid #e3ebf5", borderRadius: 21, background: "#fff", boxShadow: "0 10px 30px rgba(31,70,125,.06)" }}>
          {error && <p role="alert" style={{ margin: 0, padding: 12, borderRadius: 10, background: "#fff1f0", color: "#b42318", fontSize: 13 }}>{error}</p>}
          {message && <p role="status" style={{ margin: 0, padding: 12, borderRadius: 10, background: "#eaf8ef", color: "#067647", fontSize: 13 }}>{message}</p>}

          <Link href="/settings" className="account-settings-card seller-profile-card" style={{ ...cardStyle, position: "relative", overflow: "hidden", minHeight: 142, padding: "22px 18px", gap: 15, border: "1px solid rgba(255,255,255,.72)", borderRadius: 22, background: "linear-gradient(112deg, #4b0c91 0%, #a500b9 48%, #f34a48 100%)", color: "#fff", boxShadow: "0 12px 26px rgba(155, 28, 160, .19)" }}>
            <span className="account-settings-icon" style={{ ...iconBox, position: "relative", zIndex: 1, flex: "0 0 58px", width: 58, height: 58, borderRadius: 17, background: "rgba(255,255,255,.97)", color: "#7100a8" }}><Icon name="store"/></span>
            <span className="account-settings-card-copy" style={{ ...copyStyle, position: "relative", zIndex: 1, gap: 7 }}>
              <strong style={{ ...titleStyle, color: "#fff", fontSize: 20, lineHeight: 1.15 }}>Seller Profile</strong>
              <small style={{ ...descStyle, color: "rgba(255,255,255,.93)", fontSize: 13, lineHeight: 1.45 }}>View or edit your store details, profile photo, location and contact options.</small>
            </span>
            <span className="account-settings-chevron" style={{ ...chevronStyle, position: "relative", zIndex: 1, color: "#fff", fontSize: 31 }} aria-hidden="true">↗</span>
            <span aria-hidden="true" style={{ position: "absolute", right: 12, bottom: -13, fontSize: 55, lineHeight: 1, opacity: .88, filter: "drop-shadow(0 2px 2px rgba(0,0,0,.12))", pointerEvents: "none" }}>🌴</span>
          </Link>

          <div className="account-settings-card email-card" style={cardStyle}>
            <span className="account-settings-icon" style={iconBox}><Icon name="mail"/></span>
            <span className="account-settings-card-copy" style={copyStyle}><strong style={titleStyle}>Email Verification</strong><small style={descStyle}>{email}</small>{!verified && <button className="account-settings-resend" type="button" onClick={resendVerification} style={{ alignSelf: "flex-start", padding: 0, border: 0, background: "transparent", color: "#075ce5", fontSize: 12, fontWeight: 800 }}>Resend verification email</button>}</span>
            <span className={verified ? "account-settings-verified" : "account-settings-unverified"} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 5, flex: "0 0 auto", padding: "7px 9px", borderRadius: 99, background: verified ? "#e7f8ef" : "#fff4df", color: verified ? "#087443" : "#a15c00", fontSize: 11, fontWeight: 850, whiteSpace: "nowrap" }}>{verified && <Icon name="check"/>}{verified ? "Verified" : "Not verified"}</span>
          </div>

          <section className="account-settings-card password-card" style={{ display: "block", padding: 16, border: "1px solid #dbe5f2", borderRadius: 16, background: "#fff", boxSizing: "border-box" }}>
            <div className="account-settings-password-heading" style={{ display: "flex", alignItems: "center", gap: 13, marginBottom: 16 }}>
              <span className="account-settings-icon" style={iconBox}><Icon name="lock"/></span>
              <span className="account-settings-card-copy" style={copyStyle}><strong style={titleStyle}>Change Password</strong><small style={descStyle}>Choose a strong password with at least 8 characters.</small></span>
            </div>
            <form onSubmit={changePassword} className="account-settings-password-form" style={{ display: "grid", gap: 12, width: "100%", minWidth: 0 }}>
              <label style={{ display: "grid", gap: 6, color: "#1f2937", fontSize: 13, fontWeight: 800 }}>New password
                <span className="account-settings-input-wrap" style={{ ...fieldStyle, minHeight: 50 }}><input type={showPassword ? "text" : "password"} autoComplete="new-password" minLength={8} value={password} onChange={e=>setPassword(e.target.value)} placeholder="Enter new password" required style={inputStyle}/><button type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={()=>setShowPassword(v=>!v)} style={eyeButtonStyle}><Icon name={showPassword ? "eyeOff" : "eye"}/></button></span>
              </label>
              <label style={{ display: "grid", gap: 6, color: "#1f2937", fontSize: 13, fontWeight: 800 }}>Confirm new password
                <span className="account-settings-input-wrap" style={{ ...fieldStyle, minHeight: 50 }}><input type={showConfirmPassword ? "text" : "password"} autoComplete="new-password" minLength={8} value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} placeholder="Re-enter new password" required style={inputStyle}/><button type="button" aria-label={showConfirmPassword ? "Hide password" : "Show password"} onClick={()=>setShowConfirmPassword(v=>!v)} style={eyeButtonStyle}><Icon name={showConfirmPassword ? "eyeOff" : "eye"}/></button></span>
              </label>
              <button type="submit" disabled={saving} className="account-settings-update-button" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 9, width: "100%", minHeight: 48, padding: "0 16px", border: 0, borderRadius: 11, background: "#075ce5", color: "#fff", fontSize: 14, fontWeight: 850, cursor: saving ? "wait" : "pointer" }}><Icon name="lock"/>{saving ? "Updating…" : "Update Password"}</button>
            </form>
          </section>

          <Link href="/privacy-policy" className="account-settings-card privacy-card" style={cardStyle}>
            <span className="account-settings-icon" style={iconBox}><Icon name="shield"/></span>
            <span className="account-settings-card-copy" style={copyStyle}><strong style={titleStyle}>Privacy &amp; Security</strong><small style={descStyle}>Review your privacy policy and account deletion information.</small></span>
            <span className="account-settings-chevron" style={chevronStyle} aria-hidden="true">›</span>
          </Link>
          <p className="account-settings-footnote" style={{ margin: "0 3px", color: "#64748b", fontSize: 11, lineHeight: 1.5 }}>For account deletion information, <Link href="/account-deletion" style={{ color: "#075ce5", fontWeight: 800, textDecoration: "none" }}>view the deletion process</Link>.</p>
        </section>
      </div>
    </main>
  );
}
