"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { supabase } from "@/lib/supabase";

const OPEN_EVENT = "sole-market:open-talk";

export function SoleTalkMenuButton({ onOpen }: { onOpen: () => void }) {
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    let alive = true;
    async function refresh() {
      if (!supabase) return;
      const { data: { user } } = await supabase.auth.getUser();
      if (!alive || !user) return;
      const { count, error } = await supabase.from("bulk_chat_messages").select("id", { count: "exact", head: true }).eq("recipient_id", user.id).is("read_at", null);
      if (alive && !error) setUnread(count || 0);
    }
    void refresh();
    const timer = window.setInterval(refresh, 20000);
    return () => { alive = false; window.clearInterval(timer); };
  }, []);

  return <button type="button" aria-label={unread ? `Sole Talk, ${unread} unread messages` : "Sole Talk"} onClick={() => { onOpen(); window.dispatchEvent(new Event(OPEN_EVENT)); }}>
    <span aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H9l-5 3v-5a7.5 7.5 0 1 1 16-5.5Z"/><path d="M8 12h8M8 9h5"/></svg></span>
    Sole Talk
    {unread > 0 && <em style={{ marginLeft: "auto", background: "#dc2626", color: "#fff", fontSize: 11, lineHeight: "18px", minWidth: 18, padding: "0 5px", textAlign: "center", borderRadius: 999, fontStyle: "normal", fontWeight: 800 }}>{unread > 99 ? "99+" : unread}</em>}
  </button>;
}

export function SoleTalkPopupHost() {
  const [open, setOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(OPEN_EVENT, show);
    return () => window.removeEventListener(OPEN_EVENT, show);
  }, []);
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const dismiss = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", dismiss);
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener("keydown", dismiss); };
  }, [open]);

  if (!open) return null;
  return createPortal(<div onMouseDown={event => { if (event.target === event.currentTarget) setOpen(false); }} style={{ position: "fixed", inset: 0, zIndex: 13000, display: "grid", placeItems: "center", padding: 12, background: "rgba(15,23,42,.52)", boxSizing: "border-box" }}>
    <section role="dialog" aria-modal="true" aria-label="Sole Talk" style={{ width: "min(100%, 520px)", height: "min(76dvh, 640px)", maxHeight: "calc(100dvh - 24px)", minHeight: 0, display: "flex", flexDirection: "column", overflow: "hidden", borderRadius: 20, border: "1px solid #ddd6fe", background: "#fff", boxShadow: "0 24px 80px rgba(15,23,42,.28)" }}>
      <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 14px", color: "#111827", borderBottom: "1px solid #e2e8f0", background: "#fff" }}>
        <strong style={{ fontSize: 18, color: "#7e22ce" }}>Sole Talk</strong>
        <button ref={closeRef} type="button" aria-label="Close Sole Talk" onClick={() => setOpen(false)} style={{ width: 36, height: 36, display: "grid", placeItems: "center", border: 0, borderRadius: "50%", background: "#f1f5f9", color: "#334155", fontSize: 25, lineHeight: 1, cursor: "pointer", padding: 0 }}>×</button>
      </header>
      <iframe title="Sole Talk seller chat" src="/talk?embed=1&compact=1" allow="camera; microphone" style={{ display: "block", flex: "1 1 0", width: "100%", minHeight: 0, border: 0, background: "#f7f9fc" }} />
    </section>
  </div>, document.body);
}
