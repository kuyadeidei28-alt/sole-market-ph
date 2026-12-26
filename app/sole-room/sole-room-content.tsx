"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import AccountMenu from "@/app/account-menu";

type Discussion = { id: number; author: string; category: string; title: string; body: string; likes: number; comments: number; time: string };

const initialDiscussions: Discussion[] = [];

const categories = ["All", "Sneaker Talk", "Legit Check", "Vouching", "Market Updates"];

export default function SoleRoomContent({ embedded = false }: { embedded?: boolean }) {
  const [posts, setPosts] = useState(initialDiscussions);
  const [category, setCategory] = useState("All");
  const [showComposer, setShowComposer] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [postCategory, setPostCategory] = useState("Sneaker Talk");
  const [liked, setLiked] = useState<number[]>([]);
  const [publishMessage, setPublishMessage] = useState("");
  const filtered = useMemo(() => posts.filter((post) => category === "All" || (category === "My Posts" && post.author === "You")), [posts, category]);
  function publish() {
    if (!title.trim() || !body.trim()) { setPublishMessage("Please enter a discussion title and message."); return; }
    setPosts((current) => [{ id: Date.now(), author: "You", category: postCategory, title: title.trim(), body: body.trim(), likes: 0, comments: 0, time: "Just now" }, ...current]);
    setTitle(""); setBody(""); setShowComposer(false); setPublishMessage("Your discussion was added to this session.");
  }
  return (
    <main className="sole-room-page" style={{ minHeight: embedded ? "auto" : "100vh", width: "100%", overflowX: "hidden", background: embedded ? "transparent" : "#f7f9fc", color: "#111827" }}>
      {!embedded && <header style={{ position: "sticky", top: 0, zIndex: 20, background: "#fff", borderBottom: "1px solid #e5e7eb" }}>
        <div className="sole-room-topbar" style={{ maxWidth: 1100, margin: "0 auto", padding: "12px 18px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <Link href="/" style={{ minWidth: 0, display: "flex", alignItems: "center", gap: 9, color: "#111827", textDecoration: "none", fontWeight: 900, whiteSpace: "nowrap" }}><span style={{ width: 42, height: 42, flex: "0 0 42px", display: "grid", placeItems: "center", borderRadius: 12, background: "#050505", color: "#fff", fontSize: 18 }}>SM</span><span className="sole-room-brand">SOLE MARKET <b style={{ color: "#0866e8" }}>PH</b></span></Link>
          <div className="sole-room-actions" style={{ display: "flex", flex: "0 0 auto", alignItems: "center", gap: 8 }}><Link href="/seller" style={{ background: "#0866e8", color: "#fff", padding: "11px 13px", borderRadius: 12, fontWeight: 800, textDecoration: "none", fontSize: 12, whiteSpace: "nowrap" }}>+ Post a Product</Link><AccountMenu /></div>
        </div>
        <nav className="sole-room-nav" aria-label="Main navigation" style={{ maxWidth: 1100, margin: "0 auto", padding: "0 18px 12px", display: "flex", gap: 8, overflowX: "auto" }}>
          {[["Marketplace", "/"], ["Essentials", "/apparel"], ["Discovery", "/stores"], ["Community", "/community"]].map(([label, href]) => <Link key={href} href={href} style={{ flex: "1 0 auto", textAlign: "center", padding: "11px 13px", border: "1px solid #dce2eb", borderRadius: 12, background: href === "/community" ? "#0866e8" : "#fff", color: href === "/community" ? "#fff" : "#111827", fontWeight: 800, textDecoration: "none", fontSize: 13 }}>{label}</Link>)}
        </nav>
      </header>}
      <div className={`sole-room-content${embedded ? " sole-room-embedded" : ""}`} style={{ width: "100%", maxWidth: embedded ? "none" : 900, boxSizing: "border-box", margin: "0 auto", padding: embedded ? "0" : "24px 16px 60px" }}>
        {!embedded && <Link href="/community" style={{ color: "#0866e8", textDecoration: "none", fontWeight: 800, fontSize: 13 }}>← Back to Community</Link>}
        <section style={{ marginTop: embedded ? 0 : 18, padding: "22px 20px", borderRadius: 20, background: "#fff", border: "1px solid #e0e6ef", boxShadow: "0 8px 24px rgba(15,23,42,.04)" }}>
          <div className="sole-room-hero-row" style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div aria-hidden="true" style={{ width: 54, height: 54, flex: "0 0 54px", borderRadius: 16, display: "grid", placeItems: "center", color: "#0866e8", background: "#eaf2ff", fontSize: 28 }}>☏</div>
            <div><p style={{ margin: 0, color: "#0866e8", fontSize: 11, fontWeight: 900, letterSpacing: 2 }}>SOLE MARKET PH</p><h1 style={{ margin: "3px 0 2px", fontSize: "clamp(25px,5vw,36px)", fontWeight: 950, letterSpacing: "-1px" }}>SOLE ROOM <span style={{ color: "#0866e8" }}>DISCUSSION</span></h1><p style={{ margin: 0, color: "#64748b", fontSize: 13 }}>The discussion hub of SOLE MARKET PH.</p></div>
          </div>
        </section>
        <section aria-label="Discussion category guide" style={{ marginTop: 14, padding: "18px 16px", borderRadius: 18, background: "linear-gradient(145deg, #101827 0%, #07111f 100%)", color: "#fff", border: "1px solid #243244", boxShadow: "0 10px 28px rgba(15,23,42,.12)" }}>
          <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10, marginBottom: 14 }}>
            <div><p style={{ margin: 0, color: "#60a5fa", fontSize: 10, fontWeight: 900, letterSpacing: 2 }}>SO YOU KNOW WHERE TO POST</p><h2 style={{ margin: "5px 0 0", fontSize: 19, lineHeight: 1.2, fontWeight: 900 }}>DISCUSSION CATEGORIES</h2></div>
            <span aria-hidden="true" style={{ display: "grid", placeItems: "center", width: 34, height: 34, borderRadius: 10, background: "rgba(37,99,235,.18)", color: "#93c5fd", fontSize: 18 }}>☷</span>
          </div>
          <div style={{ display: "grid", gap: 0 }}>
            {[
              { number: "01", name: "Sneaker Talk", description: "Sneaker discussions, recommendations and upcoming releases." },
              { number: "02", name: "Legit Check", description: "Ask for authenticity opinions and share legit-check tips." },
              { number: "03", name: "Vouching", description: "Share buyer or seller feedback, transaction references and vouches." },
              { number: "04", name: "Market Updates", description: "Discuss sneaker market news, price trends and industry updates." }
            ].map((item, index) => <div key={item.number} style={{ display: "grid", gridTemplateColumns: "42px minmax(0,1fr) 20px", alignItems: "center", gap: 11, padding: "13px 0", borderBottom: index === 3 ? "none" : "1px solid rgba(148,163,184,.2)" }}>
              <span style={{ display: "grid", placeItems: "center", width: 40, height: 40, borderRadius: 11, background: "rgba(255,255,255,.1)", color: "#fff", fontSize: 14, fontWeight: 900, fontVariantNumeric: "tabular-nums" }}>{item.number}</span>
              <div><h3 style={{ margin: 0, color: "#fff", fontSize: 15, fontWeight: 850, lineHeight: 1.25 }}>{item.name}</h3><p style={{ margin: "4px 0 0", color: "#cbd5e1", fontSize: 12, lineHeight: 1.45 }}>{item.description}</p></div>
              <span aria-hidden="true" style={{ color: "#34d399", fontSize: 17, fontWeight: 900 }}>✓</span>
            </div>)}
          </div>
        </section>
        <button onClick={() => setShowComposer((v) => !v)} style={{ width: "100%", marginTop: 16, border: 0, borderRadius: 13, padding: 16, background: "#0866e8", color: "#fff", fontSize: 15, fontWeight: 900, cursor: "pointer" }}>＋ Create a Discussion · Text Only</button>
        {showComposer && <section style={{ marginTop: 12, padding: 16, borderRadius: 16, background: "#fff", border: "1px solid #dce3ed", display: "grid", gap: 10 }}>
          <label style={{ fontSize: 12, fontWeight: 800 }}>Category<select value={postCategory} onChange={(e) => setPostCategory(e.target.value)} style={{ display: "block", width: "100%", marginTop: 6, padding: "14px 42px 14px 14px", border: "1px solid #cbd5e1", borderRadius: 11, background: "#fff", color: "#111827", colorScheme: "light", fontSize: 15, fontWeight: 700, appearance: "auto" }}>{categories.slice(1).map((c) => <option key={c}>{c}</option>)}</select></label>
          <input required value={title} onChange={(e) => { setTitle(e.target.value); setPublishMessage(""); }} maxLength={120} placeholder="Discussion title" style={{ padding: 13, border: "1px solid #cbd5e1", borderRadius: 10, fontSize: 14 }} />
          <textarea required value={body} onChange={(e) => { setBody(e.target.value); setPublishMessage(""); }} maxLength={2000} rows={4} placeholder="Write your discussion... (text only)" style={{ padding: 13, border: "1px solid #cbd5e1", borderRadius: 10, fontSize: 14, resize: "vertical" }} />
          <p style={{ margin: 0, color: "#64748b", fontSize: 11 }}>Text only. Photo and file attachments are not allowed.</p>
          <p role="status" style={{ margin: 0, color: publishMessage.includes("added") ? "#15803d" : "#64748b", fontSize: 12 }}>{publishMessage}</p><div style={{ display: "flex", justifyContent: "flex-end" }}><button type="button" onClick={publish} disabled={!title.trim() || !body.trim()} style={{ minWidth: 150, padding: "12px 20px", border: 0, borderRadius: 11, background: "#0866e8", color: "#fff", fontWeight: 850, fontSize: 15, cursor: !title.trim() || !body.trim() ? "not-allowed" : "pointer", opacity: !title.trim() || !body.trim() ? .55 : 1 }}>Publish</button></div>
        </section>}
        <div className="sole-room-tabs" style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10, padding: "18px 0 12px" }}>
          <button onClick={() => setCategory("All")} style={{ minWidth: 0, padding: "13px 10px", border: "1px solid #dce3ed", borderRadius: 999, background: category === "All" ? "#eaf2ff" : "#fff", color: category === "All" ? "#075ce5" : "#334155", fontWeight: 800 }}>All Discussions</button>
          <button onClick={() => setCategory("My Posts")} style={{ minWidth: 0, padding: "13px 10px", border: "1px solid #dce3ed", borderRadius: 999, background: category === "My Posts" ? "#eaf2ff" : "#fff", color: category === "My Posts" ? "#075ce5" : "#334155", fontWeight: 800 }}>My Posts</button>
        </div>
        
        <div style={{ display: "grid", gap: 12, marginTop: 14 }}>
          {filtered.map((post) => <article key={post.id} style={{ background: "#fff", border: "1px solid #dce3ed", borderRadius: 16, padding: 16, boxShadow: "0 3px 12px rgba(15,23,42,.035)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
              <div><b>{post.author}</b><p style={{ margin: "4px 0 0", color: "#64748b", fontSize: 11 }}>{post.time} · {post.category}</p></div>
              <span aria-hidden="true" style={{ color: "#0866e8", fontSize: 12, fontWeight: 900 }}>●</span>
            </div>
            <h2 style={{ margin: "12px 0 5px", fontSize: 17, lineHeight: 1.3 }}>{post.title}</h2>
            <p style={{ margin: 0, color: "#475569", fontSize: 14, lineHeight: 1.5, whiteSpace: "pre-wrap" }}>{post.body}</p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 18, marginTop: 14, borderTop: "1px solid #eef1f5", paddingTop: 11 }}>
              <button type="button" onClick={() => setLiked((current) => current.includes(post.id) ? current.filter((id) => id !== post.id) : [...current, post.id])} style={{ border: 0, background: "transparent", color: liked.includes(post.id) ? "#0866e8" : "#475569", fontWeight: 800, cursor: "pointer" }}>♡ {post.likes + (liked.includes(post.id) ? 1 : 0)} Like</button>
              <span style={{ color: "#64748b", fontSize: 13 }}>◌ {post.comments} Comments</span>
            </div>
          </article>)}
        </div>
        {filtered.length === 0 && <p style={{ padding: 24, textAlign: "center", color: "#64748b" }}>No discussions yet. Be the first to start a discussion!</p>}
      </div>
      <style>{`
        .sole-room-page, .sole-room-page * { box-sizing: border-box; }
        .sole-room-page button, .sole-room-page input, .sole-room-page textarea, .sole-room-page select { font: inherit; }
        .sole-room-nav { scrollbar-width: none; }
        .sole-room-embedded { width: 100% !important; max-width: none !important; margin: 0 !important; padding: 0 !important; }
        .sole-room-embedded > section:first-of-type { width: 100% !important; max-width: none !important; margin: 0 !important; }
        .sole-room-embedded > button { width: 100% !important; margin-top: 12px !important; }
        .sole-room-embedded > section:not(:first-of-type), .sole-room-embedded > article { width: 100% !important; max-width: none !important; }
        .sole-room-nav::-webkit-scrollbar { display: none; }
        .sole-room-tabs button { min-width: 0; white-space: normal; line-height: 1.2; }
        @media (max-width: 600px) {
          .sole-room-topbar { padding: 10px 12px !important; gap: 7px !important; }
          .sole-room-brand { font-size: 14px; letter-spacing: -.35px; }
          .sole-room-actions { gap: 6px !important; }
          .sole-room-actions > a { padding: 10px 9px !important; font-size: 10px !important; }
          .sole-room-nav { padding-left: 12px !important; padding-right: 12px !important; gap: 6px !important; }
          .sole-room-nav a { padding: 10px 9px !important; font-size: 11px !important; }
          .sole-room-content { padding: 18px 12px 44px !important; }
          .sole-room-embedded { padding: 0 !important; }
          .sole-room-embedded > section:first-of-type { padding: 18px 14px !important; border-radius: 16px !important; }
          .sole-room-embedded > button { margin-top: 12px !important; }
          .sole-room-hero-row { gap: 10px !important; }
          .sole-room-hero-row h1 { font-size: clamp(21px, 6vw, 28px) !important; line-height: 1.08 !important; }
          .sole-room-tabs { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; }
          .sole-room-tabs button { padding: 10px 8px !important; font-size: 12px !important; }
          .sole-room-categories button { padding: 8px 11px !important; font-size: 11px !important; }
        }
      `}</style>
    </main>
  );
}
