"use client";

import { useEffect, useState } from "react";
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
  inviteCode: "",
};

export default function Login() {
  const router = useRouter();

  const [email, setEmail] = useState(signupDraft.email);
  const [password, setPassword] = useState(signupDraft.password);
  const [confirmPassword, setConfirmPassword] = useState(signupDraft.confirmPassword);
  const [acceptedTerms, setAcceptedTerms] = useState(signupDraft.acceptedTerms);
  const [inviteCode, setInviteCode] = useState(signupDraft.inviteCode);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [verificationPending, setVerificationPending] = useState(false);
  const [verificationCode, setVerificationCode] = useState("");
  const [isCreateAccount, setIsCreateAccount] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [policyUrl, setPolicyUrl] = useState<"/terms-of-service" | "/privacy-policy" | null>(null);
  const [brandSlide, setBrandSlide] = useState(0);
  const brandSlides = ["brand", "benefits"] as const;

  useEffect(() => {
    const timer = window.setInterval(() => {
      setBrandSlide(current => (current + 1) % brandSlides.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, []);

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
        setEmail(pendingEmail);
        const { error: resendError } = await supabase.auth.resend({
          type: "signup",
          email: pendingEmail,
        });
        setVerificationPending(!resendError);
        setMessage(
          resendError
            ? "Your email is not verified. Please request a new verification code."
            : "Your email is not verified. We sent a confirmation link. Open the email and tap the link before logging in."
        );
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
    const code = params.get("invite");

    if (code) setInviteCode(code.trim().toUpperCase());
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
      if (/email not confirmed|email_not_confirmed/i.test(error.message)) {
        const { error: resendError } = await supabase.auth.resend({
          type: "signup",
          email: email.trim(),
        });
        setBusy(false);
        if (resendError) {
          setMessage(resendError.message);
          return;
        }
        setVerificationPending(true);
        setMessage("We sent a confirmation link to your email. Open it to verify your account, then log in.");
        return;
      }

      setBusy(false);
      setMessage(error.message);
      return;
    }

    const signedInUser = data.user;
    if (signedInUser && !signedInUser.email_confirmed_at) {
      await supabase.auth.signOut();
      const { error: resendError } = await supabase.auth.resend({
        type: "signup",
        email: email.trim(),
      });
      setBusy(false);
      if (resendError) {
        setMessage("Your email is not verified. Please request a new confirmation email.");
        return;
      }
      setVerificationPending(true);
      setMessage("Your email is not verified. We sent a confirmation link. Open it before logging in.");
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
    if (!acceptedTerms) {
      setMessage("Please agree to the Terms of Service and Privacy Policy to continue.");
      return;
    }

    setBusy(true);
    setMessage("");

    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/login?verified=1`,
        data: inviteCode.trim()
          ? { referral_code: inviteCode.trim().toUpperCase() }
          : {},
      },
    });

    setBusy(false);

    if (error) {
      setMessage(error.message);
      return;
    }

    if (data.session) {
      setMessage("Email confirmation is not enabled yet. Please contact the Sole Market PH administrator.");
      return;
    }

    setVerificationPending(true);
    setMessage("Check your email and tap the confirmation link to verify your account. After confirming, return here and log in.");
  }

  async function verifyEmail(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!supabase) {
      setMessage("Supabase is not configured.");
      return;
    }

    if (!/^\d{6}$/.test(verificationCode.trim())) {
      setMessage("Enter the 6-digit verification code from your email.");
      return;
    }

    setBusy(true);
    setMessage("");

    const { error } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: verificationCode.trim(),
      type: "email",
    });

    if (error) {
      setBusy(false);
      setMessage("That code is invalid or expired. Please check the code or request a new one.");
      return;
    }

    await routeSignedInUser();
    setBusy(false);
  }

  async function resendVerificationCode() {
    if (!supabase) return;

    setBusy(true);
    setMessage("");

    const { error } = await supabase.auth.resend({
      type: "signup",
      email: email.trim(),
    });

    setBusy(false);
    setMessage(error ? error.message : "A new confirmation email has been sent. Open the link inside to verify your account.");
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
            <div className="seller-auth-brand-carousel sm-brand-carousel" aria-label="Sole Market PH introduction and benefits">
              {brandSlides.map((slide, index) => (
                <div key={slide} className={"seller-auth-brand-slide sm-brand-slide" + (brandSlide === index ? " seller-auth-brand-slide-active sm-brand-slide-active" : "")} aria-hidden={brandSlide !== index}>
                  <div className="sm-brand-slide-content">
                  {slide === "brand" ? (
                    <div className="sm-brand-intro">
                      <img src="/sole-market-logo.svg" alt="Sole Market PH" />
                      <strong>SOLE MARKET PH</strong>
                      <span>BUILT FOR THE SNEAKER COMMUNITY.</span>
                    </div>
                  ) : (
                    <div className="sm-benefits-content" aria-label="Sole Market PH benefits">
                      <div className="sm-benefit-row"><span className="sm-benefit-icon">🛒</span><div><strong>BUY &amp; SELL SNEAKERS</strong><small>A dedicated marketplace for the sneaker community.</small></div></div>
                      <div className="sm-benefit-row"><span className="sm-benefit-icon">✓</span><div><strong>VERIFIED SELLER PROCESS</strong><small>Seller verification and document review for safer trading.</small></div></div>
                      <div className="sm-benefit-row"><span className="sm-benefit-icon">◎</span><div><strong>SNEAKER COMMUNITY</strong><small>Connect with buyers, sellers, and sneaker enthusiasts nationwide.</small></div></div>
                      <div className="sm-benefit-row"><span className="sm-benefit-icon">♧</span><div><strong>MARKETPLACE UPDATES</strong><small>Get announcements, new features, and community updates.</small></div></div>
                      <div className="sm-benefit-row"><span className="sm-benefit-icon">▣</span><div><strong>CONVENIENT MARKETPLACE</strong><small>Access Sole Market PH on mobile and desktop.</small></div></div>
                    </div>
                  )}
                </div>
                </div>
              ))}
            </div>
            <div className="seller-auth-hero-icon" aria-hidden="true">▣</div>
            <div>
              <span className="seller-auth-eyebrow">SOLE MARKET PH SELLER CENTER</span>
              <h1>{verificationPending ? "Verify your email" : "Seller Account"}</h1>
              <p>
                {verificationPending
                  ? "Open the confirmation link sent to your email. After confirming, return here to log in."
                  : "Create an account or log in to submit shoe listings and manage your store."}
              </p>
            </div>
          </div>

          <div className="seller-auth-form-wrap">
            {verificationPending ? (
              <div className="seller-auth-verification">
                <p className="notice" role="status">
                  Check your inbox (and spam folder) for the Sole Market PH confirmation email.
                  Tap the confirmation link to activate your account.
                </p>
                <button type="button" className="seller-auth-primary" disabled={busy} onClick={resendVerificationCode}>
                  {busy ? "Sending..." : "Resend confirmation email"}
                </button>
                <button type="button" className="seller-auth-secondary" disabled={busy}
                  onClick={() => { setVerificationPending(false); setMessage(""); }}>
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
                        <label htmlFor="referralCode">Referral Code <span>(Optional)</span></label>
                        <input id="referralCode" type="text" autoComplete="off"
                          placeholder="Enter a referral code if you have one"
                          value={inviteCode} onChange={(e) => { const value = e.target.value.toUpperCase(); signupDraft.inviteCode = value; setInviteCode(value); }} />
                        <small>You can register without a referral code.</small>
                      </div>
                      <div className="seller-auth-terms">
                        <input id="acceptTerms" type="checkbox" checked={acceptedTerms}
                          onChange={(e) => { signupDraft.acceptedTerms = e.target.checked; setAcceptedTerms(e.target.checked); }} required />
                        <label htmlFor="acceptTerms">I agree to the Terms and Conditions of Sole Market PH.</label>
                      </div>
                      <div className="seller-auth-policy-links" aria-label="Legal policies">
                        <button type="button" className="seller-auth-policy-link" onClick={() => setPolicyUrl("/terms-of-service")}>
                          <span className="seller-auth-policy-icon" aria-hidden="true">▤</span>
                          <span>Terms of Service</span>
                          <span className="seller-auth-policy-arrow" aria-hidden="true">›</span>
                        </button>
                        <button type="button" className="seller-auth-policy-link" onClick={() => setPolicyUrl("/privacy-policy")}>
                          <span className="seller-auth-policy-icon" aria-hidden="true">◇</span>
                          <span>Privacy Policy</span>
                          <span className="seller-auth-policy-arrow" aria-hidden="true">›</span>
                        </button>
                      </div>
                      <p className="seller-auth-email-note">After registration, check your inbox (and spam folder) and verify your email to activate your seller account.</p>
                    </>
                  )}

                  <button type="submit" className="seller-auth-primary" disabled={busy}>
                    {busy ? "Please wait..." : isCreateAccount ? "Create Account" : "Log In"}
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
        <div role="dialog" aria-modal="true" aria-label={policyUrl === "/terms-of-service" ? "Terms of Service" : "Privacy Policy"}
          style={{ position: "fixed", inset: 0, zIndex: 10000, background: "rgba(8, 15, 30, 0.78)", display: "flex", flexDirection: "column", padding: "max(12px, env(safe-area-inset-top)) 12px max(12px, env(safe-area-inset-bottom))" }}>
          <div style={{ width: "100%", maxWidth: 980, margin: "0 auto", display: "flex", flexDirection: "column", flex: 1, minHeight: 0, background: "#fff", borderRadius: 14, overflow: "hidden" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "12px 16px", borderBottom: "1px solid #e5e7eb", color: "#111827" }}>
              <strong>{policyUrl === "/terms-of-service" ? "Terms of Service" : "Privacy Policy"}</strong>
              <button type="button" onClick={() => setPolicyUrl(null)} aria-label="Close policy and return to Create Account"
                style={{ border: 0, borderRadius: 8, padding: "9px 14px", background: "#111827", color: "#fff", fontWeight: 600 }}>
                Close ✕
              </button>
            </div>
            <iframe title={policyUrl === "/terms-of-service" ? "Terms of Service" : "Privacy Policy"} src={policyUrl}
              style={{ width: "100%", flex: 1, minHeight: 0, border: 0, background: "#fff" }} />
          </div>
        </div>
      )}
    </>
  );
}
