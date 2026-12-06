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

  // Route only accounts confirmed by the database admin check to /admin.
  // Every other signed-in account continues to the normal seller dashboard.
  async function routeSignedInUser() {
    if (!supabase) {
      router.replace("/dashboard");
      return;
    }

    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session?.user) return;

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

    // Require every regular seller to complete verification and receive approval.
    const { data: verification, error: verificationError } = await supabase
      .from("seller_verifications")
      .select("status")
      .eq("seller_id", sessionData.session.user.id)
      .maybeSingle();

    if (verificationError || verification?.status !== "verified") {
      router.replace("/verification");
    } else {
      router.replace(safeSharedStorePath || "/dashboard");
    }
    router.refresh();
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("invite");

    if (code) {
      setInviteCode(code.trim().toUpperCase());
    }

    // If an authenticated user opens /login, send them to the correct home.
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
      setBusy(false);
      setMessage(error.message);
      return;
    }

    // Confirm the session is available in persistent browser storage before
    // navigating away from the login page.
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
      setMessage(
        "Enter a valid email and a password with at least 6 characters."
      );
      return;
    }

    setBusy(true);
    setMessage("");

    const { error } = await supabase.auth.signUp({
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
    } else {
      setMessage(
        "Account created successfully! Check your email if confirmation is enabled. After logging in, complete Seller Verification and wait for Admin approval before accessing seller tools."
      );
    }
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
          <h1>Seller account</h1>

          <p className="muted">
            Create an account or log in to submit shoe listings.
          </p>

          {inviteCode && (
            <p className="notice" role="status">
              Invitation code detected. Your referral code is pre-filled.
            </p>
          )}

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
              <label htmlFor="referralCode">
                Referral code (optional)
              </label>
              <input
                id="referralCode"
                type="text"
                autoComplete="off"
                placeholder="Enter a referral code if you have one"
                value={inviteCode}
                onChange={(e) =>
                  setInviteCode(e.target.value.toUpperCase())
                }
              />
              <small>
                You can register without a referral code.
              </small>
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
