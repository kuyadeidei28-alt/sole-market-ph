"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

export default function Login() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [verificationPending, setVerificationPending] = useState(false);
  const [verificationCode, setVerificationCode] = useState("");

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
            : "Your email is not verified. We sent a 6-digit code. Enter it below before continuing."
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
        setMessage("We sent a verification code to your email. Enter it below to finish verifying your account.");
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
        setMessage("Your email is not verified. Please request a new verification code.");
        return;
      }
      setVerificationPending(true);
      setMessage("Your email is not verified. We sent a 6-digit code. Enter it below before continuing.");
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

    setBusy(true);
    setMessage("");

    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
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
    setMessage("A 6-digit verification code has been sent to your email. Enter it below to activate your seller account.");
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
    setMessage(error ? error.message : "A new verification code has been sent to your email.");
  }

  return (
    <>
      <header className="top">
        <Link className="brand" href="/">
          SOLE MARKET PH
        </Link>
        <nav>
          <Link href="/">Marketplace</Link>
        </nav>
      </header>

      <main>
        <section className="panel">
          <h1>{verificationPending ? "Verify your email" : "Seller account"}</h1>

          <p className="muted">
            {verificationPending
              ? "Enter the 6-digit code sent to your Gmail to verify your account."
              : "Create an account or log in to submit shoe listings."}
          </p>

          {inviteCode && !verificationPending && (
            <p className="notice" role="status">
              Invitation code detected. Your referral code is pre-filled.
            </p>
          )}

          {verificationPending ? (
            <form onSubmit={verifyEmail}>
              <div className="field">
                <label htmlFor="verificationCode">6-digit verification code</label>
                <input
                  id="verificationCode"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                  placeholder="Enter code"
                  value={verificationCode}
                  onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                />
                <small>Sent to {email.trim()}</small>
              </div>

              <button type="submit" disabled={busy || verificationCode.length !== 6}>
                {busy ? "Verifying..." : "Verify email"}
              </button>{" "}
              <button
                type="button"
                className="secondary"
                disabled={busy}
                onClick={resendVerificationCode}
              >
                Resend code
              </button>
              <p className="muted">
                Already verified? <button type="button" className="secondary" onClick={() => { setVerificationPending(false); setVerificationCode(""); setMessage(""); }}>Back to login</button>
              </p>
            </form>
          ) : (
            <form onSubmit={submit}>
              <div className="field">
                <label htmlFor="email">Email</label>
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="password">Password</label>
                <input
                  id="password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="referralCode">Referral code (optional)</label>
                <input
                  id="referralCode"
                  type="text"
                  autoComplete="off"
                  placeholder="Enter a referral code if you have one"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                />
                <small>You can register without a referral code.</small>
              </div>

              <button type="submit" disabled={busy}>
                {busy ? "Please wait..." : "Log in"}
              </button>{" "}
              <button
                type="button"
                className="secondary"
                disabled={busy}
                onClick={signup}
              >
                {busy ? "Please wait..." : "Create account"}
              </button>
            </form>
          )}

          {message && (
            <p className="notice" role="status">
              {message}
            </p>
          )}
        </section>
      </main>
    </>
  );
}
