import Link from "next/link";

const BULK_ORDERS_IMAGE = "https://images.unsplash.com/photo-1514989940723-e8e51635b782?auto=format&fit=crop&w=1600&q=85";

export default function BulkOrdersPage() {
  return (
    <main className="bulk-orders-page">
      <div className="bulk-orders-page-top">
        <Link href="/" className="bulk-orders-back">← Back to Marketplace</Link>
        <Link href="/seller" className="bulk-orders-back">Seller Dashboard ↗</Link>
      </div>
      <h1 className="bulk-orders-page-title">BULK ORDERS</h1>
      <section className="bulk-orders-page-hero" aria-labelledby="bulk-orders-page-heading">
        <img src={BULK_ORDERS_IMAGE} alt="Sneaker collection for wholesale orders" />
        <h2 id="bulk-orders-page-heading">BULK <span>ORDERS</span></h2>
        <p>Wholesale deals • Bulk buying • Approved suppliers only. Find suppliers offering larger quantities and wholesale pricing.</p>
      </section>
      <div className="bulk-orders-benefits" aria-label="Bulk order benefits">
        <div className="bulk-orders-benefit">✓ Approved Sellers</div>
        <div className="bulk-orders-benefit">▣ Wholesale Deals</div>
        <div className="bulk-orders-benefit">□ Minimum Orders</div>
        <div className="bulk-orders-benefit">✓ Verified Suppliers</div>
      </div>
      <section className="bulk-orders-empty" aria-live="polite">
        <div className="bulk-orders-empty-icon" aria-hidden="true">▣</div>
        <h3>Bulk supplier listings are coming soon</h3>
        <p>Only suppliers selected and approved by SOLE MARKET PH will be able to publish bulk offers here. Approved offers will appear on this page.</p>
      </section>
      <p className="bulk-orders-note">Bulk seller access is invitation-only. Regular Marketplace listings remain separate.</p>
    </main>
  );
}
