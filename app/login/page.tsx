"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

// Keep the in-progress signup draft in memory while navigating to legal pages.
// This avoids storing passwords or other form data in browser storage.
const signupDraft = {
  email: "",
  password: "",
  confirmPassword: "",
  acceptedTerms: false,
  acknowledgedPrivacy: false,
  inviteCode: "",
};

const RESEND_COOLDOWN_SECONDS = 60;

// Immutable document identifiers: publication date plus source blob SHA.
// When a policy changes, publish its new version and update the acceptance recorder.
const POLICY_VERSIONS = {
  terms: "2027-01-02@0eea6b0303ecf503f0d08c02d99e8947f696df07",
  privacy: "2027-01-01@a400b335a0245fbe280e17b8673914c4e02ad2a4",
  guidelines: "2027-01-01@0dac6633a133eb441603fb4048ee486f82328025",
} as const;

const POLICY_TITLES = {
  "/terms-of-service": "Terms of Use",
  "/privacy-policy": "Privacy Policy",
  "/community-guidelines": "Community Guidelines",
} as const;

function isEmailRateLimited(error: { code?: string; message: string }) {
  return error.code === "over_email_send_rate_limit" ||
    /email rate limit exceeded|too many emails|security purposes.*seconds/i.test(error.message);
}

function authEmailError(error: { code?: string; message: string }) {
  if (isEmailRateLimited(error)) {
    return "Email sending is temporarily limited. Please check your inbox and spam folder for an earlier confirmation link. If you have not received one, try again later.";
  }
  return error.message;
}

