import type { Metadata } from "next";
import SharedStoreClient from "./shared-store-client";

export const dynamic = "force-dynamic";

const fallbackTitle = "Available Stock | SOLE MARKET PH";
const description = "View this seller's available stock on SOLE MARKET PH.";

export async function generateMetadata({
  params
}: {
  params: Promise<{ token: string }>;
}): Promise<Metadata> {
  const { token } = await params;
  let title = fallbackTitle;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // Only request the seller's display name. Never fetch private stock or
  // product data from the server for link-preview metadata.
  if (supabaseUrl && supabaseAnonKey) {
    try {
      const response = await fetch(
        `${supabaseUrl.replace(/\/$/, "")}/rest/v1/rpc/get_shared_seller_store_metadata`,
        {
          method: "POST",
          headers: {
            apikey: supabaseAnonKey,
            Authorization: `Bearer ${supabaseAnonKey}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ p_token: token }),
          cache: "no-store"
        }
      );

      if (response.ok) {
        const sellerName: unknown = await response.json();
        if (typeof sellerName === "string" && sellerName.trim()) {
          title = `Available Stock | ${sellerName.trim()}`;
        }
      }
    } catch {
      // Keep the safe generic title if metadata lookup is temporarily unavailable.
    }
  }

  return {
    title,
    description,
    robots: { index: false, follow: false, noarchive: true },
    openGraph: {
      title,
      description,
      type: "website",
      siteName: "SOLE MARKET PH"
    },
    twitter: {
      card: "summary",
      title,
      description
    }
  };
}

// The browser client continues to load the actual collection through the
// existing token-validated RPC. Metadata only uses a minimal name-only RPC.
export default async function SharedStorePage({
  params
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <SharedStoreClient token={token} publicView initialStore={null} initialError="" />;
}
