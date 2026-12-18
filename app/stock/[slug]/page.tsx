import type { Metadata } from "next";
import SharedStoreClient from "../../s/[token]/shared-store-client";

export const dynamic = "force-dynamic";

const description = "View this seller's available stock on SOLE MARKET PH.";

export async function generateMetadata({
  params
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  let title = "Available Stock | SOLE MARKET PH";
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (supabaseUrl && supabaseAnonKey && /^[a-z0-9-]{1,64}$/.test(slug)) {
    try {
      const response = await fetch(
        `${supabaseUrl.replace(/\/$/, "")}/rest/v1/rpc/get_shared_seller_store_metadata_by_slug`,
        {
          method: "POST",
          headers: {
            apikey: supabaseAnonKey,
            Authorization: `Bearer ${supabaseAnonKey}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ p_slug: slug }),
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
      // Keep the generic safe title when metadata lookup is unavailable.
    }
  }

  return {
    title,
    description,
    robots: { index: false, follow: false, noarchive: true },
    openGraph: { title, description, type: "website", siteName: "SOLE MARKET PH" },
    twitter: { card: "summary", title, description }
  };
}

export default async function ReadableSharedStorePage({
  params
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return (
    <SharedStoreClient
      token=""
      slug={slug}
      publicView
      initialStore={null}
      initialError=""
    />
  );
}