export default function Login() {
  const router = useRouter();

  const [email, setEmail] = useState(signupDraft.email);
  const [password, setPassword] = useState(signupDraft.password);
  const [confirmPassword, setConfirmPassword] = useState(signupDraft.confirmPassword);
  const [acceptedTerms, setAcceptedTerms] = useState(signupDraft.acceptedTerms);
  const [acknowledgedPrivacy, setAcknowledgedPrivacy] = useState(signupDraft.acknowledgedPrivacy);
  const [inviteCode, setInviteCode] = useState(signupDraft.inviteCode);
  const [isOwnerInvitation, setIsOwnerInvitation] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [verificationPending, setVerificationPending] = useState(false);
  const [resendAvailableAt, setResendAvailableAt] = useState(0);
  const [resendSeconds, setResendSeconds] = useState(0);
  const resendInFlight = useRef(false);
  const [isCreateAccount, setIsCreateAccount] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [policyUrl, setPolicyUrl] = useState<keyof typeof POLICY_TITLES | null>(null);
  function startResendCooldown() {
    setResendAvailableAt(Date.now() + RESEND_COOLDOWN_SECONDS * 1000);
    setResendSeconds(RESEND_COOLDOWN_SECONDS);
  }

  useEffect(() => {
    if (!resendAvailableAt) return;
    const update = () => {
      const remaining = Math.max(0, Math.ceil((resendAvailableAt - Date.now()) / 1000));
      setResendSeconds(remaining);
      if (!remaining) setResendAvailableAt(0);
    };
    update();
    const interval = window.setInterval(update, 1000);
    return () => window.clearInterval(interval);
  }, [resendAvailableAt]);

  function openVerification(pendingEmail: string) {
    setEmail(pendingEmail);
    setVerificationPending(true);
    setIsCreateAccount(false);
    setShowPassword(false);
    setPassword("");
    setConfirmPassword("");
    signupDraft.password = "";
    signupDraft.confirmPassword = "";
    setMessage("Your email is not verified yet. Check your inbox and spam folder, or request a new confirmation email below.");
  }

  function changeAccountMode(createAccount: boolean) {
    setIsCreateAccount(createAccount);
    setMessage("");
    const params = new URLSearchParams(window.location.search);
    if (createAccount) params.set("mode", "signup");
    else params.delete("mode");
    const query = params.toString();
    router.replace(query ? `/login?${query}` : "/login", { scroll: false });
  }

  // Route only accounts confirmed by the database admin check to /admin.
  // Every other signed-in account continues to the normal seller dashboard.
  async function routeSignedInUser() {
    if (!supabase) {
      router.replace("/dashboard");
      return;
    }

    const { data: sessionData } = await supabase.auth.getSession();
    const currentUser = sessionData.session?.user;
    if (!currentUser) return;

    // Defense in depth: never route an account whose email is not confirmed.
    if (!currentUser.email_confirmed_at) {
      const pendingEmail = currentUser.email || "";
      await supabase.auth.signOut();
      if (pendingEmail) {
        openVerification(pendingEmail);
      }
      return;
    }

    const { data: adminResult, error: adminError } =
      await supabase.rpc("is_sole_market_admin_identity");

    const params = new URLSearchParams(window.location.search);
    const redirect = params.get("redirect") || "";
    const safeSharedStorePath = /^\/s\/[A-Za-z0-9_-]{40,100}$/.test(redirect) || /^\/seller-stock\/[0-9a-fA-F-]{36}$/.test(redirect) ? redirect : null;

    if (!adminError && adminResult === true) {
      router.replace("/admin/security");
      router.refresh();
      return;
    }

    router.replace(safeSharedStorePath || "/dashboard");
    router.refresh();
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("invite")?.trim().toUpperCase() || "";
    const ownerInvite = params.get("source") === "owner";
    let savedCode = "";
    let savedOwnerInvite = false;
    if (/^[A-Z0-9_-]{3,64}$/.test(code)) {
      setInviteCode(code);
      setIsOwnerInvitation(ownerInvite);
      try {
        window.localStorage.setItem("sole_market_referral_invite", JSON.stringify({ code, owner: ownerInvite, expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000 }));
      } catch {}
    } else {
      try {
        const raw = window.localStorage.getItem("sole_market_referral_invite");
        const saved = raw ? JSON.parse(raw) as { code?: string; owner?: boolean; expiresAt?: number } : null;
        if (saved?.code && /^[A-Z0-9_-]{3,64}$/.test(saved.code) && typeof saved.expiresAt === "number" && saved.expiresAt > Date.now()) {
          savedCode = saved.code;
          savedOwnerInvite = saved.owner === true;
        } else window.localStorage.removeItem("sole_market_referral_invite");
      } catch {}
      if (savedCode) {
        setInviteCode(savedCode);
        setIsOwnerInvitation(savedOwnerInvite);
      }
    }
    if (params.get("mode") === "signup") setIsCreateAccount(true);

    void routeSignedInUser();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!supabase) {
      setMessage("Supabase is not configured.");
      return;
    }

    setBusy(true);
    setMessage("");

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      // Existing accounts that have not confirmed their email get the same
      // one-time signup confirmation flow as newly registered accounts.
      if (error.code === "email_not_confirmed" || /email not confirmed|email_not_confirmed/i.test(error.message)) {
        setBusy(false);
        openVerification(email.trim());
        return;
      }

      setBusy(false);
      setMessage(error.message);
      return;
    }

    const signedInUser = data.user;
    if (signedInUser && !signedInUser.email_confirmed_at) {
      await supabase.auth.signOut();
      setBusy(false);
      openVerification(email.trim());
      return;
    }

    const { data: persisted } = await supabase.auth.getSession();
    if (!persisted.session?.user && !data.session?.user) {
      setBusy(false);
      setMessage("Login succeeded but the session was not saved. Please try again.");
      return;
    }

    await routeSignedInUser();
    setBusy(false);
  }

  async function signup() {
    if (!supabase) {
      setMessage("Supabase is not configured.");
      return;
    }

    if (!email.trim() || password.length < 6) {
      setMessage("Enter a valid email and a password with at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setMessage("Your passwords do not match. Please check and try again.");
      return;
    }
    if (!acceptedTerms || !acknowledgedPrivacy) {
      setMessage("Please agree to the Terms of Use and Community Guidelines, and acknowledge the Privacy Policy to continue.");
      return;
    }

    setBusy(true);
    setMessage("");

    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/login?verified=1`,
        data: {
          ...(inviteCode.trim() ? { referral_code: inviteCode.trim().toUpperCase() } : {}),
          sole_market_legal_acceptance: {
            terms_version: POLICY_VERSIONS.terms,
            privacy_version: POLICY_VERSIONS.privacy,
            guidelines_version: POLICY_VERSIONS.guidelines,
            terms_and_guidelines_accepted: acceptedTerms,
            privacy_acknowledged: acknowledgedPrivacy,
          },
        },
      },
    });

    setBusy(false);

    if (error) {
      if (isEmailRateLimited(error)) startResendCooldown();
      setMessage(authEmailError(error));
      return;
    }

    try { window.localStorage.removeItem("sole_market_referral_invite"); } catch {}
    signupDraft.acceptedTerms = false;
    signupDraft.acknowledgedPrivacy = false;
    setAcceptedTerms(false);
    setAcknowledgedPrivacy(false);

    if (data.session) {
      await supabase.auth.signOut();
      setMessage("Email confirmation is not enabled yet. Please contact the Sole Market PH administrator.");
      return;
    }

    openVerification(email.trim());
    startResendCooldown();
    setMessage("Check your email and tap the confirmation link to verify your account. After confirming, return here and log in.");
  }

  async function resendVerificationCode() {
    if (!supabase || !email.trim() || busy || resendInFlight.current || Date.now() < resendAvailableAt) return;

    resendInFlight.current = true;
    setBusy(true);
    setMessage("");
    startResendCooldown();

    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: email.trim(),
        options: { emailRedirectTo: `${window.location.origin}/login?verified=1` },
      });
      setMessage(error ? authEmailError(error) : "A confirmation email was requested. Check your inbox and spam folder for the link.");
    } catch {
      setMessage("We could not request a confirmation email. Please try again later.");
    } finally {
      resendInFlight.current = false;
      setBusy(false);
    }
  }

  const passwordStrength = password.length === 0 ? 0 : [password.length >= 8, /[A-Z]/.test(password) && /[a-z]/.test(password), /\d/.test(password), /[^A-Za-z0-9]/.test(password)].filter(Boolean).length;
  const passwordStrengthLabel = passwordStrength <= 1 ? "Weak" : passwordStrength <= 2 ? "Fair" : passwordStrength === 3 ? "Good" : "Strong";

  return (
    <>
      <header className="top seller-auth-header">
        <Link className="seller-auth-brand" href="/" aria-label="Sole Market PH home">
          <span><strong>SOLE MARKET PH</strong><small>Built for the sneaker community</small></span>
        </Link>
        <nav className="seller-auth-nav">
          <Link href="/">Marketplace <span aria-hidden="true">↗</span></Link>
        </nav>
      </header>

      <main className="seller-auth-main">
        <section className="seller-auth-panel">
          <div className="seller-auth-hero">
            <div className="seller-auth-hero-icon" aria-hidden="true">▣</div>
            <div>
              <span className="seller-auth-eyebrow">SOLE MARKET PH SELLER CENTER</span>
              <h1>{verificationPending ? "Verify your email" : "Seller Account"}</h1>
              <p>
                {verificationPending
                  ? "Confirm your email address before logging in."
                  : "Create an account or log in to submit shoe listings and manage your store."}
              </p>
            </div>
          </div>

          <div className="seller-auth-form-wrap">
            {verificationPending ? (
              <div className="seller-auth-verification">
                <p className="notice" role="status">
                  Check the inbox and spam folder for <strong>{email}</strong>. If you have not received the confirmation email, you can request a new one below.
                </p>
                <button type="button" className="seller-auth-primary" disabled={busy || resendSeconds > 0} onClick={resendVerificationCode}>
                  {busy ? "Sending..." : resendSeconds > 0 ? `Resend available in ${resendSeconds}s` : "Resend confirmation email"}
                </button>
                <button type="button" className="seller-auth-secondary" disabled={busy}
                  onClick={() => { setVerificationPending(false); changeAccountMode(false); }}>
                  Back to login
                </button>
              </div>
            ) : (
              <>
                {inviteCode && (
                  <p className="notice" role="status">
                    Invitation code detected. Your referral code is pre-filled.
                  </p>
                )}
                <div className="seller-auth-tabs" role="tablist" aria-label="Seller account access">
                  <button type="button" role="tab" aria-selected={!isCreateAccount}
                    className={!isCreateAccount ? "active" : ""}
                    onClick={() => changeAccountMode(false)}>
                    Log In
                  </button>
                  <button type="button" role="tab" aria-selected={isCreateAccount}
                    className={isCreateAccount ? "active" : ""}
                    onClick={() => changeAccountMode(true)}>
                    Create Account
                  </button>
                </div>

                <form className="seller-auth-form" onSubmit={isCreateAccount ? (e) => { e.preventDefault(); void signup(); } : submit}>
                  <div className="field">
                    <label htmlFor="email">Email</label>
                    <input id="email" type="email" required autoComplete="email"
                      placeholder="Enter your email" value={email}
                      onChange={(e) => setEmail(e.target.value)} />
                  </div>

                  <div className="field">
                    <label htmlFor="password">Password</label>
                    <div className="seller-auth-password">
                      <input id="password" type={showPassword ? "text" : "password"} required minLength={6}
                        autoComplete={isCreateAccount ? "new-password" : "current-password"}
                        placeholder="Enter your password" value={password}
                        onChange={(e) => setPassword(e.target.value)} />
                      <button type="button" aria-label={showPassword ? "Hide password" : "Show password"}
                        onClick={() => setShowPassword((v) => !v)}>{showPassword ? "Hide" : "Show"}</button>
                    </div>
                  </div>

                  {isCreateAccount && (
                    <>
                      <div className="field">
                        <label htmlFor="confirmPassword">Confirm Password</label>
                        <div className="seller-auth-password">
                          <input id="confirmPassword" type={showPassword ? "text" : "password"} required minLength={6}
                            autoComplete="new-password" placeholder="Re-enter your password"
                            value={confirmPassword} onChange={(e) => { signupDraft.confirmPassword = e.target.value; setConfirmPassword(e.target.value); }} />
                        </div>
                      </div>
                      {password.length > 0 && (
                        <div className="seller-auth-strength" aria-live="polite">
                          <div className="seller-auth-strength-track">
                            {[1, 2, 3, 4].map((level) => (
                              <span key={level} className={passwordStrength >= level ? "filled" : ""} />
                            ))}
                          </div>
                          <small>Password strength: <strong>{passwordStrengthLabel}</strong>. Use 8+ characters with uppercase, lowercase, a number, and a symbol.</small>
                        </div>
                      )}
                      <div className="field">
                        <label htmlFor="referralCode">{isOwnerInvitation ? "Official Owner Invitation" : "Referral Code"} {!isOwnerInvitation && <span>(Optional)</span>}</label>
                        <input id="referralCode" type="text" autoComplete="off"
                          placeholder="Enter a referral code if you have one"
                          value={inviteCode} readOnly={isOwnerInvitation}
                          onChange={(e) => { const value = e.target.value.toUpperCase(); signupDraft.inviteCode = value; setInviteCode(value); }} />
                        <small>{isOwnerInvitation ? "Owner invitation detected. This code is saved automatically and cannot be changed." : "You can register without a referral code."}</small>
                      </div>
                      <div className="seller-auth-terms">
                        <input id="acceptTerms" type="checkbox" checked={acceptedTerms}
                          onChange={(e) => { signupDraft.acceptedTerms = e.target.checked; setAcceptedTerms(e.target.checked); }} required />
                        <label htmlFor="acceptTerms">I agree to the Terms of Use and Community Guidelines of Sole Market PH.</label>
                      </div>
                      <div className="seller-auth-terms">
                        <input id="acknowledgePrivacy" type="checkbox" checked={acknowledgedPrivacy}
                          onChange={(e) => { signupDraft.acknowledgedPrivacy = e.target.checked; setAcknowledgedPrivacy(e.target.checked); }} required />
                        <label htmlFor="acknowledgePrivacy">I acknowledge that I have read the Privacy Policy.</label>
                      </div>
                      <div className="seller-auth-policy-links" aria-label="Legal policies">
                        <button type="button" className="seller-auth-policy-link" onClick={() => setPolicyUrl("/terms-of-service")}>
                          <span className="seller-auth-policy-icon" aria-hidden="true">▤</span>
                          <span>Terms of Use</span>
                          <span className="seller-auth-policy-arrow" aria-hidden="true">›</span>
                        </button>
                        <button type="button" className="seller-auth-policy-link" onClick={() => setPolicyUrl("/privacy-policy")}>
                          <span className="seller-auth-policy-icon" aria-hidden="true">◇</span>
                          <span>Privacy Policy</span>
                          <span className="seller-auth-policy-arrow" aria-hidden="true">›</span>
                        </button>
                        <button type="button" className="seller-auth-policy-link" onClick={() => setPolicyUrl("/community-guidelines")}>
                          <span className="seller-auth-policy-icon" aria-hidden="true">▤</span>
                          <span>Community Guidelines</span>
                          <span className="seller-auth-policy-arrow" aria-hidden="true">›</span>
                        </button>
                      </div>
                      <p className="seller-auth-email-note">After registration, check your inbox (and spam folder) and verify your email to activate your seller account.</p>
                    </>
                  )}

                  <button type="submit" className="seller-auth-primary" disabled={busy || (isCreateAccount && (resendSeconds > 0 || !acceptedTerms || !acknowledgedPrivacy))}>
                    {busy ? "Please wait..." : isCreateAccount && resendSeconds > 0 ? `Try again in ${resendSeconds}s` : isCreateAccount ? "Create Account" : "Log In"}
                    <span aria-hidden="true">→</span>
                  </button>
                </form>
                <p className="seller-auth-switch">
                  {isCreateAccount ? "Already have an account?" : "New to Sole Market PH?"}
                  <button type="button" onClick={() => changeAccountMode(!isCreateAccount)}>
                    {isCreateAccount ? "Log In" : "Create an Account"}
                  </button>
                </p>
              </>
            )}

            {message && <p className="notice seller-auth-message" role="status">{message}</p>}
          </div>
        </section>
      </main>

      {policyUrl && (
        <div role="dialog" aria-modal="true" aria-label={POLICY_TITLES[policyUrl]}
          style={{ position: "fixed", inset: 0, zIndex: 10000, background: "rgba(8, 15, 30, 0.78)", display: "flex", flexDirection: "column", padding: "max(12px, env(safe-area-inset-top)) 12px max(12px, env(safe-area-inset-bottom))" }}>
          <div style={{ width: "100%", maxWidth: 980, margin: "0 auto", display: "flex", flexDirection: "column", flex: 1, minHeight: 0, background: "#fff", borderRadius: 14, overflow: "hidden" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "12px 16px", borderBottom: "1px solid #e5e7eb", color: "#111827" }}>
              <strong>{POLICY_TITLES[policyUrl]}</strong>
              <button type="button" onClick={() => setPolicyUrl(null)} aria-label="Close policy and return to Create Account"
                style={{ border: 0, borderRadius: 8, padding: "9px 14px", background: "#111827", color: "#fff", fontWeight: 600 }}>
                Close ✕
              </button>
            </div>
            <iframe title={POLICY_TITLES[policyUrl]} src={policyUrl}
              style={{ width: "100%", flex: 1, minHeight: 0, border: 0, background: "#fff" }} />
          </div>
        </div>
      )}
    </>
  );
}

