
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowUpRight,
  BadgeCheck,
  CalendarClock,
  ChartColumn,
  CircleCheck,
  CircleX,
  Clock,
  Crown,
  ExternalLink,
  Flag,
  Handshake,
  Inbox,
  KeyRound,
  Lock,
  Megaphone,
  Package,
  RefreshCw,
  ScrollText,
  Store,
  Truck,
  UserX,
  Users,
  Wallet,
} from "lucide-react";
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

  const queueTotal = [opsCounts.verifications, opsCounts.reports, opsCounts.support, opsCounts.deletionRequests]
    .reduce<number>((sum, value) => sum + (typeof value === "number" ? value : 0), 0) + products.length + pendingPayments.length;

  return (
    <main className="admin-dashboard">
      <div className="dash">
        <header className="dash-hero">
          <div className="dash-hero-copy">
            <p className="dash-eyebrow">Marketplace control center</p>
            <h1>Admin Dashboard</h1>
            <p className="dash-hero-lede">Review activity, manage sellers, and clear pending requests.</p>
          </div>
          <div className="dash-hero-queue" aria-label="Items waiting for review">
            <span className="dash-hero-queue-label"><Clock size={15} aria-hidden="true" /> In your queue</span>
            <strong>{queueTotal.toLocaleString("en-PH")}</strong>
            <span className="dash-hero-queue-hint">{products.length} listings · {pendingPayments.length} payments · {(opsCounts.verifications ?? 0)} verifications</span>
          </div>
          <div className="dash-hero-actions">
            <Link href="/admin/announcements" className="dash-btn dash-btn-ghost"><Megaphone size={16} aria-hidden="true" /> Announcements</Link>
            <Link href="/admin/analytics" className="dash-btn dash-btn-ghost"><ChartColumn size={16} aria-hidden="true" /> Analytics</Link>
            <button type="button" className="dash-btn dash-btn-light" disabled={busy !== ""} onClick={refreshDashboard}><RefreshCw size={16} aria-hidden="true" /> Refresh data</button>
          </div>
        </header>

        {error && <div className="dash-alert dash-alert-error" role="alert">{error}</div>}
        {message && <div className="dash-alert dash-alert-success">{message}</div>}
        {subscriptionWarning && <div className="dash-alert dash-alert-warn">{subscriptionWarning}</div>}

        <div className="dash-top">
          {/* LIVE MARKETPLACE OVERVIEW */}
          <section className="dash-panel dash-overview" aria-labelledby="overview-title">
            <div className="dash-panel-head">
              <div>
                <h2 id="overview-title">Live Marketplace Overview</h2>
                <p className="dash-muted">Actual totals loaded from the marketplace database.</p>
              </div>
              <span className="dash-pill dash-pill-success"><span className="dash-live-dot" aria-hidden="true" /> Live data</span>
            </div>
            {overviewWarning && <p className="dash-alert dash-alert-warn">{overviewWarning}</p>}
            <dl className="dash-stats">
              <div><dt><Users size={16} aria-hidden="true" /> Total members</dt><dd>{overview.members.toLocaleString("en-PH")}</dd><span>Registered accounts</span></div>
              <div><dt><Store size={16} aria-hidden="true" /> Total sellers</dt><dd>{overview.sellers.toLocaleString("en-PH")}</dd><span>Seller accounts</span></div>
              <div><dt><Package size={16} aria-hidden="true" /> Total listings</dt><dd>{overview.listings.toLocaleString("en-PH")}</dd><span>Marketplace products</span></div>
              <div><dt><BadgeCheck size={16} aria-hidden="true" /> Verified sellers</dt><dd>{overview.verifiedSellers.toLocaleString("en-PH")}</dd><span>Approved accounts</span></div>
            </dl>
          </section>

          {/* SUBSCRIPTION CONTROL */}
          <section id="subscription-control" className="dash-panel dash-subscription" aria-labelledby="subscription-title">
            <div className="dash-panel-head">
              <h2 id="subscription-title"><Crown size={18} aria-hidden="true" /> Subscription Control</h2>
              <span className={`dash-pill ${enabled ? "dash-pill-success" : "dash-pill-muted"}`}>{enabled ? "ON" : "OFF"}</span>
            </div>
            <p className="dash-price"><strong>₱{monthlyPrice.toFixed(2)}</strong><span>/ month</span></p>
            <p className="dash-muted">Monthly seller membership plan. {enabled ? "Sellers can currently subscribe." : "New subscriptions are paused."}</p>
            <button
              type="button"
              className={`dash-btn ${enabled ? "dash-btn-danger-outline" : "dash-btn-primary"}`}
              disabled={busy === "settings"}
              onClick={toggleSubscription}
            >
              {busy === "settings" ? "Updating..." : enabled ? "Turn OFF Subscription" : "Turn ON Subscription"}
            </button>
          </section>
        </div>

        {/* ADMIN ACTION CENTER */}
        <section className="dash-panel" aria-labelledby="actions-title">
          <div className="dash-panel-head">
            <div>
              <h2 id="actions-title">Quick Actions</h2>
              <p className="dash-muted">Go directly to the tasks that need your attention.</p>
            </div>
          </div>
          <div className="dash-actions">
            {[
              { href: "/admin/verifications", label: "Seller Verification", value: opsCounts.verifications, hint: "Applications waiting for review", icon: BadgeCheck },
              { href: "/admin/reports", label: "Reports", value: opsCounts.reports, hint: "Buyer reports awaiting action", icon: Flag },
              { href: "/admin/support", label: "Support Inbox", value: opsCounts.support, hint: "Requests awaiting response", icon: Inbox },
              { href: "/admin/deletion-requests", label: "Deletion Requests", value: opsCounts.deletionRequests, hint: "Privacy requests to process", icon: UserX },
              { href: "/admin/referrals", label: "Partners & Referrals", hint: "Manage partners, commissions and payouts", icon: Handshake },
              { href: "/admin/announcements", label: "Announcements", hint: "Publish marketplace updates", icon: Megaphone },
              { href: "/admin/activity-logs", label: "Activity Logs", hint: "Review administrative changes and timestamps", icon: ScrollText },
              { href: "/admin/roles", label: "Roles & Permissions", hint: "Manage admin access and roles", icon: KeyRound },
            ].map((action) => {
              const Icon = action.icon;
              const isCounter = "value" in action;
              const hasWork = isCounter && typeof action.value === "number" && action.value > 0;
              return (
                <Link key={action.href} href={action.href} className={`dash-action${hasWork ? " has-work" : ""}`}>
                  <span className="dash-action-top">
                    <span className="dash-action-icon"><Icon size={18} aria-hidden="true" /></span>
                    {isCounter
                      ? <strong className="dash-action-count">{action.value ?? "—"}</strong>
                      : <ArrowUpRight className="dash-action-arrow" size={18} aria-hidden="true" />}
                  </span>
                  <span className="dash-action-label">{action.label}</span>
                  <small>{action.hint}</small>
                </Link>
              );
            })}
          </div>
        </section>

        {/* PAYMENTS & MEMBERSHIPS */}
        <section className="dash-metrics" aria-label="Payments and memberships">
          <div><span>Pending payments</span><strong>{pendingPayments.length}</strong></div>
          <div><span>Active subscriptions</span><strong>{active.length}</strong></div>
          <div><span>Total payments</span><strong>{payments.length}</strong></div>
          <div><span>Pending products</span><strong>{products.length}</strong></div>
        </section>

        {/* PRODUCT APPROVAL */}
        <section id="pending-products" className="dash-panel" aria-labelledby="products-title">
          <div className="dash-panel-head">
            <div>
              <h2 id="products-title">Pending Products</h2>
              <p className="dash-muted">Review products before they appear in the marketplace.</p>
            </div>
            <span className={`dash-pill ${products.length > 0 ? "dash-pill-warn" : "dash-pill-muted"}`}>{products.length} Pending</span>
          </div>

          {products.length === 0 ? (
            <EmptyState text="No pending products. All submitted listings are reviewed." />
          ) : (
            <div className="dash-list">
              {products.map((product) => (
                <article key={product.id} className="dash-product">
                  {product.product_images && product.product_images.length > 0 ? (
                    <div className="dash-product-gallery">
                      {[...product.product_images].sort((a,b) => a.sort_order - b.sort_order).slice(0,4).map((photo,index) => (
                        <img key={photo.image_url} src={photo.image_url} alt={`${product.title} photo ${index + 1}`} />
                      ))}
                      {product.product_images.length > 4 && <span className="dash-product-more">+{product.product_images.length - 4} more photos</span>}
                    </div>
                  ) : product.image_url ? (
                    <div className="dash-product-gallery is-single"><img src={product.image_url} alt={product.title} /></div>
                  ) : (
                    <div className="dash-product-noimage">No product photo</div>
                  )}

                  <div className="dash-product-body">
                    <div className="dash-product-head">
                      <div>
                        <h3>{product.title}</h3>
                        <p className="dash-muted">Submitted {new Date(product.created_at).toLocaleString()}</p>
                      </div>
                      <p className="dash-product-price">₱{Number(product.price).toLocaleString("en-PH")}</p>
                    </div>
                    <dl className="dash-fields">
                      <Field label="Brand">{product.brand || "—"}</Field>
                      <Field label="Category">{product.category}</Field>
                      <Field label="Listing type">{product.listing_type === "pre_order" ? "PRE-ORDER" : "ON HAND"}</Field>
                      {product.listing_type === "pre_order" && <Field label="Estimated arrival">{product.estimated_arrival ? new Date(product.estimated_arrival + "T00:00:00").toLocaleDateString("en-PH", { year: "numeric", month: "short", day: "numeric" }) : "Not provided"}</Field>}
                      <Field label="Size">{product.size || "—"}</Field>
                      <Field label="Seller">{product.seller_name || "Not provided"}</Field>
                      <Field label="Seller ID" mono>{product.seller_id}</Field>
                      <Field label="Messenger"><a href={product.messenger_url} target="_blank" rel="noreferrer">Open Messenger link <ExternalLink size={13} aria-hidden="true" /></a></Field>
                    </dl>
                    {product.description && <p className="dash-description">{product.description}</p>}
                    <div className="dash-row-actions">
                      <button type="button" className="dash-btn dash-btn-success" disabled={busy !== ""} onClick={() => approveProduct(product)}>
                        <CircleCheck size={16} aria-hidden="true" /> {busy === product.id ? "Processing..." : "Approve Product"}
                      </button>
                      <button type="button" className="dash-btn dash-btn-danger-outline" disabled={busy !== ""} onClick={() => rejectProduct(product)}>
                        <CircleX size={16} aria-hidden="true" /> Reject Product
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* PAYMENT SUBMISSIONS */}
        <section id="payment-submissions" className="dash-panel" aria-labelledby="payments-title">
          <div className="dash-panel-head">
            <h2 id="payments-title"><Wallet size={18} aria-hidden="true" /> Payment Submissions</h2>
            <span className="dash-pill dash-pill-muted">{payments.length} total</span>
          </div>

          {payments.length === 0 ? (
            <EmptyState text="No payment submissions yet." />
          ) : (
            <div className="dash-list">
              {payments.map((p) => (
                <article key={p.id} className="dash-record">
                  <div className="dash-record-head">
                    <p className="dash-record-amount">₱{Number(p.amount).toFixed(2)}</p>
                    <StatusPill status={p.status} />
                  </div>
                  <dl className="dash-fields">
                    <Field label="Seller ID" mono>{p.seller_id}</Field>
                    <Field label="Membership plan">{String(p.membership_tier || "monthly").toUpperCase()}</Field>
                    <Field label="Method">{p.payment_method}</Field>
                    <Field label="Reference" mono>{p.reference_number || "—"}</Field>
                    <Field label="Date">{new Date(p.created_at).toLocaleString()}</Field>
                    {p.proof_url && (
                      <Field label="Payment proof">
                        {proofUrls[p.id]
                          ? <a href={proofUrls[p.id]} target="_blank" rel="noreferrer">View payment proof <ExternalLink size={13} aria-hidden="true" /></a>
                          : <span className="dash-muted">Proof link unavailable.</span>}
                      </Field>
                    )}
                  </dl>
                  {p.rejection_reason && <p className="dash-alert dash-alert-error">Rejection reason: {p.rejection_reason}</p>}
                  {p.status === "pending" && (
                    <div className="dash-row-actions">
                      <button type="button" className="dash-btn dash-btn-success" disabled={busy !== ""} onClick={() => approvePayment(p)}>
                        <CircleCheck size={16} aria-hidden="true" /> {busy === p.id ? "Processing..." : "Approve"}
                      </button>
                      <button type="button" className="dash-btn dash-btn-danger-outline" disabled={busy !== ""} onClick={() => rejectPayment(p)}>
                        <CircleX size={16} aria-hidden="true" /> Reject
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>

        {/* SELLER SUBSCRIPTIONS */}
        <section id="seller-subscriptions" className="dash-panel" aria-labelledby="subs-title">
          <div className="dash-panel-head">
            <h2 id="subs-title"><CalendarClock size={18} aria-hidden="true" /> Seller Subscriptions</h2>
            <span className="dash-pill dash-pill-muted">{active.length} active</span>
          </div>
          {subscriptions.length === 0 ? (
            <EmptyState text="No subscriptions available yet." />
          ) : (
            <div className="dash-table-wrap">
              <table className="dash-table">
                <thead><tr><th scope="col">Seller ID</th><th scope="col">Plan</th><th scope="col">Status</th><th scope="col">Started</th><th scope="col">Expires</th></tr></thead>
                <tbody>
                  {subscriptions.map((s) => (
                    <tr key={s.id}>
                      <td className="dash-mono">{s.seller_id}</td>
                      <td>{String(s.membership_tier || "monthly").toUpperCase()}</td>
                      <td><StatusPill status={s.status} /></td>
                      <td>{s.started_at ? new Date(s.started_at).toLocaleString() : "—"}</td>
                      <td>{s.expires_at ? new Date(s.expires_at).toLocaleString() : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* BULK SUPPLIER APPLICATIONS */}
        <section id="bulk-supplier-applications" className="dash-panel" aria-labelledby="suppliers-title">
          <div className="dash-panel-head">
            <div>
              <h2 id="suppliers-title"><Truck size={18} aria-hidden="true" /> Bulk Supplier Applications</h2>
              <p className="dash-muted">Review supplier details and decide who may be featured in Bulk Orders.</p>
            </div>
          </div>
          {bulkSupplierApplications.length === 0 ? <EmptyState text="No supplier applications yet." /> : (
            <div className="dash-list">
              {bulkSupplierApplications.map(application => (
                <article key={application.id} className="dash-record">
                  <div className="dash-record-head">
                    <div>
                      <h3>{application.contact_person}</h3>
                      <p className="dash-muted">{new Date(application.created_at).toLocaleString()}</p>
                    </div>
                    <StatusPill status={application.status} />
                  </div>
                  <dl className="dash-fields">
                    <Field label="Contact">{application.mobile_number} · {application.email}</Field>
                    <Field label="Business type">{application.business_type.replace("_"," / ")}</Field>
                    <Field label="Registration">{application.registration_type}</Field>
                    <Field label="Address">{application.business_address}</Field>
                    <Field label="Links">
                      <span className="dash-links">
                        {[application.facebook_url,application.instagram_url,application.other_store_url].filter(Boolean).map((url,i)=><a key={i} href={url!} target="_blank" rel="noreferrer">Link {i+1} <ExternalLink size={13} aria-hidden="true" /></a>)}
                      </span>
                    </Field>
                  </dl>
                  <p className="dash-description">{application.description}</p>
                  {application.status === "pending" && <div className="dash-row-actions">
                    <button type="button" className="dash-btn dash-btn-success" disabled={supplierReviewBusy!==""} onClick={async()=>{setSupplierReviewBusy(application.id);const {error}=await supabase!.from("bulk_supplier_applications").update({status:"approved",reviewed_by:(await supabase!.auth.getUser()).data.user?.id,reviewed_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq("id",application.id);if(error)setError(error.message);else setBulkSupplierApplications(rows=>rows.map(row=>row.id===application.id?{...row,status:"approved"}:row));setSupplierReviewBusy("");}}><CircleCheck size={16} aria-hidden="true" /> Approve</button>
                    <button type="button" className="dash-btn dash-btn-danger-outline" disabled={supplierReviewBusy!==""} onClick={async()=>{setSupplierReviewBusy(application.id);const {error}=await supabase!.from("bulk_supplier_applications").update({status:"rejected",reviewed_by:(await supabase!.auth.getUser()).data.user?.id,reviewed_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq("id",application.id);if(error)setError(error.message);else setBulkSupplierApplications(rows=>rows.map(row=>row.id===application.id?{...row,status:"rejected"}:row));setSupplierReviewBusy("");}}><CircleX size={16} aria-hidden="true" /> Reject</button>
                  </div>}
                </article>
              ))}
            </div>
          )}
        </section>

        {/* ADMIN CAPABILITY GAPS */}
        <section className="dash-panel dash-planned" aria-labelledby="planned-title">
          <div className="dash-panel-head">
            <div>
              <h2 id="planned-title">Planned Admin Tools</h2>
              <p className="dash-muted">These tools are planned and are not active yet.</p>
            </div>
            <span className="dash-pill dash-pill-warn"><Lock size={13} aria-hidden="true" /> Not yet available</span>
          </div>
          <ul className="dash-planned-grid">
            <li><strong>Member Account Management</strong><span>Search accounts and safely suspend, restrict or restore accounts with reasons</span></li>
            <li><strong>System Health Monitor</strong><span>Show Supabase connectivity, storage status, API failures and recent application errors</span></li>
            <li><strong>Automatic Admin Alerts</strong><span>Notify admins about urgent reports, repeated failed actions and growing review queues</span></li>
            <li><strong>Data Export & Reports</strong><span>Download authorized marketplace, seller and payment summaries for record keeping</span></li>
          </ul>
          <p className="dash-muted dash-planned-note">These should be implemented with server-side authorization, audit records and tests before being enabled for admins.</p>
        </section>

        <p className="dash-footer">SOLE MARKET PH · Admin Dashboard</p>
      </div>
      <style jsx global>{`
        .admin-dashboard{color:var(--a-ink)}
        .dash{display:grid;gap:18px}
        .dash h2{display:flex;align-items:center;gap:8px;margin:0!important}
        .dash h2 svg{color:var(--a-primary)}
        .dash h3{margin:0;font-family:var(--a-head);font-size:16px;font-weight:700;letter-spacing:-.1px}
        .dash-muted{margin:4px 0 0!important;color:var(--a-muted);font-size:14px;line-height:1.55}

        .dash-hero{display:grid;grid-template-columns:minmax(0,1fr) auto;grid-template-areas:"copy queue" "actions queue";gap:18px 32px;align-items:end;padding:28px 30px;border-radius:18px;background:var(--a-sidebar);color:#f3eefa}
        .dash-hero-copy{grid-area:copy}
        .dash-eyebrow{margin:0 0 8px!important;color:#c4b5fd;font-size:13px;font-weight:600}
        .dash-hero h1{color:#fff!important;font-size:clamp(28px,3vw,36px)!important;letter-spacing:-.9px!important}
        .dash-hero-lede{margin:0!important;color:var(--a-sidebar-text);font-size:15px}
        .dash-hero-queue{grid-area:queue;display:grid;gap:4px;align-self:stretch;align-content:center;min-width:220px;padding:18px 22px;border-radius:14px;background:#ffffff0d;border:1px solid #ffffff1a}
        .dash-hero-queue-label{display:inline-flex;align-items:center;gap:7px;color:var(--a-sidebar-text);font-size:13px;font-weight:500}
        .dash-hero-queue strong{font-family:var(--a-head);font-size:44px;font-weight:800;line-height:1.05;letter-spacing:-1.5px;color:#fff;font-variant-numeric:tabular-nums}
        .dash-hero-queue-hint{color:#8f84a3;font-size:12px}
        .dash-hero-actions{grid-area:actions;display:flex;flex-wrap:wrap;gap:8px}

        .dash-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:40px;padding:0 16px!important;border:1px solid transparent!important;border-radius:10px!important;font-size:14px!important;font-weight:600!important;text-decoration:none!important;cursor:pointer;white-space:nowrap}
        .dash-btn-ghost{border-color:#ffffff29!important;background:#ffffff0d;color:#f3eefa!important}
        .dash-btn-ghost:hover{background:#ffffff1a}
        .dash-btn-light{background:#fff;color:var(--a-ink)!important}
        .dash-btn-primary{background:var(--a-primary);color:#fff!important}
        .dash-btn-success{background:var(--a-success);color:#fff!important}
        .dash-btn-danger-outline{background:var(--a-surface);border-color:#f0c4c4!important;color:var(--a-danger)!important}
        .dash-btn-danger-outline:hover:not(:disabled){background:var(--a-danger-soft);filter:none!important}

        .dash-alert{margin:0!important;padding:12px 14px;border-radius:10px;font-size:14px;overflow-wrap:anywhere}
        .dash-alert-error{background:var(--a-danger-soft);color:var(--a-danger);border:1px solid #f6c9c9}
        .dash-alert-success{background:var(--a-success-soft);color:var(--a-success);border:1px solid #bfe5cd}
        .dash-alert-warn{background:var(--a-warn-soft);color:var(--a-warn);border:1px solid #f2dcae}

        .dash-panel{display:grid;gap:16px;padding:22px;border:1px solid var(--a-line);border-radius:var(--a-radius);background:var(--a-surface);box-shadow:0 1px 2px #1c15280a;min-width:0}
        .dash-panel-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap}
        .dash-pill{display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:999px;font-size:12px;font-weight:600;white-space:nowrap}
        .dash-pill-success{background:var(--a-success-soft);color:var(--a-success)}
        .dash-pill-warn{background:var(--a-warn-soft);color:var(--a-warn)}
        .dash-pill-danger{background:var(--a-danger-soft);color:var(--a-danger)}
        .dash-pill-muted{background:#f1eff5;color:var(--a-muted)}
        .dash-live-dot{width:7px;height:7px;border-radius:50%;background:currentColor;animation:dash-pulse 2s ease-in-out infinite}
        @keyframes dash-pulse{50%{opacity:.35}}
        @media(prefers-reduced-motion:reduce){.dash-live-dot{animation:none}}

        .dash-top{display:grid;grid-template-columns:minmax(0,2fr) minmax(280px,1fr);gap:18px}
        .dash-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:0;margin:0;border:1px solid var(--a-line);border-radius:12px;overflow:hidden}
        .dash-stats>div{display:grid;gap:6px;padding:16px;min-width:0;border-left:1px solid var(--a-line)}
        .dash-stats>div:first-child{border-left:0}
        .dash-stats dt{display:flex;align-items:center;gap:7px;color:var(--a-muted);font-size:13px;font-weight:500}
        .dash-stats dt svg{color:var(--a-primary)}
        .dash-stats dd{margin:0;font-family:var(--a-head);font-size:clamp(24px,2.2vw,30px);font-weight:800;letter-spacing:-.8px;line-height:1.1;font-variant-numeric:tabular-nums}
        .dash-stats span{color:#9a92a8;font-size:12px}

        .dash-subscription{align-content:start}
        .dash-price{display:flex;align-items:baseline;gap:6px;margin:0!important}
        .dash-price strong{font-family:var(--a-head);font-size:32px;font-weight:800;letter-spacing:-1px}
        .dash-price span{color:var(--a-muted);font-size:14px}
        .dash-subscription .dash-btn{width:100%}

        .dash-actions{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
        .dash-action{display:grid;align-content:start;gap:6px;padding:16px;border:1px solid var(--a-line);border-radius:12px;background:var(--a-surface);color:var(--a-ink)!important;text-decoration:none!important;transition:border-color .15s,box-shadow .15s,transform .15s;min-width:0}
        .dash-action:hover{border-color:#cdbff0;box-shadow:0 6px 18px #6d28d914;transform:translateY(-1px)}
        .dash-action-top{display:flex;align-items:center;justify-content:space-between;margin-bottom:4px}
        .dash-action-icon{display:grid;place-items:center;width:36px;height:36px;border-radius:10px;background:var(--a-primary-soft);color:var(--a-primary)}
        .dash-action-count{font-family:var(--a-head);font-size:24px;font-weight:800;line-height:1;color:#b8b0c5;font-variant-numeric:tabular-nums}
        .dash-action.has-work .dash-action-count{color:var(--a-primary)}
        .dash-action-arrow{color:#b8b0c5;transition:color .15s}
        .dash-action:hover .dash-action-arrow{color:var(--a-primary)}
        .dash-action-label{font-size:14px;font-weight:600}
        .dash-action small{color:var(--a-muted);font-size:13px;line-height:1.45}

        .dash-metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
        .dash-metrics>div{display:grid;gap:4px;padding:16px 18px;border:1px solid var(--a-line);border-radius:12px;background:var(--a-surface)}
        .dash-metrics span{color:var(--a-muted);font-size:13px;font-weight:500}
        .dash-metrics strong{font-family:var(--a-head);font-size:26px;font-weight:800;letter-spacing:-.6px;font-variant-numeric:tabular-nums}

        .dash-list{display:grid;gap:12px}
        .dash-product,.dash-record{display:grid;gap:14px;padding:18px;border:1px solid var(--a-line);border-radius:12px;background:#fcfbfd;min-width:0}
        .dash-product{grid-template-columns:auto minmax(0,1fr);gap:20px}
        .dash-product-gallery{display:grid;grid-template-columns:repeat(2,88px);gap:6px;align-content:start}
        .dash-product-gallery img{width:88px;height:88px;object-fit:cover;border-radius:10px;background:#efecf3}
        .dash-product-gallery.is-single{grid-template-columns:182px}
        .dash-product-gallery.is-single img{width:182px;height:182px}
        .dash-product-more{grid-column:1/-1;color:var(--a-muted);font-size:12px}
        .dash-product-noimage{display:grid;place-items:center;width:182px;height:182px;border:1px dashed #d8d2e2;border-radius:10px;color:var(--a-muted);font-size:13px}
        .dash-product-body{display:grid;gap:14px;align-content:start;min-width:0}
        .dash-product-head,.dash-record-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}
        .dash-product-price,.dash-record-amount{margin:0!important;font-family:var(--a-head);font-size:20px;font-weight:800;letter-spacing:-.4px;white-space:nowrap;font-variant-numeric:tabular-nums}
        .dash-fields{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:12px 20px;margin:0}
        .dash-fields>div{display:grid;gap:2px;min-width:0}
        .dash-fields dt{color:var(--a-muted);font-size:12px;font-weight:500}
        .dash-fields dd{margin:0;font-size:14px;font-weight:500;overflow-wrap:anywhere}
        .dash-fields a{display:inline-flex;align-items:center;gap:4px;font-weight:600}
        .dash-mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px!important}
        .dash-links{display:flex;flex-wrap:wrap;gap:12px}
        .dash-description{margin:0!important;padding:12px 14px;border-radius:10px;background:var(--a-surface);border:1px solid var(--a-line);font-size:14px;white-space:pre-wrap}
        .dash-row-actions{display:flex;flex-wrap:wrap;gap:8px}

        .dash-table-wrap{overflow-x:auto;border:1px solid var(--a-line);border-radius:12px}
        .dash-table{width:100%;border-collapse:collapse;font-size:14px}
        .dash-table th{background:#faf9fc}
        .dash-table tr:last-child td{border-bottom:0}

        .dash-empty{display:flex;align-items:center;gap:10px;margin:0!important;padding:18px;border:1px dashed #dcd6e5;border-radius:12px;color:var(--a-muted);font-size:14px}
        .dash-empty svg{color:var(--a-success);flex:0 0 auto}

        .dash-planned-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:0;padding:0;list-style:none}
        .dash-planned-grid li{display:grid;gap:6px;padding:14px;border:1px dashed #dcd6e5;border-radius:12px;min-width:0}
        .dash-planned-grid strong{font-size:14px;font-weight:600}
        .dash-planned-grid span{color:var(--a-muted);font-size:13px;line-height:1.5}
        .dash-planned-note{margin:0!important;font-size:13px}
        .dash-footer{margin:8px 0 0!important;text-align:center;color:#9a92a8;font-size:13px}

        @media(max-width:1180px){
          .dash-top{grid-template-columns:1fr}
          .dash-actions,.dash-planned-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
        }
        @media(max-width:900px){
          .dash-hero{grid-template-columns:1fr;grid-template-areas:"copy" "queue" "actions"}
          .dash-stats{grid-template-columns:repeat(2,minmax(0,1fr))}
          .dash-stats>div:nth-child(3){border-left:0}
          .dash-stats>div:nth-child(n+3){border-top:1px solid var(--a-line)}
          .dash-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}
          .dash-product{grid-template-columns:1fr}
        }
        @media(max-width:680px){
          .dash{gap:12px}
          .dash-hero{margin:-16px -12px 0;padding:22px 16px;border-radius:0 0 18px 18px;gap:16px}
          .dash-hero-queue{min-width:0;padding:14px 16px}
          .dash-hero-queue strong{font-size:36px}
          .dash-hero-actions{display:grid;grid-template-columns:1fr 1fr}
          .dash-hero-actions .dash-btn-light{grid-column:1/-1}
          .dash-btn{min-height:44px}
          .dash-panel{padding:16px;gap:14px}
          .dash-actions{gap:8px}
          .dash-action{padding:13px}
          .dash-action small{display:none}
          .dash-product,.dash-record{padding:14px}
          .dash-row-actions{display:grid;grid-template-columns:1fr 1fr}
          .dash-planned-grid{grid-template-columns:1fr}
          .dash-fields{grid-template-columns:1fr 1fr;gap:10px 14px}
        }
        @media(max-width:380px){
          .dash-actions{grid-template-columns:1fr}
          .dash-fields{grid-template-columns:1fr}
        }
      `}</style>
    </main>
  );
}

function Field({ label, children, mono = false }: { label: string; children: React.ReactNode; mono?: boolean }) {
  return <div><dt>{label}</dt><dd className={mono ? "dash-mono" : undefined}>{children}</dd></div>;
}

function StatusPill({ status }: { status: string }) {
  const tone = status === "approved" || status === "active" ? "success" : status === "rejected" || status === "expired" || status === "cancelled" ? "danger" : status === "pending" ? "warn" : "muted";
  return <span className={`dash-pill dash-pill-${tone}`}>{status.toUpperCase()}</span>;
}

function EmptyState({ text }: { text: string }) {
  return <p className="dash-empty"><CircleCheck size={18} aria-hidden="true" /> {text}</p>;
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
