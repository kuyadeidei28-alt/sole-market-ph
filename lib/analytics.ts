import { supabase } from "@/lib/supabase";

type MarketplaceEvent = {
  eventType: "page_view" | "search" | "product_view";
  pagePath?: string;
  productId?: string;
  searchTerm?: string;
};

function getVisitorId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const key = "sole_market_analytics_session";
    const existing = window.sessionStorage.getItem(key);
    if (existing) return existing;
    const id = window.crypto.randomUUID();
    window.sessionStorage.setItem(key, id);
    return id;
  } catch {
    return null;
  }
}

/** Sends anonymous, session-scoped usage events. Never sends account or contact details. */
export async function trackMarketplaceEvent(event: MarketplaceEvent): Promise<void> {
  if (!supabase || typeof window === "undefined") return;
  const visitorId = getVisitorId();
  if (!visitorId) return;

  try {
    await supabase.rpc("log_marketplace_event", {
      p_visitor_id: visitorId,
      p_event_type: event.eventType,
      p_page_path: event.pagePath || window.location.pathname,
      p_product_id: event.productId || null,
      p_search_term: event.searchTerm || null
    });
  } catch {
    // Analytics must never interrupt marketplace browsing or checkout/contact flows.
  }
}
