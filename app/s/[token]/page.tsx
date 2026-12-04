import type { Metadata } from "next";
import { createClient } from "@supabase/supabase-js";
import SharedStoreClient, { type StoreData } from "./shared-store-client";

export const metadata: Metadata = {
  title: "Private Seller Collection | SOLE MARKET PH",
  robots: { index: false, follow: false, noarchive: true }
};

export const dynamic = "force-dynamic";

export default async function SharedStorePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  let initialStore: StoreData | null = null;
  let initialError = "We could not load this collection. Please ask the seller to create a new link.";

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (url && anonKey) {
    try {
      const supabase = createClient(url, anonKey, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
      });
      const { data, error } = await supabase.rpc("get_shared_seller_store", { p_token: token });
      if (!error && data && typeof data === "object" && !Array.isArray(data) && data.seller) {
        const normalized = data as StoreData;
        initialStore = {
          ...normalized,
          products: Array.isArray(normalized.products) ? normalized.products : []
        };
        initialError = "";
      } else if (error) {
        console.error("Private collection RPC failed:", error.message);
        initialError = "This collection link could not be verified. Please ask the seller to create a new link.";
      }
    } catch (error) {
      console.error("Private collection server load failed:", error);
      initialError = "Temporary connection problem. Please refresh this page in a moment.";
    }
  } else {
    initialError = "Store connection is not configured. Please contact SOLE MARKET PH support.";
  }

  return <SharedStoreClient token={token} initialStore={initialStore} initialError={initialError} />;
}
