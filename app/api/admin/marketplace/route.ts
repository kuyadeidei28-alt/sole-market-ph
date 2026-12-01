import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function response(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

async function adminClient(request: NextRequest) {
  const header = request.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) return { error: response("Authentication required.", 401) };

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return { error: response("Supabase is not configured.", 500) };

  const client = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: "Bearer " + token } },
  });

  const { data: userData, error: userError } = await client.auth.getUser(token);
  if (userError || !userData.user) return { error: response("Invalid or expired session.", 401) };

  const { data: isAdmin, error: adminError } = await client.rpc("is_sole_market_admin");
  if (adminError || isAdmin !== true) return { error: response("Administrator access required.", 403) };

  return { client };
}

export async function GET(request: NextRequest) {
  const auth = await adminClient(request);
  if ("error" in auth) return auth.error;

  const { data, error } = await auth.client.rpc("admin_list_pending_products");
  if (error) return response("Unable to load pending products.", 500);
  return NextResponse.json({ products: data || [] });
}

export async function POST(request: NextRequest) {
  const auth = await adminClient(request);
  if ("error" in auth) return auth.error;

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return response("Invalid JSON body.", 400);
  }
  if (!input || typeof input !== "object" || Array.isArray(input)) return response("Invalid request body.", 400);

  const body = input as Record<string, unknown>;
  const action = body.action;
  const id = body.id;
  if (typeof id !== "string" || !UUID.test(id)) return response("A valid record ID is required.", 400);

  let result;
  if (action === "approve-product") {
    result = await auth.client.rpc("admin_approve_product", { p_product_id: id });
  } else if (action === "reject-product") {
    result = await auth.client.rpc("admin_reject_product", { p_product_id: id });
  } else if (action === "approve-payment") {
    result = await auth.client.rpc("admin_approve_subscription_payment", { p_payment_id: id });
  } else if (action === "reject-payment") {
    const reason = typeof body.reason === "string" ? body.reason.trim() : "";
    if (!reason || reason.length > 1000) return response("A rejection reason (1–1000 characters) is required.", 400);
    result = await auth.client.rpc("admin_reject_subscription_payment", { p_payment_id: id, p_reason: reason });
  } else {
    return response("Unsupported admin action.", 400);
  }

  if (result.error) return response("The requested admin action could not be completed.", 500);
  return NextResponse.json({ success: true });
}
