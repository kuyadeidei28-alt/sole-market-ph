"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Announcement = { id:string; title:string; body:string; url:string; sent_count:number; failed_count:number; created_at:string };

export default function AdminAnnouncementsPage() {
  const router = useRouter();
  const [loading,setLoading] = useState(true);
  const [sending,setSending] = useState(false);
  const [deletingId,setDeletingId] = useState<string | null>(null);
  const [title,setTitle] = useState("");
  const [body,setBody] = useState("");
  const [url,setUrl] = useState("/announcements");
  const [history,setHistory] = useState<Announcement[]>([]);
  const [status,setStatus] = useState("");
  const [error,setError] = useState("");

  const load = useCallback(async () => {
    if (!supabase) { setError("Supabase is not configured."); setLoading(false); return; }
    const {data:sessionData} = await supabase.auth.getSession();
    if (!sessionData.session?.user) { router.replace("/login"); return; }
    const {data:admin,error:adminError} = await supabase.rpc("is_sole_market_admin");
    if (adminError || admin !== true) { setError("Admin access required."); setLoading(false); return; }
    const {data,error:listError} = await supabase.from("announcements")
      .select("id,title,body,url,sent_count,failed_count,created_at")
      .order("created_at",{ascending:false}).limi¶»§q«^