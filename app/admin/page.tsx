
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { adminApi } from "@/lib/admin-api";

const RECEIPT_BUCKET = "subscription-receipts";

type Payment = {
  id: string;
  seller_id: string;
  amount: number;
  membership_tier: "monthly" | "silver" | "gold";
  payment_method: string;
  reference_number: string | null;
  status: string;
  proof_url: string | null;
  rejection_reason: string | null;
  created_at: string;
};

type Subscription = {
  id: string;
  seller_id: string;
  status: string;
  membership_tier: "monthly" | "silver" | "gold";
  started_at: string | null;
  expires_at: string | null;
  created_at: string;
};

type Product = {
  id: string;
  seller_id: string;
  title: string;
  brand: string | null;
  category: string;
  size: string | null;
  price: number;
  description: string | null;
  messenger_url: string;
  seller_name: string | null;
  image_url: string | null;
  product_images?: { image_url: string; sort_order: number }[];
  listing_type: "on_hand" | "pre_order";
  estimated_arrival: string | null;
  status: string;
  created_at: string;
};

export default function AdminDashboard() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [signedInEmail, setSignedInEmail] = useState<string | null>(null);
  const [adminCheckMessage, setAdminCheckMessage] = useState("");

  const [enabled, setEnabled] = useState(false);
  const [monthlyPrice, setMonthlyPrice] = useState(99);

  const [payments, setPayments] = useState<Payment[]>([]);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  type BulkSupplierApplication = { id:string; applicant_id:string; contact_person:string; mobile_number:string; email:string; business_type:string; registration_type:string; business_address:string; description:string; facebook_url:string|null; instagram_url:string|null; other_store_url:string|null; status:string; created_at:string };
  const [bulkSupplierApplications, setBulkSupplierApplications] = useState<BulkSupplierApplication[]>([]);
  type FeaturedFacebookApplication = { id: string; page_name: string; page_url: string; category: string; location: string | null; phone: string | null; image_url: string | null; signer_full_name: string | null; signer_position: string | null; agreement_version: string | null; consented_at: string | null; status: string; created_at: string; };
  const [featuredFacebookApplications, setFeaturedFacebookApplications] = useState<FeaturedFacebookApplication[]>([]);
  const [featuredPageReviewBusy, setFeaturedPageReviewBusy] = useState("");

  const [supplierReviewBusy, setSupplierReviewBusy] = useState("");

  const [overview, setOverview] = useState({ members: 0, sellers: 0, listings: 0, verifiedSellers: 0 });
  const [overviewWarning, setOverviewWarning] = useState("");
  const [opsCounts, setOpsCounts] = useState({ verifications: null as number | null, reports: null as number | null, support: null as number | null, deletionRequests: null as number | null });

  const [proofUrls, setProofUrls] = useState<Record<string, string>>({});
  const [subscriptionWarning, setSubscriptionWarning] = useState("");

  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    const client = supabase;

    if (!client) {
      setError("Supabase connection is unavailable.");
      setLoading(false);
      return;
    }

    try {
      setError("");
      setSubscriptionWarning("");

      const { data: auth, error: authError } =
        await client.auth.getSession();

      if (authError || !auth.session?.user) {
        router.replace("/login");
        return;
      }

      setSignedInEmail(auth.session.user.email ?? "Email unavailable");
      const { data: adminResult, error: adminError } =
        await client.rpc("is_sole_market_admin");

      if (adminError || adminResult !== true) {
        setIsAdmin(false);
        setAdminCheckMessage(adminError?.message || "The signed-in account did not pass the admin check.");
        return;
      }

      setAdminCheckMessage("");
      setIsAdmin(true);
      const { data: featuredPageRows, error: featuredPageError } = await client
        .from("featured_facebook_pages")
        .select("id,page_name,page_url,category,location,phone,image_url,signer_full_name,signer_position,agreement_version,consented_at,status,created_at")
        .in("status", ["pending_review", "pending_authorization"])
        .order("created_at", { ascending: true });
      if (featuredPageError) {
        setError("Featured Facebook Page queue unavailable: " + featuredPageError.message);
      } else {
        setFeaturedFacebookApplications((featuredPageRows || []) as FeaturedFacebookApplication[]);
      }

      // Load supplier applications after the first dashboard render.
      void (async () => { try { const { data, error } = await client.from("bulk_supplier_applications").select("*").order("created_at", { ascending: false }); if (!error) setBulkSupplierApplications((data || []) as BulkSupplierApplication[]); } catch { /* keep dashboard available if this secondary request fails */ } })();

      const [
        { data: settings, error: settingsError },
        { data: paymentRows, error: paymentError },
        { data: productRows, error: productError },
      ] = await Promise.all([
        client
          .from("subscription_settings")
          .select("is_enabled,monthly_price")
          .eq("id", 1)
          .single(),

        client
          .from("subscription_payments")
          .select(
            "id,seller_id,amount,membership_tier,payment_method,reference_number,status,proof_url,rejection_reason,created_at"
          )
          .order("created_at", { ascending: false }),

        adminApi<{ products: Product[] }>("GET").then(({ products }) => ({ data: products, error: null })),
      ]);

      if (settingsError) throw settingsError;
      if (paymentError) throw paymentError;
      if (productError) throw productError;

      setEnabled(Boolean(settings.is_enabled));
      setMonthlyPrice(Number(settings.monthly_price ?? 99));

      const loadedPayments = (paymentRows || []) as Payment[];
      setPayments(loadedPayments);

      const loadedProducts = (productRows || []) as Product[];
      // Render product rows first; hydrate their gallery images after the dashboard is visible.
      setProducts(loadedProducts);
      if (loadedProducts.length) {
        void (async () => { try { const { data, error } = await client.from("product_images").select("product_id,image_url,sort_order").in("product_id", loadedProducts.map(product => product.id));
          if (error) return;
          const imagesById = new Map<string, { image_url: string; sort_order: number }[]>();
          for (const image of data || []) {
            const current = imagesById.get(image.product_id) || [];
            current.push({ image_url: image.image_url, sort_order: image.sort_order });
            imagesById.set(image.product_id, current);
          }
          setProducts(loadedProducts.map(product => ({ ...product, product_images: imagesById.get(product.id) || [] })));
        } catch { /* gallery images are optional for the first dashboard render */ } })();
      }
      const countResults = await Promise.allSettled([
        client.from("profiles").select("id", { count: "exact", head: true }),
        client.from("profiles").select("id", { count: "exact", head: true }).eq("role", "seller"),
        client.from("products").select("id", { count: "exact", head: true }),
        client.from("seller_verifications").select("id", { count: "exact", head: true }).eq("status", "verified"),
      ]);
      const countValues = countResults.map((result) => result.status === "fulfilled" && !result.value.error ? result.value.count ?? 0 : null);
      setOverview({ members: countValues[0] ?? 0, sellers: countValues[1] ?? 0, listings: countValues[2] ?? 0, verifiedSellers: countValues[3] ?? 0 });
      setOverviewWarning(countValues.some((value) => value === null) ? "Some totals are unavailable because of database permissions or query errors." : "");

      // Display the dashboard once core overview data is ready; secondary queues load afterward.
      setLoading(false);

      // Reuse the same admin-only read RPCs used by each management page.
      // A failed queue is shown as unavailable, never as a false zero.
      const queueResults = await Promise.allSettled([
        client.rpc("admin_list_seller_verifications"),
        client.rpc("admin_list_marketplace_reports"),
        client.rpc("admin_list_support_requests"),
        client.rpc("admin_list_account_deletion_requests"),
      ]);
      const pendingCount = (result: PromiseSettledResult<{ data: unknown; error: { message: string } | null }>) => {
        if (result.status !== "fulfilled" || result.value.error || !Array.isArray(result.value.data)) return null;
        return result.value.data.filter((row) => row && typeof row === "object" && (row as { status?: string }).status === "pending").length;
      };
      setOpsCounts({
        verifications: pendingCount(queueResults[0]),
        reports: pendingCount(queueResults[1]),
        support: pendingCount(queueResults[2]),
        deletionRequests: pendingCount(queueResults[3]),
      });

      // Load subscriptions separately so a subscription-table
      // permission error does not stop payment management.
      const { data: subscriptionRows, error: subscriptionError } =
        await client
          .from("seller_subscriptions")
          .select("id,seller_id,status,membership_tier,started_at,expires_at,created_at")
          .order("created_at", { ascending: false });

      if (subscriptionError) {
        setSubscriptions([]);
        setSubscriptionWarning(
          "Seller subscription list is unavailable: " +
            subscriptionError.message
        );
      } else {
        setSubscriptions((subscriptionRows || []) as Subscription[]);
      }

      // Create signed links for private payment receipts.
      const links: Record<string, string> = {};

      await Promise.all(
        loadedPayments.map(async (payment) => {
          if (!payment.proof_url) return;

          if (payment.proof_url.startsWith("http")) {
            links[payment.id] = payment.proof_url;
            return;
          }

          const { data } = await client.storage
            .from(RECEIPT_BUCKET)
            .createSignedUrl(payment.proof_url, 600);

          if (data?.signedUrl) {
            links[payment.id] = data.signedUrl;
          }
        })
      );

      setProofUrls(links);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Unable to load admin dashboard."
      );
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function refreshDashboard() {
    setLoading(true);
    await loadData();
  }

  async function toggleSubscription() {
    const client = supabase;
    if (!client) return;

    if (
      !window.confirm(
        enabled
          ? "Turn OFF seller subscriptions?"
          : "Turn ON seller subscriptions?"
      )
    ) {
      return;
    }

    setBusy("settings");
    setError("");
    setMessage("");

    try {
      const { error } = await client
        .from("subscription_settings")
        .update({
          is_enabled: !enabled,
          updated_at: new Date().toISOString(),
        })
        .eq("id", 1);

      if (error) throw error;

      setEnabled(!enabled);
      setMessage("Subscription setting updated successfully.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Update failed.");
    } finally {
      setBusy("");
    }
  }

  async function approvePayment(payment: Payment) {
    const client = supabase;
    if (!client) return;

    if (
      !window.confirm(
        `Approve ${String(payment.membership_tier || "monthly").toUpperCase()} membership (₱${Number(payment.amount).toFixed(2)}) and activate it for 30 days?`
      )
    ) {
      return;
    }

    setBusy(payment.id);
    setError("");
    setMessage("");

    try {
      await adminApi("POST", { action: "approve-payment", id: payment.id });

      setMessage(
        "Payment approved. Subscription activation was processed."
      );

      await loadData();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Approval failed.");
    } finally {
      setBusy("");
    }
  }

  async function rejectPayment(payment: Payment) {
    const client = supabase;
    if (!client) return;

    const reason = window.prompt("Reason for rejecting this payment:");
    if (reason === null) return;

    if (!reason.trim()) {
      setError("Please enter a rejection reason.");
      return;
    }

    if (!window.confirm("Reject this payment?")) return;

    setBusy(payment.id);
    setError("");
    setMessage("");

    try {
      await adminApi("POST", { action: "reject-payment", id: payment.id, reason: reason.trim() });

      setMessage("Payment rejected successfully.");
      await loadData();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Rejection failed.");
    } finally {
      setBusy("");
    }
  }

  async function approveProduct(product: Product) {
    const client = supabase;
    if (!client) return;

    if (
      !window.confirm(
        `Approve "${product.title}"? This product will become visible in the marketplace.`
      )
    ) {
      return;
    }

    setBusy(product.id);
    setError("");
    setMessage("");

    try {
      await adminApi("POST", { action: "approve-product", id: product.id });

      setMessage(`Product "${product.title}" approved successfully.`);
      await loadData();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Product approval failed."
      );
    } finally {
      setBusy("");
    }
  }

  async function rejectProduct(product: Product) {
    const client = supabase;
    if (!client) return;

    if (
      !window.confirm(
        `Reject "${product.title}"? The product will not appear in the public marketplace.`
      )
    ) {
      return;
    }

    setBusy(product.id);
    setError("");
    setMessage("");

    try {
      await adminApi("POST", { action: "reject-product", id: product.id });

      setMessage(`Product "${product.title}" rejected successfully.`);
      await loadData();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Product rejection failed."
      );
    } finally {
      setBusy("");
    }
  }

  if (loading) {
    return <main style={styles.page}>Loading admin dashboard...</main>;
  }

  if (!isAdmin) {
    return (
      <main style={styles.page}>
        <div style={styles.container}>
          <h1>Access Denied</h1>
          <p>This page is for SOLE MARKET PH admin only.</p>
          <p><strong>Signed-in account:</strong> {signedInEmail || "Unable to read current account"}</p>
          <p><strong>Admin check:</strong> {adminCheckMessage || "Not authorized by the admin check."}</p>
          <button
            type="button"
            onClick={async () => {
              await supabase?.auth.signOut();
              router.replace("/login");
            }}
            style={{ ...styles.button, background: "#1677e8", marginTop: 12 }}
          >
            Sign out and switch account
          </button>
          <p><Link href="/dashboard">Back to Dashboard</Link></p>
        </div>
      </main>
    );
  }

  const pendingPayments = payments.filter(
    (p) => p.status === "pending"
  );

  const active = subscriptions.filter(
    (s) =>
      s.status === "active" &&
      s.expires_at &&
      new Date(s.expires_at) > new Date()
  );

  return (
    <main style={styles.page} className="admin-dashboard">
      <div style={styles.container}>
        <header style={styles.header} className="dashboard-hero">
          <div>
            <p style={{ color: "#075ce5", fontSize: 10, fontWeight: 900, letterSpacing: 2, margin: "0 0 8px" }}>SOLE MARKET PH · ADMIN WORKSPACE</p>
            <h1 style={styles.title}>Admin Dashboard</h1>
            <p style={styles.muted}>Your marketplace control center. Review activity, manage sellers, and handle pending requests.</p>
          </div>

          <div style={styles.actions}>
            <span style={{ color: "#64748b", fontSize: 12, fontWeight: 700 }}>LIVE OVERVIEW</span>
            <Link href="/admin/announcements" style={{ ...styles.refresh, textDecoration: "none" }}>📣 Announcements</Link>
            <Link href="/admin/analytics" style={{ ...styles.refresh, textDecoration: "none" }}>Marketplace Analytics ↗</Link>
            <button style={styles.refresh} disabled={busy !== ""} onClick={refreshDashboard}>↻ Refresh data</button>
          </div>
        </header>

        {error && <div style={styles.error}>{error}</div>}
        {message && <div style={styles.success}>{message}</div>}

        {subscriptionWarning && (
          <div style={styles.warning}>{subscriptionWarning}</div>
        )}

        {/* SUBSCRIPTION CONTROL */}
        <section id="subscription-control" className="dashboard-panel subscription-panel" style={styles.card}>
          <h2>Subscription Control</h2>

          <p>
            Monthly Plan:{" "}
            <strong>₱{monthlyPrice.toFixed(2)} / month</strong>
          </p>

          <p>
            Status:{" "}
            <strong style={{ color: enabled ? "green" : "red" }}>
              {enabled ? "ON" : "OFF"}
            </strong>
          </p>

          <button
            style={{
              ...styles.button,
              background: enabled ? "#dc2626" : "#1677e8",
            }}
            disabled={busy === "settings"}
            onClick={toggleSubscription}
          >
            {busy === "settings"
              ? "Updating..."
              : enabled
                ? "Turn OFF Subscription"
                : "Turn ON Subscription"}
          </button>
        </section>

        {/* LIVE MARKETPLACE OVERVIEW */}
        <section className="dashboard-panel overview-panel" style={styles.card}>
          <div style={styles.sectionHeader}>
            <div><h2>Live Marketplace Overview</h2><p style={styles.muted}>Actual totals loaded from the marketplace database.</p></div>
            <span style={{ ...styles.pendingBadge, background: "#dcfce7", color: "#166534" }}>● Live data</span>
          </div>
          {overviewWarning && <p style={styles.warning}>{overviewWarning}</p>}
          <div className="overviewGrid" style={styles.overviewGrid}>
            <div style={styles.overviewStat}><span style={styles.overviewLabel}>TOTAL MEMBERS</span><strong style={styles.overviewNumber}>{overview.members.toLocaleString("en-PH")}</strong><span style={styles.overviewHint}>Registered accounts</span></div>
            <div style={styles.overviewStat}><span style={styles.overviewLabel}>TOTAL SELLERS</span><strong style={styles.overviewNumber}>{overview.sellers.toLocaleString("en-PH")}</strong><span style={styles.overviewHint}>Seller accounts</span></div>
            <div style={styles.overviewStat}><span style={styles.overviewLabel}>TOTAL LISTINGS</span><strong style={styles.overviewNumber}>{overview.listings.toLocaleString("en-PH")}</strong><span style={styles.overviewHint}>Marketplace products</span></div>
            <div style={styles.overviewStat}><span style={styles.overviewLabel}>VERIFIED SELLERS</span><strong style={styles.overviewNumber}>{overview.verifiedSellers.toLocaleString("en-PH")}</strong><span style={styles.overviewHint}>Approved accounts</span></div>
          </div>
        </section>

        {/* ADMIN ACTION CENTER */}
        <section className="dashboard-panel quick-actions-panel" style={styles.card}>
          <div style={styles.sectionHeader}>
            <div>
              <h2>Quick Actions</h2>
              <p style={styles.muted}>Go directly to the tasks that need your attention.</p>
            </div>
            <span style={{ ...styles.pendingBadge, background: "#eaf3ff", color: "#075ce5" }}>WORK QUEUE</span>
          </div>
          <div className="actionGrid" style={styles.actionGrid}>
            <Link href="/admin/verifications" style={styles.actionTile}>
              <i aria-hidden="true">✓</i><span>Seller Verification</span><strong>{opsCounts.verifications ?? "—"}</strong><small>Applications waiting for review</small>
            </Link>
            <Link href="/admin/reports" style={styles.actionTile}>
              <i aria-hidden="true">⚑</i><span>Reports</span><strong>{opsCounts.reports ?? "—"}</strong><small>Buyer reports awaiting action</small>
            </Link>
            <Link href="/admin/support" style={styles.actionTile}>
              <i aria-hidden="true">✉</i><span>Support Inbox</span><strong>{opsCounts.support ?? "—"}</strong><small>Requests awaiting response</small>
            </Link>
            <Link href="/admin/deletion-requests" style={styles.actionTile}>
              <i aria-hidden="true">⌫</i><span>Deletion Requests</span><strong>{opsCounts.deletionRequests ?? "—"}</strong><small>Privacy requests to process</small>
            </Link>
            <Link href="/admin/featured-facebook-pages" style={styles.actionTile}><i aria-hidden="true">f</i><span>Featured Facebook Pages</span><strong>Open</strong><small>Review Page authorization applications</small></Link>
            <Link href="/admin/referrals" style={styles.actionTile}>
              <i aria-hidden="true">↗</i><span>Partners & Referrals</span><strong>Open</strong><small>Manage partners, commissions and payouts</small>
            </Link>
            <Link href="/admin/announcements" style={styles.actionTile}>
              <i aria-hidden="true">◉</i><span>Announcements</span><strong>Open</strong><small>Publish marketplace updates</small>
            </Link>
            <Link href="/admin/activity-logs" style={styles.actionTile}>
              <i aria-hidden="true">≡</i><span>Activity Logs</span><strong>Open</strong><small>Review administrative changes and timestamps</small>
            </Link>
            <Link href="/admin/roles" style={styles.actionTile}>
              <i aria-hidden="true">♙</i><span>Roles & Permissions</span><strong>Open</strong><small>Manage admin access and roles</small>
            </Link>
          </div>
        </section>

                {/* PAYMENTS & MEMBERSHIPS */}
        <section className="dashboard-metrics" style={styles.stats}>
          <div style={styles.stat}><p>Pending Payments</p><h2>{pendingPayments.length}</h2></div>
          <div style={styles.stat}><p>Active Subscriptions</p><h2>{active.length}</h2></div>
          <div style={styles.stat}><p>Total Payments</p><h2>{payments.length}</h2></div>
          <div style={styles.stat}><p>Pending Products</p><h2>{products.length}</h2></div>
        </section>

        {/* FEATURED FACEBOOK PAGE AUTHORIZATION */}
        <section id="featured-facebook-page-approvals" className="dashboard-panel" style={styles.card}>
          <div style={styles.sectionHeader}>
            <div><h2>Featured Facebook Page Applications</h2><p style={styles.muted}>Review owner authorization before a Page appears in the public directory.</p></div>
            <span style={styles.pendingBadge}>{featuredFacebookApplications.filter((row) => row.status === "pending_review").length} Pending</span>
          </div>
          {featuredFacebookApplications.length === 0 ? <p style={styles.muted}>No Facebook Page applications awaiting review.</p> : featuredFacebookApplications.map((application) => <div key={application.id} style={{ ...styles.item, marginBottom: 12 }}>
            <h3 style={styles.productTitle}>{application.page_name}</h3>
            <p><strong>Page URL:</strong> <a href={application.page_url} target="_blank" rel="noreferrer">Open Facebook Page</a></p>
            <p><strong>Category:</strong> {application.category}</p>
            <p><strong>Location:</strong> {application.location || "—"}</p>
            <p><strong>Contact:</strong> {application.phone || "—"}</p>
            <p><strong>Signed by:</strong> {application.signer_full_name || "Not provided"} ({application.signer_position || "—"})</p>
            <p><strong>Agreement:</strong> {application.agreement_version || "—"}</p>
            <p><strong>Consent date:</strong> {application.consented_at ? new Date(application.consented_at).toLocaleString("en-PH") : "Legacy listing — owner authorization still required"}</p>
            <p><strong>Status:</strong> {application.status.replaceAll("_", " ").toUpperCase()}</p>
            {application.status === "pending_review" && <div style={styles.actions}>
              <button style={styles.approve} disabled={featuredPageReviewBusy !== ""} onClick={async () => {
                setFeaturedPageReviewBusy(application.id); setError(""); setMessage("");
                const { data: auth } = await supabase!.auth.getUser();
                const { error } = await supabase!.from("featured_facebook_pages").update({ status: "approved", reviewed_by: auth.user?.id, reviewed_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("id", application.id).eq("status", "pending_review");
                if (error) setError(error.message); else { setFeaturedFacebookApplications((rows) => rows.filter((row) => row.id !== application.id)); setMessage("Facebook Page approved and now eligible for public display."); }
                setFeaturedPageReviewBusy("");
              }}>{featuredPageReviewBusy === application.id ? "Processing..." : "Approve Page"}</button>
              <button style={styles.reject} disabled={featuredPageReviewBusy !== ""} onClick={async () => {
                const reason = window.prompt("Reason for rejecting this Facebook Page application:"); if (reason === null) return;
                setFeaturedPageReviewBusy(application.id); setError(""); setMessage("");
                const { data: auth } = await supabase!.auth.getUser();
                const { error } = await supabase!.from("featured_facebook_pages").update({ status: "rejected", admin_note: reason.trim() || "Does not meet directory requirements.", reviewed_by: auth.user?.id, reviewed_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("id", application.id).eq("status", "pending_review");
                if (error) setError(error.message); else { setFeaturedFacebookApplications((rows) => rows.filter((row) => row.id !== application.id)); setMessage("Facebook Page application rejected."); }
                setFeaturedPageReviewBusy("");
              }}>Reject Page</button>
            </div>}
          </div>)}
        </section>

        {/* PRODUCT APPROVAL */}
        <section id="pending-products" className="dashboard-panel" style={styles.card}>
          <div style={styles.sectionHeader}>
            <div>
              <h2>Pending Products</h2>
              <p style={styles.muted}>
                Review products before they appear in the marketplace.
              </p>
            </div>

            <span style={styles.pendingBadge}>
              {products.length} Pending
            </span>
          </div>

          {products.length === 0 ? (
            <p style={styles.muted}>
              No pending products. All submitted listings are reviewed.
            </p>
          ) : (
            products.map((product) => (
              <div key={product.id} className="productItem" style={styles.productItem}>
                {product.product_images && product.product_images.length > 0 ? (
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 88px)", gap: 5, alignContent: "start" }}>
                    {[...product.product_images].sort((a,b) => a.sort_order - b.sort_order).slice(0,4).map((photo,index) => (
                      <img key={photo.image_url} src={photo.image_url} alt={`${product.title} photo ${index + 1}`} className="productImage" style={{ ...styles.productImage, width: 88, height: 88 }} />
                    ))}
                    {product.product_images.length > 4 && <span style={{ color: "#64748b", fontSize: 11 }}>+{product.product_images.length - 4} more photos</span>}
                  </div>
                ) : product.image_url ? (
                  <img src={product.image_url} alt={product.title} className="productImage" style={styles.productImage} />
                ) : (
                  <div style={styles.noImage}>No Product Photo</div>
                )}

                <div className="productDetails" style={styles.productDetails}>
                  <h3 style={styles.productTitle}>{product.title}</h3>

                  <p>
                    <strong>Brand:</strong> {product.brand || "—"}
                  </p>

                  <p>
                    <strong>Category:</strong> {product.category}
                  </p>
                  <p>
                    <strong>Listing Type:</strong> {product.listing_type === "pre_order" ? "PRE-ORDER" : "ON HAND"}
                  </p>
                  {product.listing_type === "pre_order" && <p><strong>Estimated Arrival:</strong> {product.estimated_arrival ? new Date(product.estimated_arrival + "T00:00:00").toLocaleDateString("en-PH", { year: "numeric", month: "short", day: "numeric" }) : "Not provided"}</p>}

                  <p>
                    <strong>Size:</strong> {product.size || "—"}
                  </p>

                  <p>
                    <strong>Price:</strong>{" "}
                    ₱{Number(product.price).toLocaleString("en-PH")}
                  </p>

                  <p>
                    <strong>Seller:</strong>{" "}
                    {product.seller_name || "Not provided"}
                  </p>

                  <p>
                    <strong>Seller ID:</strong> {product.seller_id}
                  </p>

                  {product.description && (
                    <p>
                      <strong>Description:</strong> {product.description}
                    </p>
                  )}

                  <p>
                    <strong>Messenger:</strong>{" "}
                    <a
                      href={product.messenger_url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open Messenger Link
                    </a>
                  </p>

                  <p style={styles.muted}>
                    Submitted:{" "}
                    {new Date(product.created_at).toLocaleString()}
                  </p>

                  <div style={styles.actions}>
                    <button
                      style={styles.approve}
                      disabled={busy !== ""}
                      onClick={() => approveProduct(product)}
                    >
                      {busy === product.id
                        ? "Processing..."
                        : "Approve Product"}
                    </button>

                    <button
                      style={styles.reject}
                      disabled={busy !== ""}
                      onClick={() => rejectProduct(product)}
                    >
                      Reject Product
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </section>

        {/* PAYMENT SUBMISSIONS */}
        <section id="payment-submissions" className="dashboard-panel" style={styles.card}>
          <h2>Payment Submissions</h2>

          {payments.length === 0 ? (
            <p style={styles.muted}>
              No payment submissions yet.
            </p>
          ) : (
            payments.map((p) => (
              <div key={p.id} style={styles.item}>
                <p>
                  <strong>Seller ID:</strong> {p.seller_id}
                </p>

                <p>
                  <strong>Membership Plan:</strong> {String(p.membership_tier || "monthly").toUpperCase()}
                </p>

                <p>
                  <strong>Method:</strong> {p.payment_method}
                </p>

                <p>
                  <strong>Reference:</strong>{" "}
                  {p.reference_number || "—"}
                </p>

                <p>
                  <strong>Amount:</strong>{" "}
                  ₱{Number(p.amount).toFixed(2)}
                </p>

                <p>
                  <strong>Status:</strong>{" "}
                  <strong
                    style={{
                      color:
                        p.status === "approved"
                          ? "green"
                          : p.status === "rejected"
                            ? "red"
                            : "#b45309",
                    }}
                  >
                    {p.status.toUpperCase()}
                  </strong>
                </p>

                <p>
                  <strong>Date:</strong>{" "}
                  {new Date(p.created_at).toLocaleString()}
                </p>

                {p.proof_url && (
                  <p>
                    {proofUrls[p.id] ? (
                      <a
                        href={proofUrls[p.id]}
                        target="_blank"
                        rel="noreferrer"
                      >
                        View Payment Proof
                      </a>
                    ) : (
                      <span style={styles.muted}>
                        Proof link unavailable.
                      </span>
                    )}
                  </p>
                )}

                {p.rejection_reason && (
                  <p style={{ color: "red" }}>
                    Rejection Reason: {p.rejection_reason}
                  </p>
                )}

                {p.status === "pending" && (
                  <div style={styles.actions}>
                    <button
                      style={styles.approve}
                      disabled={busy !== ""}
                      onClick={() => approvePayment(p)}
                    >
                      {busy === p.id ? "Processing..." : "Approve"}
                    </button>

                    <button
                      style={styles.reject}
                      disabled={busy !== ""}
                      onClick={() => rejectPayment(p)}
                    >
                      Reject
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </section>

        {/* SELLER SUBSCRIPTIONS */}
        <section id="seller-subscriptions" className="dashboard-panel" style={styles.card}>
          <h2>Seller Subscriptions</h2>

          {subscriptions.length === 0 ? (
            <p style={styles.muted}>
              No subscriptions available yet.
            </p>
          ) : (
            subscriptions.map((s) => (
              <div key={s.id} style={styles.item}>
                <p>
                  <strong>Seller ID:</strong> {s.seller_id}
                </p>

                <p>
                  <strong>Membership Plan:</strong> {String(s.membership_tier || "monthly").toUpperCase()}
                </p>

                <p>
                  <strong>Status:</strong> {s.status.toUpperCase()}
                </p>

                <p>
                  <strong>Started:</strong>{" "}
                  {s.started_at
                    ? new Date(s.started_at).toLocaleString()
                    : "—"}
                </p>

                <p>
                  <strong>Expires:</strong>{" "}
                  {s.expires_at
                    ? new Date(s.expires_at).toLocaleString()
                    : "—"}
                </p>
              </div>
            ))
          )}
        </section>

        {/* BULK SUPPLIER APPLICATIONS */}
        <section id="bulk-supplier-applications" className="dashboard-panel" style={styles.card}>
          <h2>Bulk Supplier Applications</h2>
          <p style={styles.muted}>Review supplier details and decide who may be featured in Bulk Orders.</p>
          {bulkSupplierApplications.length === 0 ? <p style={styles.muted}>No supplier applications yet.</p> : bulkSupplierApplications.map(application => (
            <div key={application.id} style={styles.item}>
              <p><strong>Contact Person:</strong> {application.contact_person}</p>
              <p><strong>Contact:</strong> {application.mobile_number} · {application.email}</p>
              <p><strong>Business Type:</strong> {application.business_type.replace("_"," / ")}</p>
              <p><strong>Registration:</strong> {application.registration_type}</p>
              <p><strong>Address:</strong> {application.business_address}</p>
              <p><strong>Business Description:</strong></p>
              <p style={{whiteSpace:"pre-wrap"}}>{application.description}</p>
              <p><strong>Links:</strong> {[application.facebook_url,application.instagram_url,application.other_store_url].filter(Boolean).map((url,i)=><span key={i}><a href={url!} target="_blank" rel="noreferrer" style={{color:"#6d28d9",marginRight:10}}>Open link {i+1}</a></span>)}</p>
              <p><strong>Status:</strong> {application.status.toUpperCase()} · {new Date(application.created_at).toLocaleString()}</p>
              {application.status === "pending" && <div style={styles.actions}>
                <button style={styles.approve} disabled={supplierReviewBusy!==""} onClick={async()=>{setSupplierReviewBusy(application.id);const {error}=await supabase!.from("bulk_supplier_applications").update({status:"approved",reviewed_by:(await supabase!.auth.getUser()).data.user?.id,reviewed_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq("id",application.id);if(error)setError(error.message);else setBulkSupplierApplications(rows=>rows.map(row=>row.id===application.id?{...row,status:"approved"}:row));setSupplierReviewBusy("");}}>Approve</button>
                <button style={styles.reject} disabled={supplierReviewBusy!==""} onClick={async()=>{setSupplierReviewBusy(application.id);const {error}=await supabase!.from("bulk_supplier_applications").update({status:"rejected",reviewed_by:(await supabase!.auth.getUser()).data.user?.id,reviewed_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq("id",application.id);if(error)setError(error.message);else setBulkSupplierApplications(rows=>rows.map(row=>row.id===application.id?{...row,status:"rejected"}:row));setSupplierReviewBusy("");}}>Reject</button>
              </div>}
            </div>
          ))}
        </section>

        {/* ADMIN CAPABILITY GAPS */}
        <section className="dashboard-panel" style={styles.card}>
          <div style={styles.sectionHeader}>
            <div>
              <h2>Planned Admin Tools</h2>
              <p style={styles.muted}>These tools are planned and are not active yet.</p>
            </div>
            <span style={{ ...styles.pendingBadge, background: "#fff7ed", color: "#9a3412" }}>NOT YET AVAILABLE</span>
          </div>
          <div style={styles.missingGrid}>
            <div style={styles.missingItem}><strong>Member Account Management</strong><span>Search accounts and safely suspend, restrict or restore accounts with reasons</span></div>
            <div style={styles.missingItem}><strong>System Health Monitor</strong><span>Show Supabase connectivity, storage status, API failures and recent application errors</span></div>
            <div style={styles.missingItem}><strong>Automatic Admin Alerts</strong><span>Notify admins about urgent reports, repeated failed actions and growing review queues</span></div>
            <div style={styles.missingItem}><strong>Data Export & Reports</strong><span>Download authorized marketplace, seller and payment summaries for record keeping</span></div>
          </div>
          <p style={{ ...styles.muted, marginTop: 14 }}>These should be implemented with server-side authorization, audit records and tests before being enabled for admins.</p>
        </section>

        <p style={styles.footer}>
          SOLE MARKET PH · Admin Dashboard
        </p>
      </div>
      <style jsx global>{`
        .admin-dashboard{background:#f7f5fa!important;color:#211632!important}
        .admin-dashboard .dashboard-hero{position:relative;overflow:hidden;padding:28px 30px!important;border:0!important;border-radius:22px!important;background:linear-gradient(125deg,#211034 0%,#4c1678 58%,#8736c0 100%)!important;color:#fff;box-shadow:0 12px 30px rgba(62,22,96,.16)!important}
        .admin-dashboard .dashboard-hero:after{content:"";position:absolute;width:230px;height:230px;right:-45px;top:-105px;border:1px solid rgba(255,255,255,.15);border-radius:50%;box-shadow:0 0 0 28px rgba(255,255,255,.035),0 0 0 58px rgba(255,255,255,.025);pointer-events:none}
        .admin-dashboard .dashboard-hero>div{position:relative;z-index:1}
        .admin-dashboard .dashboard-hero h1{color:#fff!important;font-size:clamp(28px,3vw,38px)!important}
        .admin-dashboard .dashboard-hero>div:first-child>p:first-child{color:#e9d5ff!important}
        .admin-dashboard .dashboard-hero>div:first-child>p:last-child{color:#f3e8ff!important}
        .admin-dashboard .dashboard-hero>div:last-child>span{color:#e9d5ff!important}
        .admin-dashboard .dashboard-hero a,.admin-dashboard .dashboard-hero button{border:1px solid rgba(255,255,255,.32)!important;background:rgba(255,255,255,.12)!important;color:#fff!important;backdrop-filter:blur(8px)}
        .admin-dashboard .dashboard-panel{border:1px solid #e9e1f1!important;border-radius:19px!important;box-shadow:0 6px 22px rgba(43,20,65,.045)!important}
        .admin-dashboard .dashboard-panel h2{color:#241333!important}
        .admin-dashboard .overviewGrid{grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:12px!important}
        .admin-dashboard .overviewStat{border-color:#e9def3!important;background:linear-gradient(145deg,#fff,#fbf8ff)!important}
        .admin-dashboard .overviewNumber{color:#55217e!important}
        .admin-dashboard .actionGrid{grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:11px!important}
        .admin-dashboard .actionGrid a{position:relative;align-content:start;gap:7px!important;padding:16px!important;border:1px solid #e7d9f2!important;border-radius:15px!important;background:linear-gradient(145deg,#fff,#fbf7ff)!important;transition:transform .16s,box-shadow .16s}
        .admin-dashboard .actionGrid a:hover{transform:translateY(-2px);box-shadow:0 8px 20px rgba(78,35,111,.09)}
        .admin-dashboard .actionGrid a i{display:grid;place-items:center;width:36px;height:36px;border-radius:11px;background:#f0e5fb;color:#7024ad;font-size:19px;font-style:normal;font-weight:900}
        .admin-dashboard .actionGrid a span{font-size:13px;font-weight:850;color:#2b173d}
        .admin-dashboard .actionGrid a strong{font-size:25px;color:#7024ad;line-height:1.1}
        .admin-dashboard .actionGrid a small{font-size:11px;color:#81748d;line-height:1.4}
        .admin-dashboard .dashboard-metrics>div{border:1px solid #e9e1f1!important;box-shadow:0 5px 18px rgba(43,20,65,.04)}
        .admin-dashboard .dashboard-metrics h2{color:#7024ad}
        @media(max-width:980px){.admin-dashboard .overviewGrid{grid-template-columns:repeat(2,minmax(0,1fr))!important}.admin-dashboard .actionGrid{grid-template-columns:repeat(2,minmax(0,1fr))!important}}
        @media(max-width:680px){
          .admin-dashboard{padding:0 12px 96px!important}
          .admin-dashboard .dashboard-hero{margin:0 -12px 14px!important;padding:22px 17px!important;border-radius:0 0 21px 21px!important;gap:14px!important}
          .admin-dashboard .dashboard-hero h1{font-size:27px!important}
          .admin-dashboard .dashboard-hero>div:last-child{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px!important}
          .admin-dashboard .dashboard-hero>div:last-child>span{grid-column:1/-1}
          .admin-dashboard .dashboard-hero a,.admin-dashboard .dashboard-hero button{width:100%;min-height:43px!important;padding:9px!important;font-size:11px!important;box-sizing:border-box}
          .admin-dashboard .dashboard-panel{padding:15px!important;margin-top:12px!important;border-radius:16px!important}
          .admin-dashboard .overviewGrid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:9px!important;margin-top:12px!important}
          .admin-dashboard .overviewStat{min-height:105px!important;padding:12px!important;border-radius:13px!important}
          .admin-dashboard .overviewNumber{font-size:25px!important}
          .admin-dashboard .actionGrid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:8px!important;margin-top:12px!important}
          .admin-dashboard .actionGrid a{padding:12px!important;gap:5px!important;border-radius:13px!important}
          .admin-dashboard .actionGrid a i{width:32px;height:32px;font-size:17px}
          .admin-dashboard .actionGrid a span{font-size:12px!important}
          .admin-dashboard .actionGrid a strong{font-size:22px!important}
          .admin-dashboard .actionGrid a small{font-size:10px!important}
          .admin-dashboard .dashboard-metrics{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:8px!important}
          .admin-dashboard .dashboard-metrics>div{padding:13px!important;border-radius:13px!important}
        }

        .admin-content h1{font-size:30px!important;font-weight:900!important;letter-spacing:-.8px;color:#172033}
        .admin-content section{border:1px solid #e5eaf2!important;border-radius:20px!important;box-shadow:0 8px 28px rgba(15,35,65,.055)!important}
        .admin-content section h2{font-size:20px;font-weight:850;letter-spacing:-.3px}
        .admin-content button{border-radius:11px!important;font-weight:800!important}
        .admin-content button:focus-visible,.admin-content a:focus-visible{outline:3px solid #93c5fd;outline-offset:2px}
        @media(max-width:680px){
          .admin-dashboard{padding:0 12px 92px!important;background:#f5f1fb!important}
          .admin-dashboard .dashboard-hero{margin:0 -12px 14px!important;padding:24px 18px 22px!important;display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:15px!important;background:linear-gradient(135deg,#16052d 0%,#4b0b83 52%,#8b35d0 100%)!important;border-radius:0 0 22px 22px;color:#fff}
          .admin-dashboard .dashboard-hero>div:first-child>p{color:#e9d5ff!important;font-size:10px!important;letter-spacing:1.7px!important}
          .admin-dashboard .dashboard-hero h1{color:#fff!important;font-size:27px!important;line-height:1.12!important;margin:0 0 8px!important}
          .admin-dashboard .dashboard-hero>div:first-child>p:last-child{color:#f3e8ff!important;font-size:14px!important;line-height:1.45!important;margin:0!important}
          .admin-dashboard .dashboard-hero>div:last-child{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px!important;align-items:stretch!important}
          .admin-dashboard .dashboard-hero>div:last-child>span{grid-column:1/-1;color:#e9d5ff!important}
          .admin-dashboard .dashboard-hero>div:last-child a,.admin-dashboard .dashboard-hero>div:last-child button{width:100%;min-height:43px!important;padding:9px!important;font-size:11px!important;box-sizing:border-box;text-align:center;border-radius:11px!important}
          .admin-dashboard .dashboard-panel{margin-top:13px!important;padding:16px!important;border-radius:18px!important;border:1px solid #e9ddf7!important;box-shadow:0 5px 20px rgba(47,16,80,.07)!important}
          .admin-dashboard .dashboard-panel h2{font-size:18px!important;line-height:1.25!important;margin:0 0 8px!important;color:#211037}
          .admin-dashboard .dashboard-panel p{font-size:13px;line-height:1.45}
          .admin-dashboard .subscription-panel{background:linear-gradient(135deg,#3d0872,#7625b5)!important;color:#fff!important;border:1px solid #8c4cc2!important;display:grid;gap:7px}
          .admin-dashboard .subscription-panel h2{color:#fff!important}
          .admin-dashboard .subscription-panel>p{margin:3px 0!important;color:#f3e8ff!important}
          .admin-dashboard .subscription-panel>p strong{color:#fff!important}
          .admin-dashboard .subscription-panel button{width:100%;min-height:46px;margin-top:6px;border:2px solid #fff!important;border-radius:13px!important;font-size:13px!important}
          .admin-dashboard .overview-panel .sectionHeader,.admin-dashboard .quick-actions-panel .sectionHeader{align-items:flex-start!important;gap:9px!important}
          .admin-dashboard .overviewGrid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:9px!important;margin-top:14px!important}
          .admin-dashboard .overviewStat{min-height:105px!important;padding:12px!important;gap:5px!important;border-radius:14px!important;background:linear-gradient(145deg,#fff,#f8f2ff)!important;border-color:#e7d9f5!important}
          .admin-dashboard .overviewLabel{font-size:9px!important;letter-spacing:.55px!important;color:#6b4a89!important}
          .admin-dashboard .overviewNumber{font-size:26px!important;color:#4b0b83!important}
          .admin-dashboard .overviewHint{font-size:10px!important}
          .admin-dashboard .actionGrid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:8px!important;margin-top:12px!important}
          .admin-dashboard .actionGrid a{padding:12px!important;gap:5px!important;border-radius:13px!important;background:#fcfaff!important;border-color:#e5d8f2!important}
          .admin-dashboard .actionGrid a span{font-size:12px!important;font-weight:750;color:#30104d}
          .admin-dashboard .actionGrid a strong{font-size:22px!important;line-height:1.1;color:#7023ad}
          .admin-dashboard .actionGrid a small{font-size:10px!important;line-height:1.35;color:#78658a}
          .admin-dashboard .dashboard-metrics{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:8px!important;margin-top:13px!important}
          .admin-dashboard .dashboard-metrics>div{padding:13px!important;border-radius:13px!important;min-width:0;border:1px solid #e9ddf7}
          .admin-dashboard .dashboard-metrics p{font-size:11px!important;line-height:1.35;margin:0 0 6px!important}
          .admin-dashboard .dashboard-metrics h2{font-size:23px!important;margin:0!important;color:#5b1590}
          .admin-dashboard .productItem{display:grid!important;grid-template-columns:1fr!important;gap:12px!important;padding:14px 0!important}
          .admin-dashboard .productDetails{min-width:0!important}
          .admin-dashboard .productDetails>div{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px!important}
          .admin-dashboard .productDetails button{min-height:44px}
          .admin-dashboard .dashboard-panel button{max-width:100%}
          .admin-dashboard .dashboard-panel a{overflow-wrap:anywhere}
        }
        @media(max-width:380px){
          .admin-dashboard .actionGrid{grid-template-columns:1fr!important}
          .admin-dashboard .dashboard-hero>div:last-child{grid-template-columns:1fr!important}
          .admin-dashboard .dashboard-hero>div:last-child>span{grid-column:auto}
        }
      `}</style>
    </main>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: "100vh",
    background: "#f4f6fb",
    padding: "24px 16px",
    color: "#172033",
    fontFamily: "Inter, Arial, sans-serif",
  },

  container: {
    maxWidth: 1050,
    margin: "0 auto",
  },

  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 12,
  },

  title: {
    margin: 0,
    fontSize: 28,
    fontWeight: 800,
  },

  muted: {
    color: "#64748b",
    overflowWrap: "anywhere",
  },

  actions: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    flexWrap: "wrap",
  },

  sectionHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 12,
  },

  card: {
    background: "white",
    padding: 20,
    borderRadius: 14,
    marginTop: 20,
    boxShadow: "0 2px 10px #0000000a",
  },

  overviewGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    gap: 12,
    marginTop: 22,
  },
  overviewStat: {
    minWidth: 0,
    minHeight: 124,
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    gap: 8,
    padding: "17px 16px",
    border: "1px solid #e4eaf3",
    borderRadius: 15,
    background: "linear-gradient(145deg, #ffffff 0%, #f7faff 100%)",
    boxShadow: "0 5px 16px rgba(22, 43, 77, 0.045)",
  },
  overviewLabel: {
    color: "#64748b",
    fontSize: 10,
    fontWeight: 850,
    letterSpacing: 1.1,
    lineHeight: 1.35,
  },
  overviewNumber: {
    color: "#14233b",
    fontSize: 30,
    fontWeight: 900,
    letterSpacing: -1,
    lineHeight: 1.05,
    fontVariantNumeric: "tabular-nums",
  },
  overviewHint: {
    color: "#94a3b8",
    fontSize: 11,
    lineHeight: 1.35,
  },

  missingGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    gap: 10,
    marginTop: 16,
  },
  missingItem: {
    display: "grid",
    gap: 6,
    padding: 14,
    border: "1px dashed #d7dee9",
    borderRadius: 11,
    background: "#fbfcfe",
    minWidth: 0,
  },
  actionGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
    gap: 10,
    marginTop: 16,
  },
  actionTile: {
    display: "grid",
    gap: 6,
    padding: 15,
    border: "1px solid #e2e8f0",
    borderRadius: 12,
    background: "#fbfdff",
    color: "#172033",
    textDecoration: "none",
    minWidth: 0,
  },
  stats: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: 14,
    marginTop: 20,
  },

  stat: {
    background: "white",
    padding: 20,
    borderRadius: 12,
  },

  button: {
    padding: "12px 20px",
    border: 0,
    borderRadius: 8,
    color: "white",
    fontWeight: "bold",
    cursor: "pointer",
  },

  refresh: {
    padding: "9px 14px",
    border: "1px solid #cbd5e1",
    borderRadius: 8,
    background: "#ffffff",
    color: "#075ce5",
    fontSize: 13,
    fontWeight: 800,
    minHeight: 40,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    cursor: "pointer",
  },

  error: {
    background: "#fee2e2",
    color: "#991b1b",
    padding: 12,
    borderRadius: 8,
    marginTop: 16,
    overflowWrap: "anywhere",
  },

  warning: {
    background: "#fef3c7",
    color: "#92400e",
    padding: 12,
    borderRadius: 8,
    marginTop: 16,
    overflowWrap: "anywhere",
  },

  success: {
    background: "#dcfce7",
    color: "#166534",
    padding: 12,
    borderRadius: 8,
    marginTop: 16,
    overflowWrap: "anywhere",
  },

  item: {
    borderTop: "1px solid #e5e7eb",
    padding: "16px 0",
    overflowWrap: "anywhere",
  },

  productItem: {
    display: "flex",
    flexWrap: "wrap",
    gap: 18,
    borderTop: "1px solid #e5e7eb",
    padding: "20px 0",
    overflowWrap: "anywhere",
  },

  productImage: {
    width: 190,
    height: 190,
    objectFit: "cover",
    borderRadius: 10,
    background: "#f1f5f9",
  },

  noImage: {
    width: 190,
    height: 190,
    borderRadius: 10,
    background: "#f1f5f9",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    color: "#64748b",
    fontSize: 13,
  },

  productDetails: {
    flex: 1,
    minWidth: 240,
  },

  productTitle: {
    marginTop: 0,
    marginBottom: 12,
    fontSize: 20,
  },

  pendingBadge: {
    background: "#fef3c7",
    color: "#92400e",
    padding: "7px 12px",
    borderRadius: 20,
    fontWeight: 700,
    fontSize: 13,
  },

  approve: {
    padding: "10px 16px",
    background: "#16834a",
    color: "white",
    border: 0,
    borderRadius: 7,
    fontWeight: 700,
    cursor: "pointer",
  },

  reject: {
    padding: "10px 16px",
    background: "#dc2626",
    color: "white",
    border: 0,
    borderRadius: 7,
    fontWeight: 700,
    cursor: "pointer",
  },

  footer: {
    textAlign: "center",
    color: "#94a3b8",
    fontSize: 13,
    marginTop: 30,
  },
};
