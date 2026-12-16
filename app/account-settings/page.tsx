"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function AccountSettingsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [verified, setVerified] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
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

  if (loading) return <main style={{maxWidth:760,margin:"40px auto",padding:20,color:"#172033"}}>Loading account settings…</main>;

  const itemStyle = { display:"flex",alignItems:"center",justifyContent:"space-between",gap:16,padding:"17px 18px",border:"1px solid #dbe3ef",borderRadius:14,background:"#fff",textDecoration:"none",color:"#172033" } as const;

  return <main style={{minHeight:"100vh",background:"#f7faff",padding:"24px 16px 48px",color:"#172033"}}>
    <div style={{maxWidth:760,margin:"0 auto"}}>
      <header style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,marginBottom:24}}>
        <Link href="/" style={{fontWeight:900,fontSize:19,color:"#101828",textDecoration:"none"}}>SOLE MARKET <span style={{color:"#075ce5"}}>PH</span></Link>
        <Link href="/" style={{color:"#075ce5",fontWeight:700,textDecoration:"none"}}>← Back to Marketplace</Link>
      </header>
      <section style={{background:"#fff",border:"1px solid #dbe3ef",borderRadius:20,padding:22,boxShadow:"0 8px 28px rgba(15,23,42,.05)"}}>
        <p style={{margin:"0 0 6px",fontSize:12,fontWeight:800,letterSpacing:1.2,color:"#075ce5"}}>YOUR ACCOUNT</p>
        <h1 style={{margin:"0 0 8px",fontSize:28}}>Account Settings</h1>
        <p style={{margin:"0 0 22px",color:"#64748b",lineHeight:1.5}}>Manage your sign-in details and account information.</p>

        {error && <p role="alert" style={{padding:12,borderRadius:10,background:"#fef2f2",color:"#b42318"}}>{error}</p>}
        {message && <p role="status" style={{padding:12,borderRadius:10,background:"#ecfdf3",color:"#067647"}}>{message}</p>}

        <div style={{display:"grid",gap:11}}>
          <Link href="/settings" style={itemStyle}>
            <span><strong style={{display:"block",fontSize:16}}>Account Information</strong><small style={{display:"block",marginTop:4,color:"#64748b"}}>Manage your profile and contact details</small></span><span aria-hidden="true" style={{color:"#075ce5",fontSize:22}}>›</span>
          </Link>
          <div style={itemStyle}>
            <span><strong style={{display:"block",fontSize:16}}>Email Verification</strong><small style={{display:"block",marginTop:4,color:"#64748b",overflowWrap:"anywhere"}}>{email}</small></span>
            <span style={{fontSize:12,fontWeight:800,color:verified?"#067647":"#b45309",whiteSpace:"nowrap"}}>{verified?"Verified":"Not verified"}</span>
          </div>
          {!verified && <button type="button" onClick={resendVerification} style={{justifySelf:"start",border:0,background:"transparent",color:"#075ce5",fontWeight:800,cursor:"pointer",padding:"2px 4px"}}>Resend verification email</button>}
          <div style={{padding:18,border:"1px solid #dbe3ef",borderRadius:14,background:"#fff"}}>
            <h2 style={{margin:"0 0 5px",fontSize:17}}>Change Password</h2>
            <p style={{margin:"0 0 14px",fontSize:13,color:"#64748b"}}>Choose a strong password with at least 8 characters.</p>
            <form onSubmit={changePassword} style={{display:"grid",gap:11}}>
              <label style={{display:"grid",gap:6,fontSize:13,fontWeight:700}}>New password<input type="password" autoComplete="new-password" minLength={8} value={password} onChange={e=>setPassword(e.target.value)} required style={{width:"100%",boxSizing:"border-box",padding:12,border:"1px solid #cbd5e1",borderRadius:9,fontSize:15}} /></label>
              <label style={{display:"grid",gap:6,fontSize:13,fontWeight:700}}>Confirm new password<input type="password" autoComplete="new-password" minLength={8} value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} required style={{width:"100%",boxSizing:"border-box",padding:12,border:"1px solid #cbd5e1",borderRadius:9,fontSize:15}} /></label>
              <button type="submit" disabled={saving} style={{justifySelf:"start",padding:"11px 18px",border:0,borderRadius:9,background:"#075ce5",color:"#fff",fontWeight:800,cursor:saving?"wait":"pointer"}}>{saving?"Updating…":"Update Password"}</button>
            </form>
          </div>
          <Link href="/settings" style={itemStyle}>
            <span><strong style={{display:"block",fontSize:16}}>Privacy & Security</strong><small style={{display:"block",marginTop:4,color:"#64748b"}}>Manage account privacy and account deletion request</small></span><span aria-hidden="true" style={{color:"#075ce5",fontSize:22}}>›</span>
          </Link>
        </div>
        <p style={{margin:"18px 0 0",fontSize:12,color:"#64748b",lineHeight:1.5}}>Notifications preferences are not available yet. Marketplace announcements can be viewed from the announcements section.</p>
      </section>
    </div>
  </main>;
}
