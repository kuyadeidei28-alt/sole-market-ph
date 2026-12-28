"use client";

import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import AccountMenu from "@/app/account-menu";
import WebRTCCallModal from "@/app/components/webrtc-call-modal";

type Conversation = { conversation_id: string; peer_id: string; display_name: string; avatar_url: string | null; last_message: string | null; updated_at: string };
type Message = { id: string; conversation_id: string; sender_id: string; body: string; created_at: string };

export default function MessagesContent() {
  const params = useSearchParams();
  const requestedSeller = params.get("to");
  const embedded = params.get("embed") === "1";
  const [userId, setUserId] = useState<string | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [videoCallOpen, setVideoCallOpen] = useState(false);

  const loadConversations = useCallback(async () => {
    if (!supabase) return;
    const { data, error: loadError } = await supabase.rpc("list_marketplace_direct_conversations");
    if (loadError) setError(loadError.message);
    else setConversations((data || []) as Conversation[]);
  }, []);

  const openConversation = useCallback(async (conversationId: string) => {
    if (!supabase) return;
    setActiveId(conversationId);
    const { data, error: loadError } = await supabase.from("direct_messages").select("id,conversation_id,sender_id,body,created_at").eq("conversation_id", conversationId).order("created_at", { ascending: true }).limit(500);
    if (loadError) setError(loadError.message);
    else setMessages((data || []) as Message[]);
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      if (!supabase) { setError("Messaging is currently unavailable."); return; }
      const { data, error: authError } = await supabase.auth.getUser();
      if (!active) return;
      if (authError || !data.user) { window.location.href = "/login?redirect=/messages"; return; }
      setUserId(data.user.id);
      const { data: list, error: listError } = await supabase.rpc("list_marketplace_direct_conversations");
      if (listError) { setError(listError.message); return; }
      const rows = (list || []) as Conversation[];
      setConversations(rows);
      if (requestedSeller && requestedSeller !== data.user.id) {
        setBusy(true);
        const { data: id, error: startError } = await supabase.rpc("start_marketplace_direct_conversation", { p_seller_id: requestedSeller });
        if (startError) setError(startError.message);
        else if (id) {
          const { data: refreshed } = await supabase.rpc("list_marketplace_direct_conversations");
          if (active) setConversations((refreshed || []) as Conversation[]);
          const { data: inbox, error: inboxError } = await supabase.from("direct_messages").select("id,conversation_id,sender_id,body,created_at").eq("conversation_id", id).order("created_at", { ascending: true }).limit(500);
          if (active) { setActiveId(id as string); setMessages((inbox || []) as Message[]); }
          if (inboxError) setError(inboxError.message);
        }
        if (active) setBusy(false);
      } else if (rows[0]) {
        const { data: inbox } = await supabase.from("direct_messages").select("id,conversation_id,sender_id,body,created_at").eq("conversation_id", rows[0].conversation_id).order("created_at", { ascending: true }).limit(500);
        if (active) { setActiveId(rows[0].conversation_id); setMessages((inbox || []) as Message[]); }
      }
    }
    void init();
    return () => { active = false; };
  }, [requestedSeller]);

  useEffect(() => {
    if (!activeId || !supabase) return;
    const channel = supabase.channel("marketplace-direct-" + activeId)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "direct_messages", filter: "conversation_id=eq." + activeId }, payload => {
        const next = payload.new as Message;
        setMessages(current => current.some(item => item.id === next.id) ? current : [...current, next]);
      }).subscribe();
    return () => { void supabase?.removeChannel(channel); };
  }, [activeId]);

  async function sendMessage() {
    if (!supabase || !userId || !activeId || !draft.trim() || busy) return;
    setBusy(true); setError("");
    const { data, error: sendError } = await supabase.from("direct_messages").insert({ conversation_id: activeId, sender_id: userId, body: draft.trim().slice(0, 2000) }).select("id,conversation_id,sender_id,body,created_at").single();
    if (sendError) setError(sendError.message);
    else {
      setMessages(current => current.some(item => item.id === data.id) ? current : [...current, data as Message]);
      setDraft("");
      await loadConversations();
    }
    setBusy(false);
  }

  const activeConversation = conversations.find(item => item.conversation_id === activeId);


  return <main style={{ minHeight: "100%", height: "100%", overflow: "hidden", background: embedded ? "#fff" : "#f5f7fb", color: "#111827" }}>
    <header style={{ display: embedded ? "none" : "block", background: "#fff", borderBottom: "1px solid #e5e7eb" }}>
      <div style={{ maxWidth: 1050, margin: "0 auto", padding: "12px 16px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <Link href="/" style={{ display: "flex", alignItems: "center", gap: 9, color: "#111827", textDecoration: "none", fontWeight: 900 }}><img src="/sole-market-logo.svg" alt="" style={{ width: 40, height: 40, background: "#050505", borderRadius: 10 }} /> SOLE MARKET <span style={{ color: "#0866e8" }}>PH</span></Link>
        <AccountMenu />
      </div>
    </header>
    <div style={{ maxWidth: embedded ? "none" : 1050, margin: "0 auto", padding: embedded ? 0 : "22px 14px 40px", height: embedded ? "100%" : "auto", boxSizing: "border-box", display: "flex", flexDirection: "column" }}>
      <h1 style={{ display: embedded ? "none" : "block", margin: "0 0 5px", fontSize: 28, fontWeight: 950 }}>Marketplace Messages</h1>
      <p style={{ display: embedded ? "none" : "block", margin: "0 0 18px", color: "#64748b", fontSize: 13 }}>Private buyer-to-seller conversations inside SOLE MARKET PH.</p>
      {error && <p role="alert" style={{ background: "#fff1f2", color: "#be123c", borderRadius: 10, padding: 12, fontSize: 13 }}>{error}</p>}
      <div className="smp-market-messages-layout" style={{ display: "grid", gridTemplateColumns: embedded ? "minmax(0,1fr)" : "minmax(0, 300px) minmax(0, 1fr)", gap: embedded ? 0 : 12, flex: embedded ? "1 1 auto" : "initial", minHeight: 0 }}>
        <aside style={{ display: embedded ? "none" : "block", background: "#fff", border: "1px solid #e1e7ef", borderRadius: 16, padding: 12 }}>
          <strong>Conversations</strong>
          {conversations.map(item => <button key={item.conversation_id} type="button" onClick={() => void openConversation(item.conversation_id)} style={{ width: "100%", display: "flex", gap: 10, alignItems: "center", padding: 10, marginTop: 8, border: activeId === item.conversation_id ? "1px solid #0866e8" : "1px solid #e5eaf1", borderRadius: 12, background: activeId === item.conversation_id ? "#eff6ff" : "#fff", textAlign: "left", cursor: "pointer" }}>
            <span style={{ width: 38, height: 38, borderRadius: "50%", overflow: "hidden", background: "#eaf2ff", display: "grid", placeItems: "center", flex: "0 0 38px", color: "#0866e8", fontWeight: 900 }}>{item.avatar_url ? <img src={item.avatar_url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : item.display_name.slice(0,1).toUpperCase()}</span>
            <span style={{ minWidth: 0 }}><b style={{ display: "block" }}>{item.display_name}</b><small style={{ display: "block", color: "#64748b", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 190 }}>{item.last_message || "Start a conversation"}</small></span>
          </button>)}
          {!conversations.length && <p style={{ color: "#64748b", fontSize: 13 }}>No conversations yet. Open a product and tap Chat Seller.</p>}
        </aside>
        <section className={embedded ? "smp-embedded-chat" : undefined} style={{ background: "#fff", border: embedded ? 0 : "1px solid #e1e7ef", borderRadius: embedded ? 0 : 16, overflow: "hidden", minHeight: embedded ? 0 : 480, height: embedded ? "100%" : "auto", display: "flex", flexDirection: "column" }}>
          {activeConversation ? <>
            <header style={{ padding: embedded ? "12px 16px" : 13, borderBottom: embedded ? "1px solid #eadbfa" : "1px solid #e5eaf1", display: "flex", alignItems: "center", gap: 12, background: embedded ? "#f4eaff" : "#fff", minHeight: embedded ? 76 : undefined, boxSizing: "border-box" }}>
              <span style={{ width: embedded ? 48 : 38, height: embedded ? 48 : 38, flex: "0 0 auto", borderRadius: "50%", overflow: "hidden", display: "grid", placeItems: "center", background: "#7e22ce", color: "#fff", fontWeight: 900, fontSize: embedded ? 20 : 16 }}>{activeConversation.avatar_url ? <img src={activeConversation.avatar_url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : activeConversation.display_name.slice(0,1).toUpperCase()}</span>
              <div style={{ flex: 1, minWidth: 0 }}><b style={{ display: "block", color: "#171329", fontSize: embedded ? 17 : undefined, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{activeConversation.display_name}</b><small style={{ display: "block", color: "#6b6480", fontWeight: 650 }}>Buyer / Seller private chat</small></div>
              <button type="button" onClick={() => setVideoCallOpen(true)} aria-label="Start video call" style={{ border: 0, cursor: "pointer", background: "#7e22ce", color: "#fff", borderRadius: 13, padding: embedded ? "13px 15px" : "10px 13px", fontWeight: 850, fontSize: embedded ? 14 : 13, whiteSpace: "nowrap", boxShadow: "0 3px 10px rgba(126,34,206,.18)" }}>▣ Video Call</button>
            </header>
            <div style={{ flex: "1 1 0", minHeight: 0, padding: 14, display: "flex", flexDirection: "column", gap: 9, background: embedded ? "#fff" : "#f8fafc", overflowY: "auto", overscrollBehavior: "contain" }}>
              {messages.filter(item => item.conversation_id === activeId).map(message => <div key={message.id} style={{ alignSelf: message.sender_id === userId ? "flex-end" : "flex-start", maxWidth: "85%", padding: "10px 12px", borderRadius: 14, background: message.sender_id === userId ? (embedded ? "#8b2bd1" : "#0866e8") : (embedded ? "#f0f0f4" : "#e8edf4"), color: message.sender_id === userId ? "#fff" : "#111827" }}><p style={{ margin: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{message.body}</p><small style={{ display: "block", textAlign: "right", opacity: .7, marginTop: 4 }}>{new Date(message.created_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</small></div>)}
            </div>
            <form onSubmit={event => { event.preventDefault(); void sendMessage(); }} style={{ display: "flex", gap: 8, padding: embedded ? "12px 14px 16px" : 10, borderTop: embedded ? "1px solid #eadbfa" : "1px solid #e5eaf1", background: "#fff" }}>
              <input value={draft} onChange={event => setDraft(event.target.value)} placeholder="Write a message..." maxLength={2000} style={{ minWidth: 0, flex: 1, border: embedded ? "1px solid #ddd5e8" : "1px solid #d5dce7", borderRadius: 26, padding: embedded ? "14px 16px" : "12px 14px", fontSize: embedded ? 15 : 14 }} />
              <button type="submit" disabled={!draft.trim() || busy} style={{ border: 0, borderRadius: 22, padding: "0 17px", background: embedded ? "#8b2bd1" : "#0866e8", color: "#fff", fontWeight: 900 }}>Send</button>
            </form>
          </> : <div style={{ display: "grid", placeItems: "center", flex: 1, color: "#64748b", padding: 24, textAlign: "center" }}>{busy ? "Opening conversation..." : "Select a conversation to start messaging."}</div>}
        </section>
      </div>
      <p style={{ display: embedded ? "none" : "block", marginTop: 12, color: "#64748b", fontSize: 11 }}>Video calls are built into SOLE MARKET PH. Allow camera and microphone access when prompted.</p>
      {activeId && userId && activeConversation && <WebRTCCallModal conversationId={activeId} userId={userId} peerId={activeConversation.peer_id} peerName={activeConversation.display_name} scope="direct" open={videoCallOpen} onClose={() => setVideoCallOpen(false)} /> }
    </div>
    <style>{".smp-market-messages-layout{grid-template-columns:minmax(0,300px) minmax(0,1fr)}@media(max-width:680px){.smp-market-messages-layout{grid-template-columns:1fr!important}.smp-market-messages-layout>aside{max-height:230px;overflow:auto}.smp-market-messages-layout>section{min-height:55vh!important}.smp-market-messages-layout>section.smp-embedded-chat{min-height:0!important;height:100%!important;max-height:100%!important}}.smp-market-messages-layout>section.smp-embedded-chat{min-height:0!important;height:100%!important}"}</style>
  </main>;
}
