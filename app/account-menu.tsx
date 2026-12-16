"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

export default function AccountMenu() {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      if (root.current && !root.current.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  return (
    <div ref={root} className="account-menu-wrap" style={{ order: 2, position: "relative", display: "inline-flex", flex: "0 0 43px", width: 43, height: 43, alignItems: "center", justifyContent: "center", zIndex: 1002 }}>
      <button
        type="button"
        className="account-menu-trigger"
        aria-label="Open account menu"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen(value => !value)}
        style={{ all: "unset", boxSizing: "border-box", display: "grid", placeItems: "center", width: 43, height: 43, minHeight: 43, padding: 0, border: "1.5px solid #075ce5", borderRadius: 12, background: "#fff", color: "#075ce5", cursor: "pointer" }}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" style={{ display: "block", width: 22, height: 22, fill: "none", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round", strokeLinejoin: "round" }}>
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21c.5-4.2 3.2-6.5 8-6.5s7.5 2.3 8 6.5" />
        </svg>
      </button>
      {open && (
        <div className="account-menu-panel" role="menu" style={{ position: "absolute", right: 0, top: "calc(100% + 8px)", zIndex: 1100, display: "flex", flexDirection: "column", gap: 2, width: 196, maxWidth: "calc(100vw - 28px)", padding: 7, border: "1px solid #dbe3ef", borderRadius: 13, background: "#fff", boxShadow: "0 12px 30px rgba(15,23,42,.18)" }}>
          <Link href="/dashboard" role="menuitem" onClick={() => setOpen(false)}>My Profile</Link>
          <Link href="/account-settings" role="menuitem" onClick={() => setOpen(false)}>Account Settings</Link>
          <button type="button" role="menuitem" onClick={async () => { setOpen(false); await supabase?.auth.signOut(); window.location.href = "/"; }}>Log Out</button>
        </div>
      )}
    </div>
  );
}
