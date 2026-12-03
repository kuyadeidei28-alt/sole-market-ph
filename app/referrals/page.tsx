
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Payout = {
  period_start: string;
  period_end: string;
  gross_commission: number;
  platform_fee_amount: number;
  net_amount: number;
  paid_at: string;
  gcash_reference: string;
};

type Summary = {
  referral_code: string;
  commission_rate: number;
  direct_referrals: number;
  approved_commission: number;
  paid_net_commission: number;
  payouts: Payout[];
};

const peso = (n: number) =>
  `₱${Number(n || 0).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export default function ReferralsPage() {
  const router = useRouter();

  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [platformFeeRate, setPlatformFeeRate] = useState<number | null>(null);

  const load = useCallback(async () => {
    if (!supabase) {
      setError("Supabase connection unavailable.");
      setLoading(false);
      return;
    }

    const { data: auth, error: authError } =
      await supabase.auth.getSession();

    if (authError || !auth.session?.user) {
      router.replace("/login");
      return;
    }

    const [{ data, error: rpcError }, { data: settings, error: settingsError }] = await Promise.all([
      supabase.rpc("get_my_referral_summary"),
      supabase.from("subscription_settings").select("platform_fee_rate").eq("id", 1).maybeSingle(),
    ]);

    if (!settingsError && settings?.platform_fee_rate != null) {
      setPlatformFeeRate(Number(settings.platform_fee_rate));
    }

    if (rpcError) {
      setError(rpcError.message);
    } else {
      setSummary(data as Summary);
    }

    setLoading(false);
  }, [router]);

  useEffect(() => {
    void load();
  }, [load]);

  async function copyLink() {
    if (!summary?.referral_code) return;

    const link =
      `${window.location.origin}/login?invite=${encodeURIComponent(
        summary.referral_code
      )}`;

    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setError("");
    } catch {
      setError("Unable to copy automatically. Copy this link: " + link);
    }
  }

  if (loading) {
    return <main className="panel referral-dashboard-panel">Loading your referral dashboard…</main>;
  }

  return (
    <>
      <header className="top">
        <Link className="brand" href="/">
          SOLE MARKET PH
        </Link>

        <nav>
          <Link className="dashboard-back-link" href="/dashboard">← Back to Dashboard</Link>
        </nav>
      </header>

      <main className="referral-dashboard-page">
        <section className="panel referral-dashboard-panel">
          <h1>Referral Dashboard</h1>

          <p className="muted">
            Share your invitation link and track your referrals, approved commissions, and payouts in one place.
          </p>

          {error && (
            <p className="notice" role="alert">
              {error}
            </p>
          )}

          {summary && (
            <>
              <div className="card referral-invite-card">
                <p className="muted">Your Referral Code</p>

                <h2>{summary.referral_code}</h2>

                <button type="button" onClick={copyLink}>
                  {copied ? "Link copied!" : "Copy Referral Link"}
                </button>

                <p className="muted">
                  Current Commission Rate:{" "}
                  <strong>
                    {Number(summary.commission_rate).toFixed(2)}%
                  </strong>{" "}
                  on every approved subscription payment and renewal
                </p>
              </div>

              <div className="grid">
                <div className="card">
                  <h3>Total Direct Referrals</h3>
                  <h2>{summary.direct_referrals}</h2>
                </div>

                <div className="card">
                  <h3>Approved Commissions</h3>
                  <h2>{peso(summary.approved_commission)}</h2>
                </div>

                <div className="card">
                  <h3>Total Net Payouts</h3>
                  <h2>{peso(summary.paid_net_commission)}</h2>
                </div>
              </div>

              <div className="card referral-terms-card">
                <h2>Referral Program Terms</h2>

                <p>
                  A {Number(summary.commission_rate).toFixed(2)}% commission is earned on every approved monthly subscription
                  payment and successful renewal made by a directly referred seller.
                  Registration alone does not earn commission. There are no
                  second-level or override commissions.
                </p>

                <p>
                  A platform service fee of{" "}
                  <strong>{platformFeeRate == null ? "loading…" : `${platformFeeRate.toFixed(2)}%`}</strong>{" "}
                  is deducted from accumulated referral commissions when a payout
                  is recorded. The rate may be adjusted by the platform admin as
                  operating costs and tax obligations are reviewed. The fee applies
                  to future payouts; previously recorded payouts are unchanged.
                </p>

                <p>
                  There is no minimum referral quota. Previously earned
                  commissions are not reduced by later rate changes.
                </p>
              </div>

              <div className="card referral-payout-card">
                <h2>Payout History</h2>

                {summary.payouts?.length ? (
                  summary.payouts.map((p, i) => (
                    <div
                      key={`${p.period_start}-${i}`}
                      className="item"
                    >
                      <strong>
                        {p.period_start} to {p.period_end}
                      </strong>

                      <p>
                        Gross commission: {peso(p.gross_commission)}
                      </p>

                      <p>
                        Platform service fee: −
                        {peso(p.platform_fee_amount)}
                      </p>

                      <p>
                        Net paid: <strong>{peso(p.net_amount)}</strong>
                      </p>

                      <p>GCash reference: {p.gcash_reference}</p>

                      <small className="muted">
                        Paid: {new Date(p.paid_at).toLocaleString()}
                      </small>
                    </div>
                  ))
                ) : (
                  <p className="muted">No payouts recorded yet.</p>
                )}
              </div>
            </>
          )}
        </section>
      </main>
    </>
  );
}
