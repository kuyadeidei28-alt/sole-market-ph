import { supabase } from "@/lib/supabase";

export async function adminApi<T = unknown>(
  method: "GET" | "POST",
  body?: Record<string, string>
): Promise<T> {
  if (!supabase) throw new Error("Supabase connection is unavailable.");
  const { data, error } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (error || !token) throw new Error("Please sign in again.");

  const response = await fetch("/api/admin/marketplace", {
    method,
    headers: {
      Authorization: "Bearer " + token,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    cache: "no-store",
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof payload.error === "string" ? payload.error : "Admin request failed.");
  return payload as T;
}
