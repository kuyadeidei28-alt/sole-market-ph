import SharedStoreClient from "@/app/s/[token]/shared-store-client";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Seller Stock | SOLE MARKET PH",
  description: "Browse approved On-Hand stock from an active Silver member on SOLE MARKET PH.",
  robots: { index: false, follow: false },
};

export default async function SellerStockPage({ params }: { params: Promise<{ sellerId: string }> }) {
  const { sellerId } = await params;
  const validSellerId = /^[0-9a-fA-F-]{36}$/.test(sellerId);
  if (!validSellerId) {
    return <main className="shared-store-state"><h1>Seller stock unavailable</h1><p>Invalid seller link.</p></main>;
  }
  return <SharedStoreClient token="" sellerId={sellerId} initialStore={null} initialError="" />;
}
