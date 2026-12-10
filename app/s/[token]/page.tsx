import SharedStoreClient from "./shared-store-client";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Private Seller Collection | SOLE MARKET PH",
  robots: { index: false, follow: false, noarchive: true }
};

// The shared-store RPC is intentionally called only by the authenticated
// browser client. Never fetch private stock with the public/anon server key.
export default async function SharedStorePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <SharedStoreClient token={token} publicView initialStore={null} initialError="" />;
}
