"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type SupportRow = { id: string; name: string; email: string; subject: string; message: string; status: string; admin_notes: string | null; created_at: string };

export default function AdminSupportPage() {
  const [rows, setRows] = useState<SupportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    if (!supabase) { setError("Supabase connection is unavailable."); setLoading(false); return; }
    setError("");
    try {
      const { data, error } = await supabase.rpc("admin_list_support_requests");
      if (error) throw error;
      setRows((data || []) as SupportRow[]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load support requests.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function update(row: SupportRow, status: string) {
    if (!supabase) return;
    const notes = window.prompt("Internal admin notes (optional):", row.admin_notes || "");
    if (notes === null) return;
    setBusy(row.id); setError(""); setNotice("");
    try {
      const { error } = await supabase.rpc("admin_update_support_request", { p_request_id: row.id, p_status: status, p_notes: notes.trim() });
      if (err¶»§q«^